import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRole } from '../../common/enums/user-role.enum';
import { User } from '../auth/entities/user.entity';
import { NotificationsService } from '../operations/notifications.service';
import { TeamService } from '../team/team.service';
import { LeaveRequest } from './entities/leave-request.entity';
import { CreateLeaveRequestDto, ResolveLeaveDto } from './dto/leave.dto';

@Injectable()
export class LeaveRequestsService {
  constructor(
    @InjectRepository(LeaveRequest)
    private readonly repo: Repository<LeaveRequest>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly team: TeamService,
    private readonly notifications: NotificationsService,
  ) {}

  private parseYmd(s: string): number {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  }

  private assertRange(dto: CreateLeaveRequestDto) {
    if (this.parseYmd(dto.fechaFin) < this.parseYmd(dto.fechaInicio)) {
      throw new BadRequestException('La fecha fin debe ser posterior o igual al inicio');
    }
  }

  private async assertNoOverlap(userId: string, start: string, end: string, excludeId?: string) {
    const qb = this.repo
      .createQueryBuilder('l')
      .where('l.idUsuario = :userId', { userId })
      .andWhere('l.estado IN (:...st)', { st: ['PENDIENTE', 'APROBADA'] })
      .andWhere('l.fechaInicio <= :end', { end })
      .andWhere('l.fechaFin >= :start', { start });
    if (excludeId) {
      qb.andWhere('l.id != :excludeId', { excludeId });
    }
    const n = await qb.getCount();
    if (n > 0) {
      throw new BadRequestException('Ya existe una ausencia pendiente o aprobada en esas fechas');
    }
  }

  async canUserApprove(viewer: User, row: LeaveRequest): Promise<boolean> {
    if (row.estado !== 'PENDIENTE' || viewer.id === row.idUsuario) return false;
    const solicitante = await this.users.findOneOrFail({
      where: { id: row.idUsuario },
    });
    if (solicitante.rol === UserRole.RESPONSABLE) {
      if (viewer.rol === UserRole.DIRECCION || viewer.rol === UserRole.SUPERADMIN) {
        return true;
      }
      if (viewer.rol === UserRole.SUPERVISOR) {
        const team = await this.team.getResponsableIdsForSupervisor(viewer.id);
        return team.includes(row.idUsuario);
      }
      return false;
    }
    if (solicitante.rol === UserRole.SUPERVISOR) {
      return viewer.rol === UserRole.DIRECCION || viewer.rol === UserRole.SUPERADMIN;
    }
    if (solicitante.rol === UserRole.DIRECCION) {
      return viewer.rol === UserRole.SUPERADMIN;
    }
    if (solicitante.rol === UserRole.SUPERADMIN) {
      return viewer.rol === UserRole.SUPERADMIN && viewer.id !== row.idUsuario;
    }
    return false;
  }

  async create(usuario: User, dto: CreateLeaveRequestDto) {
    this.assertRange(dto);
    await this.assertNoOverlap(usuario.id, dto.fechaInicio, dto.fechaFin);
    const row = this.repo.create({
      idUsuario: usuario.id,
      fechaInicio: dto.fechaInicio,
      fechaFin: dto.fechaFin,
      tipo: dto.tipo,
      motivo: dto.motivo ?? null,
      estado: 'PENDIENTE',
      idAprobador: null,
      decidedAt: null,
    });
    const saved = await this.repo.save(row);
    const approverIds = await this.resolveApproverUserIdsToNotify(saved.idUsuario);
    if (approverIds.length) {
      await this.notifications.notifyUsers(approverIds, {
        categoria: 'people_ausencia',
        titulo: 'Nueva solicitud de ausencia',
        cuerpo: `Hay una solicitud ${saved.tipo} pendiente de aprobación.`,
        severidad: 'info',
      });
    }
    return saved;
  }

  /** Usuarios que pueden aprobar esta solicitud (para notificación al crear). */
  private async resolveApproverUserIdsToNotify(solicitanteId: string): Promise<string[]> {
    const u = await this.users.findOneOrFail({ where: { id: solicitanteId } });
    if (u.rol === UserRole.RESPONSABLE) {
      const sups = await this.team.getSupervisorsForResponsable(solicitanteId);
      const ids = sups.map((s) => s.id);
      const dirs = await this.users.find({
        where: [{ rol: UserRole.DIRECCION }, { rol: UserRole.SUPERADMIN }],
        select: ['id'],
      });
      for (const d of dirs) {
        if (!ids.includes(d.id)) ids.push(d.id);
      }
      return ids;
    }
    if (u.rol === UserRole.SUPERVISOR) {
      const dirs = await this.users.find({
        where: [{ rol: UserRole.DIRECCION }, { rol: UserRole.SUPERADMIN }],
        select: ['id'],
      });
      return dirs.map((d) => d.id);
    }
    if (u.rol === UserRole.DIRECCION) {
      const sa = await this.users.find({
        where: { rol: UserRole.SUPERADMIN },
        select: ['id'],
      });
      return sa.map((d) => d.id);
    }
    return [];
  }

  async listMine(usuario: User) {
    return this.repo.find({
      where: { idUsuario: usuario.id },
      order: { createdAt: 'DESC' },
    });
  }

  async listPendingForApprover(viewer: User) {
    const pend = await this.repo.find({
      where: { estado: 'PENDIENTE' },
      relations: ['usuario'],
      order: { createdAt: 'ASC' },
    });
    const out: LeaveRequest[] = [];
    for (const r of pend) {
      if (await this.canUserApprove(viewer, r)) {
        out.push(r);
      }
    }
    return out;
  }

  async resolve(viewer: User, id: string, dto: ResolveLeaveDto) {
    const row = await this.repo.findOne({ where: { id }, relations: ['usuario'] });
    if (!row) throw new NotFoundException();
    if (!(await this.canUserApprove(viewer, row))) {
      throw new ForbiddenException();
    }
    row.estado = dto.estado;
    row.idAprobador = viewer.id;
    row.decidedAt = new Date();
    await this.repo.save(row);
    await this.notifications.notifyUsers([row.idUsuario], {
      categoria: 'people_ausencia',
      titulo:
        dto.estado === 'APROBADA'
          ? 'Ausencia aprobada'
          : 'Ausencia rechazada',
      cuerpo: `Tu solicitud (${row.tipo}) del ${row.fechaInicio} al ${row.fechaFin} fue ${dto.estado === 'APROBADA' ? 'aprobada' : 'rechazada'}.`,
      severidad: dto.estado === 'APROBADA' ? 'info' : 'warn',
    });
    return row;
  }
}
