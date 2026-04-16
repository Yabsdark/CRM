import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { UserRole } from '../../common/enums/user-role.enum';
import { User } from '../auth/entities/user.entity';
import { SupervisorResponsable } from './entities/supervisor-responsable.entity';

@Injectable()
export class TeamService {
  constructor(
    @InjectRepository(SupervisorResponsable)
    private readonly links: Repository<SupervisorResponsable>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  async getResponsableIdsForSupervisor(supervisorId: string): Promise<string[]> {
    const rows = await this.links.find({
      where: { idSupervisor: supervisorId },
      select: ['idResponsable'],
    });
    return rows.map((r) => r.idResponsable);
  }

  async link(supervisorId: string, responsableId: string) {
    const sup = await this.users.findOne({ where: { id: supervisorId } });
    const res = await this.users.findOne({ where: { id: responsableId } });
    if (!sup || sup.rol !== UserRole.SUPERVISOR) {
      throw new BadRequestException('Supervisor inválido');
    }
    if (!res || res.rol !== UserRole.RESPONSABLE) {
      throw new BadRequestException('Debe ser un usuario responsable');
    }
    if (supervisorId === responsableId) {
      throw new BadRequestException('No puedes vincularte a ti mismo');
    }
    const exists = await this.links.findOne({
      where: { idSupervisor: supervisorId, idResponsable: responsableId },
    });
    if (exists) {
      return exists;
    }
    const row = this.links.create({
      idSupervisor: supervisorId,
      idResponsable: responsableId,
    });
    return this.links.save(row);
  }

  async unlink(supervisorId: string, responsableId: string) {
    await this.links.delete({ idSupervisor: supervisorId, idResponsable: responsableId });
  }

  async listLinks() {
    return this.links.find({
      relations: ['supervisor', 'responsable'],
    });
  }

  async assertSupervisorHasResponsable(
    supervisorId: string,
    responsableId: string,
  ) {
    if (supervisorId === responsableId) {
      return;
    }
    const row = await this.links.findOne({
      where: { idSupervisor: supervisorId, idResponsable: responsableId },
    });
    if (!row) {
      throw new BadRequestException(
        'El responsable no pertenece a tu equipo de supervisión',
      );
    }
  }

  async assertResponsableHasSupervisor(
    responsableId: string,
    supervisorId: string,
  ) {
    const row = await this.links.findOne({
      where: { idSupervisor: supervisorId, idResponsable: responsableId },
    });
    if (!row) {
      throw new BadRequestException(
        'Ese supervisor no está vinculado a tu cuenta como responsable',
      );
    }
  }

  /**
   * Supervisor de actividad: supervisores vinculados al responsable, o personal de dirección / admin global.
   */
  async assertAssignableAsSupervisor(
    responsableId: string,
    supervisorId: string,
    assigner?: User,
  ) {
    if (responsableId === supervisorId) {
      return;
    }
    const sup = await this.findUser(supervisorId);
    if (
      assigner &&
      (assigner.rol === UserRole.DIRECCION ||
        assigner.rol === UserRole.SUPERADMIN)
    ) {
      if (
        sup.rol === UserRole.SUPERVISOR ||
        sup.rol === UserRole.DIRECCION ||
        sup.rol === UserRole.SUPERADMIN
      ) {
        return;
      }
      throw new BadRequestException(
        'El usuario indicado no puede asignarse como supervisor de esta actividad',
      );
    }
    if (sup.rol === UserRole.DIRECCION || sup.rol === UserRole.SUPERADMIN) {
      return;
    }
    if (sup.rol === UserRole.SUPERVISOR) {
      await this.assertResponsableHasSupervisor(responsableId, supervisorId);
      return;
    }
    throw new BadRequestException(
      'El usuario indicado no puede asignarse como supervisor de esta actividad',
    );
  }

  /**
   * Vínculos de equipo + usuarios de dirección (y superadmin) candidatos a supervisar.
   */
  async getSupervisionCandidatesForResponsable(
    responsableId: string,
  ): Promise<
    { id: string; nombre: string; apellido: string; rol: UserRole }[]
  > {
    const linked = await this.getSupervisorsForResponsable(responsableId);
    const extra = await this.users.find({
      where: {
        rol: In([UserRole.DIRECCION, UserRole.SUPERADMIN]),
        activo: true,
      },
      select: ['id', 'nombre', 'apellido', 'rol'],
      order: { apellido: 'ASC', nombre: 'ASC' },
    });
    const byId = new Map<
      string,
      { id: string; nombre: string; apellido: string; rol: UserRole }
    >();
    for (const s of linked) {
      byId.set(s.id, s);
    }
    for (const u of extra) {
      if (!byId.has(u.id)) {
        byId.set(u.id, {
          id: u.id,
          nombre: u.nombre,
          apellido: u.apellido,
          rol: u.rol,
        });
      }
    }
    return Array.from(byId.values()).sort((a, b) =>
      `${a.apellido} ${a.nombre}`.localeCompare(
        `${b.apellido} ${b.nombre}`,
        'es',
      ),
    );
  }

  /**
   * Candidatos globales para picker de supervisor (dirección / superadmin).
   * Sin filtrar por vínculos de equipo.
   */
  async listGlobalSupervisorPickerCandidates(): Promise<
    { id: string; nombre: string; apellido: string; rol: UserRole }[]
  > {
    const rows = await this.users.find({
      where: {
        activo: true,
        rol: In([UserRole.SUPERVISOR, UserRole.DIRECCION, UserRole.SUPERADMIN]),
      },
      select: ['id', 'nombre', 'apellido', 'rol'],
      order: { apellido: 'ASC', nombre: 'ASC' },
    });
    return rows.map((u) => ({
      id: u.id,
      nombre: u.nombre,
      apellido: u.apellido,
      rol: u.rol,
    }));
  }

  async findUser(id: string) {
    const u = await this.users.findOne({ where: { id } });
    if (!u) {
      throw new NotFoundException('Usuario no encontrado');
    }
    return u;
  }

  /** Supervisores vinculados al responsable (orden estables por id del vínculo). */
  async getSupervisorsMapForResponsables(
    responsableIds: string[],
  ): Promise<
    Map<
      string,
      { id: string; nombre: string; apellido: string; rol: UserRole }[]
    >
  > {
    const map = new Map<
      string,
      { id: string; nombre: string; apellido: string; rol: UserRole }[]
    >();
    if (responsableIds.length === 0) {
      return map;
    }
    const rows = await this.links.find({
      where: { idResponsable: In(responsableIds) },
      relations: ['supervisor'],
    });
    rows.sort((a, b) => a.id.localeCompare(b.id));
    for (const row of rows) {
      const list = map.get(row.idResponsable) ?? [];
      list.push({
        id: row.supervisor.id,
        nombre: row.supervisor.nombre,
        apellido: row.supervisor.apellido,
        rol: row.supervisor.rol,
      });
      map.set(row.idResponsable, list);
    }
    return map;
  }

  async getSupervisorsForResponsable(responsableId: string) {
    const m = await this.getSupervisorsMapForResponsables([responsableId]);
    return m.get(responsableId) ?? [];
  }

  /** Lista supervisores vinculados a un responsable; el llamador debe autorizar al viewer. */
  async listSupervisoresForViewer(viewer: User, responsableId: string) {
    await this.findUser(responsableId);
    if (viewer.rol === UserRole.RESPONSABLE && viewer.id !== responsableId) {
      throw new ForbiddenException();
    }
    if (viewer.rol === UserRole.SUPERVISOR) {
      await this.assertSupervisorHasResponsable(viewer.id, responsableId);
    }
    if (
      viewer.rol !== UserRole.RESPONSABLE &&
      viewer.rol !== UserRole.SUPERVISOR &&
      viewer.rol !== UserRole.DIRECCION &&
      viewer.rol !== UserRole.SUPERADMIN
    ) {
      throw new ForbiddenException();
    }
    if (
      viewer.rol === UserRole.DIRECCION ||
      viewer.rol === UserRole.SUPERADMIN
    ) {
      return this.listGlobalSupervisorPickerCandidates();
    }
    return this.getSupervisionCandidatesForResponsable(responsableId);
  }
}
