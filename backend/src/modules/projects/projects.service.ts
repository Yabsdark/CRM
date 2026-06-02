import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { UserRole } from '../../common/enums/user-role.enum';
import { User } from '../auth/entities/user.entity';
import { Actividad } from '../activities/entities/actividad.entity';
import { ActivityEstado } from '../../common/enums/activity-estado.enum';
import {
  ActivityPrioridad,
  ACTIVITY_PRIORIDAD_VALUES,
} from '../../common/enums/activity-prioridad.enum';
import { Company } from '../crm/entities/company.entity';
import { Project } from './entities/project.entity';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ActivityCatalogItem } from './entities/activity-catalog-item.entity';
import { ProjectActivityTemplate } from './entities/project-activity-template.entity';
import { ProjectBaseActivity } from './entities/project-base-activity.entity';
import { CreateActivityCatalogItemDto } from './dto/create-activity-catalog-item.dto';
import { UpdateActivityCatalogItemDto } from './dto/update-activity-catalog-item.dto';
import { CreateProjectActivityTemplateDto } from './dto/create-project-activity-template.dto';
import { SetProjectBaseActivitiesDto } from './dto/set-project-base-activities.dto';
import { AssignProjectBaseActivityDto } from './dto/assign-project-base-activity.dto';
import { CreateBaseActivitySubactivityDto } from './dto/create-base-activity-subactivity.dto';
import { KnowledgeService } from '../knowledge/knowledge.service';
import { AdminSecurityService } from '../admin-security/admin-security.service';

const DEFAULT_ACTIVITY_CATALOG: Array<{ nombre: string; descripcion: string }> = [
  { nombre: 'Solicitud de informaci?n', descripcion: 'Recepci?n y control de documentaci?n inicial del cliente.' },
  { nombre: 'Sumaria', descripcion: 'Integraci?n sumaria de informaci?n contable y soporte clave.' },
  { nombre: 'Planeaci?n', descripcion: 'Definici?n de alcance, tiempos y responsables del trabajo.' },
  { nombre: 'Pruebas de recorrido', descripcion: 'Ejecuci?n de pruebas de recorrido sobre procesos relevantes.' },
  {
    nombre: 'Bancos (Procedimientos de efectivo)',
    descripcion: 'Revisi?n de movimientos bancarios, conciliaciones y procedimientos de efectivo.',
  },
  { nombre: 'Inversiones', descripcion: 'Validaci?n de inversiones, rendimientos y revelaciones.' },
  { nombre: 'Cuentas por cobrar', descripcion: 'An?lisis de antig?edad, recuperabilidad y soporte documental.' },
];

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly repo: Repository<Project>,
    @InjectRepository(Company)
    private readonly companies: Repository<Company>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(ActivityCatalogItem)
    private readonly activityCatalog: Repository<ActivityCatalogItem>,
    @InjectRepository(ProjectActivityTemplate)
    private readonly activityTemplates: Repository<ProjectActivityTemplate>,
    @InjectRepository(ProjectBaseActivity)
    private readonly projectBaseActivities: Repository<ProjectBaseActivity>,
    @InjectRepository(Actividad)
    private readonly actividades: Repository<Actividad>,
    private readonly knowledge: KnowledgeService,
    private readonly adminSecurity: AdminSecurityService,
  ) {}

  private assertCanManageCatalog(user: User) {
    if (user.rol !== UserRole.DIRECCION && user.rol !== UserRole.SUPERADMIN) {
      throw new ForbiddenException('No tienes permisos para editar el cat?logo');
    }
  }

  private normalizeProjectName(value: string): string {
    const text = value.trim();
    if (!text) {
      throw new BadRequestException('El nombre del proyecto es obligatorio');
    }
    return text;
  }

  private async assertUniqueProjectName(
    nombreProyecto: string,
    excludeId?: string,
  ): Promise<void> {
    const qb = this.repo
      .createQueryBuilder('p')
      .where('LOWER(BTRIM(p.nombreProyecto)) = LOWER(BTRIM(:nombreProyecto))', {
        nombreProyecto,
      });
    if (excludeId) {
      qb.andWhere('p.id <> :excludeId', { excludeId });
    }
    const existing = await qb.select(['p.id', 'p.nombreProyecto']).getOne();
    if (existing) {
      throw new BadRequestException(
        `Ya existe un proyecto con el nombre "${existing.nombreProyecto}"`,
      );
    }
  }

  private async loadProject(id: string): Promise<Project> {
    const p = await this.repo.findOne({ where: { id } });
    if (!p) {
      throw new NotFoundException('Proyecto no encontrado');
    }
    return p;
  }

  /** Horas registradas (segundos ��� horas con 2 decimales) por actividad, incluyendo subactividades. */
  private async registeredHoursByActivityTree(
    activityIds: string[],
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (!activityIds.length) {
      return map;
    }
    const rows = await this.actividades.manager.query(
      `
      WITH RECURSIVE edges AS (
        SELECT id AS root, id AS node FROM unnest($1::uuid[]) AS u(id)
        UNION ALL
        SELECT e.root, a.id FROM actividades a
        INNER JOIN edges e ON a.id_actividad_padre = e.node
      )
      SELECT e.root::text AS id, COALESCE(SUM(t.duracion_segundos), 0)::bigint AS segundos
      FROM edges e
      LEFT JOIN registro_tiempo_actividad t ON t.id_actividad = e.node AND t.fin_at IS NOT NULL
      GROUP BY e.root
      `,
      [activityIds],
    );
    for (const r of rows as { id: string; segundos: string | number }[]) {
      const sec =
        typeof r.segundos === 'string' ? parseInt(r.segundos, 10) : Number(r.segundos);
      map.set(r.id, Math.round((sec / 3600) * 100) / 100);
    }
    return map;
  }

  private async assertProjectSupervisorOrDirection(user: User, project: Project) {
    if (user.rol === UserRole.DIRECCION || user.rol === UserRole.SUPERADMIN) {
      return;
    }
    if (
      user.rol === UserRole.SUPERVISOR &&
      project.idSupervisorAsignado &&
      project.idSupervisorAsignado === user.id
    ) {
      return;
    }
    throw new ForbiddenException(
      'Solo Direcci?n o el supervisor asignado pueden gestionar actividades del proyecto',
    );
  }

  private applyProjectVisibility<T extends { andWhere: (...args: unknown[]) => T }>(
    query: T,
    user: User,
  ) {
    if (user.rol === UserRole.DIRECCION || user.rol === UserRole.SUPERADMIN) {
      return query;
    }
    if (user.rol === UserRole.SUPERVISOR) {
      return query.andWhere('p.idSupervisorAsignado = :uid', { uid: user.id });
    }
    return query.andWhere(
      `EXISTS (
        SELECT 1
        FROM actividades a
        WHERE a.id_proyecto = p.id
          AND a.activo = true
          AND (
            a.id_responsable = :uid
            OR (a.responsables_ids IS NOT NULL AND :uid = ANY(a.responsables_ids))
          )
      )`,
      { uid: user.id },
    );
  }

  private async assertCanViewProject(user: User, projectId: string) {
    if (user.rol === UserRole.DIRECCION || user.rol === UserRole.SUPERADMIN) {
      return;
    }
    if (user.rol === UserRole.SUPERVISOR) {
      const row = await this.repo.findOne({
        where: { id: projectId, idSupervisorAsignado: user.id },
        select: ['id'],
      });
      if (row) return;
    } else {
      const row = await this.actividades.findOne({
        where: { idProyecto: projectId, idResponsable: user.id, activo: true },
        select: ['id'],
      });
      if (row) return;
    }
    throw new ForbiddenException('No tienes acceso a este proyecto');
  }

  private coResponsableOnActividad(a: Actividad, userId: string): boolean {
    if (a.responsablesIds?.length) {
      return a.responsablesIds.includes(userId);
    }
    return a.idResponsable === userId;
  }

  private async buildProjectBaseActivities(
    projectId: string,
    selectedCatalogIds: string[],
  ): Promise<ProjectBaseActivity[]> {
    if (!selectedCatalogIds.length) {
      return [];
    }
    const uniqueIds = [...new Set(selectedCatalogIds)];
    const catalogRows = await this.activityCatalog.find({
      where: { id: In(uniqueIds), activo: true },
      order: { orden: 'ASC', nombre: 'ASC' },
    });
    if (catalogRows.length !== uniqueIds.length) {
      throw new BadRequestException('Una o m?s actividades base no existen o est?n inactivas');
    }

    const rows = catalogRows.map((c, idx) =>
      this.projectBaseActivities.create({
        idProyecto: projectId,
        idCatalogoActividad: c.id,
        nombre: c.nombre,
        descripcion: c.descripcion,
        orden: c.orden ?? idx,
        estado: 'APROBADA',
        activo: true,
      }),
    );
    return this.projectBaseActivities.save(rows);
  }

  /**
   * Orden: socio responsable de la empresa (rol RESPONSABLE) → creador si es RESPONSABLE →
   * supervisor del proyecto (puede quedar como responsable operativo y como asignador).
   */
  private async resolveIdResponsableForSeed(
    supervisorId: string | null,
    company: Company,
    creator: User | undefined,
  ): Promise<string | null> {
    if (company.idSocioResponsable) {
      const sr = await this.users.findOne({ where: { id: company.idSocioResponsable } });
      if (sr?.activo && sr.rol === UserRole.RESPONSABLE) {
        return sr.id;
      }
    }
    if (creator?.id) {
      const u = await this.users.findOne({ where: { id: creator.id } });
      if (u?.activo && u.rol === UserRole.RESPONSABLE) {
        return u.id;
      }
    }
    if (supervisorId) {
      const sup = await this.users.findOne({ where: { id: supervisorId } });
      if (sup?.activo && sup.rol === UserRole.SUPERVISOR) {
        return sup.id;
      }
    }
    return null;
  }

  private seedHoursPerTask(horasPlaneadasBase: string | null | undefined, n: number): string {
    if (n <= 0) {
      return '0';
    }
    const total = parseFloat(String(horasPlaneadasBase ?? '0')) || 0;
    if (total > 0) {
      const h = total / n;
      return (Math.round(h * 100) / 100).toFixed(2);
    }
    return '1.00';
  }

  /**
   * Actividades operativas iniciales por cada actividad base.
   * `idResponsable` debe haberse resuelto con `resolveIdResponsableForSeed`.
   */
  private async createProjectSeedActivities(
    project: Project,
    supervisorId: string | null,
    baseActivities: ProjectBaseActivity[],
    idResponsable: string,
  ) {
    if (baseActivities.length === 0) {
      return;
    }
    const idSupProyecto = supervisorId;
    const today = new Date().toISOString().slice(0, 10);
    const hStr = this.seedHoursPerTask(project.horasPlaneadasBase, baseActivities.length);
    const rows = baseActivities.map((base) =>
      this.actividades.create({
        idEmpresa: project.idEmpresa,
        idProyecto: project.id,
        idActividadBaseProyecto: base.id,
        idActividadPadre: null,
        titulo: base.nombre,
        descripcion: base.descripcion,
        idResponsable,
        idSupervisorAsignador: idSupProyecto,
        autoAsignada: false,
        duracionEstimadaHoras: hStr,
        horasCapacitadasEmpresa: '0',
        horasCapacitadasActividad: '0',
        inicioPlaneado: project.fechaInicio ?? today,
        revisionDesde: project.fechaInicio ?? today,
        revisionHasta: project.fechaFinPlan,
        fechaInicioReal: null,
        estado: ActivityEstado.PENDIENTE,
        area: null,
        activo: true,
        costoEstimado: null,
        presupuestoDisponibleManual: null,
        responsablesIds: [idResponsable],
        supervisoresIds: idSupProyecto ? [idSupProyecto] : [],
      }),
    );
    await this.actividades.save(rows);
  }

  private async ensureDefaultActivityCatalog() {
    const activeCount = await this.activityCatalog.count({ where: { activo: true } });
    if (activeCount > 0) {
      return;
    }
    const rows = DEFAULT_ACTIVITY_CATALOG.map((x, idx) =>
      this.activityCatalog.create({
        nombre: x.nombre,
        descripcion: x.descripcion,
        orden: idx + 1,
        activo: true,
      }),
    );
    await this.activityCatalog.save(rows);
  }

  /** Máximo de proyectos por petición cuando se usa `page` (evita respuestas enormes). */
  private static readonly PROJECTS_PAGE_MAX = 5;

  /**
   * Listado ligero (sin joins de empresa/supervisor) para filtros y listas auxiliares.
   */
  async findAllSummary(user: User, companyId?: string): Promise<Project[]> {
    const q = this.repo
      .createQueryBuilder('p')
      .select([
        'p.id',
        'p.idEmpresa',
        'p.nombreProyecto',
        'p.idSupervisorAsignado',
        'p.presupuestoVenta',
        'p.estado',
        'p.tipoFacturacion',
        'p.monedaPresupuesto',
        'p.horasPlaneadasBase',
        'p.fechaInicio',
        'p.fechaFinPlan',
      ])
      .orderBy('p.fecha_inicio', 'DESC');
    if (companyId) {
      q.where('p.idEmpresa = :companyId', { companyId });
    }
    this.applyProjectVisibility(q, user);
    return q.getMany();
  }

  /**
   * Sin `page`: todos los proyectos (compatibilidad: detalle empresa, etc.).
   * Con `page` ≥ 1: como máximo `PROJECTS_PAGE_MAX` filas, total para paginación.
   */
  async findAll(
    user: User,
    companyId?: string,
    pageRaw?: string,
    limitRaw?: string,
  ) {
    const pageNum =
      pageRaw !== undefined && pageRaw !== ''
        ? parseInt(String(pageRaw), 10)
        : Number.NaN;
    const q = this.repo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.empresa', 'e')
      .leftJoinAndSelect('p.supervisorAsignado', 'sup')
      .orderBy('p.fecha_inicio', 'DESC');
    if (companyId) {
      q.where('p.idEmpresa = :companyId', { companyId });
    }
    this.applyProjectVisibility(q, user);
    if (!Number.isNaN(pageNum) && pageNum >= 1) {
      const limitRequested =
        limitRaw !== undefined && limitRaw !== ''
          ? parseInt(String(limitRaw), 10)
          : ProjectsService.PROJECTS_PAGE_MAX;
      const take = Math.min(
        ProjectsService.PROJECTS_PAGE_MAX,
        Math.max(1, Number.isNaN(limitRequested) ? ProjectsService.PROJECTS_PAGE_MAX : limitRequested),
      );
      const skip = (pageNum - 1) * take;
      const [items, total] = await q.skip(skip).take(take).getManyAndCount();
      return {
        items,
        total,
        page: pageNum,
        pageSize: take,
      };
    }
    return q.getMany();
  }

  async findOne(id: string, user: User) {
    await this.assertCanViewProject(user, id);
    const p = await this.repo.findOne({
      where: { id },
      relations: ['empresa', 'supervisorAsignado'],
    });
    if (!p) {
      throw new NotFoundException('Proyecto no encontrado');
    }
    return p;
  }

  async create(dto: CreateProjectDto, user?: User) {
    const nombreProyecto = this.normalizeProjectName(dto.nombreProyecto);
    await this.assertUniqueProjectName(nombreProyecto);
    const company = await this.companies.findOne({
      where: { id: dto.idEmpresa },
    });
    if (!company) {
      throw new NotFoundException('Empresa no encontrada');
    }
    let supervisorId: string | null = null;
    if (dto.idSupervisorAsignado) {
      const sup = await this.users.findOne({ where: { id: dto.idSupervisorAsignado } });
      if (!sup || !sup.activo || sup.rol !== UserRole.SUPERVISOR) {
        throw new BadRequestException('Supervisor asignado inv?lido');
      }
      supervisorId = sup.id;
    }

    let selectedCatalogIds = dto.selectedActivityCatalogIds ?? [];
    if (!selectedCatalogIds.length && dto.activityTemplateId) {
      const tpl = await this.activityTemplates.findOne({
        where: { id: dto.activityTemplateId, activo: true },
      });
      if (!tpl) {
        throw new BadRequestException('Plantilla de actividades no encontrada');
      }
      selectedCatalogIds = tpl.catalogItemIds;
    }
    let idResponsableForSeeds: string | null = null;
    if (selectedCatalogIds.length > 0) {
      idResponsableForSeeds = await this.resolveIdResponsableForSeed(
        supervisorId,
        company,
        user,
      );
      if (!idResponsableForSeeds) {
        throw new BadRequestException(
          'No se pueden generar tareas a partir de las actividades base: asigna un ' +
            'supervisor al proyecto, o define un socio responsable activo en la empresa, ' +
            'o crea el proyecto con un usuario con rol responsable.',
        );
      }
    }

    const moneda = (dto.monedaPresupuesto ?? 'MXN').toUpperCase();
    const row = this.repo.create({
      idEmpresa: dto.idEmpresa,
      nombreProyecto,
      tipoFacturacion: dto.tipoFacturacion,
      folioProyecto: dto.folioProyecto ?? null,
      presupuestoVenta: String(dto.presupuestoVenta ?? 0),
      monedaPresupuesto: moneda,
      horasPlaneadasBase: String(dto.horasPlaneadasBase ?? 0),
      fechaInicio: dto.fechaInicio,
      fechaFinPlan: dto.fechaFinPlan,
      idSupervisorAsignado: supervisorId,
      estado: dto.estado ?? 'PLANIFICADO',
    });
    const saved = await this.repo.save(row);

    const createdBaseActivities = await this.buildProjectBaseActivities(
      saved.id,
      selectedCatalogIds,
    );
    if (selectedCatalogIds.length > 0 && idResponsableForSeeds) {
      await this.createProjectSeedActivities(
        saved,
        supervisorId,
        createdBaseActivities,
        idResponsableForSeeds,
      );
    }

    if (user && dto.saveActivityTemplateName?.trim() && selectedCatalogIds.length) {
      const tpl = this.activityTemplates.create({
        nombre: dto.saveActivityTemplateName.trim(),
        catalogItemIds: [...new Set(selectedCatalogIds)],
        idCreadoPor: user.id,
        activo: true,
      });
      await this.activityTemplates.save(tpl);
    }
    await this.adminSecurity.recordEvent({
      category: 'project',
      action: 'projects.created',
      actorUserId: user?.id ?? null,
      entityType: 'Project',
      entityId: saved.id,
      severity: 'warning',
    });
    if (user) {
      return this.findOne(saved.id, user);
    }
    return this.repo.findOne({
      where: { id: saved.id },
      relations: ['empresa', 'supervisorAsignado'],
    });
  }

  async update(id: string, dto: UpdateProjectDto, user: User) {
    const p = await this.repo.findOne({ where: { id } });
    if (!p) {
      throw new NotFoundException('Proyecto no encontrado');
    }
    await this.assertProjectSupervisorOrDirection(user, p);
    if (dto.nombreProyecto !== undefined) {
      const nombreProyecto = this.normalizeProjectName(dto.nombreProyecto);
      await this.assertUniqueProjectName(nombreProyecto, p.id);
      p.nombreProyecto = nombreProyecto;
    }
    if (dto.estado !== undefined) {
      p.estado = dto.estado;
    }
    if (dto.tipoFacturacion !== undefined) {
      p.tipoFacturacion = dto.tipoFacturacion;
    }
    if (dto.presupuestoVenta !== undefined) {
      p.presupuestoVenta = String(dto.presupuestoVenta);
    }
    if (dto.horasPlaneadasBase !== undefined) {
      p.horasPlaneadasBase = String(dto.horasPlaneadasBase);
    }
    if (dto.fechaInicio !== undefined) {
      p.fechaInicio = dto.fechaInicio;
    }
    if (dto.fechaFinPlan !== undefined) {
      p.fechaFinPlan = dto.fechaFinPlan;
    }
    if (dto.monedaPresupuesto !== undefined) {
      p.monedaPresupuesto = dto.monedaPresupuesto.toUpperCase();
    }
    if (dto.idSupervisorAsignado !== undefined) {
      if (dto.idSupervisorAsignado === null) {
        p.idSupervisorAsignado = null;
      } else {
        const sup = await this.users.findOne({ where: { id: dto.idSupervisorAsignado } });
        if (!sup || !sup.activo || sup.rol !== UserRole.SUPERVISOR) {
          throw new BadRequestException('Supervisor asignado inv?lido');
        }
        p.idSupervisorAsignado = sup.id;
      }
    }
    const saved = await this.repo.save(p);
    await this.adminSecurity.recordEvent({
      category: 'project',
      action: 'projects.updated',
      actorUserId: user.id,
      entityType: 'Project',
      entityId: saved.id,
      severity: 'warning',
      metadata: {
        fields: Object.keys(dto),
      },
    });
    return saved;
  }

  async listActivityCatalog() {
    await this.ensureDefaultActivityCatalog();
    return this.activityCatalog.find({
      where: { activo: true },
      order: { orden: 'ASC', nombre: 'ASC' },
    });
  }

  async createActivityCatalogItem(dto: CreateActivityCatalogItemDto, user: User) {
    this.assertCanManageCatalog(user);
    const nombre = dto.nombre.trim();
    const exists = await this.activityCatalog.findOne({
      where: { nombre, activo: true },
    });
    if (exists) {
      throw new BadRequestException('Ya existe una actividad base con ese nombre');
    }
    const row = this.activityCatalog.create({
      nombre,
      descripcion: dto.descripcion?.trim() ?? null,
      orden: dto.orden ?? 0,
      activo: true,
    });
    return this.activityCatalog.save(row);
  }

  async updateActivityCatalogItem(
    id: string,
    dto: UpdateActivityCatalogItemDto,
    user: User,
  ) {
    this.assertCanManageCatalog(user);
    const row = await this.activityCatalog.findOne({ where: { id } });
    if (!row) {
      throw new NotFoundException('Actividad base no encontrada');
    }
    if (dto.nombre !== undefined) {
      row.nombre = dto.nombre.trim();
    }
    if (dto.descripcion !== undefined) {
      row.descripcion = dto.descripcion?.trim() || null;
    }
    if (dto.orden !== undefined) {
      row.orden = dto.orden;
    }
    if (dto.activo !== undefined) {
      row.activo = dto.activo;
    }
    return this.activityCatalog.save(row);
  }

  async removeActivityCatalogItem(id: string, user: User) {
    this.assertCanManageCatalog(user);
    const row = await this.activityCatalog.findOne({ where: { id } });
    if (!row) {
      throw new NotFoundException('Actividad base no encontrada');
    }
    row.activo = false;
    await this.activityCatalog.save(row);
    return { deleted: true, mode: 'baja' };
  }

  async listActivityTemplates() {
    return this.activityTemplates.find({
      where: { activo: true },
      order: { createdAt: 'DESC' },
    });
  }

  async createActivityTemplate(dto: CreateProjectActivityTemplateDto, user: User) {
    if (
      user.rol !== UserRole.DIRECCION &&
      user.rol !== UserRole.SUPERADMIN &&
      user.rol !== UserRole.SUPERVISOR
    ) {
      throw new ForbiddenException('No tienes permisos para crear plantillas');
    }
    const catalogRows = await this.activityCatalog.find({
      where: { id: In(dto.catalogItemIds), activo: true },
      select: ['id'],
    });
    if (catalogRows.length !== dto.catalogItemIds.length) {
      throw new BadRequestException('Incluiste actividades del cat?logo inexistentes o inactivas');
    }
    const row = this.activityTemplates.create({
      nombre: dto.nombre.trim(),
      catalogItemIds: [...new Set(dto.catalogItemIds)],
      idCreadoPor: user.id,
      activo: true,
    });
    return this.activityTemplates.save(row);
  }

  async listProjectBaseActivities(projectId: string, user: User) {
    const project = await this.loadProject(projectId);
    await this.assertProjectSupervisorOrDirection(user, project);
    return this.projectBaseActivities.find({
      where: { idProyecto: projectId, activo: true },
      relations: ['responsable', 'asignadoPor'],
      order: { orden: 'ASC', nombre: 'ASC' },
    });
  }

  async setProjectBaseActivities(
    projectId: string,
    dto: SetProjectBaseActivitiesDto,
    user: User,
  ) {
    const project = await this.loadProject(projectId);
    await this.assertProjectSupervisorOrDirection(user, project);
    await this.projectBaseActivities.update(
      { idProyecto: projectId, activo: true },
      { activo: false },
    );
    await this.buildProjectBaseActivities(projectId, dto.catalogItemIds);
    return this.listProjectBaseActivities(projectId, user);
  }

  async assignProjectBaseActivity(
    projectId: string,
    baseActivityId: string,
    dto: AssignProjectBaseActivityDto,
    user: User,
  ) {
    const project = await this.loadProject(projectId);
    await this.assertProjectSupervisorOrDirection(user, project);

    const baseActivity = await this.projectBaseActivities.findOne({
      where: { id: baseActivityId, idProyecto: projectId, activo: true },
    });
    if (!baseActivity) {
      throw new NotFoundException('Actividad base del proyecto no encontrada');
    }
    const responsable = await this.users.findOne({ where: { id: dto.idResponsable } });
    if (!responsable || !responsable.activo || responsable.rol !== UserRole.RESPONSABLE) {
      throw new BadRequestException('Responsable inv?lido para la asignaci?n');
    }

    baseActivity.idResponsable = responsable.id;
    baseActivity.idAsignadoPor = user.id;
    baseActivity.estado = 'ASIGNADA';
    await this.projectBaseActivities.save(baseActivity);

    // Genera una actividad operativa inicial para que el responsable pueda trabajar.
    const today = new Date().toISOString().slice(0, 10);
    const actividad = this.actividades.create({
      idEmpresa: project.idEmpresa,
      idProyecto: project.id,
      idActividadBaseProyecto: baseActivity.id,
      idActividadPadre: null,
      titulo: `${baseActivity.nombre} - Ejecuci?n`,
      descripcion: baseActivity.descripcion,
      idResponsable: responsable.id,
      idSupervisorAsignador: project.idSupervisorAsignado,
      autoAsignada: false,
      duracionEstimadaHoras: '0',
      horasCapacitadasEmpresa: '0',
      horasCapacitadasActividad: '0',
      inicioPlaneado: today,
      revisionDesde: today,
      revisionHasta: project.fechaFinPlan,
      fechaInicioReal: null,
      estado: ActivityEstado.PENDIENTE,
      area: null,
      activo: true,
      costoEstimado: null,
      presupuestoDisponibleManual: null,
      responsablesIds: [responsable.id],
      supervisoresIds: project.idSupervisorAsignado
        ? [project.idSupervisorAsignado]
        : [],
    });
    const created = await this.actividades.save(actividad);
    const knowledgeWarnings = baseActivity.idCatalogoActividad
      ? await this.knowledge.buildSkillWarnings(
          baseActivity.idCatalogoActividad,
          responsable.id,
        )
      : [];

    return {
      baseActivity: await this.projectBaseActivities.findOne({
        where: { id: baseActivity.id },
        relations: ['responsable', 'asignadoPor'],
      }),
      createdSubactivity: {
        id: created.id,
        titulo: created.titulo,
        idResponsable: created.idResponsable,
        estado: created.estado,
      },
      knowledgeWarnings,
    };
  }

  async createBaseActivitySubactivity(
    projectId: string,
    baseActivityId: string,
    dto: CreateBaseActivitySubactivityDto,
    user: User,
  ) {
    const project = await this.loadProject(projectId);
    const baseActivity = await this.projectBaseActivities.findOne({
      where: { id: baseActivityId, idProyecto: projectId, activo: true },
    });
    if (!baseActivity) {
      throw new NotFoundException('Actividad base del proyecto no encontrada');
    }
    const responsable = await this.users.findOne({ where: { id: dto.idResponsable } });
    if (!responsable || !responsable.activo || responsable.rol !== UserRole.RESPONSABLE) {
      throw new BadRequestException('Responsable inv?lido para la subactividad');
    }
    let parentActivity = null as Actividad | null;
    if (dto.idActividadPadre) {
      parentActivity = await this.actividades.findOne({
        where: {
          id: dto.idActividadPadre,
          idProyecto: projectId,
          idActividadBaseProyecto: baseActivityId,
          activo: true,
        },
      });
      if (!parentActivity) {
        throw new BadRequestException(
          'La actividad padre indicada no pertenece al proyecto/base seleccionado',
        );
      }
      if (parentActivity.idActividadPadre) {
        throw new BadRequestException('Solo se permite un nivel de subactividad');
      }
    } else {
      parentActivity = await this.actividades.findOne({
        where: {
          idProyecto: projectId,
          idActividadBaseProyecto: baseActivityId,
          idActividadPadre: IsNull(),
          activo: true,
        },
        order: { createdAt: 'ASC' },
      });
    }
    if (!parentActivity) {
      throw new BadRequestException(
        'No hay actividad operativa padre para esta base; asigna primero la actividad al proyecto.',
      );
    }

    const esGestor =
      user.rol === UserRole.DIRECCION ||
      user.rol === UserRole.SUPERADMIN ||
      (user.rol === UserRole.SUPERVISOR &&
        !!project.idSupervisorAsignado &&
        project.idSupervisorAsignado === user.id);

    if (esGestor) {
      await this.assertProjectSupervisorOrDirection(user, project);
    } else if (user.rol === UserRole.RESPONSABLE) {
      if (!this.coResponsableOnActividad(parentActivity, user.id)) {
        throw new ForbiddenException(
          'Solo puedes crear subactividades bajo actividades donde eres responsable.',
        );
      }
      if (dto.idResponsable !== user.id) {
        throw new BadRequestException(
          'Como responsable solo puedes asignarte a ti en nuevas subactividades.',
        );
      }
    } else {
      throw new ForbiddenException();
    }
    const today = new Date().toISOString().slice(0, 10);
    const prioridad =
      dto.prioridad &&
      ACTIVITY_PRIORIDAD_VALUES.includes(dto.prioridad as ActivityPrioridad)
        ? (dto.prioridad as ActivityPrioridad)
        : ActivityPrioridad.MEDIA;
    const actividad = this.actividades.create({
      idEmpresa: project.idEmpresa,
      idProyecto: project.id,
      idActividadBaseProyecto: baseActivity.id,
      idActividadPadre: parentActivity.id,
      titulo: dto.titulo.trim(),
      descripcion: dto.descripcion?.trim() ?? null,
      idResponsable: responsable.id,
      idSupervisorAsignador: project.idSupervisorAsignado,
      autoAsignada: false,
      duracionEstimadaHoras: '0',
      horasCapacitadasEmpresa: '0',
      horasCapacitadasActividad: '0',
      inicioPlaneado: today,
      revisionDesde: today,
      revisionHasta: project.fechaFinPlan,
      fechaInicioReal: null,
      estado: ActivityEstado.PENDIENTE,
      prioridad,
      area: null,
      activo: true,
      costoEstimado: null,
      presupuestoDisponibleManual: null,
      responsablesIds: [responsable.id],
      supervisoresIds: project.idSupervisorAsignado
        ? [project.idSupervisorAsignado]
        : [],
    });
    const created = await this.actividades.save(actividad);
    const knowledgeWarnings = baseActivity.idCatalogoActividad
      ? await this.knowledge.buildSkillWarnings(
          baseActivity.idCatalogoActividad,
          responsable.id,
        )
      : [];
    return {
      id: created.id,
      idActividadPadre: created.idActividadPadre,
      titulo: created.titulo,
      idResponsable: created.idResponsable,
      estado: created.estado,
      prioridad: created.prioridad,
      createdAt: created.createdAt,
      knowledgeWarnings,
    };
  }

  async listBaseActivitiesBoard(projectId: string, user: User) {
    const project = await this.loadProject(projectId);
    await this.assertProjectSupervisorOrDirection(user, project);
    const baseActivities = await this.projectBaseActivities.find({
      where: { idProyecto: projectId, activo: true },
      relations: ['responsable', 'asignadoPor'],
      order: { orden: 'ASC', nombre: 'ASC' },
    });
    if (!baseActivities.length) {
      return {
        project: {
          id: project.id,
          nombreProyecto: project.nombreProyecto,
          idSupervisorAsignado: project.idSupervisorAsignado,
        },
        stats: {
          totalBaseActivities: 0,
          assignedBaseActivities: 0,
          totalSubactivities: 0,
          completedSubactivities: 0,
          horasRegistradas: 0,
        },
        items: [],
      };
    }

    const baseIds = baseActivities.map((x) => x.id);
    const subacts = await this.actividades.find({
      where: { idProyecto: projectId, activo: true, idActividadBaseProyecto: In(baseIds) },
      relations: ['responsable'],
      order: { createdAt: 'ASC' },
    });

    const subIds = subacts.map((s) => s.id);
    const hoursByActivity = await this.registeredHoursByActivityTree(subIds);

    const byBase = new Map<string, typeof subacts>();
    for (const s of subacts) {
      const arr = byBase.get(s.idActividadBaseProyecto ?? '') ?? [];
      arr.push(s);
      byBase.set(s.idActividadBaseProyecto ?? '', arr);
    }

    const items = baseActivities.map((b) => {
      const subs = byBase.get(b.id) ?? [];
      const serializedSubs = subs.map((s) => ({
        id: s.id,
        titulo: s.titulo,
        estado: s.estado,
        idResponsable: s.idResponsable,
        responsable: s.responsable
          && s.responsable.rol === UserRole.RESPONSABLE
          ? {
              id: s.responsable.id,
              nombre: s.responsable.nombre,
              apellido: s.responsable.apellido,
            }
          : null,
        horasRegistradas: hoursByActivity.get(s.id) ?? 0,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
      }));
      return {
        id: b.id,
        nombre: b.nombre,
        descripcion: b.descripcion,
        estado: b.estado,
        idResponsable: b.idResponsable,
        responsable: b.responsable
          && b.responsable.rol === UserRole.RESPONSABLE
          ? {
              id: b.responsable.id,
              nombre: b.responsable.nombre,
              apellido: b.responsable.apellido,
            }
          : null,
        subactivities: serializedSubs,
      };
    });

    const totalSubactivities = items.reduce((acc, x) => acc + x.subactivities.length, 0);
    const completedSubactivities = items.reduce(
      (acc, x) =>
        acc + x.subactivities.filter((s) => s.estado === ActivityEstado.COMPLETADA).length,
      0,
    );
    const horasRegistradas = items.reduce(
      (acc, x) =>
        acc +
        x.subactivities.reduce((inner, s) => inner + s.horasRegistradas, 0),
      0,
    );

    return {
      project: {
        id: project.id,
        nombreProyecto: project.nombreProyecto,
        idSupervisorAsignado: project.idSupervisorAsignado,
      },
      stats: {
        totalBaseActivities: items.length,
        assignedBaseActivities: items.filter((x) => !!x.idResponsable).length,
        totalSubactivities,
        completedSubactivities,
        horasRegistradas: Math.round(horasRegistradas * 100) / 100,
      },
      items,
    };
  }
}
