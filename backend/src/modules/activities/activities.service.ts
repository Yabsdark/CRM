import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import { Project } from '../projects/entities/project.entity';
import { ActivityEstado } from '../../common/enums/activity-estado.enum';
import { UserRole } from '../../common/enums/user-role.enum';
import { User } from '../auth/entities/user.entity';
import { Company } from '../crm/entities/company.entity';
import { TeamService } from '../team/team.service';
import { Actividad } from './entities/actividad.entity';
import { TimeEntry } from './entities/time-entry.entity';
import { CreateActividadDto } from './dto/create-actividad.dto';
import { CreateManualTimeDto } from './dto/create-manual-time.dto';
import { UpdateActividadDto } from './dto/update-actividad.dto';

@Injectable()
export class ActivitiesService {
  constructor(
    @InjectRepository(Actividad)
    private readonly actividades: Repository<Actividad>,
    @InjectRepository(TimeEntry)
    private readonly tiempos: Repository<TimeEntry>,
    @InjectRepository(Company)
    private readonly empresas: Repository<Company>,
    @InjectRepository(Project)
    private readonly proyectos: Repository<Project>,
    private readonly team: TeamService,
  ) {}

  private async assertProyectoEnEmpresa(
    idProyecto: string | null | undefined,
    idEmpresa: string,
  ) {
    if (!idProyecto) {
      return;
    }
    const p = await this.proyectos.findOne({ where: { id: idProyecto } });
    if (!p || p.idEmpresa !== idEmpresa) {
      throw new BadRequestException(
        'El proyecto no pertenece a la empresa indicada',
      );
    }
  }

  private proyectoPayload(a: Actividad, viewer: User) {
    if (!a.proyecto) {
      return null;
    }
    const p = a.proyecto;
    const base = {
      id: p.id,
      nombreProyecto: p.nombreProyecto,
    };
    if (
      viewer.rol === UserRole.DIRECCION ||
      viewer.rol === UserRole.SUPERADMIN
    ) {
      return {
        ...base,
        presupuestoVenta: p.presupuestoVenta,
        monedaPresupuesto: p.monedaPresupuesto,
        horasPlaneadasBase: p.horasPlaneadasBase,
      };
    }
    return base;
  }

  private async totalSecondsForActivity(idActividad: string): Promise<number> {
    const rows = await this.tiempos
      .createQueryBuilder('t')
      .select('COALESCE(SUM(t.duracion_segundos), 0)', 's')
      .where('t.id_actividad = :id', { id: idActividad })
      .andWhere('t.fin_at IS NOT NULL')
      .getRawOne<{ s: string }>();
    return parseInt(rows?.s ?? '0', 10);
  }

  private serialize(
    a: Actividad,
    viewer: User,
    horasRegistradas?: number,
    equipoSupervisores?: {
      id: string;
      nombre: string;
      apellido: string;
      rol: UserRole;
    }[],
  ) {
    const equipo = equipoSupervisores ?? [];
    const asign = a.supervisorAsignador;
    let supervisorVista: {
      id: string;
      nombre: string;
      apellido: string;
      rol: UserRole;
    } | null = null;
    let supervisorBVista: {
      id: string;
      nombre: string;
      apellido: string;
      rol: UserRole;
    } | null = null;
    if (asign) {
      supervisorVista = {
        id: asign.id,
        nombre: asign.nombre,
        apellido: asign.apellido,
        rol: asign.rol,
      };
      const otro = equipo.find((s) => s.id !== asign.id);
      supervisorBVista = otro
        ? {
            id: otro.id,
            nombre: otro.nombre,
            apellido: otro.apellido,
            rol: otro.rol,
          }
        : null;
    } else {
      const e0 = equipo[0];
      const e1 = equipo[1];
      supervisorVista = e0
        ? {
            id: e0.id,
            nombre: e0.nombre,
            apellido: e0.apellido,
            rol: e0.rol,
          }
        : null;
      supervisorBVista = e1
        ? {
            id: e1.id,
            nombre: e1.nombre,
            apellido: e1.apellido,
            rol: e1.rol,
          }
        : null;
    }

    const base = {
      id: a.id,
      idEmpresa: a.idEmpresa,
      empresa: a.empresa
        ? {
            id: a.empresa.id,
            razonSocial: a.empresa.razonSocial,
            sectorIndustrial: a.empresa.sectorIndustrial,
            socioResponsable: a.empresa.socioResponsable
              ? {
                  id: a.empresa.socioResponsable.id,
                  nombre: a.empresa.socioResponsable.nombre,
                  apellido: a.empresa.socioResponsable.apellido,
                  rol: a.empresa.socioResponsable.rol,
                }
              : null,
          }
        : undefined,
      idProyecto: a.idProyecto,
      proyecto: this.proyectoPayload(a, viewer),
      titulo: a.titulo,
      descripcion: a.descripcion,
      idResponsable: a.idResponsable,
      responsable: a.responsable
        ? {
            id: a.responsable.id,
            nombre: a.responsable.nombre,
            apellido: a.responsable.apellido,
            rol: a.responsable.rol,
          }
        : undefined,
      idSupervisorAsignador: a.idSupervisorAsignador,
      supervisorAsignador: a.supervisorAsignador
        ? {
            id: a.supervisorAsignador.id,
            nombre: a.supervisorAsignador.nombre,
            apellido: a.supervisorAsignador.apellido,
            rol: a.supervisorAsignador.rol,
          }
        : undefined,
      supervisorVista,
      supervisorBVista,
      autoAsignada: a.autoAsignada,
      duracionEstimadaHoras: a.duracionEstimadaHoras,
      horasCapacitadasEmpresa: a.horasCapacitadasEmpresa,
      horasCapacitadasActividad: a.horasCapacitadasActividad,
      inicioPlaneado: a.inicioPlaneado,
      revisionDesde: a.revisionDesde,
      revisionHasta: a.revisionHasta,
      fechaInicioReal: a.fechaInicioReal,
      estado: a.estado,
      activo: a.activo,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
      horasRegistradas:
        horasRegistradas !== undefined
          ? horasRegistradas
          : undefined,
    };
    const withCost =
      viewer.rol === UserRole.RESPONSABLE
        ? base
        : { ...base, costoEstimado: a.costoEstimado };
    return withCost;
  }

  async findAll(user: User, soloActivas = true) {
    const qb = this.actividades
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.empresa', 'e')
      .leftJoinAndSelect('e.socioResponsable', 'soc')
      .leftJoinAndSelect('a.proyecto', 'p')
      .leftJoinAndSelect('a.responsable', 'r')
      .leftJoinAndSelect('a.supervisorAsignador', 's')
      .orderBy('a.inicio_planeado', 'DESC');

    if (soloActivas) {
      qb.andWhere('a.activo = :act', { act: true });
    }

    if (user.rol === UserRole.RESPONSABLE) {
      qb.andWhere('a.id_responsable = :uid', { uid: user.id });
    } else if (user.rol === UserRole.SUPERVISOR) {
      const ids = await this.team.getResponsableIdsForSupervisor(user.id);
      if (ids.length === 0) {
        qb.andWhere('1 = 0');
      } else {
        qb.andWhere(
          '(a.id_responsable IN (:...ids) OR a.id_supervisor_asignador = :sid)',
          { ids, sid: user.id },
        );
      }
    } else if (
      user.rol !== UserRole.DIRECCION &&
      user.rol !== UserRole.SUPERADMIN
    ) {
      throw new ForbiddenException();
    }

    const rows = await qb.getMany();
    const respIds = [...new Set(rows.map((r) => r.idResponsable))];
    const equipoMap = await this.team.getSupervisorsMapForResponsables(respIds);
    const out = [];
    for (const a of rows) {
      const sec = await this.totalSecondsForActivity(a.id);
      out.push(
        this.serialize(
          a,
          user,
          Math.round((sec / 3600) * 100) / 100,
          equipoMap.get(a.idResponsable) ?? [],
        ),
      );
    }
    return out;
  }

  async findOne(id: string, user: User) {
    const a = await this.actividades.findOne({
      where: { id },
      relations: [
        'empresa',
        'empresa.socioResponsable',
        'proyecto',
        'responsable',
        'supervisorAsignador',
      ],
    });
    if (!a) {
      throw new NotFoundException('Actividad no encontrada');
    }
    await this.assertCanView(user, a);
    const sec = await this.totalSecondsForActivity(id);
    const equipo = await this.team.getSupervisorsForResponsable(a.idResponsable);
    return this.serialize(
      a,
      user,
      Math.round((sec / 3600) * 100) / 100,
      equipo,
    );
  }

  async listOthersInCompany(companyId: string, user: User) {
    if (user.rol !== UserRole.RESPONSABLE) {
      throw new ForbiddenException();
    }
    const rows = await this.actividades.find({
      where: {
        idEmpresa: companyId,
        idResponsable: Not(user.id),
        activo: true,
      },
      relations: ['responsable', 'empresa', 'empresa.socioResponsable'],
      order: { titulo: 'ASC' },
    });
    const respIds = [...new Set(rows.map((r) => r.idResponsable))];
    const equipoMap = await this.team.getSupervisorsMapForResponsables(respIds);
    return rows.map((a) =>
      this.serialize(a, user, undefined, equipoMap.get(a.idResponsable) ?? []),
    );
  }

  async create(dto: CreateActividadDto, user: User) {
    await this.ensureCompany(dto.idEmpresa);
    await this.assertProyectoEnEmpresa(dto.idProyecto, dto.idEmpresa);
    let idResponsable = dto.idResponsable;
    let idSupervisorAsignador: string | null = null;
    let autoAsignada = dto.autoAsignada ?? false;

    if (user.rol === UserRole.RESPONSABLE) {
      idResponsable = user.id;
      autoAsignada = true;
      if (dto.idSupervisorAsignador) {
        await this.team.assertResponsableHasSupervisor(
          user.id,
          dto.idSupervisorAsignador,
        );
        idSupervisorAsignador = dto.idSupervisorAsignador;
      } else {
        idSupervisorAsignador = null;
      }
    } else if (user.rol === UserRole.SUPERVISOR) {
      if (!dto.idResponsable) {
        throw new BadRequestException('Debes indicar el responsable');
      }
      if (dto.idResponsable === user.id) {
        idResponsable = user.id;
        idSupervisorAsignador = null;
      } else {
        await this.team.assertSupervisorHasResponsable(
          user.id,
          dto.idResponsable,
        );
        idResponsable = dto.idResponsable;
        idSupervisorAsignador = user.id;
      }
    } else if (
      user.rol === UserRole.DIRECCION ||
      user.rol === UserRole.SUPERADMIN
    ) {
      if (!dto.idResponsable) {
        throw new BadRequestException('Debes indicar el responsable');
      }
      idResponsable = dto.idResponsable;
      idSupervisorAsignador = null;
    }
    if (!idResponsable) {
      throw new BadRequestException('Responsable requerido');
    }

    const row = this.actividades.create({
      idEmpresa: dto.idEmpresa,
      idProyecto: dto.idProyecto ?? null,
      titulo: dto.titulo,
      descripcion: dto.descripcion ?? null,
      idResponsable,
      idSupervisorAsignador,
      autoAsignada,
      duracionEstimadaHoras: String(dto.duracionEstimadaHoras),
      horasCapacitadasEmpresa: String(dto.horasCapacitadasEmpresa ?? 0),
      horasCapacitadasActividad: String(dto.horasCapacitadasActividad ?? 0),
      inicioPlaneado: dto.inicioPlaneado,
      revisionDesde: dto.revisionDesde ?? null,
      revisionHasta: dto.revisionHasta ?? null,
      fechaInicioReal: null,
      estado: ActivityEstado.PENDIENTE,
      costoEstimado:
        user.rol === UserRole.RESPONSABLE
          ? null
          : dto.costoEstimado != null
            ? String(dto.costoEstimado)
            : null,
      activo: true,
    });
    const saved = await this.actividades.save(row);
    const full = await this.actividades.findOne({
      where: { id: saved.id },
      relations: [
        'empresa',
        'empresa.socioResponsable',
        'proyecto',
        'responsable',
        'supervisorAsignador',
      ],
    });
    if (!full) {
      return saved;
    }
    const equipo = await this.team.getSupervisorsForResponsable(full.idResponsable);
    return this.serialize(full, user, undefined, equipo);
  }

  async update(id: string, dto: UpdateActividadDto, user: User) {
    const a = await this.actividades.findOne({ where: { id } });
    if (!a) {
      throw new NotFoundException('Actividad no encontrada');
    }
    await this.assertCanEdit(user, a);
    if (dto.titulo !== undefined) {
      a.titulo = dto.titulo;
    }
    if (dto.descripcion !== undefined) {
      a.descripcion = dto.descripcion;
    }
    if (dto.duracionEstimadaHoras !== undefined) {
      a.duracionEstimadaHoras = String(dto.duracionEstimadaHoras);
    }
    if (dto.horasCapacitadasEmpresa !== undefined) {
      a.horasCapacitadasEmpresa = String(dto.horasCapacitadasEmpresa);
    }
    if (dto.horasCapacitadasActividad !== undefined) {
      a.horasCapacitadasActividad = String(dto.horasCapacitadasActividad);
    }
    if (dto.inicioPlaneado !== undefined) {
      a.inicioPlaneado = dto.inicioPlaneado;
    }
    if (dto.revisionDesde !== undefined) {
      a.revisionDesde = dto.revisionDesde;
    }
    if (dto.revisionHasta !== undefined) {
      a.revisionHasta = dto.revisionHasta;
    }
    if (dto.estado !== undefined) {
      if (!this.canSetEstado(user, dto.estado)) {
        throw new ForbiddenException('No puedes asignar ese estado');
      }
      a.estado = dto.estado;
    }
    if (
      dto.costoEstimado !== undefined &&
      user.rol !== UserRole.RESPONSABLE
    ) {
      a.costoEstimado = String(dto.costoEstimado);
    }
    await this.actividades.save(a);
    const full = await this.actividades.findOne({
      where: { id },
      relations: [
        'empresa',
        'empresa.socioResponsable',
        'proyecto',
        'responsable',
        'supervisorAsignador',
      ],
    });
    const sec = await this.totalSecondsForActivity(id);
    if (!full) {
      return a;
    }
    const equipo = await this.team.getSupervisorsForResponsable(full.idResponsable);
    return this.serialize(
      full,
      user,
      Math.round((sec / 3600) * 100) / 100,
      equipo,
    );
  }

  canSetEstado(user: User, estado: string): boolean {
    const all = Object.values(ActivityEstado);
    if (!all.includes(estado as ActivityEstado)) {
      return false;
    }
    if (user.rol === UserRole.SUPERADMIN || user.rol === UserRole.DIRECCION) {
      return true;
    }
    if (user.rol === UserRole.RESPONSABLE) {
      return [
        ActivityEstado.EN_PROGRESO,
        ActivityEstado.LISTO_REVISAR_A,
        ActivityEstado.LISTO_REVISAR_B,
        ActivityEstado.PENDIENTE,
      ].includes(estado as ActivityEstado);
    }
    if (user.rol === UserRole.SUPERVISOR) {
      return true;
    }
    return false;
  }

  async cloneToMe(id: string, user: User) {
    if (user.rol !== UserRole.RESPONSABLE) {
      throw new ForbiddenException('Solo responsables pueden clonar a su cuenta');
    }
    const src = await this.actividades.findOne({ where: { id } });
    if (!src || !src.activo) {
      throw new NotFoundException('Actividad no encontrada');
    }
    if (src.idResponsable === user.id) {
      throw new BadRequestException('Ya es tu actividad');
    }
    const row = this.actividades.create({
      idEmpresa: src.idEmpresa,
      idProyecto: src.idProyecto,
      titulo: `${src.titulo} (copia)`,
      descripcion: src.descripcion,
      idResponsable: user.id,
      idSupervisorAsignador: null,
      autoAsignada: true,
      duracionEstimadaHoras: src.duracionEstimadaHoras,
      horasCapacitadasEmpresa: src.horasCapacitadasEmpresa,
      horasCapacitadasActividad: src.horasCapacitadasActividad,
      inicioPlaneado: src.inicioPlaneado,
      revisionDesde: src.revisionDesde,
      revisionHasta: src.revisionHasta,
      fechaInicioReal: null,
      estado: ActivityEstado.PENDIENTE,
      costoEstimado: null,
      activo: true,
    });
    const saved = await this.actividades.save(row);
    const full = await this.actividades.findOne({
      where: { id: saved.id },
      relations: [
        'empresa',
        'empresa.socioResponsable',
        'responsable',
        'supervisorAsignador',
      ],
    });
    if (!full) {
      return saved;
    }
    const equipo = await this.team.getSupervisorsForResponsable(full.idResponsable);
    return this.serialize(full, user, undefined, equipo);
  }

  async remove(id: string, user: User, hard: boolean) {
    const a = await this.actividades.findOne({ where: { id } });
    if (!a) {
      throw new NotFoundException('Actividad no encontrada');
    }
    if (hard) {
      if (user.rol !== UserRole.SUPERADMIN) {
        throw new ForbiddenException(
          'Solo la cuenta de administración global puede eliminar definitivamente.',
        );
      }
      await this.tiempos.delete({ idActividad: id });
      await this.actividades.delete(id);
      return { deleted: true, mode: 'hard' };
    }
    await this.assertCanEdit(user, a);
    a.activo = false;
    a.estado = ActivityEstado.DADA_BAJA;
    await this.actividades.save(a);
    return { deleted: true, mode: 'baja' };
  }

  async startTimer(activityId: string, user: User) {
    if (user.rol !== UserRole.RESPONSABLE) {
      throw new ForbiddenException('Solo el responsable puede registrar tiempo');
    }
    const a = await this.actividades.findOne({ where: { id: activityId } });
    if (!a?.activo) {
      throw new NotFoundException('Actividad no encontrada');
    }
    if (a.idResponsable !== user.id) {
      throw new ForbiddenException('Solo el responsable puede registrar tiempo');
    }
    const open = await this.tiempos.findOne({
      where: {
        idActividad: activityId,
        idUsuario: user.id,
        finAt: IsNull(),
      },
    });
    if (open) {
      throw new ConflictException('Ya hay un temporizador activo en esta actividad');
    }
    const entry = this.tiempos.create({
      idActividad: activityId,
      idUsuario: user.id,
      inicioAt: new Date(),
      finAt: null,
      duracionSegundos: null,
    });
    await this.tiempos.save(entry);
    if (!a.fechaInicioReal) {
      a.fechaInicioReal = new Date();
      if (a.estado === ActivityEstado.PENDIENTE) {
        a.estado = ActivityEstado.EN_PROGRESO;
      }
      await this.actividades.save(a);
    }
    return entry;
  }

  async stopTimer(activityId: string, user: User) {
    if (user.rol !== UserRole.RESPONSABLE) {
      throw new ForbiddenException('Solo el responsable puede registrar tiempo');
    }
    const open = await this.tiempos.findOne({
      where: {
        idActividad: activityId,
        idUsuario: user.id,
        finAt: IsNull(),
      },
    });
    if (!open) {
      throw new NotFoundException('No hay temporizador activo');
    }
    const fin = new Date();
    const sec = Math.floor((fin.getTime() - open.inicioAt.getTime()) / 1000);
    open.finAt = fin;
    open.duracionSegundos = sec;
    await this.tiempos.save(open);
    return open;
  }

  async addManualTime(
    activityId: string,
    dto: CreateManualTimeDto,
    user: User,
  ) {
    if (user.rol !== UserRole.RESPONSABLE) {
      throw new ForbiddenException('Solo el responsable puede registrar tiempo');
    }
    const a = await this.actividades.findOne({ where: { id: activityId } });
    if (!a?.activo) {
      throw new NotFoundException('Actividad no encontrada');
    }
    if (a.idResponsable !== user.id) {
      throw new ForbiddenException('Solo el responsable puede registrar tiempo');
    }
    const seg = Math.round(dto.horas * 3600);
    if (seg < 1) {
      throw new BadRequestException('Indica una duración válida');
    }
    const inicio = new Date(`${dto.fecha}T12:00:00.000Z`);
    const fin = new Date(inicio.getTime() + seg * 1000);
    const entry = this.tiempos.create({
      idActividad: activityId,
      idUsuario: user.id,
      inicioAt: inicio,
      finAt: fin,
      duracionSegundos: seg,
    });
    await this.tiempos.save(entry);
    if (!a.fechaInicioReal) {
      a.fechaInicioReal = inicio;
      if (a.estado === ActivityEstado.PENDIENTE) {
        a.estado = ActivityEstado.EN_PROGRESO;
      }
      await this.actividades.save(a);
    }
    return {
      id: entry.id,
      duracionSegundos: seg,
      horas: Math.round((seg / 3600) * 100) / 100,
    };
  }

  async listTimeEntries(activityId: string, user: User) {
    const a = await this.actividades.findOne({ where: { id: activityId } });
    if (!a) {
      throw new NotFoundException('Actividad no encontrada');
    }
    await this.assertCanView(user, a);
    const rows = await this.tiempos.find({
      where: { idActividad: activityId },
      order: { inicioAt: 'DESC' },
    });
    return rows.map((t) => ({
      id: t.id,
      inicioAt: t.inicioAt,
      finAt: t.finAt,
      duracionSegundos: t.duracionSegundos,
      horas:
        t.duracionSegundos != null
          ? Math.round((t.duracionSegundos / 3600) * 100) / 100
          : null,
    }));
  }

  async listTimers(activityId: string, user: User) {
    const a = await this.actividades.findOne({ where: { id: activityId } });
    if (!a) {
      throw new NotFoundException();
    }
    await this.assertCanView(user, a);
    return this.tiempos.find({
      where: { idActividad: activityId },
      order: { inicioAt: 'DESC' },
    });
  }

  async statsResponsable(user: User) {
    if (user.rol !== UserRole.RESPONSABLE) {
      throw new ForbiddenException();
    }
    const acts = await this.actividades.find({
      where: { idResponsable: user.id, activo: true },
    });
    const progress = [];
    for (const a of acts) {
      const sec = await this.totalSecondsForActivity(a.id);
      const h = sec / 3600;
      const est = parseFloat(a.duracionEstimadaHoras) || 0;
      progress.push({
        id: a.id,
        titulo: a.titulo,
        horasRegistradas: Math.round(h * 100) / 100,
        horasEstimadas: est,
        pct: est > 0 ? Math.min(100, Math.round((h / est) * 100)) : 0,
        estado: a.estado,
      });
    }
    return { actividades: progress };
  }

  async statsSupervisor(user: User) {
    if (user.rol !== UserRole.SUPERVISOR) {
      throw new ForbiddenException();
    }
    const ids = await this.team.getResponsableIdsForSupervisor(user.id);
    if (ids.length === 0) {
      return { porEmpresa: [], porResponsable: [] };
    }
    const acts = await this.actividades.find({
      where: { idResponsable: In(ids), activo: true },
    });
    const byEmp: Record<string, { empresaId: string; horas: number; nombre: string }> =
      {};
    for (const a of acts) {
      const sec = await this.totalSecondsForActivity(a.id);
      const h = sec / 3600;
      const key = a.idEmpresa;
      if (!byEmp[key]) {
        const e = await this.empresas.findOne({ where: { id: key } });
        byEmp[key] = {
          empresaId: key,
          nombre: e?.razonSocial ?? key,
          horas: 0,
        };
      }
      byEmp[key].horas += h;
    }
    return {
      porEmpresa: Object.values(byEmp).map((x) => ({
        ...x,
        horas: Math.round(x.horas * 100) / 100,
      })),
    };
  }

  async statsDireccion(user: User) {
    if (
      user.rol !== UserRole.DIRECCION &&
      user.rol !== UserRole.SUPERADMIN
    ) {
      throw new ForbiddenException();
    }
    const acts = await this.actividades.find({
      where: { activo: true },
      relations: ['responsable'],
    });
    const rows = [];
    for (const a of acts) {
      const sec = await this.totalSecondsForActivity(a.id);
      const h = sec / 3600;
      const costo = parseFloat(a.costoEstimado ?? '0') || 0;
      rows.push({
        id: a.id,
        titulo: a.titulo,
        responsable: a.responsable
          ? `${a.responsable.nombre} ${a.responsable.apellido}`
          : '',
        horasRegistradas: Math.round(h * 100) / 100,
        costoEstimado: costo,
        diferenciaCosto: costo
          ? Math.round((costo - h * 50) * 100) / 100
          : null,
      });
    }
    return { actividades: rows };
  }

  private async ensureCompany(id: string) {
    const c = await this.empresas.findOne({ where: { id } });
    if (!c) {
      throw new NotFoundException('Empresa no encontrada');
    }
  }

  private async assertCanView(user: User, a: Actividad) {
    if (user.rol === UserRole.SUPERADMIN || user.rol === UserRole.DIRECCION) {
      return;
    }
    if (user.rol === UserRole.RESPONSABLE && a.idResponsable === user.id) {
      return;
    }
    if (user.rol === UserRole.SUPERVISOR) {
      const ids = await this.team.getResponsableIdsForSupervisor(user.id);
      if (ids.includes(a.idResponsable) || a.idSupervisorAsignador === user.id) {
        return;
      }
    }
    throw new ForbiddenException();
  }

  private async assertCanEdit(user: User, a: Actividad) {
    await this.assertCanView(user, a);
    if (user.rol === UserRole.RESPONSABLE && a.idResponsable !== user.id) {
      throw new ForbiddenException();
    }
  }
}
