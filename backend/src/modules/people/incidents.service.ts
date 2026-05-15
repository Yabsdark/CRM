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
import { NotificationsService } from '../operations/notifications.service';
import { TeamService } from '../team/team.service';
import { HrIncident } from './entities/hr-incident.entity';
import { CreateIncidentDto, UpdateIncidentDto } from './dto/incident.dto';
import { INCIDENT_STATES } from './people.constants';

@Injectable()
export class IncidentsService {
  constructor(
    @InjectRepository(HrIncident)
    private readonly repo: Repository<HrIncident>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly team: TeamService,
    private readonly notifications: NotificationsService,
  ) {}

  private async supervisorScopeIds(viewer: User): Promise<string[]> {
    const teamIds = await this.team.getResponsableIdsForSupervisor(viewer.id);
    return [...new Set([viewer.id, ...teamIds])];
  }

  async create(autor: User, dto: CreateIncidentDto) {
    if (dto.idAsignado) {
      await this.users.findOneOrFail({ where: { id: dto.idAsignado } });
    }
    const row = this.repo.create({
      idAutor: autor.id,
      idAsignado: dto.idAsignado ?? null,
      tipo: dto.tipo,
      estado: 'ABIERTO',
      titulo: dto.titulo,
      descripcion: dto.descripcion,
    });
    return this.repo.save(row);
  }

  async list(viewer: User, q: { estado?: string; tipo?: string }) {
    const qb = this.repo
      .createQueryBuilder('i')
      .leftJoinAndSelect('i.autor', 'autor')
      .leftJoinAndSelect('i.asignado', 'asignado')
      .orderBy('i.createdAt', 'DESC');
    if (
      viewer.rol === UserRole.DIRECCION ||
      viewer.rol === UserRole.SUPERADMIN
    ) {
      /* sin filtro adicional */
    } else if (viewer.rol === UserRole.SUPERVISOR) {
      const ids = await this.supervisorScopeIds(viewer);
      qb.andWhere('(i.idAutor IN (:...ids) OR i.idAsignado = :me)', {
        ids: ids.length ? ids : [''],
        me: viewer.id,
      });
    } else {
      qb.andWhere('(i.idAutor = :me OR i.idAsignado = :me)', { me: viewer.id });
    }
    if (q.estado && INCIDENT_STATES.includes(q.estado as never)) {
      qb.andWhere('i.estado = :estado', { estado: q.estado });
    }
    if (q.tipo) {
      qb.andWhere('i.tipo = :tipo', { tipo: q.tipo });
    }
    return qb.getMany();
  }

  async getOne(viewer: User, id: string) {
    const row = await this.repo.findOne({
      where: { id },
      relations: ['autor', 'asignado'],
    });
    if (!row) throw new NotFoundException();
    if (viewer.rol === UserRole.RESPONSABLE) {
      if (row.idAutor !== viewer.id && row.idAsignado !== viewer.id) {
        throw new ForbiddenException();
      }
      return row;
    }
    if (viewer.rol === UserRole.SUPERVISOR) {
      const team = new Set(await this.team.getResponsableIdsForSupervisor(viewer.id));
      team.add(viewer.id);
      if (
        !team.has(row.idAutor) &&
        row.idAutor !== viewer.id &&
        row.idAsignado !== viewer.id
      ) {
        throw new ForbiddenException();
      }
      return row;
    }
    return row;
  }

  async update(viewer: User, id: string, dto: UpdateIncidentDto) {
    const row = await this.getOne(viewer, id);
    const canAssign =
      viewer.rol === UserRole.SUPERVISOR ||
      viewer.rol === UserRole.DIRECCION ||
      viewer.rol === UserRole.SUPERADMIN;
    if (dto.estado !== undefined && dto.estado !== row.estado) {
      if (!canAssign && viewer.id !== row.idAutor) {
        throw new ForbiddenException('Solo puede cambiar estado quien gestiona la incidencia');
      }
      row.estado = dto.estado;
    }
    if (dto.idAsignado !== undefined) {
      if (!canAssign) throw new ForbiddenException();
      if (dto.idAsignado) {
        await this.users.findOneOrFail({ where: { id: dto.idAsignado } });
      }
      const prev = row.idAsignado;
      row.idAsignado = dto.idAsignado;
      const saved = await this.repo.save(row);
      if (dto.idAsignado && dto.idAsignado !== prev) {
        await this.notifications.notifyUsers([dto.idAsignado], {
          categoria: 'people_incidencia',
          titulo: 'Incidencia asignada',
          cuerpo: `Se te asignó la incidencia: ${saved.titulo}`,
          severidad: 'info',
        });
      }
      return saved;
    }
    return this.repo.save(row);
  }
}
