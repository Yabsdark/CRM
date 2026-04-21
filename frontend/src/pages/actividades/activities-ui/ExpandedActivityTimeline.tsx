import { AnimatePresence, motion } from 'motion/react';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Actividad, PublicUser } from '../../../lib/api';
import { canEditActividadOperativa } from '../../../lib/actividadPermissions';
import type { UserRole } from '../../../lib/roles';
import { isAtrasadaAct } from '../activitiesDashboardSelectors';
import {
  MilestoneDeepDiveDrawer,
  type MilestoneStepKey,
} from './MilestoneDeepDiveDrawer';

function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

function daysLate(a: Actividad): number | null {
  const due = a.revisionHasta ?? a.revisionDesde;
  if (!due) return null;
  const d = new Date(`${due}T12:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  const days = Math.round((today.getTime() - d.getTime()) / 86400000);
  return days > 0 ? days : null;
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

type StepMark = 'check' | 'pending' | 'danger' | 'blocked';

function TimelineSegment({
  filled,
  pulse,
}: {
  filled: boolean;
  pulse: boolean;
}) {
  return (
    <div className="relative h-1 min-w-[8px] flex-1 self-center rounded-full bg-slate-700/90">
      <motion.div
        className="absolute inset-y-0 left-0 rounded-full bg-emerald-500/90"
        initial={false}
        animate={{
          width: filled ? '100%' : pulse ? '100%' : '0%',
        }}
        transition={{
          duration: pulse ? 0.5 : 0.28,
          ease: [0.4, 0, 0.2, 1],
        }}
      />
    </div>
  );
}

export function ExpandedActivityTimeline({
  a,
  rol,
  userId,
  patchActivityFields,
  patchEquipo,
  responsableEquipoOptions,
}: {
  a: Actividad;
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
}) {
  const canEditDates = canEditActividadOperativa(rol, a, userId);
  const canOpenCalendar = canOpenMilestoneCalendar(rol) && canEditDates;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerKey, setDrawerKey] = useState<MilestoneStepKey | null>(null);
  const [drawerLabel, setDrawerLabel] = useState('');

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

  const late = daysLate(a);
  const atrasada = isAtrasadaAct(a);
  const done = a.estado === 'COMPLETADA' || a.estado === 'DADA_BAJA';

  const stepModels = useMemo(() => {
    const markInicio: StepMark = blocked.inicio
      ? 'blocked'
      : a.inicioPlaneado
        ? 'check'
        : 'pending';
    const hasRev = Boolean(a.revisionDesde ?? a.revisionHasta);
    const markRev: StepMark = blocked.rev
      ? 'blocked'
      : hasRev
        ? 'check'
        : 'pending';
    const hasV = Boolean(a.revisionHasta ?? a.revisionDesde);
    const markVence: StepMark = blocked.vence
      ? 'blocked'
      : hasV
        ? 'check'
        : 'pending';
    const markRiesgo: StepMark =
      atrasada && late
        ? 'danger'
        : done
          ? 'check'
          : 'pending';

    return [
      {
        key: 'inicio' as const,
        defaultLabel: 'Milestone',
        date: formatDateShort(a.inicioPlaneado),
        iso: a.inicioPlaneado || null,
        mark: markInicio,
      },
      {
        key: 'rev' as const,
        defaultLabel: 'Revisión',
        date: formatDateShort(a.revisionDesde ?? a.revisionHasta),
        iso: (a.revisionDesde ?? a.revisionHasta) || null,
        mark: markRev,
      },
      {
        key: 'vence' as const,
        defaultLabel: 'Vence',
        date: formatDateShort(a.revisionHasta ?? a.revisionDesde),
        iso: (a.revisionHasta ?? a.revisionDesde) || null,
        mark: markVence,
      },
      {
        key: 'riesgo' as const,
        defaultLabel: atrasada && late ? 'Atraso' : 'Estado',
        date:
          atrasada && late
            ? `${late}d`
            : done
              ? 'Listo'
              : 'En curso',
        iso: null as string | null,
        mark: markRiesgo,
      },
    ];
  }, [a, atrasada, late, done, blocked]);

  const patchDate = useCallback(
    (key: MilestoneStepKey, iso: string | null) => {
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
    [a.id, patchActivityFields],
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

  const segmentFilled = (segIndex: number) => {
    const right = stepModels[segIndex + 1];
    if (!right) return false;
    return right.mark === 'check' || right.mark === 'danger';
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
    if (canOpenCalendar && s.key !== 'riesgo') {
      return 'Clic para abrir calendario y actualizar fecha · Clic derecho para más acciones.';
    }
    return `Hito · ${s.defaultLabel}`;
  };

  return (
    <div className="min-w-0 rounded-xl border border-slate-800/80 bg-slate-950/40 p-4 ring-1 ring-slate-800/50">
      <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
        Cronograma
      </p>

      <div className="relative flex w-full items-center px-0.5">
        {stepModels.map((s, i) => (
          <Fragment key={s.key}>
            {i > 0 ? (
              <TimelineSegment
                filled={segmentFilled(i - 1)}
                pulse={false}
              />
            ) : null}
            <div
              className="group relative flex min-w-0 flex-1 flex-col items-center px-0.5"
              onMouseEnter={() => onStepMouseEnter(s.key)}
              onMouseLeave={onStepMouseLeave}
              onContextMenu={(e) => {
                e.preventDefault();
                setMenu({ x: e.clientX, y: e.clientY, key: s.key });
              }}
            >
              <button
                type="button"
                className="absolute -right-0 -top-1 z-20 rounded p-0.5 text-[10px] text-slate-500 opacity-0 transition hover:text-slate-200 group-hover:opacity-100"
                title="Ampliar detalle del hito"
                aria-label="Ampliar detalle"
                onClick={() => openDrawer(s.key)}
              >
                ⤢
              </button>

              {(hoverMenuKey === s.key || menu?.key === s.key) && (
                <button
                  type="button"
                  className="absolute -left-0 -top-1 z-20 rounded p-0.5 text-slate-500 hover:text-slate-200"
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
                disabled={!canOpenCalendar || s.key === 'riesgo' || blocked[s.key]}
                onClick={() => onCircleClick(s.key)}
                animate={{ scale: 1 }}
                className={`relative z-10 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 text-[11px] font-bold transition-shadow ${
                  s.mark === 'danger'
                    ? 'border-rose-500/70 bg-rose-950/50 text-rose-100'
                    : s.mark === 'blocked'
                      ? 'border-amber-500/60 bg-amber-950/40 text-amber-100'
                      : s.mark === 'check'
                        ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-200'
                        : 'border-slate-600 bg-slate-900 text-slate-500 hover:border-slate-500'
                } ${canOpenCalendar && s.key !== 'riesgo' ? 'cursor-pointer' : 'cursor-default'}`}
              >
                {s.mark === 'blocked'
                  ? '⏸'
                  : s.mark === 'danger'
                    ? '!'
                    : s.mark === 'check'
                      ? '✓'
                      : '·'}
              </motion.button>

              <button
                type="button"
                className="mt-3 w-full text-center text-[10px] font-medium text-slate-400 transition hover:text-cyan-200/90"
                title="Clic: historial y comentarios del hito"
                onClick={() => openDrawer(s.key)}
              >
                {s.defaultLabel}
              </button>

              {editCaption === s.key ? (
                <input
                  className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-1 py-0.5 text-center text-[10px] text-slate-200"
                  defaultValue={captions[s.key] ?? ''}
                  placeholder="Etiqueta / nota breve"
                  autoFocus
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
                  className="mt-1 line-clamp-2 min-h-[1.1rem] w-full px-0.5 text-center text-[10px] text-slate-500 hover:text-slate-400"
                  title="Doble clic para editar (se guarda en este navegador)"
                  onDoubleClick={() => setEditCaption(s.key)}
                >
                  {captions[s.key]?.trim()
                    ? captions[s.key]
                    : '— · doble clic para nota'}
                </button>
              )}

              {editDate === s.key && s.key !== 'riesgo' ? (
                <input
                  type="date"
                  className="mt-1 w-full max-w-[9.5rem] rounded border border-slate-600 bg-slate-900 px-1 py-0.5 text-[10px] text-slate-200"
                  defaultValue={s.iso ?? ''}
                  autoFocus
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
                    s.mark === 'danger' ? 'text-rose-200' : 'text-slate-200'
                  }`}
                  title={s.date}
                  onDoubleClick={() => {
                    if (canOpenCalendar && s.key !== 'riesgo' && !blocked[s.key]) {
                      setEditDate(s.key);
                    }
                  }}
                >
                  {s.date}
                </button>
              )}
            </div>
          </Fragment>
        ))}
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
            {menu.key !== 'riesgo' ? (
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
            ) : null}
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
