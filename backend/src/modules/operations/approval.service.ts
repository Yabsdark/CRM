import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../auth/entities/user.entity';
import { UserRole } from '../../common/enums/user-role.enum';
import { ActivitiesService } from '../activities/activities.service';
import { ApprovalRequest } from './entities/approval-request.entity';
import { CreateApprovalDto } from './dto/create-approval.dto';
import { ResolveApprovalDto } from './dto/resolve-approval.dto';
import { NotificationsService } from './notifications.service';

function nivelParaTipo(tipo: string): 'SUPERVISOR' | 'DIRECCION' {
  if (tipo === 'PRESUPUESTO' || tipo === 'CIERRE_PROYECTO' || tipo === 'ACTIVIDAD_CRITICA') {
    return 'DIRECCION';
  }
  return 'SUPERVISOR';
}

@Injectable()
export class ApprovalService {
  constructor(
    @InjectRepository(ApprovalRequest)
    private readonly repo: Repository<ApprovalRequest>,
    @Inject(forwardRef(() => ActivitiesService))
    private readonly activities: ActivitiesService,
    private readonly notifications: NotificationsService,
  ) {}

  private puedeResolver(user: User, req: ApprovalRequest): boolean {
    if (user.rol === UserRole.SUPERADMIN || user.rol === UserRole.DIRECCION) return true;
    return user.rol === UserRole.SUPERVISOR && req.nivelRequerido === 'SUPERVISOR';
  }

  async create(user: User, dto: CreateApprovalDto) {
    if (!dto.idActividad && !dto.idProyecto) {
      throw new BadRequestException('Debe indicar idActividad o idProyecto.');
    }
    if (dto.idActividad) await this.activities.findOne(dto.idActividad, user);
    const row = this.repo.create({
      tipo: dto.tipo,
      estado: 'PENDIENTE',
      nivelRequerido: nivelParaTipo(dto.tipo),
      idSolicitante: user.id,
      idActividad: dto.idActividad ?? null,
      idProyecto: dto.idProyecto ?? null,
      payloadJson: dto.payload,
      comentarioSolicitud: dto.comentarioSolicitud?.trim() ?? null,
      idResolutor: null,
      comentarioResolucion: null,
      resolvedAt: null,
    });
    const saved = await this.repo.save(row);
    await this.notifications.notifyRoles(
      row.nivelRequerido === 'DIRECCION'
        ? [UserRole.DIRECCION, UserRole.SUPERADMIN]
        : [UserRole.SUPERVISOR, UserRole.DIRECCION, UserRole.SUPERADMIN],
      {
        categoria: 'aprobacion',
        severidad: row.nivelRequerido === 'DIRECCION' ? 'warn' : 'info',
        titulo: 'Nueva solicitud de aprobación',
        cuerpo: `${dto.tipo} requiere revisión`,
        idActividad: dto.idActividad ?? null,
        idProyecto: dto.idProyecto ?? null,
      },
      user.id,
    );
    return this.findSerialized(saved.id);
  }

  async listPending(user: User) {
    if (![UserRole.SUPERVISOR, UserRole.DIRECCION, UserRole.SUPERADMIN].includes(user.rol)) {
      throw new ForbiddenException();
    }
    const q = this.repo
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.solicitante', 's')
      .where('a.estado = :e', { e: 'PENDIENTE' })
      .orderBy('a.created_at', 'ASC');
    if (user.rol === UserRole.SUPERVISOR) {
      q.andWhere('a.nivel_requerido = :n', { n: 'SUPERVISOR' });
    }
    return (await q.getMany()).map((r) => this.serialize(r));
  }

  async listMine(user: User) {
    const rows = await this.repo.find({
      where: { idSolicitante: user.id },
      relations: ['solicitante', 'resolutor'],
      order: { createdAt: 'DESC' },
      take: 100,
    });
    return rows.map((r) => this.serialize(r));
  }

  async resolve(user: User, id: string, dto: ResolveApprovalDto) {
    const req = await this.repo.findOne({ where: { id }, relations: ['solicitante', 'resolutor'] });
    if (!req) throw new NotFoundException('Solicitud no encontrada');
    if (req.estado !== 'PENDIENTE') throw new BadRequestException('La solicitud ya fue resuelta.');
    if (!this.puedeResolver(user, req)) throw new ForbiddenException('No tienes autorización.');
    req.estado = dto.decision;
    req.idResolutor = user.id;
    req.comentarioResolucion = dto.comentarioResolucion?.trim() ?? null;
    req.resolvedAt = new Date();
    await this.repo.save(req);
    await this.notifications.notifyUsers([req.idSolicitante], {
      categoria: 'aprobacion',
      severidad: dto.decision === 'APROBADA' ? 'info' : 'warn',
      titulo: `Solicitud ${dto.decision.toLowerCase()}`,
      cuerpo: `${req.tipo} fue ${dto.decision.toLowerCase()} por ${user.nombre} ${user.apellido}`,
      idActividad: req.idActividad,
      idProyecto: req.idProyecto,
    });
    return this.findSerialized(id);
  }

  private async findSerialized(id: string) {
    const r = await this.repo.findOne({ where: { id }, relations: ['solicitante', 'resolutor'] });
    if (!r) throw new NotFoundException();
    return this.serialize(r);
  }

  private serialize(r: ApprovalRequest) {
    return {
      id: r.id,
      tipo: r.tipo,
      estado: r.estado,
      nivelRequerido: r.nivelRequerido,
      idActividad: r.idActividad,
      idProyecto: r.idProyecto,
      payload: r.payloadJson ?? {},
      comentarioSolicitud: r.comentarioSolicitud,
      comentarioResolucion: r.comentarioResolucion,
      createdAt: r.createdAt.toISOString(),
      resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
      solicitante: r.solicitante
        ? { id: r.solicitante.id, nombre: r.solicitante.nombre, apellido: r.solicitante.apellido }
        : null,
      resolutor: r.resolutor
        ? { id: r.resolutor.id, nombre: r.resolutor.nombre, apellido: r.resolutor.apellido }
        : null,
    };
  }
}
