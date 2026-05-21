import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository, SelectQueryBuilder } from 'typeorm';
import { Project } from '../projects/entities/project.entity';
import { ActivityEstado } from '../../common/enums/activity-estado.enum';
import {
  ActivityPrioridad,
  ACTIVITY_PRIORIDAD_VALUES,
} from '../../common/enums/activity-prioridad.enum';
import { UserRole } from '../../common/enums/user-role.enum';
import { User } from '../auth/entities/user.entity';
import { Company } from '../crm/entities/company.entity';
import { TeamService } from '../team/team.service';
import { Actividad } from './entities/actividad.entity';
import { TimeEntry } from './entities/time-entry.entity';
import { ApprovalRequest } from '../operations/entities/approval-request.entity';
import { UserNotification } from '../operations/entities/user-notification.entity';
import { CreateActividadDto } from './dto/create-actividad.dto';
import { CreateManualTimeDto } from './dto/create-manual-time.dto';
import { UpdateActividadDto } from './dto/update-actividad.dto';
import { ActivitiesQueryDto } from './dto/activities-query.dto';
import { ActivityEstadoCatalogService } from './activity-estado-catalog.service';
import { KnowledgeService } from '../knowledge/knowledge.service';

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
    @InjectRepository(User)
    private readonly usuarios: Repository<User>,
    @InjectRepository(ApprovalRequest)
    private readonly approvals: Repository<ApprovalRequest>,
    @InjectRepository(UserNotification)
    private readonly notifications: Repository<UserNotification>,
    private readonly team: TeamService,
    private readonly estadoCatalog: ActivityEstadoCatalogService,
    private readonly knowledge: KnowledgeService,
  ) {}

  private async notifyRoles(
    roles: Array<UserRole>,
    payload: {
      titulo: string;
      cuerpo: string;
      severidad?: 'info' | 'warn' | 'critical';
      categoria?: string;
      idActividad?: string | null;
      idProyecto?: string | null;
    },
    exceptUserId?: string,
  ) {
    const targets = await this.usuarios.find({
      where: { rol: In(roles), activo: true },
      select: ['id'],
    });
    const rows = targets
      .map((u) => u.id)
      .filter((id) => !exceptUserId || id !== exceptUserId)
      .map((idUsuario) =>
        this.notifications.create({
          idUsuario,
          titulo: payload.titulo,
          cuerpo: payload.cuerpo,
          severidad: payload.severidad ?? 'info',
          categoria: payload.categoria ?? 'sistema',
          idActividad: payload.idActividad ?? null,
          idProyecto: payload.idProyecto ?? null,
          readAt: null,
        }),
      );
    if (rows.length) {
      await this.notifications.save(rows);
    }
  }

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
      fechaInicio: p.fechaInicio,
      fechaFinPlan: p.fechaFinPlan,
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

  private effectiveResponsablesIds(a: Actividad): string[] {
    if (a.responsablesIds && a.responsablesIds.length > 0) {
      return [...a.responsablesIds];
    }
    return [a.idResponsable];
  }

  private effectiveSupervisoresIds(a: Actividad): string[] {
    if (a.supervisoresIds && a.supervisoresIds.length > 0) {
      return [...a.supervisoresIds];
    }
    if (a.idSupervisorAsignador) {
      return [a.idSupervisorAsignador];
    }
    return [];
  }

  private userIsCoResponsable(a: Actividad, userId: string): boolean {
    return this.effectiveResponsablesIds(a).includes(userId);
  }

  private userToActividadPersona(u: User) {
    return {
      id: u.id,
      nombre: u.nombre,
      apellido: u.apellido,
      rol: u.rol,
      tarifaHonorariosHora: u.tarifaHonorariosHora ?? null,
    };
  }

  private async loadUsersMap(ids: string[]): Promise<Map<string, User>> {
    const uniq = [...new Set(ids.filter(Boolean))];
    if (uniq.length === 0) {
      return new Map();
    }
    const rows = await this.usuarios.findBy({ id: In(uniq) });
    return new Map(rows.map((u) => [u.id, u]));
  }

  private collectUserIdsForRows(rows: Actividad[]): string[] {
    const out: string[] = [];
    for (const a of rows) {
      out.push(...this.effectiveResponsablesIds(a));
      out.push(...this.effectiveSupervisoresIds(a));
    }
    return out;
  }

  /**
   * Suma segundos registrados en esta actividad y en todas sus subactividades (?rbol).
   */
  private async totalSecondsForActivity(idActividad: string): Promise<number> {
    const rows = await this.actividades.manager.query(
      `
      WITH RECURSIVE subtree AS (
        SELECT id FROM actividades WHERE id = $1
        UNION ALL
        SELECT a.id FROM actividades a
        INNER JOIN subtree st ON a.id_actividad_padre = st.id
      )
      SELECT COALESCE(SUM(t.duracion_segundos), 0)::bigint AS s
      FROM registro_tiempo_actividad t
      WHERE t.fin_at IS NOT NULL
        AND t.id_actividad IN (SELECT id FROM subtree)
      `,
      [idActividad],
    );
    const v = rows?.[0]?.s;
    return typeof v === 'string' ? parseInt(v, 10) : Number(v ?? 0);
  }

  private normalizeRequiredText(value: string | null | undefined, label: string): string {
    const text = value?.trim() ?? '';
    if (!text) {
      throw new BadRequestException(`${label} es obligatoria`);
    }
    return text;
  }

  /**
   * Alias legado del Excel: en subactividades, "Liberado" debe persistirse
   * como el estado de sistema `COMPLETADA`.
   */
  private normalizeIncomingEstado(
    estado: string | undefined,
    isSubactivity: boolean,
  ): string | undefined {
    if (estado === undefined) {
      return undefined;
    }
    const text = estado.trim();
    if (!text) {
      return text;
    }
    if (isSubactivity && text.replace(/\s+/g, ' ').toUpperCase() === 'LIBERADO') {
      return ActivityEstado.COMPLETADA;
    }
    return text;
  }

  private canAssignAsResponsable(
    target: User,
    supervisorIds: string[],
    activity: Actividad,
  ): boolean {
    if (target.rol === UserRole.RESPONSABLE) {
      return true;
    }
    if (target.rol === UserRole.SUPERVISOR) {
      if (supervisorIds.includes(target.id)) {
        return true;
      }
      const wasSupervisorOnActivity =
        activity.idSupervisorAsignador === target.id ||
        (activity.supervisoresIds?.includes(target.id) ?? false);
      if (wasSupervisorOnActivity) {
        return true;
      }
    }
    return false;
  }

  private async assertActivityAllowsTimeEntry(a: Actividad, fecha: string) {
    if (a.estado === ActivityEstado.COMPLETADA || a.estado === ActivityEstado.DADA_BAJA) {
      throw new BadRequestException(
        'No puedes registrar horas en actividades completadas o dadas de baja',
      );
    }
    if (a.idProyecto) {
      const p = await this.proyectos.findOne({ where: { id: a.idProyecto } });
      if (!p) {
        throw new BadRequestException('La actividad apunta a un proyecto inexistente');
      }
      if (fecha < p.fechaInicio || fecha > p.fechaFinPlan) {
        throw new BadRequestException(
          'La fecha del registro est? fuera del rango del proyecto',
        );
      }
    }
  }

  private resolveTarifaHoraSnapshot(user: User): number {
    const tarifa = parseFloat(user.tarifaHonorariosHora ?? '');
    if (!Number.isFinite(tarifa) || tarifa <= 0) {
      throw new BadRequestException(
        'No existe costo por hora vigente para tu usuario. Contacta a Direcci?n.',
      );
    }
    return tarifa;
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
    userById?: Map<string, User>,
  ) {
    const equipo = equipoSupervisores ?? [];
    const rIds = this.effectiveResponsablesIds(a);
    const sIds = this.effectiveSupervisoresIds(a);

    const mapGet = (id: string): User | null => {
      if (a.responsable?.id === id) {
        return a.responsable;
      }
      if (a.supervisorAsignador?.id === id) {
        return a.supervisorAsignador;
      }
      return userById?.get(id) ?? null;
    };

    const responsables = rIds
      .map((id) => {
        const u = mapGet(id);
        if (!u || u.rol !== UserRole.RESPONSABLE) {
          return null;
        }
        return this.userToActividadPersona(u);
      })
      .filter(Boolean) as ReturnType<ActivitiesService['userToActividadPersona']>[];

    const responsablePrincipal =
      responsables.find((r) => r.id === a.idResponsable) ?? responsables[0] ?? null;

    const supervisores = sIds
      .map((id) => {
        const u = mapGet(id);
        return u ? this.userToActividadPersona(u) : null;
      })
      .filter(Boolean) as ReturnType<ActivitiesService['userToActividadPersona']>[];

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

    if (supervisores.length > 0) {
      supervisorVista = supervisores[0];
      supervisorBVista = supervisores[1] ?? null;
    } else {
      const asign = a.supervisorAsignador;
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
      idActividadBaseProyecto: a.idActividadBaseProyecto,
      idActividadPadre: a.idActividadPadre,
      proyecto: this.proyectoPayload(a, viewer),
      titulo: a.titulo,
      descripcion: a.descripcion,
      idResponsable: a.idResponsable,
      responsablesIds: rIds,
      supervisoresIds: sIds,
      responsables,
      supervisores,
      responsable: responsablePrincipal,
      idSupervisorAsignador: a.idSupervisorAsignador,
      supervisorAsignador: a.supervisorAsignador
        ? this.userToActividadPersona(a.supervisorAsignador)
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
      prioridad: a.prioridad,
      area: a.area,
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
        : {
            ...base,
            costoEstimado: a.costoEstimado,
            presupuestoDisponibleManual: a.presupuestoDisponibleManual,
          };
    return withCost;
  }

  private async withKnowledgeWarnings<T extends Record<string, unknown>>(
    serialized: T,
    activityId: string,
    viewer: User,
  ) {
    const context = await this.knowledge.getActivityKnowledgeContext(
      activityId,
      viewer,
    );
    return {
      ...serialized,
      knowledgeWarnings: context.warnings,
    };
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
      qb.andWhere(
        '(a.id_responsable = :uid OR (a.responsables_ids IS NOT NULL AND :uid = ANY(a.responsables_ids)))',
        { uid: user.id },
      );
    } else if (user.rol === UserRole.SUPERVISOR) {
      const ids = await this.team.getResponsableIdsForSupervisor(user.id);
      if (ids.length > 0) {
        qb.andWhere(
          '(a.id_responsable IN (:...ids) OR a.id_supervisor_asignador = :sid OR (a.supervisores_ids IS NOT NULL AND :sid = ANY(a.supervisores_ids)))',
          { ids, sid: user.id },
        );
      } else {
        qb.andWhere(
          '(a.id_supervisor_asignador = :sid OR (a.supervisores_ids IS NOT NULL AND :sid = ANY(a.supervisores_ids)))',
          { sid: user.id },
        );
      }
    } else if (
      user.rol !== UserRole.DIRECCION &&
      user.rol !== UserRole.SUPERADMIN
    ) {
      throw new ForbiddenException();
    }

    const rows = await qb.getMany();
    const userMap = await this.loadUsersMap(this.collectUserIdsForRows(rows));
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
          userMap,
        ),
      );
    }
    return out;
  }

  /**
   * Listado paginado con filtros y orden (usado por REST y WebSocket).
   * Lotes de hasta 100 filas por consulta (por defecto 50).
   */
  async findQuery(user: User, dto: ActivitiesQueryDto) {
    const limit = Math.min(Math.max(dto.limit ?? 50, 1), 100);
    const offset = dto.offset ?? 0;
    const sort = dto.sort ?? 'vencimiento';
    const ord = (dto.order ?? 'asc').toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

    const qb = this.actividades
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.empresa', 'e')
      .leftJoinAndSelect('e.socioResponsable', 'soc')
      .leftJoinAndSelect('a.proyecto', 'p')
      .leftJoinAndSelect('a.responsable', 'r')
      .leftJoinAndSelect('a.supervisorAsignador', 's')
      .where('a.activo = :act', { act: true });

    await this.applyActivityVisibility(qb, user);

    if (dto.q?.trim()) {
      const q = `%${dto.q.trim()}%`;
      qb.andWhere(
        '(LOWER(a.titulo) LIKE LOWER(:q) OR LOWER(e.razon_social) LIKE LOWER(:q))',
        { q },
      );
    }
    if (dto.idEmpresa) {
      qb.andWhere('a.id_empresa = :idEmp', { idEmp: dto.idEmpresa });
    }
    if (dto.idProyecto) {
      qb.andWhere('a.id_proyecto = :idProj', { idProj: dto.idProyecto });
    }
    if (dto.idActividadBaseProyecto) {
      qb.andWhere('a.id_actividad_base_proyecto = :idBase', {
        idBase: dto.idActividadBaseProyecto,
      });
    }
    if (dto.estado) {
      qb.andWhere('a.estado = :est', { est: dto.estado });
    }
    if (dto.urgencia === 'atrasadas') {
      qb.andWhere(
        `a.estado NOT IN ('COMPLETADA','DADA_BAJA') AND COALESCE(a.revision_hasta, a.revision_desde) IS NOT NULL AND COALESCE(a.revision_hasta, a.revision_desde)::date < CURRENT_DATE`,
      );
    }
    if (dto.urgencia === 'criticas') {
      qb.andWhere(
        `a.estado NOT IN ('COMPLETADA','DADA_BAJA') AND COALESCE(a.revision_hasta, a.revision_desde) IS NOT NULL AND (COALESCE(a.revision_hasta, a.revision_desde)::date - CURRENT_DATE) >= 0 AND (COALESCE(a.revision_hasta, a.revision_desde)::date - CURRENT_DATE) <= 3`,
      );
    }
    if (dto.vence14) {
      qb.andWhere(
        `a.revision_hasta IS NOT NULL AND a.revision_hasta::date <= (CURRENT_DATE + interval '14 day')::date`,
      );
    }

    const total = await qb.clone().getCount();

    const pendientes = await qb
      .clone()
      .andWhere("a.estado IN ('PENDIENTE','EN_PROGRESO')")
      .getCount();

    const atrasadas = await qb
      .clone()
      .andWhere(
        `a.estado NOT IN ('COMPLETADA','DADA_BAJA') AND COALESCE(a.revision_hasta, a.revision_desde) IS NOT NULL AND COALESCE(a.revision_hasta, a.revision_desde)::date < CURRENT_DATE`,
      )
      .getCount();

    const activasCount = await qb
      .clone()
      .andWhere("a.estado NOT IN ('COMPLETADA','DADA_BAJA')")
      .getCount();

    let hPlan = 0;
    let hReg = 0;
    try {
      const idRows = await qb
        .clone()
        .select('a.id')
        .distinct(true)
        .getRawMany();
      const ids = [
        ...new Set(
          idRows
            .map((row) => {
              const r = row as Record<string, string>;
              return r.a_id ?? r.id;
            })
            .filter((x): x is string => typeof x === 'string' && x.length > 0),
        ),
      ];
      if (ids.length) {
        const hp = await this.actividades
          .createQueryBuilder('a')
          .select('COALESCE(SUM(CAST(a.duracion_estimada_horas AS DECIMAL)),0)', 's')
          .where('a.id IN (:...ids)', { ids })
          .getRawOne<{ s: string }>();
        hPlan = parseFloat(hp?.s ?? '0');

        const hrRows = await this.actividades.manager.query(
          `
          WITH RECURSIVE expand AS (
            SELECT x.id FROM unnest($1::uuid[]) AS x(id)
            UNION
            SELECT a.id FROM actividades a
            INNER JOIN expand e ON a.id_actividad_padre = e.id
          )
          SELECT (COALESCE(SUM(t.duracion_segundos), 0)::float / 3600.0) AS s
          FROM registro_tiempo_actividad t
          WHERE t.fin_at IS NOT NULL
            AND t.id_actividad IN (SELECT DISTINCT id FROM expand)
          `,
          [ids],
        );
        hReg = parseFloat(String(hrRows?.[0]?.s ?? '0'));
      }
    } catch {
      hPlan = 0;
      hReg = 0;
    }

    this.applyActivitySort(qb, sort, ord, user);

    const rows = await qb.skip(offset).take(limit).getMany();

    const userMap = await this.loadUsersMap(this.collectUserIdsForRows(rows));
    const respIds = [...new Set(rows.map((r) => r.idResponsable))];
    const equipoMap = await this.team.getSupervisorsMapForResponsables(respIds);
    const items: unknown[] = [];
    for (const a of rows) {
      const sec = await this.totalSecondsForActivity(a.id);
      items.push(
        this.serialize(
          a,
          user,
          Math.round((sec / 3600) * 100) / 100,
          equipoMap.get(a.idResponsable) ?? [],
          userMap,
        ),
      );
    }

    return {
      items,
      total,
      stats: {
        total,
        pendientes,
        atrasadas,
        activasCount,
        hReg,
        hPlan,
        dispApprox: 0,
      },
      syncedAt: new Date().toISOString(),
    };
  }

  private async applyActivityVisibility(
    qb: SelectQueryBuilder<Actividad>,
    user: User,
  ) {
    if (user.rol === UserRole.RESPONSABLE) {
      qb.andWhere(
        '(a.id_responsable = :uid OR (a.responsables_ids IS NOT NULL AND :uid = ANY(a.responsables_ids)))',
        { uid: user.id },
      );
    } else if (user.rol === UserRole.SUPERVISOR) {
      const ids = await this.team.getResponsableIdsForSupervisor(user.id);
      if (ids.length > 0) {
        qb.andWhere(
          '(a.id_responsable IN (:...ids) OR a.id_supervisor_asignador = :sid OR (a.supervisores_ids IS NOT NULL AND :sid = ANY(a.supervisores_ids)))',
          { ids, sid: user.id },
        );
      } else {
        qb.andWhere(
          '(a.id_supervisor_asignador = :sid OR (a.supervisores_ids IS NOT NULL AND :sid = ANY(a.supervisores_ids)))',
          { sid: user.id },
        );
      }
    } else if (
      user.rol !== UserRole.DIRECCION &&
      user.rol !== UserRole.SUPERADMIN
    ) {
      throw new ForbiddenException();
    }
  }

  /**
   * TypeORM interpreta `addOrderBy` con strings que contienen "." como
   * alias.columna; expresiones como COALESCE(a.x, a.y) rompen el parser.
   * Las expresiones van en addSelect con alias y se ordena por ese alias.
   */
  private applyActivitySort(
    qb: SelectQueryBuilder<Actividad>,
    sort: string,
    ord: 'ASC' | 'DESC',
    _user: User,
  ) {
    switch (sort) {
      case 'inicio':
        qb.addOrderBy('a.inicioPlaneado', ord);
        break;
      case 'estado':
        qb.addOrderBy('a.estado', ord);
        break;
      case 'cliente':
        qb.addOrderBy('e.razonSocial', ord, 'NULLS LAST');
        break;
      case 'proyecto':
        qb.addOrderBy('p.nombreProyecto', ord, 'NULLS LAST');
        qb.addOrderBy('a.titulo', 'ASC');
        break;
      case 'plan':
        qb.addSelect(
          'CAST(a.duracion_estimada_horas AS DECIMAL)',
          'act_ord_plan',
        );
        qb.addOrderBy('act_ord_plan', ord);
        break;
      case 'prioridad':
        qb.addSelect(
          `(CASE WHEN a.estado IN ('COMPLETADA','DADA_BAJA') THEN 999 ELSE (COALESCE(a.revision_hasta, a.revision_desde)::date - CURRENT_DATE) END)`,
          'act_ord_prio',
        );
        qb.addOrderBy('act_ord_prio', ord);
        qb.addOrderBy('a.titulo', 'ASC');
        break;
      case 'horas_reg':
        qb.addSelect(
          `(SELECT COALESCE(SUM(t.duracion_segundos),0)/3600.0
            FROM registro_tiempo_actividad t
            WHERE t.fin_at IS NOT NULL
              AND t.id_actividad IN (
                WITH RECURSIVE subtree AS (
                  SELECT a2.id FROM actividades a2 WHERE a2.id = a.id
                  UNION ALL
                  SELECT c.id FROM actividades c
                  INNER JOIN subtree st ON c.id_actividad_padre = st.id
                )
                SELECT id FROM subtree
              ))`,
          'act_ord_hreg',
        );
        qb.addOrderBy('act_ord_hreg', ord);
        break;
      case 'eco_disp':
        qb.addSelect(
          'COALESCE(CAST(a.costo_estimado AS DECIMAL), 0)',
          'act_ord_eco',
        );
        qb.addOrderBy('act_ord_eco', ord);
        break;
      case 'vencimiento':
      default:
        qb.addSelect(
          'COALESCE(a.revision_hasta, a.revision_desde)',
          'act_ord_venc',
        );
        qb.addOrderBy('act_ord_venc', ord, 'NULLS LAST');
        qb.addOrderBy('a.titulo', 'ASC');
        break;
    }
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
    const userMap = await this.loadUsersMap(this.collectUserIdsForRows([a]));
    return this.serialize(
      a,
      user,
      Math.round((sec / 3600) * 100) / 100,
      equipo,
      userMap,
    );
  }

  async listOthersInCompany(companyId: string, user: User) {
    if (user.rol !== UserRole.RESPONSABLE) {
      throw new ForbiddenException();
    }
    const rows = await this.actividades
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.responsable', 'r')
      .leftJoinAndSelect('a.empresa', 'e')
      .leftJoinAndSelect('e.socioResponsable', 'soc')
      .where('a.id_empresa = :cid', { cid: companyId })
      .andWhere('a.activo = true')
      .andWhere(
        '(a.id_responsable != :uid AND (a.responsables_ids IS NULL OR NOT (:uid = ANY(a.responsables_ids))))',
        { uid: user.id },
      )
      .orderBy('a.titulo', 'ASC')
      .getMany();
    const userMap = await this.loadUsersMap(this.collectUserIdsForRows(rows));
    const respIds = [...new Set(rows.map((r) => r.idResponsable))];
    const equipoMap = await this.team.getSupervisorsMapForResponsables(respIds);
    return rows.map((a) =>
      this.serialize(
        a,
        user,
        undefined,
        equipoMap.get(a.idResponsable) ?? [],
        userMap,
      ),
    );
  }

  async create(dto: CreateActividadDto, user: User) {
    await this.ensureCompany(dto.idEmpresa);
    await this.assertProyectoEnEmpresa(dto.idProyecto, dto.idEmpresa);
    if (dto.idActividadPadre) {
      const parent = await this.actividades.findOne({
        where: { id: dto.idActividadPadre, activo: true },
      });
      if (!parent) {
        throw new BadRequestException('La actividad padre indicada no existe o est? inactiva');
      }
      if (parent.idActividadPadre) {
        throw new BadRequestException('No se permite anidar subactividades en m?s de un nivel');
      }
      if (parent.idEmpresa !== dto.idEmpresa) {
        throw new BadRequestException('La actividad padre no pertenece a la empresa indicada');
      }
      if ((dto.idProyecto ?? null) !== (parent.idProyecto ?? null)) {
        throw new BadRequestException('La actividad padre pertenece a otro proyecto');
      }
      if ((dto.idActividadBaseProyecto ?? null) !== (parent.idActividadBaseProyecto ?? null)) {
        throw new BadRequestException(
          'La subactividad debe conservar la misma actividad base de su padre',
        );
      }
    }
    this.assertPrioridadSoloSubactividad(
      dto.prioridad,
      Boolean(dto.idActividadPadre),
    );
    const prioridadSub = dto.idActividadPadre
      ? this.resolvePrioridad(dto.prioridad)
      : null;
    let idResponsable = dto.idResponsable;
    let idSupervisorAsignador: string | null = null;
    let autoAsignada = dto.autoAsignada ?? false;

    if (user.rol === UserRole.RESPONSABLE) {
      idResponsable = user.id;
      autoAsignada = true;
      if (dto.idSupervisorAsignador) {
        await this.team.assertAssignableAsSupervisor(
          user.id,
          dto.idSupervisorAsignador,
          user,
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
      idActividadBaseProyecto: dto.idActividadBaseProyecto ?? null,
      idActividadPadre: dto.idActividadPadre ?? null,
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
      prioridad: prioridadSub,
      costoEstimado:
        user.rol === UserRole.RESPONSABLE
          ? null
          : dto.costoEstimado != null
            ? String(dto.costoEstimado)
            : null,
      presupuestoDisponibleManual: null,
      activo: true,
      area: null,
      responsablesIds: [idResponsable],
      supervisoresIds: idSupervisorAsignador ? [idSupervisorAsignador] : [],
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
    const userMap = await this.loadUsersMap(this.collectUserIdsForRows([full]));
    const serialized = this.serialize(full, user, undefined, equipo, userMap);
    return this.withKnowledgeWarnings(serialized, full.id, user);
  }

  async update(id: string, dto: UpdateActividadDto, user: User) {
    const a = await this.actividades.findOne({ where: { id } });
    if (!a) {
      throw new NotFoundException('Actividad no encontrada');
    }
    await this.assertCanEdit(user, a);
    if (
      user.rol === UserRole.RESPONSABLE &&
      !a.idActividadPadre
    ) {
      throw new ForbiddenException(
        'Solo supervisi?n o direcci?n pueden editar la actividad principal; puedes editar subactividades donde participas.',
      );
    }
    const requestedDateChange =
      dto.inicioPlaneado !== undefined ||
      dto.revisionDesde !== undefined ||
      dto.revisionHasta !== undefined;
    if (
      requestedDateChange &&
      user.rol !== UserRole.SUPERVISOR &&
      user.rol !== UserRole.DIRECCION
    ) {
      throw new ForbiddenException(
        'Solo supervisi?n o direcci?n pueden modificar fechas de hitos.',
      );
    }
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
    const needSupervisorApproval =
      user.rol === UserRole.RESPONSABLE &&
      (dto.estado !== undefined ||
        dto.inicioPlaneado !== undefined ||
        dto.revisionDesde !== undefined ||
        dto.revisionHasta !== undefined);
    const needDirectionApproval =
      (user.rol === UserRole.RESPONSABLE || user.rol === UserRole.SUPERVISOR) &&
      (dto.costoEstimado !== undefined ||
        dto.presupuestoDisponibleManual !== undefined);
    const requestedEstado = this.normalizeIncomingEstado(
      dto.estado,
      Boolean(a.idActividadPadre),
    );

    if (
      needSupervisorApproval &&
      requestedEstado !== undefined &&
      !(await this.isEstadoCodigoKnown(requestedEstado))
    ) {
      throw new BadRequestException(
        `Estado desconocido o no registrado en cat?logo: ${requestedEstado}`,
      );
    }

    if (!needSupervisorApproval) {
      if (dto.inicioPlaneado !== undefined) {
        a.inicioPlaneado = dto.inicioPlaneado;
      }
      if (dto.revisionDesde !== undefined) {
        a.revisionDesde = dto.revisionDesde;
      }
      if (dto.revisionHasta !== undefined) {
        a.revisionHasta = dto.revisionHasta;
      }
      if (requestedEstado !== undefined) {
        if (!(await this.canSetEstado(user, requestedEstado))) {
          throw new ForbiddenException('No puedes asignar ese estado');
        }
        a.estado = requestedEstado;
      }
    }
    if (dto.area !== undefined) {
      const t = dto.area?.trim();
      a.area = t ? t : null;
    }
    if (dto.prioridad !== undefined) {
      this.assertPrioridadSoloSubactividad(
        dto.prioridad,
        Boolean(a.idActividadPadre),
      );
      a.prioridad = this.resolvePrioridad(dto.prioridad);
    }
    if (
      dto.costoEstimado !== undefined &&
      user.rol !== UserRole.RESPONSABLE &&
      !needDirectionApproval
    ) {
      a.costoEstimado = String(dto.costoEstimado);
    }
    if (
      dto.presupuestoDisponibleManual !== undefined &&
      user.rol !== UserRole.RESPONSABLE &&
      !needDirectionApproval
    ) {
      a.presupuestoDisponibleManual =
        dto.presupuestoDisponibleManual === null
          ? null
          : String(dto.presupuestoDisponibleManual);
    }
    if (needSupervisorApproval || needDirectionApproval) {
      const approvalRows: ApprovalRequest[] = [];
      if (needSupervisorApproval) {
        approvalRows.push(
          this.approvals.create({
            tipo: dto.estado !== undefined ? 'ESTADO' : 'FECHAS',
            estado: 'PENDIENTE',
            nivelRequerido: 'SUPERVISOR',
            idSolicitante: user.id,
            idResolutor: null,
            idActividad: a.id,
            idProyecto: a.idProyecto ?? null,
            payloadJson: {
              before: {
                estado: a.estado,
                inicioPlaneado: a.inicioPlaneado,
                revisionDesde: a.revisionDesde,
                revisionHasta: a.revisionHasta,
              },
              requested: {
                estado: requestedEstado,
                inicioPlaneado: dto.inicioPlaneado,
                revisionDesde: dto.revisionDesde,
                revisionHasta: dto.revisionHasta,
              },
            },
            comentarioSolicitud:
              'Cambio operativo cr?tico solicitado desde edici?n de actividad.',
            comentarioResolucion: null,
            resolvedAt: null,
          }),
        );
      }
      if (needDirectionApproval) {
        approvalRows.push(
          this.approvals.create({
            tipo: 'PRESUPUESTO',
            estado: 'PENDIENTE',
            nivelRequerido: 'DIRECCION',
            idSolicitante: user.id,
            idResolutor: null,
            idActividad: a.id,
            idProyecto: a.idProyecto ?? null,
            payloadJson: {
              before: {
                costoEstimado: a.costoEstimado,
                presupuestoDisponibleManual: a.presupuestoDisponibleManual,
              },
              requested: {
                costoEstimado: dto.costoEstimado,
                presupuestoDisponibleManual: dto.presupuestoDisponibleManual,
              },
            },
            comentarioSolicitud:
              'Cambio econ?mico sensible solicitado desde edici?n de actividad.',
            comentarioResolucion: null,
            resolvedAt: null,
          }),
        );
      }
      if (approvalRows.length) {
        await this.approvals.save(approvalRows);
      }
      if (needSupervisorApproval) {
        await this.notifyRoles(
          [UserRole.SUPERVISOR, UserRole.DIRECCION, UserRole.SUPERADMIN],
          {
            categoria: 'aprobacion',
            titulo: 'Solicitud pendiente (actividad)',
            cuerpo: `${a.titulo}: cambio operativo requiere validaci?n`,
            severidad: 'warn',
            idActividad: a.id,
            idProyecto: a.idProyecto ?? null,
          },
          user.id,
        );
      }
      if (needDirectionApproval) {
        await this.notifyRoles(
          [UserRole.DIRECCION, UserRole.SUPERADMIN],
          {
            categoria: 'aprobacion',
            titulo: 'Solicitud econ?mica pendiente',
            cuerpo: `${a.titulo}: cambio de costo requiere direcci?n`,
            severidad: 'critical',
            idActividad: a.id,
            idProyecto: a.idProyecto ?? null,
          },
          user.id,
        );
      }
    }
    await this.applyAssigneePatch(user, a, dto);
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
    const userMap = await this.loadUsersMap(this.collectUserIdsForRows([full]));
    const serialized = this.serialize(
      full,
      user,
      Math.round((sec / 3600) * 100) / 100,
      equipo,
      userMap,
    );
    return this.withKnowledgeWarnings(serialized, full.id, user);
  }

  private assertPrioridadSoloSubactividad(
    prioridad: string | undefined,
    esSubactividad: boolean,
  ): void {
    if (prioridad === undefined || prioridad === null || prioridad === '') {
      return;
    }
    if (!ACTIVITY_PRIORIDAD_VALUES.includes(prioridad as ActivityPrioridad)) {
      throw new BadRequestException('Prioridad inv?lida');
    }
    if (!esSubactividad) {
      throw new BadRequestException(
        'La prioridad solo aplica a subactividades',
      );
    }
  }

  private resolvePrioridad(prioridad?: string | null): ActivityPrioridad {
    if (
      prioridad &&
      ACTIVITY_PRIORIDAD_VALUES.includes(prioridad as ActivityPrioridad)
    ) {
      return prioridad as ActivityPrioridad;
    }
    return ActivityPrioridad.MEDIA;
  }

  /** C?digo v?lido: enum de sistema o fila en `activity_estado_def`. */
  private async isEstadoCodigoKnown(estado: string): Promise<boolean> {
    const sistema = Object.values(ActivityEstado) as string[];
    if (sistema.includes(estado)) {
      return true;
    }
    return this.estadoCatalog.existsByCodigo(estado);
  }

  /**
   * Qui?n puede aplicar el estado directamente (sin flujo de aprobaci?n).
   * Incluye estados personalizados del cat?logo, no solo el enum `ActivityEstado`.
   */
  async canSetEstado(user: User, estado: string): Promise<boolean> {
    const sistema = Object.values(ActivityEstado) as string[];
    if (sistema.includes(estado)) {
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

    const inCatalog = await this.estadoCatalog.existsByCodigo(estado);
    if (!inCatalog) {
      return false;
    }
    if (
      user.rol === UserRole.SUPERADMIN ||
      user.rol === UserRole.DIRECCION ||
      user.rol === UserRole.SUPERVISOR
    ) {
      return true;
    }
    if (user.rol === UserRole.RESPONSABLE) {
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
      presupuestoDisponibleManual: null,
      activo: true,
      area: src.area,
      responsablesIds: [user.id],
      supervisoresIds: [],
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
    const userMap = await this.loadUsersMap(this.collectUserIdsForRows([full]));
    return this.serialize(full, user, undefined, equipo, userMap);
  }

  async remove(id: string, user: User, hard: boolean) {
    const a = await this.actividades.findOne({ where: { id } });
    if (!a) {
      throw new NotFoundException('Actividad no encontrada');
    }
    if (hard) {
      if (user.rol !== UserRole.SUPERADMIN) {
        throw new ForbiddenException(
          'Solo la cuenta de administraci?n global puede eliminar definitivamente.',
        );
      }
      await this.tiempos.delete({ idActividad: id });
      await this.actividades.delete(id);
      return { deleted: true, mode: 'hard' };
    }
    await this.assertCanEdit(user, a);
    if (user.rol === UserRole.RESPONSABLE && !a.idActividadPadre) {
      throw new ForbiddenException(
        'Solo supervisi?n o direcci?n pueden dar de baja la actividad principal.',
      );
    }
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
    if (!this.userIsCoResponsable(a, user.id)) {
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
    const tarifa = this.resolveTarifaHoraSnapshot(user);
    const horas = sec / 3600;
    open.tarifaHoraSnapshot = tarifa.toFixed(2);
    open.costoTotal = (horas * tarifa).toFixed(2);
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
    if (!this.userIsCoResponsable(a, user.id)) {
      throw new ForbiddenException('Solo el responsable puede registrar tiempo');
    }
    const descripcionTrabajo = this.normalizeRequiredText(
      dto.descripcionTrabajo,
      'La descripci?n del trabajo realizado',
    );
    await this.assertActivityAllowsTimeEntry(a, dto.fecha);
    const seg = Math.round(dto.horas * 3600);
    if (seg < 1) {
      throw new BadRequestException('Indica una duraci?n v?lida');
    }
    const tarifa = this.resolveTarifaHoraSnapshot(user);
    const horas = seg / 3600;
    const costoTotal = horas * tarifa;
    const inicio = new Date(`${dto.fecha}T12:00:00.000Z`);
    const fin = new Date(inicio.getTime() + seg * 1000);
    const entry = this.tiempos.create({
      idActividad: activityId,
      idUsuario: user.id,
      inicioAt: inicio,
      finAt: fin,
      duracionSegundos: seg,
      descripcionTrabajo,
      tarifaHoraSnapshot: tarifa.toFixed(2),
      costoTotal: costoTotal.toFixed(2),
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
      horas: Math.round(horas * 100) / 100,
      descripcionTrabajo: entry.descripcionTrabajo,
      tarifaHora: tarifa,
      costoTotal: Math.round(costoTotal * 100) / 100,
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
      descripcionTrabajo: t.descripcionTrabajo,
      tarifaHora: t.tarifaHoraSnapshot,
      costoTotal: t.costoTotal,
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
    const acts = await this.actividades
      .createQueryBuilder('a')
      .where('a.activo = true')
      .andWhere(
        '(a.id_responsable = :uid OR (a.responsables_ids IS NOT NULL AND :uid = ANY(a.responsables_ids)))',
        { uid: user.id },
      )
      .getMany();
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
    const qb = this.actividades
      .createQueryBuilder('a')
      .where('a.activo = true');
    if (ids.length > 0) {
      qb.andWhere(
        '(a.id_responsable IN (:...rids) OR a.id_supervisor_asignador = :sid OR (a.supervisores_ids IS NOT NULL AND :sid = ANY(a.supervisores_ids)))',
        { rids: ids, sid: user.id },
      );
    } else {
      qb.andWhere(
        '(a.id_supervisor_asignador = :sid OR (a.supervisores_ids IS NOT NULL AND :sid = ANY(a.supervisores_ids)))',
        { sid: user.id },
      );
    }
    const acts = await qb.getMany();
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

  private async applyAssigneePatch(
    user: User,
    a: Actividad,
    dto: UpdateActividadDto,
  ) {
    const canRespEdit = this.userIsCoResponsable(a, user.id);
    /** Supervisores efectivos tras este PATCH (alinea con el auto-reset al cambiar responsables). */
    const nextSupervisorIds = (() => {
      if (dto.supervisoresIds !== undefined) {
        return [...new Set(dto.supervisoresIds)];
      }
      if (dto.idSupervisorAsignador !== undefined) {
        return dto.idSupervisorAsignador ? [dto.idSupervisorAsignador] : [];
      }
      const responsablesChanging =
        dto.responsablesIds !== undefined ||
        (dto.idResponsable !== undefined && dto.idResponsable !== a.idResponsable);
      if (responsablesChanging) {
        if (user.rol === UserRole.SUPERVISOR) {
          return [user.id];
        }
      }
      return a.supervisoresIds?.length
        ? [...a.supervisoresIds]
        : a.idSupervisorAsignador
          ? [a.idSupervisorAsignador]
          : [];
    })();

    if (dto.responsablesIds !== undefined) {
      if (user.rol === UserRole.RESPONSABLE) {
        throw new ForbiddenException('No puedes cambiar los responsables');
      }
      const uniq = [...new Set(dto.responsablesIds)];
      if (uniq.length === 0) {
        throw new BadRequestException('Debe haber al menos un responsable');
      }
      for (const rid of uniq) {
        const target = await this.team.findUser(rid);
        if (!this.canAssignAsResponsable(target, nextSupervisorIds, a)) {
          throw new BadRequestException('Todos los integrantes deben ser responsables');
        }
      }
      if (user.rol === UserRole.SUPERVISOR) {
        for (const rid of uniq) {
          await this.team.assertSupervisorHasResponsable(user.id, rid);
        }
      }
      a.responsablesIds = uniq;
      a.idResponsable = uniq[0];
      if (
        dto.idSupervisorAsignador === undefined &&
        dto.supervisoresIds === undefined
      ) {
        if (user.rol === UserRole.SUPERVISOR) {
          a.idSupervisorAsignador = user.id;
          a.supervisoresIds = [user.id];
        }
      }
    } else if (
      dto.idResponsable !== undefined &&
      dto.idResponsable !== a.idResponsable
    ) {
      if (user.rol === UserRole.RESPONSABLE) {
        throw new ForbiddenException('No puedes cambiar el responsable');
      }
      const target = await this.team.findUser(dto.idResponsable);
      if (!this.canAssignAsResponsable(target, nextSupervisorIds, a)) {
        throw new BadRequestException('El usuario debe ser responsable');
      }
      if (user.rol === UserRole.SUPERVISOR) {
        await this.team.assertSupervisorHasResponsable(
          user.id,
          dto.idResponsable,
        );
      }
      a.idResponsable = dto.idResponsable;
      a.responsablesIds = [dto.idResponsable];
      if (dto.idSupervisorAsignador === undefined && dto.supervisoresIds === undefined) {
        if (user.rol === UserRole.SUPERVISOR) {
          a.idSupervisorAsignador = user.id;
          a.supervisoresIds = [user.id];
        }
      }
    }

    if (dto.supervisoresIds !== undefined) {
      if (
        user.rol !== UserRole.RESPONSABLE &&
        user.rol !== UserRole.SUPERVISOR &&
        user.rol !== UserRole.DIRECCION &&
        user.rol !== UserRole.SUPERADMIN
      ) {
        throw new ForbiddenException();
      }
      if (user.rol === UserRole.RESPONSABLE && !canRespEdit) {
        throw new ForbiddenException();
      }
      const list = [...new Set(dto.supervisoresIds)];
      const primary = a.idResponsable;
      for (const sid of list) {
        await this.team.assertAssignableAsSupervisor(primary, sid, user);
      }
      a.supervisoresIds = list;
      a.idSupervisorAsignador = list[0] ?? null;
    } else if (dto.idSupervisorAsignador !== undefined) {
      if (dto.idSupervisorAsignador === null) {
        if (
          user.rol !== UserRole.RESPONSABLE &&
          user.rol !== UserRole.SUPERVISOR &&
          user.rol !== UserRole.DIRECCION &&
          user.rol !== UserRole.SUPERADMIN
        ) {
          throw new ForbiddenException();
        }
        if (user.rol === UserRole.RESPONSABLE && !canRespEdit) {
          throw new ForbiddenException();
        }
        a.idSupervisorAsignador = null;
        a.supervisoresIds = [];
      } else {
        await this.team.assertAssignableAsSupervisor(
          a.idResponsable,
          dto.idSupervisorAsignador,
          user,
        );
        if (user.rol === UserRole.RESPONSABLE && !canRespEdit) {
          throw new ForbiddenException();
        }
        a.idSupervisorAsignador = dto.idSupervisorAsignador;
        a.supervisoresIds = [dto.idSupervisorAsignador];
      }
    }
  }

  /** Colaboración y otros módulos: acceso al proyecto vía empresa, asignación o actividades visibles. */
  async assertCanAccessProject(user: User, projectId: string) {
    const p = await this.proyectos.findOne({
      where: { id: projectId },
      relations: ['empresa'],
    });
    if (!p) {
      throw new NotFoundException('Proyecto no encontrado');
    }
    if (user.rol === UserRole.SUPERADMIN || user.rol === UserRole.DIRECCION) {
      return p;
    }
    if (
      user.rol === UserRole.RESPONSABLE &&
      p.empresa?.idSocioResponsable === user.id
    ) {
      return p;
    }
    if (
      user.rol === UserRole.SUPERVISOR &&
      p.idSupervisorAsignado === user.id
    ) {
      return p;
    }
    const acts = await this.actividades.find({
      where: { idProyecto: projectId, activo: true },
      take: 100,
    });
    for (const a of acts) {
      try {
        await this.assertCanView(user, a);
        return p;
      } catch {
        /* siguiente actividad */
      }
    }
    throw new ForbiddenException('No tienes acceso a este proyecto');
  }

  private async assertCanView(user: User, a: Actividad) {
    if (user.rol === UserRole.SUPERADMIN || user.rol === UserRole.DIRECCION) {
      return;
    }
    if (user.rol === UserRole.RESPONSABLE && this.userIsCoResponsable(a, user.id)) {
      return;
    }
    if (user.rol === UserRole.SUPERVISOR) {
      const ids = await this.team.getResponsableIdsForSupervisor(user.id);
      const supIds = this.effectiveSupervisoresIds(a);
      if (
        ids.includes(a.idResponsable) ||
        a.idSupervisorAsignador === user.id ||
        supIds.includes(user.id)
      ) {
        return;
      }
    }
    throw new ForbiddenException();
  }

  private async assertCanEdit(user: User, a: Actividad) {
    await this.assertCanView(user, a);
    if (user.rol === UserRole.RESPONSABLE && !this.userIsCoResponsable(a, user.id)) {
      throw new ForbiddenException();
    }
  }
}
