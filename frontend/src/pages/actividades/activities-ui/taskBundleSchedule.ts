import type { Actividad } from '../../../lib/api';

function parseNoon(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = new Date(`${iso}T12:00:00`).getTime();
  return Number.isNaN(t) ? null : t;
}

/** "Fin" de una tarea: vence, revisión o inicio. */
function taskEndMs(t: Actividad): number | null {
  return (
    parseNoon(t.revisionHasta) ??
    parseNoon(t.revisionDesde) ??
    parseNoon(t.inicioPlaneado)
  );
}

export type TaskBundleSchedule = {
  inicioIso: string | null;
  revIso: string | null;
  venceIso: string | null;
  rangeStartMs: number | null;
  rangeEndMs: number | null;
};

/**
 * A partir de la actividad raíz y las subtareas (mismo lote), calcula
 * inicio mínimo, vencimiento máximo y la revisión más temprana.
 */
export function computeTaskBundleSchedule(tasks: Actividad[]): TaskBundleSchedule {
  if (tasks.length === 0) {
    return {
      inicioIso: null,
      revIso: null,
      venceIso: null,
      rangeStartMs: null,
      rangeEndMs: null,
    };
  }
  let minStart: number | null = null;
  let maxEnd: number | null = null;
  const revDates: number[] = [];
  for (const t of tasks) {
    const s = parseNoon(t.inicioPlaneado);
    if (s != null && (minStart == null || s < minStart)) {
      minStart = s;
    }
    const rd = parseNoon(t.revisionDesde);
    const rh = parseNoon(t.revisionHasta);
    if (rd != null) revDates.push(rd);
    if (rh != null) revDates.push(rh);
    const e = taskEndMs(t);
    if (e != null && (maxEnd == null || e > maxEnd)) {
      maxEnd = e;
    }
  }
  let minRev: number | null = null;
  for (const x of revDates) {
    if (minRev == null || x < minRev) minRev = x;
  }
  if (minStart != null && maxEnd != null && maxEnd < minStart) {
    maxEnd = minStart;
  }
  const dInicio = minStart != null ? new Date(minStart) : null;
  const dVence = maxEnd != null ? new Date(maxEnd) : null;
  const dRev = minRev != null ? new Date(minRev) : null;
  const toYmd = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  return {
    inicioIso: dInicio ? toYmd(dInicio) : null,
    revIso: dRev ? toYmd(dRev) : null,
    venceIso: dVence ? toYmd(dVence) : null,
    rangeStartMs: minStart,
    rangeEndMs: maxEnd,
  };
}

/**
 * 0..1: posición de «hoy» entre inicio y fin del rango, o null si no aplica.
 */
const EN_LISTO_REVISAR = new Set(['LISTO_REVISAR_A', 'LISTO_REVISAR_B']);

function isTaskPastDue(t: Actividad): boolean {
  if (t.estado === 'COMPLETADA' || t.estado === 'DADA_BAJA') return false;
  const due = t.revisionHasta ?? t.revisionDesde;
  if (!due) return false;
  const d = new Date(`${due}T12:00:00`);
  if (Number.isNaN(d.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return d.getTime() < today.getTime();
}

export type SubtaskBundleRollup = {
  /** Incluye matriz + subtareas (mismo lote que el cronograma). */
  total: number;
  /** Filas con idActividadPadre (solo subtareas). */
  subCount: number;
  enListoRevisar: number;
  enProgreso: number;
  completadas: number;
  pendientes: number;
  otras: number;
  atrasadas: number;
};

/**
 * Conteos por estado operativo para el resumen del cronograma (tablero Kanban).
 */
export function computeSubtaskBundleRollup(tasks: Actividad[]): SubtaskBundleRollup {
  let enListoRevisar = 0;
  let enProgreso = 0;
  let completadas = 0;
  let pendientes = 0;
  let otras = 0;
  let atrasadas = 0;
  const subCount = tasks.filter((t) => Boolean(t.idActividadPadre)).length;
  for (const t of tasks) {
    const e = t.estado;
    if (EN_LISTO_REVISAR.has(e)) enListoRevisar++;
    else if (e === 'EN_PROGRESO') enProgreso++;
    else if (e === 'COMPLETADA') completadas++;
    else if (e === 'PENDIENTE') pendientes++;
    else otras++;
    if (isTaskPastDue(t)) atrasadas++;
  }
  return {
    total: tasks.length,
    subCount,
    enListoRevisar,
    enProgreso,
    completadas,
    pendientes,
    otras,
    atrasadas,
  };
}

export type BundleEstadoResumen = {
  /** Texto principal bajo el hito Estado. */
  titulo: string;
  /** Texto secundario (atrasos, detalle). */
  detalle?: string;
  /** Marca visual del círculo. */
  mark: 'check' | 'pending' | 'danger' | 'blocked';
};

/**
 * Síntesis de fase operativa alineada con el tablero de subtareas.
 */
export function bundleEstadoResumen(tasks: Actividad[]): BundleEstadoResumen {
  if (tasks.length === 0) {
    return { titulo: '—', mark: 'pending' };
  }
  const r = computeSubtaskBundleRollup(tasks);
  if (r.atrasadas > 0) {
    return {
      titulo: 'Con atraso',
      detalle: `${r.atrasadas}/${r.total} con vencimiento pasado`,
      mark: 'danger',
    };
  }
  if (r.enListoRevisar > 0) {
    return {
      titulo: 'En revisión',
      detalle: `${r.enListoRevisar} tarea${r.enListoRevisar === 1 ? '' : 's'} en cola de revisión`,
      mark: 'pending',
    };
  }
  const allDone = tasks.every(
    (t) => t.estado === 'COMPLETADA' || t.estado === 'DADA_BAJA',
  );
  if (allDone) {
    return { titulo: 'Completado', mark: 'check' };
  }
  if (r.enProgreso > 0) {
    return {
      titulo: 'En ejecución',
      detalle: `${r.enProgreso} en progreso · ${r.pendientes} pendientes`,
      mark: 'pending',
    };
  }
  return {
    titulo: 'En curso',
    detalle: r.pendientes > 0 ? `${r.pendientes} pendientes` : undefined,
    mark: 'pending',
  };
}

export function todayBetweenRangePct(
  rangeStartMs: number | null,
  rangeEndMs: number | null,
): number | null {
  if (
    rangeStartMs == null ||
    rangeEndMs == null ||
    rangeEndMs <= rangeStartMs
  ) {
    return null;
  }
  const today = new Date();
  const now = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
    12,
    0,
    0,
  ).getTime();
  if (now <= rangeStartMs) return 0;
  if (now >= rangeEndMs) return 1;
  return (now - rangeStartMs) / (rangeEndMs - rangeStartMs);
}
