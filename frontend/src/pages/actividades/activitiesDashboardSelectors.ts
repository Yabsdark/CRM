import type { Actividad, ActivitiesQueryStats } from '../../lib/api';
import { formatDecimalHoursAsHM } from '../../lib/hoursFormat';

/** Coincide con `ActivitiesQueryDto` / `findQuery` del backend (misma semántica de filtro). */
export type ActivityQueryLike = {
  q?: string;
  idEmpresa?: string;
  idProyecto?: string;
  idActividadBaseProyecto?: string;
  estado?: string;
  urgencia?: 'atrasadas' | 'criticas';
  vence14?: boolean;
};

export function parseHours(n: string | number | undefined): number {
  if (n === undefined || n === null || n === '') return 0;
  const x = typeof n === 'string' ? parseFloat(n) : Number(n);
  return Number.isFinite(x) ? x : 0;
}

/** Importe explícito en actividad (`costo_estimado`); no usa presupuesto de proyecto. */
export function activityExplicitCosto(
  a: Actividad,
): number | null {
  const raw = a.costoEstimado;
  if (raw === undefined || raw === null || raw === '') return null;
  const x = typeof raw === 'string' ? parseFloat(raw) : Number(raw);
  if (!Number.isFinite(x) || x <= 0) return null;
  return x;
}

/** Soporta importes con símbolos/espacios/separadores (ej. "$ 1,250,000.50"). */
function parseMoneyNum(n: string | number | null | undefined): number | null {
  if (n === undefined || n === null || n === '') return null;
  if (typeof n === 'number') return Number.isFinite(n) ? n : null;
  const raw = String(n).trim();
  if (!raw) return null;
  const cleaned = raw.replace(/[^\d.,-]/g, '');
  if (!cleaned) return null;
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  const decimalSep =
    lastComma > lastDot ? ',' : lastDot > lastComma ? '.' : null;
  let normalized = cleaned;
  if (decimalSep === ',') {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (decimalSep === '.') {
    normalized = cleaned.replace(/,/g, '');
  } else {
    normalized = cleaned.replace(/[.,]/g, '');
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parsePresupuestoDisponibleManual(
  raw: string | null | undefined,
): number | null {
  if (raw == null || raw === '') return null;
  const n = parseFloat(String(raw));
  return Number.isFinite(n) ? n : null;
}

function aggregateProjectTasksPlanReg(tasks: Actividad[]): {
  plan: number;
  reg: number;
} {
  let plan = 0;
  let reg = 0;
  for (const t of tasks) {
    plan += parseHours(t.duracionEstimadaHoras);
    reg += t.horasRegistradas ?? 0;
  }
  return { plan, reg };
}

function projectBudgetHours(
  proyecto: NonNullable<Actividad['proyecto']>,
  tasks: Actividad[],
): number {
  const base = proyecto.horasPlaneadasBase;
  if (base != null && base !== '') {
    const p = parseHours(base);
    if (p > 0) return p;
  }
  return aggregateProjectTasksPlanReg(tasks).plan;
}

/**
 * Presupuesto de proyecto (misma prioridad que la tabla de actividades):
 * `presupuestoVenta` del proyecto; si falta, suma costos explícitos de tareas;
 * si aún falta, suma disponible manual de actividades.
 */
function projectBudgetFallbackFromTasks(tasks: Actividad[]): {
  amount: number;
  source: 'activity_cost' | 'activity_manual_disponible';
} | null {
  let sumCostoExplicito = 0;
  let sumDisponibleManual = 0;
  for (const t of tasks) {
    const explicit = parseMoneyNum(t.costoEstimado);
    if (explicit != null && explicit > 0) sumCostoExplicito += explicit;
    const manual = parsePresupuestoDisponibleManual(t.presupuestoDisponibleManual);
    if (manual != null && manual > 0) sumDisponibleManual += manual;
  }
  if (sumCostoExplicito > 0) {
    return { amount: sumCostoExplicito, source: 'activity_cost' };
  }
  if (sumDisponibleManual > 0) {
    return {
      amount: sumDisponibleManual,
      source: 'activity_manual_disponible',
    };
  }
  return null;
}

function tasksInProjectLookup(
  lookupActs: Actividad[],
  idProyecto: string,
): Actividad[] {
  return lookupActs.filter(
    (x) => x.idProyecto === idProyecto && x.activo !== false,
  );
}

/**
 * Monto de referencia por actividad: `costoEstimado` explícito, o parte del
 * presupuesto del proyecto prorrateada por horas plan de la tarea / horas
 * base del proyecto (alineado con `ActividadesTableTree`).
 */
export function activityReferenceCosto(
  a: Actividad,
  lookupActs: Actividad[],
): number | null {
  const explicit = activityExplicitCosto(a);
  if (explicit != null) return explicit;
  const pid = a.idProyecto;
  if (!pid) return null;
  const tasks = tasksInProjectLookup(lookupActs, pid);
  if (tasks.length === 0) return null;
  const proyecto =
    a.proyecto ?? tasks.find((t) => t.proyecto)?.proyecto ?? null;
  if (!proyecto) return null;
  const projectBudgetExplicit = parseMoneyNum(proyecto.presupuestoVenta);
  const projectBudgetFallback = projectBudgetFallbackFromTasks(tasks);
  const cotizadoProyecto =
    projectBudgetExplicit ?? projectBudgetFallback?.amount ?? null;
  if (cotizadoProyecto == null || cotizadoProyecto <= 0) return null;
  const budgetH = projectBudgetHours(proyecto, tasks);
  const plan = parseHours(a.duracionEstimadaHoras);
  if (budgetH <= 0 || plan <= 0) return null;
  return (plan / budgetH) * cotizadoProyecto;
}

export function isPastDueDate(iso: string): boolean {
  const d = new Date(`${iso}T12:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return d < today;
}

export function daysFromToday(iso: string): number | null {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86400000);
}

export function isAtrasadaAct(a: Actividad): boolean {
  if (a.estado === 'COMPLETADA' || a.estado === 'DADA_BAJA') return false;
  const due = a.revisionHasta ?? a.revisionDesde;
  if (!due) return false;
  return isPastDueDate(due);
}

export function isCriticaVentana(a: Actividad): boolean {
  if (a.estado === 'COMPLETADA' || a.estado === 'DADA_BAJA') return false;
  const due = a.revisionHasta ?? a.revisionDesde;
  if (!due) return false;
  const days = daysFromToday(due);
  return days !== null && days >= 0 && days <= 3;
}

/** Base para chips de urgencia: mismos filtros que la query, sin urgencia ni vence14. */
export function getBaseFilteredActivities(
  list: Actividad[],
  d: Pick<
    ActivityQueryLike,
    'q' | 'idEmpresa' | 'idProyecto' | 'idActividadBaseProyecto' | 'estado'
  >,
): Actividad[] {
  return filterActivitiesLikeQuery(list, {
    q: d.q,
    idEmpresa: d.idEmpresa,
    idProyecto: d.idProyecto,
    idActividadBaseProyecto: d.idActividadBaseProyecto,
    estado: d.estado,
  });
}

/**
 * Filtro alineado con la API `POST /activities/query` (búsqueda: título o razón social).
 */
export function filterActivitiesLikeQuery(
  list: Actividad[],
  d: ActivityQueryLike,
): Actividad[] {
  let out = list;
  const q = d.q?.trim();
  if (q) {
    const ql = q.toLowerCase();
    out = out.filter((a) => {
      const tit = (a.titulo ?? '').toLowerCase();
      const emp = (a.empresa?.razonSocial ?? '').toLowerCase();
      return tit.includes(ql) || emp.includes(ql);
    });
  }
  if (d.idEmpresa) {
    out = out.filter((a) => a.idEmpresa === d.idEmpresa);
  }
  if (d.idProyecto) {
    out = out.filter((a) => a.proyecto?.id === d.idProyecto);
  }
  if (d.idActividadBaseProyecto) {
    out = out.filter((a) => a.idActividadBaseProyecto === d.idActividadBaseProyecto);
  }
  if (d.estado) {
    out = out.filter((a) => a.estado === d.estado);
  }
  if (d.urgencia === 'atrasadas') {
    out = out.filter(isAtrasadaAct);
  }
  if (d.urgencia === 'criticas') {
    out = out.filter(isCriticaVentana);
  }
  if (d.vence14) {
    const limit = new Date();
    limit.setDate(limit.getDate() + 14);
    const limitT = limit.getTime();
    out = out.filter((a) => {
      if (!a.revisionHasta) return false;
      const dt = new Date(`${a.revisionHasta}T12:00:00`).getTime();
      return dt <= limitT;
    });
  }
  return out;
}

function countVence14Operativas(
  base: Actividad[],
): number {
  const limit = new Date();
  limit.setDate(limit.getDate() + 14);
  const limitT = limit.getTime();
  let n = 0;
  for (const a of base) {
    if (a.estado === 'COMPLETADA' || a.estado === 'DADA_BAJA') continue;
    if (!a.revisionHasta) continue;
    const d = new Date(`${a.revisionHasta}T12:00:00`).getTime();
    if (d <= limitT) n += 1;
  }
  return n;
}

export function getUrgencyCounts(
  baseFilteredActivities: Actividad[],
): { atrasadas: number; criticas: number; vence14: number } {
  return {
    atrasadas: baseFilteredActivities.filter(isAtrasadaAct).length,
    criticas: baseFilteredActivities.filter(isCriticaVentana).length,
    vence14: countVence14Operativas(baseFilteredActivities),
  };
}

export function getFinalFilteredActivities(
  list: Actividad[],
  d: ActivityQueryLike,
): Actividad[] {
  return filterActivitiesLikeQuery(list, d);
}

export type DashboardKpisClient = {
  total: number;
  pendientes: number;
  porVencer: number;
  atrasadas: number;
  activasCount: number;
  hReg: number;
  hPlan: number;
  cotSum: number;
  dispApprox: number;
};

export type ComputeActividadesKpisOpts = {
  /** Lista completa (o suficiente) para prorratear presupuesto por proyecto; por defecto `acts`. */
  projectLookupActs?: Actividad[];
};

/**
 * KPIs en cliente. Costo de referencia: `costoEstimado` explícito o parte del
 * presupuesto del proyecto (misma lógica que la tabla de actividades).
 * `dispApprox`: suma de (cot - reg/plan*cot) por actividad con costo y plan > 0.
 */
export function computeActividadesKpis(
  acts: Actividad[],
  canEcon: boolean,
  opts?: ComputeActividadesKpisOpts,
): DashboardKpisClient {
  const lookup = opts?.projectLookupActs ?? acts;
  const total = acts.length;
  const pendientes = acts.filter((a) =>
    ['PENDIENTE', 'EN_PROGRESO'].includes(a.estado),
  ).length;
  let atrasadas = 0;
  let porVencer = 0;
  let hReg = 0;
  let hPlan = 0;
  let cotSum = 0;
  let dispApprox = 0;
  for (const a of acts) {
    hReg += a.horasRegistradas ?? 0;
    hPlan += parseHours(a.duracionEstimadaHoras);
    if (a.estado === 'COMPLETADA' || a.estado === 'DADA_BAJA') continue;
    const due = a.revisionHasta ?? a.revisionDesde;
    if (due) {
      if (isPastDueDate(due)) atrasadas += 1;
      else {
        const days = daysFromToday(due);
        if (days !== null && days >= 0 && days <= 14) porVencer += 1;
      }
    }
    if (!canEcon) continue;
    const cot = activityReferenceCosto(a, lookup);
    if (cot === null) continue;
    cotSum += cot;
    const plan = parseHours(a.duracionEstimadaHoras);
    const reg = a.horasRegistradas ?? 0;
    if (plan > 0 && cot > 0) {
      dispApprox += cot - (reg / plan) * cot;
    }
  }
  const disp = Number.isFinite(dispApprox) && !Number.isNaN(dispApprox) ? dispApprox : 0;
  return {
    total,
    pendientes,
    porVencer,
    atrasadas,
    activasCount: acts.filter(
      (a) => a.estado !== 'COMPLETADA' && a.estado !== 'DADA_BAJA',
    ).length,
    hReg,
    hPlan,
    cotSum,
    dispApprox: Math.max(0, disp),
  };
}

export type DashboardKpiRowModel = {
  total: number;
  pendientes: number;
  atrasadas: number;
  activasCount: number;
  hReg: number;
  hPlan: number;
  dispApprox: number;
};

/**
 * KPIs alineados al mismo subconjunto que la tabla, export CSV y widgets:
 * siempre se calculan desde `clientFiltered` (resultado de filtros en cliente).
 *
 * Los `stats` del servidor se ignoran para cifras mostradas, para evitar
 * desalineación con lo que el usuario ve al aplicar filtros / vista actual.
 */
/** Formato uniforme para horas en KPI (h reg / plan), estilo H:MM. */
export function formatKpiHoursPair(reg: number, plan: number): string {
  const r = Number.isFinite(reg) ? reg : 0;
  const p = Number.isFinite(plan) ? plan : 0;
  return `${formatDecimalHoursAsHM(r)} h / ${formatDecimalHoursAsHM(p)} h`;
}

export function mergeDashboardKpis(
  _server: ActivitiesQueryStats | null | undefined,
  clientFiltered: Actividad[],
  canEcon: boolean,
  opts?: ComputeActividadesKpisOpts,
): DashboardKpiRowModel {
  const econ = computeActividadesKpis(clientFiltered, canEcon, opts);
  return {
    total: econ.total,
    pendientes: econ.pendientes,
    atrasadas: econ.atrasadas,
    activasCount: econ.activasCount,
    hReg: econ.hReg,
    hPlan: econ.hPlan,
    dispApprox: econ.dispApprox,
  };
}

export function getStatusDistribution(
  activities: Actividad[],
): { estado: string; count: number }[] {
  const m = new Map<string, number>();
  for (const a of activities) {
    m.set(a.estado, (m.get(a.estado) ?? 0) + 1);
  }
  return [...m.entries()]
    .map(([estado, count]) => ({ estado, count }))
    .sort((a, b) => b.count - a.count);
}

export function getUpcomingDeadlines(
  activities: Actividad[],
  limit = 6,
): Actividad[] {
  return [...activities]
    .filter(
      (a) =>
        a.estado !== 'COMPLETADA' &&
        a.estado !== 'DADA_BAJA' &&
        (a.revisionHasta || a.revisionDesde),
    )
    .sort((a, b) => {
      const da = new Date(
        `${a.revisionHasta ?? a.revisionDesde}T12:00:00`,
      ).getTime();
      const db = new Date(
        `${b.revisionHasta ?? b.revisionDesde}T12:00:00`,
      ).getTime();
      return da - db;
    })
    .slice(0, limit);
}

export function getFocusTeamSummary(
  activities: Actividad[],
  topN = 4,
): { id: string; label: string; count: number }[] {
  const m = new Map<string, { label: string; count: number }>();
  for (const a of activities) {
    const id = a.idResponsable;
    const p = a.responsable;
    const label = p
      ? `${p.nombre} ${p.apellido}`.trim()
      : id.slice(0, 8);
    const r = m.get(id);
    if (r) r.count += 1;
    else m.set(id, { label, count: 1 });
  }
  return [...m.entries()]
    .map(([id, v]) => ({ id, label: v.label, count: v.count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, topN);
}
