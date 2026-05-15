import { AnimatePresence, motion } from 'motion/react';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Actividad, PublicUser } from '../../../lib/api';
import { canEditActividadOperativa } from '../../../lib/actividadPermissions';
import type { UserRole } from '../../../lib/roles';
import {
  MilestoneDeepDiveDrawer,
  type MilestoneStepKey,
} from './MilestoneDeepDiveDrawer';
import {
  computeSubtaskBundleRollup,
  computeTaskBundleSchedule,
  todayBetweenRangePct,
} from './taskBundleSchedule';
import { SubtasksGanttModal } from './SubtasksGanttModal';

function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

function canOpenMilestoneCalendar(rol: UserRole | undefined): boolean {
  return (
    rol === 'SUPERVISOR' || rol === 'DIRECCION'
  );
}

const LS_BLOCKED = 'crm.act.milestone.blocked.v1';
const LS_CAPTION = 'crm.act.milestone.caption.v1';

function loadMap(id: string, key: 'blocked' | 'caption'): Record<string, string | boolean> {
  try {
    const raw = localStorage.getItem(
      key === 'blocked' ? `${LS_BLOCKED}:${id}` : `${LS_CAPTION}:${id}`,
    );
    if (!raw) return {};
    const p = JSON.parse(raw) as Record<string, unknown>;
    return p as Record<string, string | boolean>;
  } catch {
    return {};
  }
}

function saveMap(
  id: string,
  key: 'blocked' | 'caption',
  map: Record<string, string | boolean>,
) {
  const k = key === 'blocked' ? `${LS_BLOCKED}:${id}` : `${LS_CAPTION}:${id}`;
  localStorage.setItem(k, JSON.stringify(map));
}

type StepMark = 'check' | 'pending' | 'danger' | 'blocked' | 'warn' | 'fail';

const ESTADO_CERRADO = new Set<string>(['COMPLETADA', 'DADA_BAJA']);
const ESTADO_LISTO_REV = new Set<string>(['LISTO_REVISAR_A', 'LISTO_REVISAR_B']);

const WARN_DUE_DAYS = 14;

function isActividadListoFase(e: string | undefined) {
  if (!e) {
    return false;
  }
  return ESTADO_CERRADO.has(e) || ESTADO_LISTO_REV.has(e);
}

/** ✓: todo el lote en revisión, cerrado, o baja. */
function bundleTodoListoParaRevisar(tasks: Actividad[]) {
  if (tasks.length === 0) {
    return true;
  }
  return tasks.every((t) => isActividadListoFase(t.estado));
}

function parseYmdToNoonMs(iso: string | null | undefined): number | null {
  if (!iso) {
    return null;
  }
  const t = new Date(`${iso}T12:00:00`).getTime();
  return Number.isNaN(t) ? null : t;
}

/**
 * Aviso de vence respecto a la **misma** fecha YYYY-MM-DD que mostramos bajo el hito
 * (lote: `schedule.venceIso` = vencimiento más tardío; tarea: hasta/desde de la actividad).
 * Así no hay “!” por una revisión intermedia otra tarea si el nodo enseña 31 may.
 */
function venceStepMark(
  tasks: Actividad[],
  venceDisplayIso: string | null,
): { mark: StepMark; subline?: string } {
  if (tasks.length === 0) {
    return { mark: 'pending' };
  }
  const allDone = tasks.every((t) => ESTADO_CERRADO.has(t.estado ?? ''));
  if (allDone) {
    return { mark: 'check' };
  }
  if (!venceDisplayIso) {
    return { mark: 'pending', subline: 'Sin vencimiento planeado' };
  }
  const endMs = parseYmdToNoonMs(venceDisplayIso);
  if (endMs == null) {
    return { mark: 'pending' };
  }
  const t0 = new Date();
  t0.setHours(0, 0, 0, 0);
  const tDue = new Date(endMs);
  tDue.setHours(0, 0, 0, 0);
  const diffDays = (tDue.getTime() - t0.getTime()) / 86400000;
  if (diffDays < 0) {
    return { mark: 'danger', subline: 'Vencimiento de este hito superado' };
  }
  if (diffDays <= WARN_DUE_DAYS) {
    return {
      mark: 'warn',
      subline: `Faltan ${Math.ceil(Math.max(0, diffDays))} d para esta fecha tope · revisar entregas`,
    };
  }
  return { mark: 'pending' };
}

function TimelineSegment({
  filled,
  pulse,
  pulseWarn,
  surfaceLight = false,
}: {
  filled: boolean;
  pulse: boolean;
  /** Indica aviso (p. ej. vence pronto) en el nodo a la derecha. */
  pulseWarn?: boolean;
  surfaceLight?: boolean;
}) {
  const fillClass = pulseWarn
    ? 'from-amber-500/90 to-amber-400/90'
    : 'from-emerald-500/95 to-cyan-500/80';
  const trackClass = surfaceLight
    ? 'bg-slate-200 ring-1 ring-slate-300/70'
    : 'bg-slate-800/80 ring-1 ring-slate-700/30';
  return (
    <div className={`relative h-[5px] min-w-[12px] flex-1 self-center overflow-hidden rounded-full ${trackClass}`}>
      <motion.div
        className={`absolute inset-y-0 left-0 rounded-full bg-gradient-to-r ${fillClass} ${
          pulseWarn ? 'shadow-[0_0_14px_rgba(250,204,21,0.25)]' : 'shadow-[0_0_12px_rgba(45,212,191,0.22)]'
        }`}
        initial={false}
        animate={{
          width: filled ? '100%' : pulse ? '100%' : '0%',
        }}
        transition={{
          duration: pulse ? 0.5 : 0.32,
          ease: [0.4, 0, 0.2, 1],
        }}
      />
    </div>
  );
}

export function ExpandedActivityTimeline({
  a,
  bundleTasks,
  rol,
  userId,
  patchActivityFields,
  patchEquipo,
  responsableEquipoOptions,
  surfaceLight = false,
}: {
  a: Actividad;
  /** Actividad raíz + subtareas del mismo lote. Si se omite, se usa solo `a`. */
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
  surfaceLight?: boolean;
}) {
  const tasks = useMemo(
    () => (bundleTasks && bundleTasks.length > 0 ? bundleTasks : [a]),
    [bundleTasks, a],
  );
  const isAggregated = tasks.length > 1;
  const schedule = useMemo(
    () => computeTaskBundleSchedule(tasks),
    [tasks],
  );
  const todayPct = useMemo(
    () => todayBetweenRangePct(schedule.rangeStartMs, schedule.rangeEndMs),
    [schedule.rangeStartMs, schedule.rangeEndMs],
  );
  const bundleRollup = useMemo(
    () => computeSubtaskBundleRollup(tasks),
    [tasks],
  );
  const canEditDates = canEditActividadOperativa(rol, a, userId);
  const canOpenCalendar =
    canOpenMilestoneCalendar(rol) && canEditDates && !isAggregated;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerKey, setDrawerKey] = useState<MilestoneStepKey | null>(null);
  const [drawerLabel, setDrawerLabel] = useState('');

  const [ganttOpen, setGanttOpen] = useState(false);

  const [blocked, setBlocked] = useState<Record<string, boolean>>(() => {
    const m = loadMap(a.id, 'blocked');
    return Object.fromEntries(
      Object.entries(m).filter(([, v]) => typeof v === 'boolean'),
    ) as Record<string, boolean>;
  });

  const [captions, setCaptions] = useState<Record<string, string>>(() => {
    const m = loadMap(a.id, 'caption');
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(m)) {
      if (typeof v === 'string') out[k] = v;
    }
    return out;
  });

  const persistBlocked = useCallback(
    (next: Record<string, boolean>) => {
      setBlocked(next);
      saveMap(a.id, 'blocked', next as Record<string, string | boolean>);
    },
    [a.id],
  );

  const persistCaptions = useCallback(
    (next: Record<string, string>) => {
      setCaptions(next);
      saveMap(a.id, 'caption', next as Record<string, string | boolean>);
    },
    [a.id],
  );

  const stepModels = useMemo(() => {
    if (isAggregated) {
      /**
       * Mismas fechas que en la fila (Milestones) de esta `a`, no mín/máx del lote.
       * Rango, «Hoy» y Gantt siguen con `schedule` sobre todo el lote.
       */
      const inicioIso = a.inicioPlaneado || null;
      const revIso = (a.revisionDesde ?? a.revisionHasta) || null;
      const venceIsoA = a.revisionHasta ?? a.revisionDesde ?? null;
      const hasIn = Boolean(inicioIso);
      const markInicio: StepMark = blocked.inicio
        ? 'blocked'
        : hasIn
          ? 'check'
          : 'pending';
      const listoListo = bundleTodoListoParaRevisar(tasks);
      const markRev: StepMark = blocked.rev
        ? 'blocked'
        : listoListo
          ? 'check'
          : 'fail';
      const venceM = venceStepMark(tasks, venceIsoA);
      const markVence: StepMark = blocked.vence ? 'blocked' : venceM.mark;
      const revSub = (() => {
        if (blocked.rev) {
          return undefined;
        }
        if (listoListo) {
          return 'Lote: todas en cola o cerradas';
        }
        return `Cola ${bundleRollup.enListoRevisar}/${
          bundleRollup.total
        } tareas en revisión · otras aún en curso`;
      })();
      const venceSub = blocked.vence
        ? undefined
        : (venceM.subline ?? 'Fecha tope = misma fila en el tablero');
      return [
        {
          key: 'inicio' as const,
          defaultLabel: 'Inicio',
          subline: 'Inicio de esta tarea = misma fila en el tablero',
          date: formatDateShort(inicioIso),
          iso: inicioIso,
          mark: markInicio,
        },
        {
          key: 'rev' as const,
          defaultLabel: 'Revisión',
          subline: revSub,
          date: formatDateShort(revIso),
          iso: revIso,
          mark: markRev,
        },
        {
          key: 'vence' as const,
          defaultLabel: 'Vence',
          subline: venceSub,
          date: formatDateShort(venceIsoA),
          iso: venceIsoA,
          mark: markVence,
        },
      ];
    }
    const markInicio: StepMark = blocked.inicio
      ? 'blocked'
      : a.inicioPlaneado
        ? 'check'
        : 'pending';
    const listoOk = isActividadListoFase(a.estado);
    const markRev: StepMark = blocked.rev
      ? 'blocked'
      : listoOk
        ? 'check'
        : 'fail';
    const venceDisplayIso = a.revisionHasta ?? a.revisionDesde ?? null;
    const venceM = venceStepMark([a], venceDisplayIso);
    const markVence: StepMark = blocked.vence ? 'blocked' : venceM.mark;
    return [
      {
        key: 'inicio' as const,
        defaultLabel: 'Inicio',
        subline: 'Fecha de arranque',
        date: formatDateShort(a.inicioPlaneado),
        iso: a.inicioPlaneado || null,
        mark: markInicio,
      },
      {
        key: 'rev' as const,
        defaultLabel: 'Revisión',
        subline: blocked.rev
          ? undefined
          : listoOk
            ? 'Listo, cerrada o en cola de revisión'
            : 'Aún en curso o pendiente',
        date: formatDateShort(a.revisionDesde ?? a.revisionHasta),
        iso: (a.revisionDesde ?? a.revisionHasta) || null,
        mark: markRev,
      },
      {
        key: 'vence' as const,
        defaultLabel: 'Vence',
        subline: blocked.vence
          ? undefined
          : (venceM.subline ?? 'Fecha tope o revisión'),
        date: formatDateShort(a.revisionHasta ?? a.revisionDesde),
        iso: (a.revisionHasta ?? a.revisionDesde) || null,
        mark: markVence,
      },
    ];
  }, [isAggregated, bundleRollup, tasks, a, blocked]);

  const patchDate = useCallback(
    (key: MilestoneStepKey, iso: string | null) => {
      if (isAggregated) {
        return;
      }
      const id = a.id;
      if (key === 'inicio') {
        patchActivityFields.mutate({
          id,
          body: iso ? { inicioPlaneado: iso } : {},
        });
        return;
      }
      if (key === 'rev') {
        patchActivityFields.mutate({
          id,
          body:
            iso === null
              ? { revisionDesde: null }
              : { revisionDesde: iso },
        });
        return;
      }
      if (key === 'vence') {
        patchActivityFields.mutate({
          id,
          body:
            iso === null
              ? { revisionHasta: null }
              : { revisionHasta: iso },
        });
      }
    },
    [a.id, isAggregated, patchActivityFields],
  );

  /** Edición inline de caption y fecha */
  const [editCaption, setEditCaption] = useState<MilestoneStepKey | null>(
    null,
  );
  const [editDate, setEditDate] = useState<MilestoneStepKey | null>(null);

  const onCircleClick = useCallback(
    (key: MilestoneStepKey) => {
      if (!canOpenCalendar || patchActivityFields.isPending) return;
      if (key === 'riesgo') return;
      if (blocked[key]) return;
      setEditDate(key);
    },
    [blocked, canOpenCalendar, patchActivityFields.isPending],
  );

  /** Menú contextual */
  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    key: MilestoneStepKey;
  } | null>(null);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const id = window.setTimeout(() => {
      document.addEventListener('click', close);
    }, 0);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('click', close);
    };
  }, [menu]);

  /** Hover prolongado ⋮ */
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hoverMenuKey, setHoverMenuKey] = useState<MilestoneStepKey | null>(
    null,
  );

  const onStepMouseEnter = (key: MilestoneStepKey) => {
    hoverTimer.current = setTimeout(() => setHoverMenuKey(key), 1000);
  };
  const onStepMouseLeave = () => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = null;
    setHoverMenuKey(null);
  };

  const openDrawer = (key: MilestoneStepKey) => {
    const sm = stepModels.find((x) => x.key === key);
    setDrawerKey(key);
    setDrawerLabel(sm?.defaultLabel ?? key);
    setDrawerOpen(true);
  };

  /** Tramo entre hito `idx` e `idx+1`: relleno si el hito izquierdo está cumplido. */
  const segmentAfterMilestone = (milestoneIndex: number) => {
    const sm = stepModels[milestoneIndex];
    if (!sm) {
      return false;
    }
    return sm.mark === 'check' || sm.mark === 'danger';
  };

  const assigneeSelectOptions = useMemo(() => {
    const byId = new Map<string, string>();
    for (const u of responsableEquipoOptions) {
      byId.set(u.id, `${u.nombre} ${u.apellido}`);
    }
    if (a.responsable && !byId.has(a.responsable.id)) {
      byId.set(
        a.responsable.id,
        `${a.responsable.nombre} ${a.responsable.apellido}`,
      );
    }
    return [...byId.entries()].map(([id, label]) => ({ id, label }));
  }, [a.responsable, responsableEquipoOptions]);

  const tooltipFor = (s: (typeof stepModels)[0]): string => {
    if (isAggregated && s.key === 'rev') {
      return `La fecha grande es la revisión de esta tarea (misma que en Milestones). ${bundleRollup.enListoRevisar}/${bundleRollup.total} tareas del lote ya en cola de revisión; el ✓/✕ depende de que el lote esté listo.`;
    }
    if (isAggregated && s.key === 'inicio') {
      return 'Mismo inicio que en la fila de esta tarea. La línea «Hoy» y el Gantt usan el rango del lote completo (matriz + subtareas).';
    }
    if (isAggregated && s.key === 'vence') {
      return 'Mismo vence que en la fila de esta tarea. El aviso ámbar aplica a esta fecha tope. Visión global: Ver Gantt.';
    }
    if (s.mark === 'fail') {
      return 'Aún hay tareas fuera de Listo revisar o no cerradas; el tramo no se considera listo para revisión.';
    }
    if (s.mark === 'warn') {
      return 'Esa fecha tope queda a ≤14 días y aún hay tareas sin cerrar (según el hito Vence).';
    }
    const who = a.responsable
      ? `${a.responsable.nombre} ${a.responsable.apellido}`
      : 'Equipo';
    const when = a.updatedAt
      ? new Date(a.updatedAt).toLocaleString('es-MX', {
          dateStyle: 'medium',
          timeStyle: 'short',
        })
      : '—';
    if (s.mark === 'check' && s.iso) {
      return `Fecha objetivo ${formatDateShort(s.iso)} · A cargo (actividad): ${who} · Última actualización en sistema: ${when}. (Historial detallado por hito en el panel lateral.)`;
    }
    if (s.mark === 'blocked') {
      return 'Hito marcado como bloqueado (espera de cliente o insumos).';
    }
    if (canOpenCalendar) {
      return 'Clic para abrir calendario y actualizar fecha · Clic derecho para más acciones.';
    }
    return `Hito · ${s.defaultLabel}`;
  };

  function milestoneCircleClasses(mark: StepMark): string {
    if (surfaceLight) {
      if (mark === 'danger') {
        return 'border-rose-500 bg-rose-50 text-rose-800 ring-1 ring-rose-200/90';
      }
      if (mark === 'warn') {
        return 'border-amber-500 bg-amber-50 text-amber-900 ring-1 ring-amber-200/90';
      }
      if (mark === 'fail') {
        return 'border-slate-400 bg-slate-100 text-slate-800 ring-1 ring-slate-300/80';
      }
      if (mark === 'blocked') {
        return 'border-amber-500 bg-amber-50 text-amber-900 ring-1 ring-amber-200/80';
      }
      if (mark === 'check') {
        return 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200/90';
      }
      return 'border-slate-300 bg-white text-slate-600 ring-1 ring-slate-200 hover:border-slate-400';
    }
    if (mark === 'danger') {
      return 'border-rose-500/75 bg-rose-950/55 text-rose-50 ring-1 ring-rose-500/30';
    }
    if (mark === 'warn') {
      return 'border-amber-500/65 bg-amber-950/45 text-amber-100 ring-1 ring-amber-500/35';
    }
    if (mark === 'fail') {
      return 'border-slate-500/85 bg-slate-800/70 text-slate-100 ring-1 ring-slate-600/35';
    }
    if (mark === 'blocked') {
      return 'border-amber-500/60 bg-amber-950/40 text-amber-100';
    }
    if (mark === 'check') {
      return 'border-emerald-500/55 bg-emerald-950/45 text-emerald-100 ring-1 ring-emerald-500/25';
    }
    return 'border-slate-500/70 bg-slate-900/90 text-slate-400 hover:border-slate-500';
  }

  return (
    <div
      className={
        surfaceLight
          ? 'min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm ring-1 ring-slate-200/70'
          : 'min-w-0 rounded-xl border border-slate-800/80 bg-slate-950/40 p-4 ring-1 ring-slate-800/50'
      }
    >
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
        <p
          className={
            surfaceLight
              ? 'text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600'
              : 'text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500'
          }
        >
          Cronograma
          {isAggregated ? (
            <span
              className={
                surfaceLight
                  ? 'ml-1.5 font-medium normal-case text-slate-600'
                  : 'ml-1.5 font-medium normal-case text-slate-500/90'
              }
            >
              ·{' '}
              {bundleRollup.subCount > 0
                ? `${bundleRollup.subCount} subtarea${bundleRollup.subCount === 1 ? '' : 's'} + matriz`
                : `${bundleRollup.total} tarea${bundleRollup.total === 1 ? '' : 's'}`}
            </span>
          ) : null}
        </p>
        {isAggregated ? (
          <p
            className={
              surfaceLight
                ? 'mt-1.5 text-[9px] leading-relaxed text-slate-600'
                : 'mt-1.5 text-[9px] leading-relaxed text-slate-400'
            }
          >
            Fechas = las de <span className={surfaceLight ? 'text-slate-800' : 'text-slate-300/90'}>esta fila</span> (como en Milestones);
            aviso vence = esa misma fecha. ✓/✕ revisión = tablero del lote. Rango, «Hoy» y Gantt = todo
            el lote.
          </p>
        ) : null}
        </div>
        <button
          type="button"
          className={
            surfaceLight
              ? 'shrink-0 self-start rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-slate-700 shadow-sm transition hover:border-blue-400 hover:bg-slate-50 hover:text-blue-800'
              : 'shrink-0 self-start rounded-lg border border-slate-600/50 bg-slate-900/60 px-2.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-emerald-500/40 hover:bg-slate-800/60 hover:text-emerald-100/90'
          }
          onClick={() => setGanttOpen(true)}
        >
          Ver Gantt
        </button>
      </div>

      <div
        className={
          surfaceLight
            ? 'relative min-h-[2rem] w-full cursor-pointer rounded-lg px-0.5 ring-1 ring-transparent transition hover:ring-slate-300/80'
            : 'relative min-h-[2rem] w-full cursor-pointer rounded-lg px-0.5 ring-1 ring-transparent transition hover:ring-slate-600/30'
        }
        onClick={() => setGanttOpen(true)}
        title="Clic en la franja o en «Ver Gantt» para abrir el cronograma detallado"
        role="presentation"
      >
        {todayPct != null && (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 z-[4] h-full min-h-[3.5rem]"
            aria-hidden
          >
            <div
              className="absolute bottom-0 top-0 w-px -translate-x-1/2 bg-emerald-400/90 shadow-[0_0_8px_rgba(52,211,153,0.45)]"
              style={{ left: `${todayPct * 100}%` }}
            />
            <span
              className={
                surfaceLight
                  ? 'absolute left-0 top-0 -translate-x-1/2 -translate-y-0.5 rounded border border-emerald-400 bg-emerald-50 px-1 py-0.5 text-[7px] font-bold uppercase leading-none tracking-wide text-emerald-900 shadow-sm'
                  : 'absolute left-0 top-0 -translate-x-1/2 -translate-y-0.5 rounded border border-emerald-500/40 bg-emerald-950/90 px-1 py-0.5 text-[7px] font-bold uppercase leading-none tracking-wide text-emerald-200'
              }
              style={{ left: `${todayPct * 100}%` }}
            >
              Hoy
            </span>
          </div>
        )}
        <div className="relative flex w-full items-center px-0.5">
        {stepModels.map((s, i) => (
          <Fragment key={s.key}>
            {i > 0 ? (
              <TimelineSegment
                filled={segmentAfterMilestone(i - 1)}
                pulse={false}
                pulseWarn={s.mark === 'warn'}
                surfaceLight={surfaceLight}
              />
            ) : null}
            <div
              className="group relative flex min-w-0 flex-1 flex-col items-center px-0.5"
              onClick={(e) => e.stopPropagation()}
              onMouseEnter={() => onStepMouseEnter(s.key)}
              onMouseLeave={onStepMouseLeave}
              onContextMenu={(e) => {
                e.stopPropagation();
                e.preventDefault();
                setMenu({ x: e.clientX, y: e.clientY, key: s.key });
              }}
            >
              <button
                type="button"
                className={
                  surfaceLight
                    ? 'absolute -right-0 -top-1 z-20 rounded p-0.5 text-[10px] text-slate-500 opacity-0 transition hover:text-slate-900 group-hover:opacity-100'
                    : 'absolute -right-0 -top-1 z-20 rounded p-0.5 text-[10px] text-slate-500 opacity-0 transition hover:text-slate-200 group-hover:opacity-100'
                }
                title="Ampliar detalle del hito"
                aria-label="Ampliar detalle"
                onClick={(e) => {
                  e.stopPropagation();
                  openDrawer(s.key);
                }}
              >
                ⤢
              </button>

              {(hoverMenuKey === s.key || menu?.key === s.key) && (
                <button
                  type="button"
                  className={
                    surfaceLight
                      ? 'absolute -left-0 -top-1 z-20 rounded p-0.5 text-slate-500 hover:text-slate-900'
                      : 'absolute -left-0 -top-1 z-20 rounded p-0.5 text-slate-500 hover:text-slate-200'
                  }
                  aria-label="Menú del hito"
                  onClick={(e) => {
                    e.stopPropagation();
                    const r = e.currentTarget.getBoundingClientRect();
                    setMenu({ x: r.left, y: r.bottom + 4, key: s.key });
                  }}
                >
                  ⋮
                </button>
              )}

              <motion.button
                type="button"
                title={tooltipFor(s)}
                disabled={!canOpenCalendar || blocked[s.key]}
                onClick={(e) => {
                  e.stopPropagation();
                  onCircleClick(s.key);
                }}
                animate={{ scale: 1 }}
                className={`relative z-10 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 text-[12px] font-bold shadow-sm transition-shadow ${milestoneCircleClasses(s.mark)} ${canOpenCalendar ? 'cursor-pointer' : 'cursor-default'}`}
              >
                {s.mark === 'blocked'
                  ? '⏸'
                  : s.mark === 'danger'
                    ? '!'
                  : s.mark === 'warn'
                    ? '!'
                  : s.mark === 'fail'
                    ? '✕'
                    : s.mark === 'check'
                      ? '✓'
                      : '·'}
              </motion.button>

              <button
                type="button"
                className={
                  surfaceLight
                    ? 'mt-3 w-full text-center text-[10px] font-semibold text-slate-800 transition hover:text-blue-700'
                    : 'mt-3 w-full text-center text-[10px] font-semibold text-slate-200/95 transition hover:text-cyan-200/90'
                }
                title="Clic: historial y comentarios del hito"
                onClick={(e) => {
                  e.stopPropagation();
                  openDrawer(s.key);
                }}
              >
                {s.defaultLabel}
              </button>

              {editCaption === s.key ? (
                <input
                  className={
                    surfaceLight
                      ? 'mt-1 w-full rounded border border-slate-300 bg-white px-1 py-0.5 text-center text-[10px] text-slate-900'
                      : 'mt-1 w-full rounded border border-slate-600 bg-slate-900 px-1 py-0.5 text-center text-[10px] text-slate-200'
                  }
                  defaultValue={captions[s.key] ?? ''}
                  placeholder="Etiqueta / nota breve"
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    persistCaptions({ ...captions, [s.key]: v });
                    setEditCaption(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    if (e.key === 'Escape') setEditCaption(null);
                  }}
                />
              ) : (
                <button
                  type="button"
                  className={
                    surfaceLight
                      ? 'mt-1 min-h-[1.1rem] w-full max-w-full px-0.5 text-center text-[10px] text-slate-600 hover:text-slate-900'
                      : 'mt-1 min-h-[1.1rem] w-full max-w-full px-0.5 text-center text-[10px] text-slate-400 hover:text-slate-300'
                  }
                  title="Doble clic para añadir nota (se guarda en este navegador)"
                  onClick={(e) => e.stopPropagation()}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setEditCaption(s.key);
                  }}
                >
                  {captions[s.key]?.trim() ? (
                    <span className="line-clamp-2 break-words">{captions[s.key]}</span>
                  ) : null}
                </button>
              )}

              {editDate === s.key ? (
                <input
                  type="date"
                  className={
                    surfaceLight
                      ? 'mt-1 w-full max-w-[9.5rem] rounded border border-slate-300 bg-white px-1 py-0.5 text-[10px] text-slate-900'
                      : 'mt-1 w-full max-w-[9.5rem] rounded border border-slate-600 bg-slate-900 px-1 py-0.5 text-[10px] text-slate-200'
                  }
                  defaultValue={s.iso ?? ''}
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                  onBlur={(e) => {
                    const v = e.target.value;
                    if (v) patchDate(s.key, v);
                    setEditDate(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    if (e.key === 'Escape') setEditDate(null);
                  }}
                />
              ) : (
                <button
                  type="button"
                  className={`mt-0.5 truncate text-[11px] font-semibold ${
                    s.mark === 'danger'
                      ? surfaceLight
                        ? 'text-rose-700'
                        : 'text-rose-200'
                      : s.mark === 'warn'
                        ? surfaceLight
                          ? 'text-amber-800'
                          : 'text-amber-200/95'
                        : surfaceLight
                          ? 'text-slate-800'
                          : 'text-slate-200'
                  }`}
                  title={s.date}
                  onClick={(e) => e.stopPropagation()}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (canOpenCalendar && !blocked[s.key]) {
                      setEditDate(s.key);
                    }
                  }}
                >
                  {s.date}
                </button>
              )}
              {'subline' in s && (s as { subline?: string }).subline ? (
                <p
                  className={
                    surfaceLight
                      ? 'mt-1 max-w-[11.5rem] px-0.5 text-center text-[9px] leading-snug text-slate-600 sm:max-w-none'
                      : 'mt-1 max-w-[11.5rem] px-0.5 text-center text-[9px] leading-snug text-slate-300/95 sm:max-w-none'
                  }
                  title={(s as { subline?: string }).subline}
                >
                  {(s as { subline?: string }).subline}
                </p>
              ) : null}
            </div>
          </Fragment>
        ))}
        </div>
      </div>

      <AnimatePresence>
        {menu ? (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="fixed z-[200] min-w-[11rem] rounded-lg border border-slate-700 bg-slate-900 py-1 text-xs shadow-xl ring-1 ring-black/40"
            style={{ left: menu.x, top: menu.y }}
            role="menu"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            {isAggregated ? (
              <p className="px-3 py-2 text-left text-[11px] text-slate-500">
                Varias tareas: edita fechas en el tablero. Bloqueo y menú
                detallado aplican a la tarea matriz.
              </p>
            ) : (
              <>
                <button
                  type="button"
                  className="block w-full px-3 py-2 text-left text-slate-200 hover:bg-slate-800"
                  onClick={() => {
                    persistBlocked({
                      ...blocked,
                      [menu.key]: !blocked[menu.key],
                    });
                    setMenu(null);
                  }}
                >
                  {blocked[menu.key] ? 'Desbloquear hito' : 'Marcar bloqueado'}
                </button>
                <button
                  type="button"
                  className="block w-full px-3 py-2 text-left text-rose-200 hover:bg-slate-800"
                  onClick={() => {
                    if (
                      menu.key === 'inicio' ||
                      !confirm('¿Eliminar fecha de este hito?')
                    ) {
                      setMenu(null);
                      return;
                    }
                    patchDate(menu.key, null);
                    setMenu(null);
                  }}
                >
                  Eliminar hito (fecha)
                </button>
              </>
            )}
            <div className="border-t border-slate-800 px-3 py-2">
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Reasignar responsable
              </label>
              <select
                className="w-full rounded border border-slate-600 bg-slate-950 px-2 py-1 text-[11px] text-slate-200"
                value={a.idResponsable}
                onChange={(e) => {
                  patchEquipo.mutate({
                    id: a.id,
                    idResponsable: e.target.value,
                  });
                  setMenu(null);
                }}
              >
                {assigneeSelectOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <SubtasksGanttModal
        open={ganttOpen}
        onClose={() => setGanttOpen(false)}
        parentTitle={a.titulo?.trim() || 'Actividad'}
        tasks={tasks}
        rangeStartMs={schedule.rangeStartMs}
        rangeEndMs={schedule.rangeEndMs}
      />

      <MilestoneDeepDiveDrawer
        open={drawerOpen}
        activity={a}
        stepKey={drawerKey}
        stepLabel={drawerLabel}
        rol={rol}
        onClose={() => {
          setDrawerOpen(false);
          setDrawerKey(null);
        }}
      />
    </div>
  );
}
