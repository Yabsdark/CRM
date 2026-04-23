import { getISOWeek, getISOWeekYear } from 'date-fns';
import { AnimatePresence, motion } from 'motion/react';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type CSSProperties,
} from 'react';
import type { Actividad, ActividadPersona } from '../../../lib/api';
import { computeTaskBundleSchedule } from './taskBundleSchedule';

const BG = 'bg-[#0f172a]';
const BG_INNER = 'bg-[#151e2e]';
const GRAD = {
  done: 'bg-gradient-to-b from-emerald-400/95 to-emerald-600/85',
  active: 'bg-gradient-to-b from-teal-400/90 to-teal-600/80',
  pending: 'bg-gradient-to-b from-slate-500/70 to-slate-700/70',
  baja: 'bg-gradient-to-b from-rose-400/50 to-rose-700/60',
  review: 'bg-gradient-to-b from-amber-400/75 to-amber-600/70',
  other: 'bg-gradient-to-b from-slate-500/60 to-slate-600/70',
} as const;

export type GanttZoom = 'ampliada' | 'estandar' | 'detalle';

const TXT = {
  titleSub: 'text-slate-300/95',
  label: 'text-slate-400',
  value: 'text-slate-200',
  valueMuted: 'text-slate-300',
  help: 'text-slate-400',
  helpStrong: 'text-slate-300',
} as const;

function parseNoon(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = new Date(`${iso}T12:00:00`).getTime();
  return Number.isNaN(t) ? null : t;
}

function endMs(t: Actividad): number | null {
  return (
    parseNoon(t.revisionHasta) ??
    parseNoon(t.revisionDesde) ??
    parseNoon(t.inicioPlaneado)
  );
}

function labelEstado(estado: string): string {
  const t = estado.replace(/_/g, ' ').toLowerCase();
  if (!t.trim()) return '—';
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function nombreCorto(p: ActividadPersona): string {
  return [p.nombre, p.apellido].filter(Boolean).join(' ').trim() || '—';
}

function responsableLabel(a: Actividad): string {
  const list =
    a.responsables && a.responsables.length > 0
      ? a.responsables
      : a.responsable
        ? [a.responsable]
        : [];
  if (list.length === 0) return 'Sin asignar';
  const first = nombreCorto(list[0]);
  if (list.length === 1) return first;
  return `${first} +${list.length - 1}`;
}

type RowModel = {
  a: Actividad;
  startMs: number;
  endMs: number;
  isSub: boolean;
};

function barStyle(estado: string): { grad: string; ring: string } {
  if (estado === 'COMPLETADA') {
    return { grad: GRAD.done, ring: 'ring-emerald-400/25' };
  }
  if (estado === 'DADA_BAJA') {
    return { grad: GRAD.baja, ring: 'ring-rose-400/20' };
  }
  if (estado === 'PENDIENTE' || !estado) {
    return { grad: GRAD.pending, ring: 'ring-slate-500/20' };
  }
  if (estado === 'EN_PROGRESO') {
    return { grad: GRAD.active, ring: 'ring-teal-400/25' };
  }
  if (estado.startsWith('LISTO_REVISAR')) {
    return { grad: GRAD.review, ring: 'ring-amber-400/25' };
  }
  return { grad: GRAD.other, ring: 'ring-slate-500/15' };
}

type MonthSegment = {
  id: string;
  widthPct: number;
  monthTitle: string;
  yearLine: string;
};

type WeekSegment = {
  id: string;
  widthPct: number;
  label: string;
  isoPart: string;
};

type DayTick = {
  id: string;
  leftPct: number;
  label: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  parentTitle: string;
  tasks: Actividad[];
  rangeStartMs: number | null;
  rangeEndMs: number | null;
};

const LEFT_MIN = 'min-w-[12.5rem] max-w-[20rem] sm:min-w-[16rem]';

function toMondayNoon(tMs: number): number {
  const c = new Date(tMs);
  c.setHours(12, 0, 0, 0);
  const dow = c.getDay();
  const toM = dow === 0 ? -6 : 1 - dow;
  c.setDate(c.getDate() + toM);
  return c.getTime();
}

function formatWeekLabel(visStartMs: number, visEndMs: number): { main: string; sub: string } {
  const a = new Date(visStartMs);
  const b = new Date(visEndMs);
  a.setHours(12, 0, 0, 0);
  b.setHours(12, 0, 0, 0);
  const main =
    a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()
      ? `${a.getDate()}–${b.getDate()} ${a.toLocaleDateString('es-MX', { month: 'short' })}`
      : `${a.getDate()} ${a.toLocaleDateString('es-MX', { month: 'short' })} – ${b.getDate()} ${b.toLocaleDateString('es-MX', { month: 'short' })}`;
  const wk0 = toMondayNoon(visStartMs);
  const wkD = new Date(wk0);
  wkD.setHours(12, 0, 0, 0);
  return {
    main,
    sub: `S${getISOWeek(wkD)}·${getISOWeekYear(wkD).toString().slice(-2)}`,
  };
}

/**
 * Gantt: meses + semanas + (días en zoom detalle), zoom del timeline, contraste de lectura reforzado.
 */
export function SubtasksGanttModal({
  open,
  onClose,
  parentTitle,
  tasks,
  rangeStartMs: rangeStartProp,
  rangeEndMs: rangeEndProp,
}: Props) {
  const titleId = useId();
  const [zoom, setZoom] = useState<GanttZoom>('estandar');

  useEffect(() => {
    if (open) {
      setZoom('estandar');
    }
  }, [open]);

  const gantt = useMemo(() => {
    const byRow: RowModel[] = [];
    for (const act of tasks) {
      const s = parseNoon(act.inicioPlaneado);
      const e = endMs(act);
      if (s == null) continue;
      const end = e == null || e < s ? s + 86400000 : e;
      byRow.push({
        a: act,
        startMs: s,
        endMs: end,
        isSub: Boolean(act.idActividadPadre),
      });
    }
    const sched = computeTaskBundleSchedule(tasks);
    let dataT0 = rangeStartProp ?? sched.rangeStartMs;
    let dataT1 = rangeEndProp ?? sched.rangeEndMs;
    for (const r of byRow) {
      if (dataT0 == null || r.startMs < dataT0) dataT0 = r.startMs;
      if (dataT1 == null || r.endMs > dataT1) dataT1 = r.endMs;
    }
    if (dataT0 == null) {
      dataT0 = Date.now() - 86400000 * 14;
    }
    if (dataT1 == null) {
      dataT1 = dataT0 + 86400000 * 30;
    }
    if (dataT1 <= dataT0) {
      dataT1 = dataT0 + 86400000;
    }

    const baseSpan = Math.max(86400000, dataT1 - dataT0);
    const zpad =
      zoom === 'ampliada'
        ? Math.max(86400000, baseSpan * 0.12)
        : zoom === 'estandar'
          ? Math.max(86400000, baseSpan * 0.04)
          : Math.max(86400000, baseSpan * 0.012);

    const t0 = dataT0 - zpad;
    const t1 = dataT1 + zpad;
    const span = t1 - t0;
    const spanDays = Math.max(1, span / 86400000);

    const onPct = (ms: number) => ((ms - t0) / (t1 - t0)) * 100;
    const wPct = (a: number, b: number) => Math.max(0.3, onPct(b) - onPct(a));

    const monthSegments: MonthSegment[] = [];
    const y0 = new Date(t0);
    const mStart = y0.getMonth();
    const yStart = y0.getFullYear();
    const y1d = new Date(t1);
    const mEnd = y1d.getMonth();
    const yEnd = y1d.getFullYear();

    for (let y = yStart; y <= yEnd; y++) {
      const m0 = y === yStart ? mStart : 0;
      const m1 = y === yEnd ? mEnd : 11;
      for (let m = m0; m <= m1; m++) {
        const first = new Date(y, m, 1, 12, 0, 0, 0);
        const last = new Date(y, m + 1, 0, 12, 0, 0, 0);
        const seg0 = Math.max(first.getTime(), t0);
        const seg1 = Math.min(last.getTime(), t1);
        if (seg1 <= seg0) {
          continue;
        }
        const widthPct = onPct(seg1) - onPct(seg0);
        if (widthPct <= 0) {
          continue;
        }
        monthSegments.push({
          id: `m-${y}-${m}`,
          widthPct,
          monthTitle: first.toLocaleDateString('es-MX', { month: 'long' }),
          yearLine: String(y),
        });
      }
    }
    if (monthSegments.length === 0) {
      const d = new Date(t0);
      monthSegments.push({
        id: 'm-fallback',
        widthPct: 100,
        monthTitle: d.toLocaleDateString('es-MX', { month: 'long' }),
        yearLine: String(d.getFullYear()),
      });
    }
    const totalMonthW = monthSegments.reduce((s, x) => s + x.widthPct, 0);
    if (totalMonthW > 0) {
      for (const m of monthSegments) {
        m.widthPct = (m.widthPct / totalMonthW) * 100;
      }
    }

    const weekSegments: WeekSegment[] = [];
    let wk = toMondayNoon(t0);
    if (wk < t0) {
      wk += 7 * 86400000;
    }
    for (let g = 0; g < 64 && wk < t1; g++) {
      const wEnd = wk + 7 * 86400000;
      const seg0 = Math.max(wk, t0);
      const seg1 = Math.min(wEnd, t1);
      if (seg1 > seg0) {
        const widthPct = onPct(seg1) - onPct(seg0);
        if (widthPct > 0) {
          const lastInSeg = Math.max(seg0, seg1 - 1);
          const { main, sub } = formatWeekLabel(seg0, lastInSeg);
          weekSegments.push({
            id: `w-${wk}`,
            widthPct,
            label: main,
            isoPart: sub,
          });
        }
      }
      wk += 7 * 86400000;
    }
    const totalWeekW = weekSegments.reduce((s, x) => s + x.widthPct, 0);
    if (totalWeekW > 0) {
      for (const w of weekSegments) {
        w.widthPct = (w.widthPct / totalWeekW) * 100;
      }
    }
    if (weekSegments.length === 0) {
      weekSegments.push({ id: 'w-f', widthPct: 100, label: '—', isoPart: '' });
    }

    const mondayPcts: number[] = [];
    const wm = new Date(t0);
    wm.setHours(12, 0, 0, 0);
    const daw = wm.getDay();
    const toM = daw === 0 ? -6 : 1 - daw;
    wm.setDate(wm.getDate() + toM);
    for (let k = 0; k < 64 && wm.getTime() < t1; k++) {
      if (wm.getTime() >= t0) {
        mondayPcts.push(onPct(wm.getTime()));
      }
      wm.setDate(wm.getDate() + 7);
    }

    const dayTicks: DayTick[] = [];
    const wantDays =
      zoom === 'detalle' && spanDays <= 100;
    if (wantDays) {
      const step = spanDays > 45 ? 2 : 1;
      let d = new Date(t0);
      d.setHours(12, 0, 0, 0);
      for (let i = 0; d.getTime() < t1 && i < 200; i += step) {
        const ms = d.getTime();
        if (ms >= t0) {
          const wd = d
            .toLocaleDateString('es-MX', { weekday: 'short' })
            .replace(/\./g, '');
          dayTicks.push({
            id: `d-${ms}`,
            leftPct: onPct(ms),
            label: `${d.getDate()} ${wd}`.trim(),
          });
        }
        d.setDate(d.getDate() + step);
      }
    }

    const sorted = [...byRow].sort((A, B) => {
      if (A.isSub !== B.isSub) {
        return A.isSub ? 1 : -1;
      }
      return A.startMs - B.startMs;
    });

    const noonToday = (() => {
      const t = new Date();
      return new Date(
        t.getFullYear(),
        t.getMonth(),
        t.getDate(),
        12,
        0,
        0,
      ).getTime();
    })();
    let todayPctVal = 0;
    if (noonToday < t0) {
      todayPctVal = 0;
    } else if (noonToday > t1) {
      todayPctVal = 100;
    } else {
      todayPctVal = onPct(noonToday);
    }

    const weekWPercent = (7 / spanDays) * 100;
    const dayPcts: number[] = [];
    if (zoom === 'detalle' && spanDays <= 100) {
      const d0 = new Date(t0);
      d0.setHours(12, 0, 0, 0);
      for (let h = 0; h < Math.ceil(spanDays) + 2; h++) {
        const dms = t0 + h * 86400000;
        if (dms >= t0 && dms < t1) {
          dayPcts.push(onPct(dms));
        }
      }
    }

    return {
      t0,
      t1,
      onPct,
      wPct,
      rows: sorted,
      monthSegments,
      weekSegments,
      dayTicks,
      dayPcts,
      mondayPcts,
      weekWPercent,
      todayPctVal,
      spanDays,
      dataSpanDays: (dataT1 - dataT0) / 86400000,
    };
  }, [tasks, rangeStartProp, rangeEndProp, zoom]);

  const onKey = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        onClose();
      }
    },
    [open, onClose],
  );
  useEffect(() => {
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onKey]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[240] flex items-center justify-center p-3 sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="presentation"
        >
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-[2px]"
            aria-label="Cerrar"
            onClick={onClose}
          />
          <motion.div
            className={`relative z-10 flex max-h-[min(90vh,820px)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-600/40 shadow-2xl shadow-black/50 ${BG}`}
            initial={{ y: 12, scale: 0.98, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 8, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
          >
            <div
              className={`flex flex-col gap-2 border-b border-slate-700/50 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 ${BG_INNER}`}
            >
              <div className="min-w-0">
                <h2
                  id={titleId}
                  className="text-[15px] font-semibold tracking-tight text-slate-100"
                >
                  Cronograma detallado (Gantt)
                </h2>
                <p className={`mt-0.5 line-clamp-2 text-xs leading-relaxed ${TXT.titleSub}`}>
                  {parentTitle} · inicio a fin planeado por tarea
                </p>
              </div>
              <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:shrink-0">
                <div
                  className="flex w-full sm:w-auto items-center justify-between gap-1 rounded-lg border border-slate-500/50 bg-slate-900/50 p-0.5"
                  role="group"
                  aria-label="Escala de tiempo"
                >
                  {(
                    [
                      { k: 'ampliada' as const, t: 'Amplia', d: 'Más contexto' },
                      { k: 'estandar' as const, t: 'Normal', d: 'Meses + semanas' },
                      { k: 'detalle' as const, t: 'Detalle', d: 'Más cerca, días si cabe' },
                    ] as const
                  ).map(({ k, t, d }) => (
                    <button
                      key={k}
                      type="button"
                      title={d}
                      className={`min-w-0 flex-1 rounded-md px-2 py-1 text-center text-[10px] font-semibold transition sm:flex-none sm:px-2.5 ${
                        zoom === k
                          ? 'bg-slate-700/90 text-slate-50 ring-1 ring-slate-500/60'
                          : 'text-slate-300 hover:bg-slate-800/80'
                      }`}
                      onClick={() => {
                        setZoom(k);
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="w-full rounded-lg border border-slate-600/50 bg-slate-800/30 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800/70 sm:w-auto"
                  onClick={onClose}
                >
                  Cerrar
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-auto">
              {gantt.rows.length === 0 ? (
                <p className={`p-6 text-sm ${TXT.valueMuted}`}>
                  Sin tareas con fecha de inicio en este lote. Añade fechas planeadas para ver el
                  gráfico.
                </p>
              ) : (
                <div className="p-3 sm:p-5">
                  <p className={`mb-3 text-[10px] leading-relaxed sm:text-[11px] ${TXT.help}`}>
                    <span className={TXT.helpStrong}>Eje en tres niveles</span> (mes, semana, y con
                    zoom <span className="font-medium text-slate-200/95">Detalle</span> también
                    días mientras el rango sea corto). Usa <span className="font-mono">Normal</span>{' '}
                    para un equilibrio entre detalle y lectura. Línea esmeralda: hoy.
                  </p>
                  <div className="overflow-x-auto rounded-xl border border-slate-700/35 bg-slate-950/40">
                    <div className="min-w-[min(100%,640px)] sm:min-w-[720px]">
                      <div className="grid grid-cols-1 sm:grid-cols-[minmax(15rem,18rem)_1fr]">
                        <div
                          className={`hidden shrink-0 sm:block ${LEFT_MIN} border-b border-slate-700/40 border-r border-slate-700/30 bg-slate-950/20 px-3 py-2`}
                        >
                          <p className={`text-[9px] font-bold uppercase tracking-[0.2em] ${TXT.valueMuted}`}>
                            Tarea
                          </p>
                          <p className={`mt-0.5 text-[9px] ${TXT.help}`}>
                            y responsable
                          </p>
                        </div>
                        <div className="border-b border-slate-700/40">
                          <div
                            className="relative min-h-11 border-b border-slate-600/20 bg-gradient-to-b from-slate-900/60 to-slate-950/40"
                            aria-hidden
                          >
                            <div className="absolute inset-0 flex">
                              {gantt.monthSegments.map((seg) => (
                                <div
                                  key={seg.id}
                                  className="flex flex-col items-center justify-center border-r border-slate-600/25 px-0.5 py-1.5 last:border-r-0"
                                  style={{ width: `${seg.widthPct}%` }}
                                >
                                  <span
                                    className={`w-full text-center text-[10px] font-semibold capitalize leading-tight sm:text-[11px] ${TXT.value}`}
                                  >
                                    {seg.monthTitle}
                                  </span>
                                  <span
                                    className={`mt-0.5 text-[9px] font-medium tabular-nums tracking-tight ${TXT.valueMuted}`}
                                  >
                                    {seg.yearLine}
                                  </span>
                                </div>
                              ))}
                            </div>
                            <div
                              className="pointer-events-none absolute bottom-0 top-0 z-[2] w-0.5 bg-gradient-to-b from-emerald-400/90 to-emerald-600/70"
                              style={{
                                left: `${gantt.todayPctVal}%`,
                                boxShadow: '0 0 12px rgba(34, 211, 153, 0.5)',
                                transform: 'translateX(-50%)',
                              }}
                            />
                          </div>
                          <div
                            className={`relative min-h-9 border-b border-slate-600/20 bg-slate-950/35 ${gantt.dayTicks.length ? 'min-h-16' : 'min-h-9'}`}
                          >
                            <div className="absolute inset-0 top-0 flex h-9">
                              {gantt.weekSegments.map((seg) => (
                                <div
                                  key={seg.id}
                                  className="flex flex-col items-center justify-end border-r border-slate-600/20 px-0.5 pb-0.5 last:border-r-0"
                                  style={{ width: `${seg.widthPct}%` }}
                                >
                                  <span
                                    className={`w-full text-center text-[8.5px] font-medium leading-tight sm:text-[9.5px] ${TXT.valueMuted}`}
                                    title={seg.label}
                                  >
                                    {seg.label}
                                  </span>
                                  {seg.isoPart ? (
                                    <span
                                      className={`mt-px text-[7.5px] font-medium ${TXT.label}`}
                                    >
                                      {seg.isoPart}
                                    </span>
                                  ) : null}
                                </div>
                              ))}
                            </div>
                            {gantt.dayTicks.length > 0 ? (
                              <div
                                className="absolute left-0 right-0 top-9 h-7 border-t border-slate-600/20 bg-slate-950/20"
                                aria-hidden
                              >
                                {gantt.dayTicks.map((dt) => (
                                  <div
                                    key={dt.id}
                                    className="absolute bottom-0 top-0 flex w-0 flex-col items-center"
                                    style={{ left: `${dt.leftPct}%`, transform: 'translateX(-50%)' }}
                                  >
                                    <div className="h-1.5 w-px bg-slate-500/50" />
                                    <span
                                      className={`mt-0.5 text-[7.5px] font-medium leading-none ${TXT.valueMuted} max-w-[1.5rem] truncate sm:text-[8px]`}
                                    >
                                      {dt.label}
                                    </span>
                                  </div>
                                ))}
                                <div
                                  className="pointer-events-none absolute bottom-0 top-0 z-[2] w-0.5 bg-gradient-to-b from-emerald-400/90 to-emerald-600/70"
                                  style={{
                                    left: `${gantt.todayPctVal}%`,
                                    boxShadow: '0 0 10px rgba(34, 211, 153, 0.45)',
                                    transform: 'translateX(-50%)',
                                  }}
                                />
                              </div>
                            ) : null}
                            {!gantt.dayTicks.length ? (
                              <div
                                className="pointer-events-none absolute bottom-0 top-0 z-[1] w-0.5 bg-gradient-to-b from-emerald-400/80 to-emerald-600/65"
                                style={{
                                  left: `${gantt.todayPctVal}%`,
                                  boxShadow: '0 0 10px rgba(34, 211, 153, 0.45)',
                                  transform: 'translateX(-50%)',
                                }}
                              />
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <p
                        className={`border-b border-slate-800/40 px-3 py-1.5 text-[9px] sm:pl-[15.5rem] sm:text-[10px] ${TXT.help}`}
                      >
                        {zoom === 'ampliada' ? (
                          <span>Zoom amplio: más aire a los lados. </span>
                        ) : null}
                        {zoom === 'estandar' ? (
                          <span>Zoom equilibrado. </span>
                        ) : null}
                        {zoom === 'detalle' ? (
                          <span>Zoom ajustado al trabajo; días en fila inferior (si el rango ≤ ~100 días). </span>
                        ) : null}
                        Líneas verticales en filas: lunes. Línea esmeralda: hoy.
                      </p>

                      {gantt.rows.map((r, i) => {
                        const b = barStyle(r.a.estado);
                        return (
                          <div
                            key={r.a.id + String(i)}
                            className="grid grid-cols-1 border-b border-slate-800/30 last:border-b-0 sm:grid-cols-[minmax(15rem,18rem)_1fr]"
                          >
                            <div
                              className={`shrink-0 space-y-1.5 border-slate-700/30 px-2.5 py-2.5 sm:border-r sm:bg-slate-950/25 ${LEFT_MIN}`}
                            >
                              <p
                                className={`line-clamp-2 text-left text-xs font-medium leading-snug ${
                                  r.isSub ? 'pl-0.5 text-slate-200' : 'text-slate-50'
                                }`}
                                title={r.a.titulo ?? ''}
                              >
                                {r.isSub ? (
                                  <span className="mr-0.5 text-slate-400/90">↪</span>
                                ) : null}
                                {r.a.titulo || '—'}
                              </p>
                              <p className="flex items-baseline gap-1.5 text-[10px] leading-snug">
                                <span
                                  className={`shrink-0 text-[9px] font-bold uppercase tracking-wide ${TXT.valueMuted}`}
                                >
                                  Resp.
                                </span>
                                <span
                                  className={`min-w-0 font-medium ${TXT.value}`}
                                >
                                  {responsableLabel(r.a)}
                                </span>
                              </p>
                              <div>
                                <span
                                  className={`inline-block max-w-full truncate rounded-md border border-slate-500/40 bg-slate-800/55 px-1.5 py-0.5 text-[9px] font-medium tracking-wide ${TXT.valueMuted}`}
                                >
                                  {labelEstado(r.a.estado ?? '—')}
                                </span>
                              </div>
                              <p
                                className={`font-mono text-[9.5px] tabular-nums sm:hidden ${TXT.valueMuted}`}
                              >
                                {new Date(r.startMs).toLocaleDateString('es-MX', {
                                  day: 'numeric',
                                  month: 'short',
                                })}{' '}
                                –{' '}
                                {new Date(r.endMs).toLocaleDateString('es-MX', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: '2-digit',
                                })}
                              </p>
                            </div>
                            <div
                              className="relative min-h-[3.25rem] min-w-0 py-2 pr-0 pl-0"
                              style={
                                {
                                  backgroundImage: `repeating-linear-gradient(90deg, transparent 0, transparent ${gantt.weekWPercent}%, rgba(148, 163, 184, 0.07) ${gantt.weekWPercent}%, rgba(148, 163, 184, 0.07) ${gantt.weekWPercent + 0.07}%)`,
                                } as CSSProperties
                              }
                            >
                              {gantt.mondayPcts.map((pct, j) => (
                                <div
                                  key={`row-ml-${i}-${j}`}
                                  className="pointer-events-none absolute bottom-0 top-0 w-px bg-slate-500/25"
                                  style={{ left: `${pct}%` }}
                                />
                              ))}
                              {gantt.dayPcts.map((pct, j) => (
                                <div
                                  key={`row-dl-${i}-${j}`}
                                  className="pointer-events-none absolute bottom-0 top-0 w-px bg-slate-500/12"
                                  style={{ left: `${pct}%` }}
                                />
                              ))}
                              <div
                                className="pointer-events-none absolute bottom-0 top-0 z-[1] w-0.5 bg-emerald-400/50"
                                style={{
                                  left: `${gantt.todayPctVal}%`,
                                  boxShadow: '0 0 8px rgba(52, 211, 153, 0.35)',
                                  transform: 'translateX(-50%)',
                                }}
                              />
                              <div
                                className="absolute top-1/2 h-5 -translate-y-1/2 rounded-full shadow-md"
                                style={{
                                  left: `${gantt.onPct(r.startMs)}%`,
                                  width: `${gantt.wPct(r.startMs, r.endMs)}%`,
                                  minWidth: 6,
                                }}
                                title={`${r.a.titulo} · ${responsableLabel(r.a)} · ${labelEstado(
                                  r.a.estado ?? '',
                                )}`}
                              >
                                <div
                                  className={`h-full w-full min-w-[6px] rounded-full ${b.grad} ${b.ring} ring-1 ring-inset`}
                                  style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12)' }}
                                />
                              </div>
                              <div
                                className={`pointer-events-none absolute right-1.5 top-1/2 max-w-[44%] -translate-y-1/2 text-right text-[9px] leading-tight sm:max-w-[40%] sm:text-[9.5px] ${TXT.valueMuted}`}
                              >
                                <span className="tabular-nums text-slate-200/95">
                                  {new Date(r.startMs).toLocaleDateString('es-MX', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: gantt.spanDays > 500 ? '2-digit' : undefined,
                                  })}
                                </span>
                                <span className="mx-0.5 text-slate-500/80">·</span>
                                <span className="tabular-nums text-slate-200/95">
                                  {new Date(r.endMs).toLocaleDateString('es-MX', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: gantt.spanDays > 500 ? '2-digit' : undefined,
                                  })}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      <div className="border-t border-slate-800/50 bg-slate-950/30 px-3 py-2.5">
                        <p className={`text-[9px] leading-relaxed sm:text-[10px] ${TXT.help}`}>
                          <span className={`font-semibold ${TXT.helpStrong}`}>Leyenda:</span>
                          <span className="text-slate-300/95"> verde</span> = completada
                          <span className="text-slate-500/90"> · </span>
                          <span className="text-slate-300/95"> turquesa</span> = en progreso
                          <span className="text-slate-500/90"> · </span>
                          <span className="text-slate-300/95"> gris</span> = pendiente
                          <span className="text-slate-500/90"> · </span>
                          <span className="text-slate-300/95"> ámbar</span> = listo revisar. El
                          rango de cada barra = inicio a fin planeado (revisión o vencimiento).
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
