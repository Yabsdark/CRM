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
import { TeamService } from '../team/team.service';
import { EvaluationAssignment } from './entities/evaluation-assignment.entity';
import { EvaluationCriterion } from './entities/evaluation-criterion.entity';
import { EvaluationCycle } from './entities/evaluation-cycle.entity';
import { EvaluationResponse } from './entities/evaluation-response.entity';
import { EvaluationTemplate } from './entities/evaluation-template.entity';
import {
  CreateAssignmentDto,
  CreateEvaluationCycleDto,
  CreateEvaluationTemplateDto,
  PatchAssignmentBajaDto,
  PatchEvaluationCycleDto,
  SaveResponsesDto,
} from './dto/evaluation.dto';
import { DEFAULT_KPI_CRITERIA_SEED } from './evaluation-kpi-defaults';
import {
  FED_INSTITUTIONAL_CRITERIA_SEED,
  FED_TEMPLATE_NOMBRE,
} from './evaluation-fed-institutional.seed';

const DEFAULT_TEMPLATE_NOMBRE = 'Desempeño general (plantilla base)';

/** Ciclo OPEN único para evaluación mensual (sin que el usuario configure plantillas/ciclos). */
const EVAL_MONTHLY_CYCLE_NAME = 'Evaluación mensual FED (automática)';

type FedWeightRow = {
  etiqueta: string;
  bloque: string;
  score: number;
  peso: number;
  escalaMin: number;
  escalaMax: number;
  textoAyuda: string | null;
};

@Injectable()
export class EvaluationsService {
  constructor(
    @InjectRepository(EvaluationTemplate)
    private readonly templates: Repository<EvaluationTemplate>,
    @InjectRepository(EvaluationCriterion)
    private readonly criteria: Repository<EvaluationCriterion>,
    @InjectRepository(EvaluationCycle)
    private readonly cycles: Repository<EvaluationCycle>,
    @InjectRepository(EvaluationAssignment)
    private readonly assignments: Repository<EvaluationAssignment>,
    @InjectRepository(EvaluationResponse)
    private readonly responses: Repository<EvaluationResponse>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly team: TeamService,
  ) {}

  private buildFedWeightsFromRespuestas(
    respuestas: EvaluationResponse[],
  ): FedWeightRow[] | null {
    if (!respuestas?.length) return null;
    const weights: FedWeightRow[] = [];
    for (const r of respuestas) {
      if (!r.criterio) return null;
      weights.push({
        etiqueta: r.criterio.etiqueta,
        bloque: r.criterio.bloque,
        score: r.score,
        peso: Number(r.criterio.peso),
        escalaMin: r.criterio.escalaMin,
        escalaMax: r.criterio.escalaMax,
        textoAyuda: r.criterio.textoAyuda ?? null,
      });
    }
    return weights;
  }

  private computeFedIndice100(weights: FedWeightRow[]): number {
    const sumW = weights.reduce((s, w) => s + w.peso, 0) || 1;
    const weighted =
      weights.reduce((s, w) => {
        const norm = (w.score - w.escalaMin) / (w.escalaMax - w.escalaMin || 1);
        return s + norm * (w.peso / sumW);
      }, 0) * 100;
    return Math.round(weighted * 100) / 100;
  }

  private computeFedPorBloque(weights: FedWeightRow[]): Record<string, number> {
    const byBlock = new Map<string, FedWeightRow[]>();
    for (const w of weights) {
      const k = w.bloque.trim();
      const arr = byBlock.get(k) ?? [];
      arr.push(w);
      byBlock.set(k, arr);
    }
    const out: Record<string, number> = {};
    for (const [bloque, ws] of byBlock) {
      const sumW = ws.reduce((s, x) => s + x.peso, 0) || 1;
      const v =
        ws.reduce((s, x) => {
          const norm =
            (x.score - x.escalaMin) / (x.escalaMax - x.escalaMin || 1);
          return s + norm * (x.peso / sumW);
        }, 0) * 100;
      out[bloque] = Math.round(v * 100) / 100;
    }
    return out;
  }

  private computeFedMetrics(weights: FedWeightRow[]): {
    indiceFed100: number;
    fedPorBloque: Record<string, number>;
  } {
    return {
      indiceFed100: this.computeFedIndice100(weights),
      fedPorBloque: this.computeFedPorBloque(weights),
    };
  }

  private async criteriaCountByTemplateIds(
    ids: string[],
  ): Promise<Map<string, number>> {
    if (ids.length === 0) return new Map();
    const rows = await this.criteria
      .createQueryBuilder('c')
      .select('c.idTemplate', 'idTemplate')
      .addSelect('COUNT(c.id)', 'cnt')
      .where('c.idTemplate IN (:...ids)', { ids })
      .groupBy('c.idTemplate')
      .getRawMany<{ idTemplate: string; cnt: string }>();
    const m = new Map<string, number>();
    for (const r of rows) {
      m.set(r.idTemplate, parseInt(r.cnt, 10));
    }
    return m;
  }

  private assignmentToListDto(
    a: EvaluationAssignment,
    templateCritCount: number | null,
  ): Record<string, unknown> {
    let indiceFed100: number | null = null;
    let fedPorBloque: Record<string, number> | null = null;
    const n = templateCritCount ?? 0;
    if (
      n > 0 &&
      a.respuestas?.length === n &&
      a.respuestas.every((r) => r.criterio)
    ) {
      const w = this.buildFedWeightsFromRespuestas(a.respuestas);
      if (w?.length) {
        const m = this.computeFedMetrics(w);
        indiceFed100 = m.indiceFed100;
        fedPorBloque = m.fedPorBloque;
      }
    }
    return {
      id: a.id,
      idCiclo: a.idCiclo,
      idEvaluador: a.idEvaluador,
      idEvaluado: a.idEvaluado,
      periodoMes: a.periodoMes,
      estado: a.estado,
      submittedAt: a.submittedAt,
      fechaEvaluacion: a.fechaEvaluacion,
      respuestasModificadasAt: a.respuestasModificadasAt,
      activo: a.activo,
      fechaBaja: a.fechaBaja,
      motivoBaja: a.motivoBaja,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
      evaluado: a.evaluado,
      evaluador: a.evaluador,
      ciclo: a.ciclo,
      indiceFed100,
      fedPorBloque,
    };
  }

  /** Primer día del mes (YYYY-MM-01). Si no viene, mes UTC actual. */
  resolvePeriodoMes(input?: string | null): string {
    if (input?.trim()) {
      const d = input.trim().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
        throw new BadRequestException(
          'periodoMes debe ser fecha ISO YYYY-MM-DD (día 01 del mes)',
        );
      }
      const parts = d.split('-').map(Number);
      const day = parts[2];
      if (day !== 1) {
        throw new BadRequestException(
          'periodoMes debe ser el primer día del mes (día 01)',
        );
      }
      return d;
    }
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, '0');
    return `${y}-${m}-01`;
  }

  private assertDirOrAdmin(u: User) {
    if (u.rol !== UserRole.DIRECCION && u.rol !== UserRole.SUPERADMIN) {
      throw new ForbiddenException();
    }
  }

  /** Nueva versión de plantilla con el mismo nombre (inmutabilidad de filas ya referenciadas). */
  async nextTemplateVersion(nombre: string): Promise<number> {
    const rows = await this.templates.find({
      where: { nombre },
      order: { version: 'DESC' },
      take: 1,
      select: ['version'],
    });
    return (rows[0]?.version ?? 0) + 1;
  }

  async assertCanEvaluate(evaluator: User, evaluateeId: string) {
    if (evaluator.id === evaluateeId) {
      throw new BadRequestException('No puedes evaluarte a ti mismo');
    }
    const ev = await this.users.findOne({ where: { id: evaluateeId } });
    if (!ev?.activo) throw new NotFoundException('Evaluado no encontrado');
    if (
      evaluator.rol === UserRole.DIRECCION ||
      evaluator.rol === UserRole.SUPERADMIN
    ) {
      return;
    }
    if (evaluator.rol === UserRole.SUPERVISOR) {
      if (ev.rol !== UserRole.RESPONSABLE) {
        throw new ForbiddenException(
          'Como supervisor solo puedes evaluar a responsables de tu equipo',
        );
      }
      await this.team.assertSupervisorHasResponsable(evaluator.id, evaluateeId);
      return;
    }
    throw new ForbiddenException();
  }

  /** Persiste plantilla + criterios (sin RBAC; uso interno y API de dirección). */
  private async persistTemplate(
    dto: CreateEvaluationTemplateDto,
  ): Promise<EvaluationTemplate> {
    const t = this.templates.create({
      nombre: dto.nombre,
      version: dto.version ?? 1,
    });
    const savedT = await this.templates.save(t);
    const critRows = dto.criterios.map((c, idx) =>
      this.criteria.create({
        idTemplate: savedT.id,
        bloque: c.bloque,
        etiqueta: c.etiqueta,
        textoAyuda: c.textoAyuda?.trim() ? c.textoAyuda.trim() : null,
        peso: String(c.peso ?? 1),
        orden: c.orden ?? idx,
        escalaMin: c.escalaMin ?? 1,
        escalaMax: c.escalaMax ?? 5,
      }),
    );
    await this.criteria.save(critRows);
    const full = await this.templates.findOne({
      where: { id: savedT.id },
      relations: ['criterios'],
    });
    if (!full) throw new NotFoundException();
    return full;
  }

  async createTemplate(viewer: User, dto: CreateEvaluationTemplateDto) {
    this.assertDirOrAdmin(viewer);
    return this.persistTemplate(dto);
  }

  /** Plantilla genérica; cada ejecución crea una **nueva fila** (version++) sin mutar plantillas usadas en ciclos pasados. */
  async seedDefaultTemplate(viewer: User) {
    this.assertDirOrAdmin(viewer);
    const version = await this.nextTemplateVersion(DEFAULT_TEMPLATE_NOMBRE);
    const dto: CreateEvaluationTemplateDto = {
      nombre: DEFAULT_TEMPLATE_NOMBRE,
      version,
      criterios: DEFAULT_KPI_CRITERIA_SEED.map((c) => ({
        bloque: c.bloque,
        etiqueta: c.etiqueta,
        peso: c.peso,
        orden: c.orden,
        escalaMin: c.escalaMin,
        escalaMax: c.escalaMax,
        textoAyuda: null,
      })),
    };
    return this.persistTemplate(dto);
  }

  /** Modelo institucional FED (12 indicadores); siempre nueva versión de plantilla. */
  async seedFedInstitutionalTemplate(viewer: User) {
    this.assertDirOrAdmin(viewer);
    const version = await this.nextTemplateVersion(FED_TEMPLATE_NOMBRE);
    const dto: CreateEvaluationTemplateDto = {
      nombre: FED_TEMPLATE_NOMBRE,
      version,
      criterios: FED_INSTITUTIONAL_CRITERIA_SEED.map((c) => ({
        bloque: c.bloque,
        etiqueta: c.etiqueta,
        peso: c.peso,
        orden: c.orden,
        escalaMin: c.escalaMin,
        escalaMax: c.escalaMax,
        textoAyuda: c.textoAyuda,
      })),
    };
    return this.persistTemplate(dto);
  }

  async listTemplates(viewer: User) {
    this.assertDirOrAdmin(viewer);
    return this.templates.find({
      order: { createdAt: 'DESC' },
      relations: ['criterios'],
    });
  }

  async createCycle(viewer: User, dto: CreateEvaluationCycleDto) {
    this.assertDirOrAdmin(viewer);
    if (dto.idTemplate) {
      await this.templates.findOneOrFail({ where: { id: dto.idTemplate } });
    }
    const c = this.cycles.create({
      nombre: dto.nombre,
      estado: dto.estado ?? 'DRAFT',
      idTemplate: dto.idTemplate ?? null,
      fechaInicio: dto.fechaInicio ?? null,
      fechaFin: dto.fechaFin ?? null,
    });
    return this.cycles.save(c);
  }

  async patchCycle(viewer: User, id: string, dto: PatchEvaluationCycleDto) {
    this.assertDirOrAdmin(viewer);
    const c = await this.cycles.findOne({ where: { id } });
    if (!c) throw new NotFoundException();
    if (dto.idTemplate !== undefined) {
      if (dto.idTemplate) {
        await this.templates.findOneOrFail({ where: { id: dto.idTemplate } });
      }
      c.idTemplate = dto.idTemplate;
    }
    if (dto.estado !== undefined) c.estado = dto.estado;
    if (dto.fechaInicio !== undefined) c.fechaInicio = dto.fechaInicio;
    if (dto.fechaFin !== undefined) c.fechaFin = dto.fechaFin;
    return this.cycles.save(c);
  }

  async listCycles(viewer: User) {
    if (
      viewer.rol === UserRole.DIRECCION ||
      viewer.rol === UserRole.SUPERADMIN
    ) {
      return this.cycles.find({ order: { createdAt: 'DESC' } });
    }
    return this.cycles.find({
      where: [{ estado: 'OPEN' }, { estado: 'CLOSED' }],
      order: { createdAt: 'DESC' },
    });
  }

  /** Última plantilla FED; si no hay ninguna, crea la versión 1 (12 rubros del modelo). */
  private async getOrCreateFedTemplate(): Promise<EvaluationTemplate> {
    const rows = await this.templates.find({
      where: { nombre: FED_TEMPLATE_NOMBRE },
      order: { version: 'DESC' },
      take: 1,
    });
    if (rows[0]) return rows[0];
    return this.persistTemplate({
      nombre: FED_TEMPLATE_NOMBRE,
      version: 1,
      criterios: FED_INSTITUTIONAL_CRITERIA_SEED.map((c) => ({
        bloque: c.bloque,
        etiqueta: c.etiqueta,
        peso: c.peso,
        orden: c.orden,
        escalaMin: c.escalaMin,
        escalaMax: c.escalaMax,
        textoAyuda: c.textoAyuda,
      })),
    });
  }

  /**
   * Ciclo OPEN fijo ligado al modelo FED. Se usa para todas las evaluaciones mensuales
   * cuando no se envía idCiclo. Idempotente (arranque del servidor / primer alta).
   */
  async ensureMonthlyEvaluationCycle(): Promise<EvaluationCycle> {
    const existing = await this.cycles.find({
      where: { nombre: EVAL_MONTHLY_CYCLE_NAME, estado: 'OPEN' },
      order: { createdAt: 'DESC' },
      take: 1,
    });
    const tpl = await this.getOrCreateFedTemplate();
    const c0 = existing[0];
    if (c0) {
      if (!c0.idTemplate) {
        c0.idTemplate = tpl.id;
        return this.cycles.save(c0);
      }
      return c0;
    }
    const c = this.cycles.create({
      nombre: EVAL_MONTHLY_CYCLE_NAME,
      estado: 'OPEN',
      idTemplate: tpl.id,
      fechaInicio: null,
      fechaFin: null,
    });
    return this.cycles.save(c);
  }

  async createAssignment(viewer: User, dto: CreateAssignmentDto) {
    const idCiclo =
      dto.idCiclo && dto.idCiclo.trim().length > 0
        ? dto.idCiclo
        : (await this.ensureMonthlyEvaluationCycle()).id;
    const ciclo = await this.cycles.findOne({ where: { id: idCiclo } });
    if (!ciclo) throw new NotFoundException('Ciclo no encontrado');
    if (ciclo.estado === 'CLOSED') {
      throw new BadRequestException('El ciclo está cerrado');
    }
    const evaluadorId = dto.idEvaluador ?? viewer.id;
    if (evaluadorId !== viewer.id) {
      this.assertDirOrAdmin(viewer);
    }
    const evaluador = await this.users.findOneOrFail({
      where: { id: evaluadorId },
    });
    await this.assertCanEvaluate(evaluador, dto.idEvaluado);
    const periodoMes = this.resolvePeriodoMes(dto.periodoMes);
    const exists = await this.assignments.findOne({
      where: {
        idCiclo,
        idEvaluador: evaluadorId,
        idEvaluado: dto.idEvaluado,
        periodoMes,
      },
    });
    if (exists) return exists;
    const row = this.assignments.create({
      idCiclo,
      idEvaluador: evaluadorId,
      idEvaluado: dto.idEvaluado,
      periodoMes,
      estado: 'DRAFT',
      submittedAt: null,
      fechaEvaluacion: null,
      respuestasModificadasAt: null,
      activo: true,
      fechaBaja: null,
      motivoBaja: null,
    });
    return this.assignments.save(row);
  }

  async listAssignmentsAsEvaluator(
    viewer: User,
    opts?: { incluirBajas?: boolean },
  ) {
    const incluir =
      viewer.rol === UserRole.SUPERADMIN && Boolean(opts?.incluirBajas);
    const rows = await this.assignments.find({
      where: {
        idEvaluador: viewer.id,
        ...(incluir ? {} : { activo: true }),
      },
      relations: ['evaluado', 'ciclo', 'respuestas', 'respuestas.criterio'],
      order: { createdAt: 'DESC' },
    });
    return this.mapAssignmentsToListDtos(rows);
  }

  async listAssignmentsAsEvaluatee(
    viewer: User,
    opts?: { incluirBajas?: boolean },
  ) {
    const incluir =
      viewer.rol === UserRole.SUPERADMIN && Boolean(opts?.incluirBajas);
    const rows = await this.assignments.find({
      where: {
        idEvaluado: viewer.id,
        ...(incluir ? {} : { activo: true }),
      },
      relations: ['evaluador', 'ciclo', 'respuestas', 'respuestas.criterio'],
      order: { createdAt: 'DESC' },
    });
    return this.mapAssignmentsToListDtos(rows);
  }

  async listInactiveAssignmentsSuperadmin(viewer: User) {
    if (viewer.rol !== UserRole.SUPERADMIN) {
      throw new ForbiddenException();
    }
    const rows = await this.assignments.find({
      where: { activo: false },
      relations: [
        'evaluador',
        'evaluado',
        'ciclo',
        'respuestas',
        'respuestas.criterio',
      ],
      order: { fechaBaja: 'DESC' },
    });
    return this.mapAssignmentsToListDtos(rows);
  }

  private async mapAssignmentsToListDtos(
    rows: EvaluationAssignment[],
  ): Promise<Record<string, unknown>[]> {
    const templateIds = [
      ...new Set(
        rows
          .map((r) => r.ciclo?.idTemplate)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const counts = await this.criteriaCountByTemplateIds(templateIds);
    return rows.map((a) => {
      const tid = a.ciclo?.idTemplate ?? null;
      const cnt = tid ? counts.get(tid) ?? null : null;
      return this.assignmentToListDto(a, cnt);
    });
  }

  async darDeBajaAsignacion(
    viewer: User,
    id: string,
    dto: PatchAssignmentBajaDto,
  ) {
    if (viewer.rol !== UserRole.SUPERADMIN) {
      throw new ForbiddenException();
    }
    const a = await this.assignments.findOne({ where: { id } });
    if (!a) throw new NotFoundException();
    if (!a.activo) {
      throw new BadRequestException('La asignación ya está dada de baja');
    }
    a.activo = false;
    a.fechaBaja = new Date();
    a.motivoBaja = dto.motivoBaja?.trim() ? dto.motivoBaja.trim() : null;
    await this.assignments.save(a);
    return this.getAssignmentDetail(viewer, id);
  }

  async reactivarAsignacion(viewer: User, id: string) {
    if (viewer.rol !== UserRole.SUPERADMIN) {
      throw new ForbiddenException();
    }
    const a = await this.assignments.findOne({ where: { id } });
    if (!a) throw new NotFoundException();
    if (a.activo) {
      throw new BadRequestException('La asignación ya está activa');
    }
    a.activo = true;
    a.fechaBaja = null;
    a.motivoBaja = null;
    await this.assignments.save(a);
    return this.getAssignmentDetail(viewer, id);
  }

  private async loadAssignmentAsEvaluator(viewer: User, id: string) {
    const a = await this.assignments.findOne({
      where: { id },
      relations: ['evaluador', 'evaluado', 'ciclo'],
    });
    if (!a) throw new NotFoundException();
    if (!a.activo) {
      throw new BadRequestException('Asignación dada de baja');
    }
    if (a.idEvaluador !== viewer.id) {
      throw new ForbiddenException();
    }
    return a;
  }

  private async loadForResponseWrite(
    viewer: User,
    id: string,
  ): Promise<EvaluationAssignment> {
    const a = await this.assignments.findOne({
      where: { id },
      relations: ['evaluador', 'evaluado', 'ciclo'],
    });
    if (!a) throw new NotFoundException();
    if (!a.activo && viewer.rol !== UserRole.SUPERADMIN) {
      throw new ForbiddenException();
    }
    const isEvaluator = a.idEvaluador === viewer.id;
    const canDirOrAdmin =
      viewer.rol === UserRole.DIRECCION || viewer.rol === UserRole.SUPERADMIN;
    if (a.estado === 'CLOSED') {
      throw new BadRequestException('La evaluación está cerrada');
    }
    if (a.estado === 'DRAFT') {
      if (!isEvaluator) throw new ForbiddenException();
      return a;
    }
    if (a.estado === 'SENT') {
      if (isEvaluator || canDirOrAdmin) return a;
      throw new ForbiddenException();
    }
    throw new BadRequestException('Estado de asignación no editable');
  }

  async getAssignmentDetail(viewer: User, id: string) {
    const a = await this.assignments.findOne({
      where: { id },
      relations: ['evaluador', 'evaluado', 'ciclo', 'respuestas', 'respuestas.criterio'],
    });
    if (!a) throw new NotFoundException();
    if (!a.activo && viewer.rol !== UserRole.SUPERADMIN) {
      throw new ForbiddenException();
    }
    if (a.idEvaluador === viewer.id) return this.withPlantilla(a);
    if (a.idEvaluado === viewer.id && (a.estado === 'SENT' || a.estado === 'CLOSED')) {
      return this.withPlantilla(a);
    }
    if (viewer.rol === UserRole.DIRECCION || viewer.rol === UserRole.SUPERADMIN) {
      return this.withPlantilla(a);
    }
    if (viewer.rol === UserRole.SUPERVISOR) {
      const team = await this.team.getResponsableIdsForSupervisor(viewer.id);
      if (team.includes(a.idEvaluado)) return this.withPlantilla(a);
    }
    throw new ForbiddenException();
  }

  private async withPlantilla(
    a: EvaluationAssignment,
  ): Promise<
    EvaluationAssignment & {
      criteriosPlantilla?: EvaluationCriterion[];
      indiceFed100?: number | null;
      fedPorBloque?: Record<string, number> | null;
    }
  > {
    let criteriosPlantilla: EvaluationCriterion[] | undefined;
    if (a.ciclo?.idTemplate) {
      criteriosPlantilla = await this.criteria.find({
        where: { idTemplate: a.ciclo.idTemplate },
        order: { orden: 'ASC' },
      });
    }
    let indiceFed100: number | null = null;
    let fedPorBloque: Record<string, number> | null = null;
    const nCrit = criteriosPlantilla?.length ?? 0;
    if (
      nCrit > 0 &&
      a.respuestas?.length === nCrit &&
      a.respuestas.every((r) => r.criterio)
    ) {
      const w = this.buildFedWeightsFromRespuestas(a.respuestas);
      if (w?.length) {
        const m = this.computeFedMetrics(w);
        indiceFed100 = m.indiceFed100;
        fedPorBloque = m.fedPorBloque;
      }
    }
    return Object.assign(a, {
      criteriosPlantilla,
      indiceFed100,
      fedPorBloque,
    });
  }

  async saveResponses(viewer: User, id: string, dto: SaveResponsesDto) {
    const a = await this.loadForResponseWrite(viewer, id);
    const wasSent = a.estado === 'SENT';
    const ciclo = await this.cycles.findOne({ where: { id: a.idCiclo } });
    if (!ciclo?.idTemplate) throw new BadRequestException('El ciclo no tiene plantilla');
    const crits = await this.criteria.find({
      where: { idTemplate: ciclo.idTemplate },
    });
    const byId = new Map(crits.map((c) => [c.id, c]));
    for (const it of dto.items) {
      const c = byId.get(it.idCriterio);
      if (!c) throw new BadRequestException('Criterio inválido para esta plantilla');
      if (it.score < c.escalaMin || it.score > c.escalaMax) {
        throw new BadRequestException(
          `Puntuación fuera de escala para "${c.etiqueta}" (${c.escalaMin}-${c.escalaMax})`,
        );
      }
    }
    for (const it of dto.items) {
      const existing = await this.responses.findOne({
        where: { idAsignacion: id, idCriterio: it.idCriterio },
      });
      if (existing) {
        existing.score = it.score;
        existing.comentario = it.comentario ?? null;
        await this.responses.save(existing);
      } else {
        await this.responses.save(
          this.responses.create({
            idAsignacion: id,
            idCriterio: it.idCriterio,
            score: it.score,
            comentario: it.comentario ?? null,
          }),
        );
      }
    }
    if (wasSent) {
      a.respuestasModificadasAt = new Date();
      await this.assignments.save(a);
    }
    return this.getAssignmentDetail(viewer, id);
  }

  async submit(viewer: User, id: string) {
    const a = await this.loadAssignmentAsEvaluator(viewer, id);
    if (a.estado !== 'DRAFT') {
      throw new BadRequestException('Ya enviada o cerrada');
    }
    const ciclo = await this.cycles.findOne({ where: { id: a.idCiclo } });
    if (!ciclo?.idTemplate) throw new BadRequestException('Ciclo sin plantilla');
    const crits = await this.criteria.find({
      where: { idTemplate: ciclo.idTemplate },
    });
    const answered = await this.responses.find({
      where: { idAsignacion: id },
    });
    const answeredIds = new Set(answered.map((r) => r.idCriterio));
    const missing = crits.filter((c) => !answeredIds.has(c.id));
    if (missing.length) {
      throw new BadRequestException(
        `Faltan respuestas por: ${missing.map((m) => m.etiqueta).join(', ')}`,
      );
    }
    const now = new Date();
    a.estado = 'SENT';
    a.submittedAt = now;
    a.fechaEvaluacion = now;
    await this.assignments.save(a);
    return this.getAssignmentDetail(viewer, id);
  }

  async summary(viewer: User, id: string) {
    const detail = await this.getAssignmentDetail(viewer, id);
    const n = detail.criteriosPlantilla?.length ?? 0;
    if (
      !detail.respuestas?.length ||
      !n ||
      detail.respuestas.length !== n
    ) {
      throw new BadRequestException(
        'Aún no hay respuestas completas para resumir',
      );
    }
    const weights = this.buildFedWeightsFromRespuestas(detail.respuestas);
    if (!weights?.length) {
      throw new BadRequestException('Aún no hay respuestas para resumir');
    }
    const indice100 = this.computeFedIndice100(weights);
    const porBloque = this.computeFedPorBloque(weights);
    const items = weights.map((w) => ({
      etiqueta: w.etiqueta,
      bloque: w.bloque,
      score: w.score,
      peso: w.peso,
      escalaMin: w.escalaMin,
      escalaMax: w.escalaMax,
      textoAyuda: w.textoAyuda,
    }));
    return { assignmentId: id, items, indice100, porBloque };
  }
}
