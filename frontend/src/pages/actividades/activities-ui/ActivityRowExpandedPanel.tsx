import { useEffect, useId, useState } from 'react';
import { motion } from 'motion/react';
import type { Actividad, PublicUser } from '../../../lib/api';
import { formatCurrencyAmount } from '../../../lib/currency';
import { formatDecimalHoursAsHM } from '../../../lib/hoursFormat';
import type { UserRole } from '../../../lib/roles';
import { parseHours } from '../activitiesDashboardSelectors';
import { ExpandedActivityTimeline } from './ExpandedActivityTimeline';

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

function numbersClose(a: number, b: number, eps = 1e-5) {
  return Math.abs(a - b) < eps;
}

/** Disponible: valor mostrado (manual o calculado), editable si aplica. */
function DisponibleEditor({
  cotizado,
  disponibleDisplay,
  disponibleComputed,
  disponibleManualActive,
  dispPct,
  showBar,
  canEdit,
  moneda,
  actividad,
  patchActivityFields,
  surfaceLight = false,
}: {
  cotizado: number | null;
  disponibleDisplay: number | null;
  disponibleComputed: number | null;
  disponibleManualActive: boolean;
  dispPct: number;
  showBar: boolean;
  canEdit: boolean;
  moneda: string;
  actividad: Actividad;
  patchActivityFields: {
    mutate: (p: { id: string; body: Record<string, unknown> }) => void;
    isPending: boolean;
  };
  surfaceLight?: boolean;
}) {
  const fmt = (n: number) => formatCurrencyAmount(n, moneda);
  const [draft, setDraft] = useState('0');

  useEffect(() => {
    const v =
      disponibleDisplay != null && Number.isFinite(disponibleDisplay)
        ? disponibleDisplay
        : disponibleComputed != null && Number.isFinite(disponibleComputed)
          ? disponibleComputed
          : 0;
    setDraft(String(Math.round(v * 100) / 100));
  }, [
    actividad.id,
    actividad.presupuestoDisponibleManual,
    disponibleDisplay,
    disponibleComputed,
  ]);

  const commit = () => {
    const raw = draft.trim();
    if (raw === '') {
      if (disponibleManualActive) {
        patchActivityFields.mutate({
          id: actividad.id,
          body: { presupuestoDisponibleManual: null },
        });
      }
      return;
    }
    const n = parseFloat(raw.replace(',', '.'));
    if (!Number.isFinite(n) || n < 0) {
      const v =
        disponibleDisplay != null && Number.isFinite(disponibleDisplay)
          ? disponibleDisplay
          : disponibleComputed ?? 0;
      setDraft(String(Math.round(v * 100) / 100));
      return;
    }
    if (
      disponibleComputed !== null &&
      numbersClose(n, disponibleComputed) &&
      disponibleManualActive
    ) {
      patchActivityFields.mutate({
        id: actividad.id,
        body: { presupuestoDisponibleManual: null },
      });
      return;
    }
    if (
      disponibleComputed !== null &&
      numbersClose(n, disponibleComputed) &&
      !disponibleManualActive
    ) {
      return;
    }
    if (
      disponibleManualActive &&
      disponibleDisplay != null &&
      numbersClose(n, disponibleDisplay)
    ) {
      return;
    }
    patchActivityFields.mutate({
      id: actividad.id,
      body: { presupuestoDisponibleManual: n },
    });
  };

  const toneClass =
    disponibleDisplay != null && disponibleDisplay < 0
      ? surfaceLight
        ? 'text-rose-600'
        : 'text-rose-300'
      : surfaceLight
        ? 'text-slate-800'
        : 'text-slate-100';

  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-[11px]">
        <span
          className={
            surfaceLight ? 'shrink-0 text-slate-600' : 'shrink-0 text-slate-400'
          }
        >
          Disponible
        </span>
        {canEdit ? (
          <div className="flex min-w-0 items-center justify-end gap-3">
            <input
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              disabled={patchActivityFields.isPending}
              className={
                surfaceLight
                  ? 'w-[7.25rem] appearance-none rounded-md border border-slate-300 bg-white px-2.5 py-1 text-right text-xs font-semibold tabular-nums text-slate-900 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30'
                  : 'act-disponible-dark-input w-[7.25rem] appearance-none rounded-md border border-slate-700 bg-[#0f172a] px-2.5 py-1 text-right text-xs font-semibold tabular-nums text-slate-200 outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500'
              }
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
              aria-label="Disponible editable"
            />
            <span
              className={
                surfaceLight
                  ? 'text-[10px] font-medium text-slate-500'
                  : 'text-[10px] font-medium text-slate-400'
              }
            >
              {moneda}
            </span>
            {disponibleManualActive ? (
              <button
                type="button"
                disabled={patchActivityFields.isPending}
                className={
                  surfaceLight
                    ? 'shrink-0 rounded border border-slate-300 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-700 transition hover:bg-slate-100'
                    : 'shrink-0 rounded border border-slate-600 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-300 transition hover:bg-slate-800'
                }
                onClick={() =>
                  patchActivityFields.mutate({
                    id: actividad.id,
                    body: { presupuestoDisponibleManual: null },
                  })
                }
              >
                Auto
              </button>
            ) : null}
          </div>
        ) : (
          <span className={`shrink-0 tabular-nums font-semibold ${toneClass}`}>
            {disponibleDisplay != null ? fmt(disponibleDisplay) : '—'}
          </span>
        )}
      </div>
      {showBar && cotizado != null && cotizado > 0 ? (
        <div
          className={`act-metrics-col__track act-metrics-col__track--thin mt-1.5 overflow-hidden rounded-full ${surfaceLight ? 'bg-slate-200' : 'bg-slate-800/90'}`}
        >
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-sky-700/90 to-cyan-400/90"
            initial={false}
            animate={{ width: `${dispPct}%` }}
            transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
          />
        </div>
      ) : null}
      {canEdit && !showBar ? (
        <p className="mt-1 text-[9px] text-slate-500">
          Por defecto 0 si no hay cupo calculado. «Auto» quita la nota y usa
          cupo − imputado.
        </p>
      ) : null}
    </div>
  );
}

function parseActivityDateMs(iso: string | null | undefined): number | null {
  if (iso == null || String(iso).trim() === '') return null;
  const raw = String(iso).trim();
  const hasTimeInfo = raw.includes('T');
  const normalized = hasTimeInfo ? raw : `${raw}T12:00:00`;
  const t = new Date(normalized).getTime();
  if (Number.isFinite(t)) return t;

  // Fallback defensivo para formatos inesperados tipo "YYYY-MM-DD HH:mm:ss".
  const withT = raw.replace(' ', 'T');
  const t2 = new Date(withT).getTime();
  return Number.isFinite(t2) ? t2 : null;
}

/** Estado vacío alineado con la tarjeta Económico cuando no hay datos para la gráfica. */
function AvanceChartEmptyState({ surfaceLight = false }: { surfaceLight?: boolean }) {
  return (
    <div
      className={
        surfaceLight
          ? 'flex min-h-[148px] flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-5 py-6 text-center'
          : 'flex min-h-[148px] flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-slate-700/50 bg-[#111a2a] px-5 py-6 text-center'
      }
      role="status"
      aria-live="polite"
    >
      <svg
        className={
          surfaceLight
            ? 'size-10 shrink-0 text-slate-400'
            : 'size-10 shrink-0 text-slate-600'
        }
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.35}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M4 19V9M9 15l2.5-3 2.5 2 3-4 2 2.5" />
        <path d="M3 21 21 3" />
      </svg>
      <p
        className={
          surfaceLight
            ? 'max-w-sm text-center text-sm leading-relaxed text-slate-600'
            : 'max-w-sm text-center text-sm leading-relaxed text-slate-400'
        }
      >
        Gráfica no disponible. Faltan datos para calcular el avance ideal. Por
        favor, asigna &apos;horas plan&apos; y asegúrate de que las subtareas
        tengan fechas de inicio y fin establecidas.
      </p>
    </div>
  );
}

/** Avance real vs. plan de horas y ritmo frente al calendario (lectura clara, colores vivos). */
function ExpandedAvanceChart({
  a,
  surfaceLight = false,
}: {
  a: Actividad;
  surfaceLight?: boolean;
}) {
  const planH = parseHours(a.duracionEstimadaHoras);
  const reg = a.horasRegistradas ?? 0;
  const cerrada = a.estado === 'COMPLETADA' || a.estado === 'DADA_BAJA';
  const hoursPct = cerrada
    ? 100
    : planH > 0
      ? clamp((reg / planH) * 100, 0, 100)
      : reg > 0
        ? 100
        : 0;

  const startMs = parseActivityDateMs(a.inicioPlaneado);
  const endIso = a.revisionHasta ?? a.revisionDesde;
  const endMs = parseActivityDateMs(endIso);
  const hasValidScheduleRange =
    startMs !== null && endMs !== null && endMs >= startMs;

  const canRenderChart = planH > 0 && hasValidScheduleRange;

  const now = Date.now();

  let schedulePct: number | null = null;
  if (canRenderChart && startMs !== null && endMs !== null) {
    const rangeMs = Math.max(endMs - startMs, 24 * 60 * 60 * 1000);
    schedulePct = clamp(((now - startMs) / rangeMs) * 100, 0, 100);
  }

  let ritmoHint: { text: string; tone: 'ok' | 'warn' | 'bad' | 'muted' } = {
    text: cerrada
      ? 'Actividad cerrada: revisa el histórico en el cronograma.'
      : 'Comparación entre horas registradas y el tiempo transcurrido del plazo.',
    tone: 'muted',
  };
  if (schedulePct != null && !cerrada) {
    const diff = hoursPct - schedulePct;
    if (diff < -12) {
      ritmoHint = {
        text: 'Las horas van por debajo del ritmo sugerido por el calendario.',
        tone: 'warn',
      };
    } else if (diff > 12) {
      ritmoHint = {
        text: 'Llevas más horas registradas que el avance del plazo (ritmo alto).',
        tone: 'ok',
      };
    } else {
      ritmoHint = {
        text: 'Horas alineadas con el transcurso del plazo.',
        tone: 'ok',
      };
    }
  }

  const toneClass =
    ritmoHint.tone === 'bad'
      ? surfaceLight
        ? 'text-rose-600'
        : 'text-rose-300'
      : ritmoHint.tone === 'warn'
        ? surfaceLight
          ? 'text-amber-700'
          : 'text-amber-200'
        : ritmoHint.tone === 'ok'
          ? surfaceLight
            ? 'text-emerald-700'
            : 'text-emerald-200'
          : surfaceLight
            ? 'text-slate-600'
            : 'text-slate-400';

  const chartOuter = surfaceLight
    ? 'flex h-full min-h-[220px] min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm'
    : 'flex h-full min-h-[220px] min-w-0 flex-col rounded-xl border border-slate-700/50 bg-[#151e2e] p-4 shadow-inner shadow-black/20';

  const chartInner = surfaceLight
    ? 'relative flex-1 rounded-lg border border-slate-200 bg-slate-50 px-1 pt-2'
    : 'relative flex-1 rounded-lg border border-slate-700/50 bg-[#111a2a] px-1 pt-2';

  const footerMuted = surfaceLight ? 'text-[9px] text-slate-500' : 'text-[9px] text-slate-400';

  const hdrMuted = surfaceLight
    ? 'text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600'
    : 'text-[10px] font-bold uppercase tracking-[0.14em] text-slate-300';

  const pctMain = surfaceLight
    ? 'text-right text-[11px] font-semibold tabular-nums text-slate-900'
    : 'text-right text-[11px] font-semibold tabular-nums text-white';

  const pctSub = surfaceLight
    ? 'block text-[10px] font-normal text-slate-600'
    : 'block text-[10px] font-normal text-slate-400';

  const W = 120;
  const H = 56;
  const padL = 22;
  const padR = 6;
  const padT = 8;
  const padB = 14;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const xToday =
    schedulePct != null ? padL + (schedulePct / 100) * plotW : padL + plotW * 0.55;
  const yHours = padT + plotH - (hoursPct / 100) * plotH;

  const gridYs = [0.25, 0.5, 0.75].map((t) => padT + plotH * (1 - t));

  const fillPath =
    schedulePct != null
      ? `M ${padL} ${padT + plotH} L ${xToday} ${yHours} L ${xToday} ${padT + plotH} Z`
      : `M ${padL} ${padT + plotH} L ${padL + plotW * 0.92} ${yHours} L ${padL + plotW * 0.92} ${padT + plotH} Z`;

  const axisLabelFill =
    surfaceLight ? 'rgb(71 85 105)' : 'rgb(148 163 184)';
  const axisStrongFill =
    surfaceLight ? 'rgb(30 41 59)' : 'rgb(203 213 225)';
  const hoyFill =
    surfaceLight ? 'rgb(29 78 216)' : 'rgb(204 251 241)';

  return (
    <div className={chartOuter}>
      <div className="mb-2 flex items-start justify-between gap-2">
        <p className={hdrMuted}>Avance</p>
        <span className={pctMain}>
          {Math.round(hoursPct)}%
          <span className={pctSub}>
            {formatDecimalHoursAsHM(reg)}h /{' '}
            {planH > 0 ? `${formatDecimalHoursAsHM(planH)}h plan` : 'sin plan'}
          </span>
        </span>
      </div>

      {canRenderChart ? (
        <>
          <div className={chartInner}>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="h-[104px] w-full"
              preserveAspectRatio="xMidYMid meet"
              aria-hidden
            >
              <defs>
                <linearGradient id={`avFill-${a.id}`} x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="rgb(45 212 191)" stopOpacity="0.08" />
                  <stop offset="100%" stopColor="rgb(52 211 153)" stopOpacity="0.42" />
                </linearGradient>
              </defs>
              {gridYs.map((gy, i) => (
                <line
                  key={i}
                  x1={padL}
                  y1={gy}
                  x2={W - padR}
                  y2={gy}
                  stroke="rgb(148 163 184)"
                  strokeOpacity={surfaceLight ? 0.35 : 0.22}
                  strokeWidth={0.35}
                />
              ))}
              <text
                x={2}
                y={padT + 4}
                fill={axisStrongFill}
                fontSize="5.5"
                fontWeight={600}
              >
                100%
              </text>
              <text
                x={2}
                y={padT + plotH * 0.5 + 2}
                fill={axisLabelFill}
                fontSize="5.5"
              >
                50%
              </text>
              <text
                x={2}
                y={padT + plotH + 1}
                fill={axisLabelFill}
                fontSize="5.5"
              >
                0%
              </text>
              <line
                x1={padL}
                y1={padT + plotH}
                x2={W - padR}
                y2={padT}
                stroke="rgb(94 234 212)"
                strokeWidth={0.65}
                strokeDasharray="3 2"
                strokeOpacity={0.85}
              />
              <path d={fillPath} fill={`url(#avFill-${a.id})`} stroke="none" />
              <line
                x1={padL}
                y1={yHours}
                x2={Math.max(padL, xToday)}
                y2={yHours}
                stroke="rgb(52 211 153)"
                strokeWidth={1.1}
                strokeOpacity={0.95}
              />
              <circle
                cx={xToday}
                cy={yHours}
                r={2.8}
                fill="rgb(16 185 129)"
                stroke="white"
                strokeWidth={0.6}
              />
              <text
                x={padL}
                y={H - 2}
                fill={axisLabelFill}
                fontSize="5.5"
                fontWeight={500}
              >
                Inicio
              </text>
              <text
                x={W / 2 - 6}
                y={H - 2}
                fill={hoyFill}
                fontSize="5.5"
                fontWeight={700}
              >
                Hoy
              </text>
              <text
                x={W - padR - 14}
                y={H - 2}
                fill={axisLabelFill}
                fontSize="5.5"
                fontWeight={500}
              >
                Fin
              </text>
            </svg>
            <p className={`px-2 pb-2 text-[10px] leading-snug ${toneClass}`}>
              {ritmoHint.text}
            </p>
          </div>

          <div className={`mt-2 flex flex-wrap gap-x-3 gap-y-1 ${footerMuted}`}>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block size-2 rounded-full bg-teal-400/90" />
              Punto: avance de horas al día de hoy
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="inline-block h-px w-4 border-t border-dashed border-teal-300/90"
                aria-hidden
              />
              Línea: ritmo lineal ideal (plazo vs. 100% del plan)
            </span>
          </div>
        </>
      ) : (
        <AvanceChartEmptyState surfaceLight={surfaceLight} />
      )}
    </div>
  );
}

function ExpandedFinancials({
  econEnabled,
  moneda,
  cotizado,
  imputado,
  disponible,
  disponibleComputed,
  disponibleManualActive,
  canEditDisponible: _canEditDisponible,
  actividad,
  patchActivityFields,
  econSource,
  econHint,
  surfaceLight = false,
}: {
  econEnabled: boolean;
  moneda: string;
  cotizado: number | null;
  imputado: number | null;
  disponible: number | null;
  disponibleComputed: number | null;
  disponibleManualActive: boolean;
  canEditDisponible: boolean;
  actividad: Actividad;
  patchActivityFields: {
    mutate: (p: { id: string; body: Record<string, unknown> }) => void;
    isPending: boolean;
  };
  econSource?: 'actividad' | 'proyecto' | null;
  econHint?: string;
  surfaceLight?: boolean;
}) {
  const donutId = useId().replace(/:/g, '');
  const fallbackBudget =
    (imputado != null ? Math.max(0, imputado) : 0) +
    (disponible != null ? Math.max(0, disponible) : 0);
  const budgetRef =
    cotizado != null && cotizado > 0
      ? cotizado
      : fallbackBudget > 0
        ? fallbackBudget
        : null;
  const showCharts =
    econEnabled && budgetRef != null && (imputado != null || disponible != null);
  const actualPct =
    showCharts && imputado != null && budgetRef != null
      ? Math.min(100, (imputado / budgetRef) * 100)
      : 0;
  const dispPct =
    showCharts && disponible != null && budgetRef != null && budgetRef > 0
      ? Math.max(0, Math.min(100, (disponible / budgetRef) * 100))
      : 0;

  const overBudget =
    showCharts && imputado != null && budgetRef != null && imputado > budgetRef;
  const fmt = (n: number) => formatCurrencyAmount(n, moneda);

  const ecoOuter = surfaceLight
    ? 'flex h-full min-h-[220px] min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm'
    : 'flex h-full min-h-[220px] min-w-0 flex-col rounded-xl border border-slate-700/50 bg-[#151e2e] p-4 shadow-inner shadow-black/25';
  const ecoHdr = surfaceLight
    ? 'text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600'
    : 'text-[10px] font-bold uppercase tracking-[0.14em] text-slate-300';
  const mutedSmall = surfaceLight ? 'text-xs text-slate-600' : 'text-xs text-slate-500';
  const skeletonTrack = surfaceLight ? 'bg-slate-200' : 'bg-slate-800/80';
  const skeletonTrackMid = surfaceLight ? 'bg-slate-200/90' : 'bg-slate-800/60';
  const skeletonTrackLo = surfaceLight ? 'bg-slate-200/80' : 'bg-slate-800/50';
  const emptyHint = surfaceLight ? 'text-sm text-slate-600' : 'text-sm text-slate-400';
  const disponibleShell = surfaceLight
    ? 'rounded-lg border border-slate-200 bg-slate-50 px-3 py-3'
    : 'rounded-lg border border-slate-600/45 bg-slate-900/40 px-3 py-3';
  const cupoShell = surfaceLight
    ? 'rounded-lg border border-slate-200 bg-slate-50 px-3 py-2'
    : 'rounded-lg border border-slate-600/40 bg-slate-900/45 px-3 py-2';

  const r = 36;
  const c = 2 * Math.PI * r;
  const usedArc =
    showCharts && imputado != null && budgetRef != null
      ? Math.min(1, Math.max(0, imputado / budgetRef)) * c
      : 0;

  return (
    <div className={ecoOuter}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className={ecoHdr}>Económico</p>
        {econSource === 'proyecto' ? (
          <span
            className={
              surfaceLight
                ? 'rounded-full border border-cyan-200 bg-cyan-50 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-cyan-900'
                : 'rounded-full border border-cyan-500/35 bg-cyan-950/50 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-cyan-100/95'
            }
          >
            Desde proyecto
          </span>
        ) : econSource === 'actividad' ? (
          <span
            className={
              surfaceLight
                ? 'rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-900'
                : 'rounded-full border border-amber-500/30 bg-amber-950/40 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-100/90'
            }
          >
            Estimado actividad
          </span>
        ) : null}
      </div>

      {!econEnabled ? (
        <p className={mutedSmall}>Los importes no están disponibles para tu rol.</p>
      ) : !showCharts ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative mx-auto shrink-0 sm:mx-0">
              <svg
                width={104}
                height={104}
                viewBox="0 0 88 88"
                className="text-slate-700"
                aria-hidden
              >
                <circle
                  cx={44}
                  cy={44}
                  r={r}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity={0.45}
                  strokeWidth={9}
                />
                <circle
                  cx={44}
                  cy={44}
                  r={r}
                  fill="none"
                  stroke="rgb(71 85 105)"
                  strokeOpacity={0.55}
                  strokeWidth={9}
                  strokeDasharray="4 6"
                />
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xs font-semibold text-slate-500">—</span>
                <span className="text-[9px] font-medium uppercase tracking-[0.14em] text-slate-500">
                  Sin datos
                </span>
              </div>
            </div>
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className={`h-2.5 w-full max-w-[220px] rounded-full ${skeletonTrack}`} />
              <div className={`h-2.5 w-[85%] max-w-[180px] rounded-full ${skeletonTrackMid}`} />
              <div className={`h-2.5 w-[65%] max-w-[140px] rounded-full ${skeletonTrackLo}`} />
              <p className={`max-w-sm pt-1 leading-relaxed ${emptyHint}`}>
                Presupuesto del proyecto + horas plan en tareas, o costo estimado
                en la actividad, para ver cupo e imputado automáticos.
              </p>
            </div>
          </div>
          <div className={disponibleShell}>
            <DisponibleEditor
              cotizado={cotizado}
              disponibleDisplay={disponible}
              disponibleComputed={disponibleComputed}
              disponibleManualActive={disponibleManualActive}
              dispPct={0}
              showBar={false}
              canEdit={false}
              moneda={moneda}
              actividad={actividad}
              patchActivityFields={patchActivityFields}
              surfaceLight={surfaceLight}
            />
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:items-center">
            <div className="relative mx-auto shrink-0 sm:mx-0">
              <svg
                width={104}
                height={104}
                viewBox="0 0 88 88"
                className="drop-shadow-[0_0_14px_rgba(16,185,129,0.18)]"
                aria-hidden
              >
                <defs>
                  <linearGradient
                    id={`donut-used-${donutId}`}
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop
                      offset="0%"
                      stopColor={overBudget ? '#fb7185' : '#34d399'}
                    />
                    <stop
                      offset="100%"
                      stopColor={overBudget ? '#f43f5e' : '#2dd4bf'}
                    />
                  </linearGradient>
                </defs>
                <circle
                  cx={44}
                  cy={44}
                  r={r}
                  fill="none"
                  stroke={
                    surfaceLight ? 'rgb(203 213 225 / 0.95)' : 'rgb(51 65 85 / 0.85)'
                  }
                  strokeWidth={9}
                />
                <g transform="rotate(-90 44 44)">
                  <motion.circle
                    cx={44}
                    cy={44}
                    r={r}
                    fill="none"
                    stroke={`url(#donut-used-${donutId})`}
                    strokeWidth={9}
                    strokeLinecap="round"
                    initial={false}
                    animate={{ strokeDasharray: `${usedArc} ${c}` }}
                    transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
                  />
                </g>
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span
                  className={
                    surfaceLight
                      ? 'text-lg font-bold tabular-nums text-slate-900'
                      : 'text-lg font-bold tabular-nums text-white'
                  }
                >
                  {overBudget && budgetRef != null
                    ? `${Math.round((imputado! / budgetRef) * 100)}%`
                    : `${Math.round(actualPct)}%`}
                </span>
                <span
                  className={
                    surfaceLight
                      ? 'text-[9px] font-medium uppercase tracking-wide text-slate-600'
                      : 'text-[9px] font-medium uppercase tracking-wide text-slate-400'
                  }
                >
                  {overBudget ? 'Sobre cupo' : 'Imputado'}
                </span>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-3">
              <div className={cupoShell}>
                <div className="flex items-baseline justify-between gap-2 text-[11px]">
                  <span
                    className={
                      surfaceLight ? 'font-medium text-slate-600' : 'font-medium text-slate-400'
                    }
                  >
                    Cupo de referencia
                  </span>
                  <span
                    className={
                      surfaceLight
                        ? 'shrink-0 tabular-nums font-semibold text-slate-900'
                        : 'shrink-0 tabular-nums font-semibold text-white'
                    }
                  >
                    {fmt(budgetRef ?? 0)}
                  </span>
                </div>
              </div>
              <div>
                <div className="flex items-baseline justify-between gap-2 text-[11px]">
                  <span className={surfaceLight ? 'text-slate-600' : 'text-slate-400'}>
                    Imputado
                  </span>
                  <span
                    className={`shrink-0 tabular-nums font-semibold ${
                      overBudget
                        ? surfaceLight
                          ? 'text-rose-600'
                          : 'text-rose-300'
                        : surfaceLight
                          ? 'text-emerald-700'
                          : 'text-teal-100'
                    }`}
                  >
                    {imputado != null ? fmt(imputado) : '—'}
                  </span>
                </div>
                <div
                  className={`act-metrics-col__track act-metrics-col__track--thin mt-1.5 overflow-hidden rounded-full ${surfaceLight ? 'bg-slate-200' : 'bg-slate-800/90'}`}
                >
                  <motion.div
                    className={`h-full rounded-full ${overBudget ? 'bg-gradient-to-r from-rose-500 to-rose-400' : 'bg-gradient-to-r from-emerald-600 to-teal-400'}`}
                    initial={false}
                    animate={{ width: `${Math.min(100, actualPct)}%` }}
                    transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
                  />
                </div>
              </div>
              <DisponibleEditor
                cotizado={cotizado}
                disponibleDisplay={disponible}
                disponibleComputed={disponibleComputed}
                disponibleManualActive={disponibleManualActive}
                dispPct={dispPct}
                showBar
                canEdit={false}
                moneda={moneda}
                actividad={actividad}
                patchActivityFields={patchActivityFields}
                surfaceLight={surfaceLight}
              />
            </div>
          </div>

          {econHint ? (
            <p
              className={
                surfaceLight
                  ? 'mt-3 border-t border-slate-200 pt-3 text-[10px] leading-snug text-slate-600'
                  : 'mt-3 border-t border-slate-700/50 pt-3 text-[10px] leading-snug text-slate-500'
              }
              title={econHint}
            >
              {econHint}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

export function ActivityRowExpandedPanel({
  a,
  rol,
  userId,
  patchActivityFields,
  patchEquipo,
  responsableEquipoOptions,
  econEnabled,
  moneda,
  cotizado,
  imputado,
  disponible,
  disponibleComputed,
  disponibleManualActive,
  canEditDisponible,
  econSource = null,
  econHint,
  bundleTasks,
  surfaceLight = false,
}: {
  a: Actividad;
  /** Actividad raíz + subtareas: el cronograma agrega fechas (inicio, revisión, vence). */
  bundleTasks?: Actividad[] | null;
  rol: UserRole | undefined;
  userId: string | undefined;
  patchActivityFields: {
    mutate: (p: { id: string; body: Record<string, unknown> }) => void;
    isPending: boolean;
  };
  patchEquipo: {
    mutate: (p: { id: string; idResponsable?: string }) => void;
    isPending: boolean;
  };
  responsableEquipoOptions: PublicUser[];
  econEnabled: boolean;
  moneda: string;
  cotizado: number | null;
  imputado: number | null;
  disponible: number | null;
  disponibleComputed: number | null;
  disponibleManualActive: boolean;
  canEditDisponible: boolean;
  econSource?: 'actividad' | 'proyecto' | null;
  econHint?: string;
  surfaceLight?: boolean;
}) {
  const panelOuter = surfaceLight
    ? 'act-tree-expanded-detail border-t border-slate-200 bg-white'
    : 'act-tree-expanded-detail border-t border-slate-700/60 bg-slate-950/55';
  const titleBar = surfaceLight
    ? 'border-b border-slate-200 px-5 py-4 sm:px-6'
    : 'border-b border-slate-800/70 px-5 py-4 sm:px-6';
  const titleCls = surfaceLight
    ? 'text-sm font-semibold leading-snug tracking-tight text-slate-900'
    : 'text-sm font-semibold leading-snug tracking-tight text-slate-50';

  return (
    <div className={panelOuter}>
      <div className={titleBar}>
        <h3 className={titleCls}>{a.titulo}</h3>
      </div>
      <div className="grid gap-4 p-5 sm:grid-cols-3 sm:gap-5 sm:p-6">
        <ExpandedActivityTimeline
          a={a}
          bundleTasks={bundleTasks}
          rol={rol}
          userId={userId}
          patchActivityFields={patchActivityFields}
          patchEquipo={patchEquipo}
          responsableEquipoOptions={responsableEquipoOptions}
          surfaceLight={surfaceLight}
        />
        <ExpandedAvanceChart a={a} surfaceLight={surfaceLight} />
        <ExpandedFinancials
          econEnabled={econEnabled}
          moneda={moneda}
          cotizado={cotizado}
          imputado={imputado}
          disponible={disponible}
          disponibleComputed={disponibleComputed}
          disponibleManualActive={disponibleManualActive}
          canEditDisponible={canEditDisponible}
          actividad={a}
          patchActivityFields={patchActivityFields}
          econSource={econSource}
          econHint={econHint}
          surfaceLight={surfaceLight}
        />
      </div>
    </div>
  );
}
