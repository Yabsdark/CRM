import { AnimatePresence, motion } from 'motion/react';
import { useMemo } from 'react';
import type { ColorBadgeOption } from '../../components/CreatableColorBadge';
import type { Actividad, ActividadPersona, PublicUser } from '../../lib/api';
import { formatCurrencyAmount } from '../../lib/currency';
import { canSeeCosts, type UserRole } from '../../lib/roles';
import {
  formatKpiHoursPair,
  getFocusTeamSummary,
  getStatusDistribution,
  getUpcomingDeadlines,
  type DashboardKpiRowModel,
} from './activitiesDashboardSelectors';
import { ActivityBoard } from './activities-ui/ActivityBoard';

function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

export function ActividadesKpiRow({
  kpis,
  rol,
  liveTransport,
}: {
  kpis: DashboardKpiRowModel;
  rol: UserRole | undefined;
  liveTransport?: 'ws' | 'http';
}) {
  const canEcon = canSeeCosts(rol);
  const todayStr = useMemo(
    () =>
      new Date().toLocaleDateString('es-MX', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    [],
  );

  const liveHint =
    liveTransport === 'ws'
      ? 'Actualizado en tiempo real (WebSocket)'
      : 'Sincronizado por API';

  return (
    <section className="act-kpi-section" aria-labelledby="act-kpi-heading">
      <div className="act-kpi-section__head">
        <h2 id="act-kpi-heading" className="act-kpi-section__title">
          Resumen operativo
        </h2>
        <p className="act-kpi-section__meta">
          Corte al día de hoy · {todayStr} · {liveHint} · Consultas de 50 en 50
        </p>
      </div>
      <div className="act-dash-kpi-row act-dash-kpi-row--refined" role="group">
        <motion.div className="act-dash-kpi" layout transition={{ duration: 0.22 }}>
          <span className="act-dash-kpi__label">Total actividades</span>
          <motion.strong
            key={kpis.total}
            className="act-dash-kpi__val"
            initial={{ opacity: 0.65, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            {kpis.total}
          </motion.strong>
        </motion.div>
        <motion.div className="act-dash-kpi" layout transition={{ duration: 0.22 }}>
          <span className="act-dash-kpi__label">Pendientes</span>
          <motion.strong
            key={kpis.pendientes}
            className="act-dash-kpi__val"
            initial={{ opacity: 0.65, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            {kpis.pendientes}
          </motion.strong>
        </motion.div>
        <motion.div
          className="act-dash-kpi act-dash-kpi--warn"
          layout
          transition={{ duration: 0.22 }}
        >
          <span className="act-dash-kpi__label">Atrasadas</span>
          <motion.strong
            key={kpis.atrasadas}
            className="act-dash-kpi__val"
            initial={{ opacity: 0.65, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            {kpis.atrasadas}
          </motion.strong>
        </motion.div>
        <motion.div className="act-dash-kpi" layout transition={{ duration: 0.22 }}>
          <span className="act-dash-kpi__label">Horas reg. / plan</span>
          <motion.strong
            key={`${kpis.hReg}-${kpis.hPlan}`}
            className="act-dash-kpi__val act-dash-kpi__val--hours"
            initial={{ opacity: 0.65, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            {formatKpiHoursPair(kpis.hReg, kpis.hPlan)}
          </motion.strong>
        </motion.div>
        <motion.div className="act-dash-kpi" layout transition={{ duration: 0.22 }}>
          <span className="act-dash-kpi__label">
            {canEcon ? 'Disp. estimada' : 'Activas'}
          </span>
          <motion.strong
            key={canEcon ? kpis.dispApprox : kpis.activasCount}
            className="act-dash-kpi__val"
            initial={{ opacity: 0.65, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            {canEcon
              ? formatCurrencyAmount(String(Math.max(0, kpis.dispApprox)), 'MXN')
              : kpis.activasCount}
          </motion.strong>
        </motion.div>
      </div>
    </section>
  );
}

function CalendarMiniWidget({ activities }: { activities: Actividad[] }) {
  const today = new Date();
  const labels = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const { y, m, dueByDay, startPad, daysInMonth, monthLabel } = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const mo = d.getMonth();
    const first = new Date(y, mo, 1);
    const startPad = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(y, mo + 1, 0).getDate();
    const map = new Map<number, number>();
    for (const a of activities) {
      const iso = a.revisionHasta ?? a.revisionDesde;
      if (!iso) continue;
      const dt = new Date(`${iso}T12:00:00`);
      if (dt.getFullYear() === y && dt.getMonth() === mo) {
        const day = dt.getDate();
        map.set(day, (map.get(day) ?? 0) + 1);
      }
    }
    return {
      y,
      m: mo,
      dueByDay: map,
      startPad,
      daysInMonth,
      monthLabel: d.toLocaleDateString('es-MX', {
        month: 'long',
        year: 'numeric',
      }),
    };
  }, [activities]);

  const cells: (number | null)[] = [];
  for (let i = 0; i < startPad; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(day);

  const todayD = today.getDate();
  const todayY = today.getFullYear();
  const todayM = today.getMonth();

  return (
    <div className="act-dash-widget act-dash-widget--calendar">
      <h4 className="act-dash-widget__title">Calendario</h4>
      <p className="act-dash-widget__sub">{monthLabel}</p>
      <div className="act-dash-cal-grid">
        {labels.map((l) => (
          <span key={l} className="act-dash-cal-dow">
            {l}
          </span>
        ))}
        {cells.map((d, i) => {
          const isTodayCell =
            d !== null && d === todayD && y === todayY && m === todayM;
          return (
            <span
              key={i}
              className={`act-dash-cal-day${
                d === null ? ' act-dash-cal-day--empty' : ''
              }${isTodayCell ? ' act-dash-cal-day--today' : ''}`}
            >
              {d ?? ''}
              {d != null && (dueByDay.get(d) ?? 0) > 0 && (
                <span
                  className="act-dash-cal-dot"
                  title="Vencimiento / revisión"
                />
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function EstadoDistributionWidget({ activities }: { activities: Actividad[] }) {
  const rows = useMemo(() => getStatusDistribution(activities), [activities]);
  const total = activities.length;
  return (
    <motion.div
      className="act-dash-widget"
      layout
      transition={{ duration: 0.22 }}
    >
      <h4 className="act-dash-widget__title">Por estado</h4>
      <AnimatePresence mode="popLayout">
        {total === 0 ? (
          <motion.p
            key="empty"
            className="act-dash-widget__empty"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            Sin actividades en el filtro actual.
          </motion.p>
        ) : (
          <ul className="act-dash-dist" key="list">
            {rows.slice(0, 8).map(({ estado, count }) => {
              const pct = total > 0 ? (count / total) * 100 : 0;
              return (
                <motion.li
                  key={estado}
                  layout
                  initial={false}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.2 }}
                >
                  <span className="act-dash-dist__label">
                    {estado.replace(/_/g, ' ')}
                  </span>
                  <div className="act-dash-dist__bar-wrap">
                    <motion.div
                      className="act-dash-dist__bar"
                      initial={false}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
                    />
                  </div>
                  <span className="act-dash-dist__n">{count}</span>
                </motion.li>
              );
            })}
          </ul>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function ProximosVencimientosWidget({ activities }: { activities: Actividad[] }) {
  const rows = useMemo(() => getUpcomingDeadlines(activities, 6), [activities]);
  return (
    <motion.div className="act-dash-widget" layout transition={{ duration: 0.22 }}>
      <h4 className="act-dash-widget__title">Próximos vencimientos</h4>
      <ul className="act-dash-mini-list">
        <AnimatePresence mode="popLayout">
          {rows.length === 0 ? (
            <motion.li
              key="empty-venc"
              className="act-dash-widget__empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              Sin fechas próximas
            </motion.li>
          ) : (
            rows.map((a) => (
              <motion.li
                key={a.id}
                layout
                initial={{ opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 4 }}
                transition={{ duration: 0.2 }}
              >
                <span className="act-dash-mini-t">{a.titulo}</span>
                <span className="act-dash-mini-d">
                  {formatDateShort(a.revisionHasta ?? a.revisionDesde)}
                </span>
              </motion.li>
            ))
          )}
        </AnimatePresence>
      </ul>
    </motion.div>
  );
}

export type ActividadesDashboardProps = {
  /** Subconjunto según filtros actuales (sin paginar): widgets laterales y barras. */
  aggregatedActivities: Actividad[];
  /** Filas de la página actual (tablero / API en vivo). */
  activities: Actividad[];
  rol: UserRole | undefined;
  userId: string | undefined;
  actMenuId: string | null;
  setActMenuId: React.Dispatch<React.SetStateAction<string | null>>;
  opcionesEstado: (r: UserRole | undefined) => string[];
  estadoCatalog: ColorBadgeOption[];
  onEstadoCatalogCreate: (opt: ColorBadgeOption) => Promise<void>;
  onEstadoCatalogUpdate: (opt: ColorBadgeOption) => Promise<void>;
  onEstadoCatalogDelete: (codigo: string) => Promise<void>;
  patchEstado: { mutate: (p: { id: string; estado: string }) => void };
  patchEquipo: {
    mutate: (p: {
      id: string;
      idResponsable?: string;
      idSupervisorAsignador?: string | null;
      responsablesIds?: string[];
      supervisoresIds?: string[];
    }) => void;
    isPending: boolean;
  };
  patchActivityFields: {
    mutate: (p: { id: string; body: Record<string, unknown> }) => void;
    isPending: boolean;
  };
  responsableEquipoOptions: PublicUser[];
  misSupervisoresEquipo: ActividadPersona[];
  startT: { mutate: (id: string) => void };
  stopT: { mutate: (id: string) => void };
  setTimeModal: (id: string | null) => void;
  setDiaTrabajo: (d: string) => void;
  setHorasManual: (n: number) => void;
  baja: { mutate: (id: string) => void };
  hardDelete: { mutate: (id: string) => void };
  /** Total que coincide con filtros (p. ej. vía consulta paginada). */
  totalListado?: number;
  /** Tablero: secciones por proyecto con encabezado. */
  agruparPorProyecto?: boolean;
  onOpenCollaboration?: (a: Actividad) => void;
  createSubactivityFromBase: {
    mutateAsync: (p: {
      projectId: string;
      baseActivityId: string;
      parentActivityId: string;
      titulo: string;
      idResponsable: string;
      prioridad?: import('./activityPrioridad').ActivityPrioridad;
    }) => Promise<unknown>;
    isPending: boolean;
  };
  createSubactivityFallback: {
    mutateAsync: (p: {
      parentActivityId: string;
      idEmpresa: string;
      idProyecto: string;
      titulo: string;
      idResponsable: string;
      prioridad?: import('./activityPrioridad').ActivityPrioridad;
      inicioPlaneado?: string;
      revisionDesde?: string | null;
      revisionHasta?: string | null;
    }) => Promise<unknown>;
    isPending: boolean;
  };
  /** Modo claro del dashboard (tablero y tarjetas alineados al toggle de la página). */
  surfaceLight?: boolean;
};

function FocusTeamWidget({ activities }: { activities: Actividad[] }) {
  const top = useMemo(() => getFocusTeamSummary(activities), [activities]);
  const total = activities.length;
  return (
    <motion.div className="act-dash-widget" layout transition={{ duration: 0.22 }}>
      <h4 className="act-dash-widget__title">Equipo en foco</h4>
      <p className="act-dash-widget__sub">
        {total === 0
          ? 'Sin actividades en el filtro actual.'
          : 'Responsables con más carga visible en el filtro.'}
      </p>
      <ul className="act-dash-mini-list">
        <AnimatePresence mode="popLayout">
          {top.length === 0 ? (
            <motion.li
              key="empty-team"
              className="act-dash-widget__empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              —
            </motion.li>
          ) : (
            top.map((r) => (
              <motion.li
                key={r.id}
                layout
                initial={{ opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.18 }}
              >
                <span className="act-dash-mini-t">{r.label}</span>
                <span className="act-dash-mini-d">{r.count}</span>
              </motion.li>
            ))
          )}
        </AnimatePresence>
      </ul>
    </motion.div>
  );
}

export function ActividadesDashboard({
  aggregatedActivities,
  activities,
  totalListado,
  rol,
  userId,
  actMenuId,
  setActMenuId,
  opcionesEstado,
  estadoCatalog,
  onEstadoCatalogCreate,
  onEstadoCatalogUpdate,
  onEstadoCatalogDelete,
  patchEstado,
  patchEquipo,
  patchActivityFields,
  responsableEquipoOptions,
  misSupervisoresEquipo,
  startT,
  stopT,
  setTimeModal,
  setDiaTrabajo,
  setHorasManual,
  baja,
  hardDelete,
  agruparPorProyecto = false,
  onOpenCollaboration,
  createSubactivityFromBase,
  createSubactivityFallback,
  surfaceLight = false,
}: ActividadesDashboardProps) {
  const mainActivities = useMemo(
    () => activities.filter((a) => !a.idActividadPadre),
    [activities],
  );
  const aggregatedMainActivities = useMemo(
    () => aggregatedActivities.filter((a) => !a.idActividadPadre),
    [aggregatedActivities],
  );

  const totalVista =
    typeof totalListado === 'number'
      ? totalListado
      : aggregatedMainActivities.length;

  const cardProps = {
    rol,
    userId,
    opcionesEstado,
    estadoCatalog,
    onEstadoCatalogCreate,
    onEstadoCatalogUpdate,
    onEstadoCatalogDelete,
    patchEstado,
    patchEquipo,
    patchActivityFields,
    responsableEquipoOptions,
    misSupervisoresEquipo,
    actMenuId,
    setActMenuId,
    startT,
    stopT,
    setTimeModal,
    setDiaTrabajo,
    setHorasManual,
    baja,
    hardDelete,
    onOpenCollaboration,
    allActivitiesForSubactivities: aggregatedActivities,
    createSubactivityFromBase,
    createSubactivityFallback,
    surfaceLight,
  };

  return (
    <div className="act-dash">
      <div className="act-dash-body">
        <section className="act-dash-main" aria-labelledby="act-dash-main-title">
          <div
            className={
              surfaceLight
                ? 'mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white/90 px-3 py-2.5 ring-1 ring-slate-200/70'
                : 'mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800/70 bg-slate-950/35 px-3 py-2.5 ring-1 ring-slate-800/45'
            }
          >
            <h2
              id="act-dash-main-title"
              className={
                surfaceLight
                  ? 'text-[20px] font-semibold tracking-tight text-slate-900'
                  : 'text-[20px] font-semibold tracking-tight text-slate-100'
              }
            >
              Actividades operativas
              <span
                className={
                  surfaceLight
                    ? 'text-sm font-medium text-slate-600'
                    : 'text-sm font-medium text-slate-400'
                }
              >
                {' '}
                ({mainActivities.length}
                {totalVista !== mainActivities.length
                  ? ` de ${totalVista}`
                  : ''}
                )
              </span>
            </h2>
            <span
              className={
                surfaceLight
                  ? 'rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-900 ring-1 ring-blue-200/80'
                  : 'rounded-full border border-cyan-500/35 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-100 ring-1 ring-cyan-500/25'
              }
            >
              Vista tablero Kanban
            </span>
          </div>
          <ActivityBoard
            activities={mainActivities}
            agruparPorProyecto={agruparPorProyecto}
            estadoCatalog={estadoCatalog}
            cardProps={cardProps}
            surfaceLight={surfaceLight}
          />
          <AnimatePresence>
            {mainActivities.length === 0 && (
              <motion.p
                key="empty-board"
                className="act-dash-empty"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                Sin resultados para los filtros seleccionados.
              </motion.p>
            )}
          </AnimatePresence>
        </section>

        <aside className="act-dash-aside" aria-label="Widgets">
          <motion.div layout transition={{ duration: 0.22 }}>
            <CalendarMiniWidget activities={aggregatedMainActivities} />
          </motion.div>
          <ProximosVencimientosWidget activities={aggregatedMainActivities} />
          <EstadoDistributionWidget activities={aggregatedMainActivities} />
          <FocusTeamWidget activities={aggregatedMainActivities} />
        </aside>
      </div>
    </div>
  );
}
