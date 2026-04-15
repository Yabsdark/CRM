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

/**
 * KPIs solo con datos locales. Solo suma dinero si existe `costoEstimado` explícito en la actividad.
 * `dispApprox`: suma de (cot - reg/plan*cot) por actividad con costo y plan > 0.
 */
export function computeActividadesKpis(
  acts: Actividad[],
  canEcon: boolean,
): DashboardKpisClient {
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
    const cot = activityExplicitCosto(a);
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
 * Combina agregados del servidor (totales, horas sobre el conjunto filtrado) con
 * económicos calculados en cliente (el backend devuelve `dispApprox: 0` fijo).
 */
/** Formato uniforme para horas en KPI (h reg / plan), estilo H:MM. */
export function formatKpiHoursPair(reg: number, plan: number): string {
  const r = Number.isFinite(reg) ? reg : 0;
  const p = Number.isFinite(plan) ? plan : 0;
  return `${formatDecimalHoursAsHM(r)} h / ${formatDecimalHoursAsHM(p)} h`;
}

export function mergeDashboardKpis(
  server: ActivitiesQueryStats | null | undefined,
  clientFiltered: Actividad[],
  canEcon: boolean,
): DashboardKpiRowModel {
  const econ = computeActividadesKpis(clientFiltered, canEcon);
  if (!server) {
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
  return {
    total: server.total,
    pendientes: server.pendientes,
    atrasadas: server.atrasadas,
    activasCount: server.activasCount,
    hReg: server.hReg,
    hPlan: server.hPlan,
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
