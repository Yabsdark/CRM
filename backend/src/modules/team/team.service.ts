import {
  BadRequestException,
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
}
