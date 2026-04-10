import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef } from 'react';
import { ActCronogramaColumn } from './ActCronogramaInline';
import { ActEquipoColumn } from './ActEquipoInline';
import { ActProyectoBadge } from '../../components/ActProyectoBadge';
import {
  CreatableColorBadge,
  type ColorBadgeOption,
} from '../../components/CreatableColorBadge';
import { userIsActivityResponsable } from '../../lib/actividadPermissions';
import type { Actividad, ActividadPersona, PublicUser } from '../../lib/api';
import { formatCurrencyAmount } from '../../lib/currency';
import { crmCapabilities } from '../../lib/crmCapabilities';
import { canSeeCosts, isSuperadmin, type UserRole } from '../../lib/roles';
import {
  ESTADOS_SISTEMA_CODIGOS,
  mergeEstadoOptionsForRow,
} from './ActividadesTableTree';
import {
  activityExplicitCosto,
  formatKpiHoursPair,
  getFocusTeamSummary,
  getStatusDistribution,
  getUpcomingDeadlines,
  parseHours,
  type DashboardKpiRowModel,
} from './activitiesDashboardSelectors';

/** Acentos de tarjeta (dark UI) por estado */
const CARD_ACCENT: Record<string, string> = {
  PENDIENTE: '#8b5cf6',
  EN_PROGRESO: '#3b82f6',
  LISTO_REVISAR_A: '#f59e0b',
  LISTO_REVISAR_B: '#f97316',
  COMPLETADA: '#10b981',
  DADA_BAJA: '#64748b',
};

function parseH(n: string | number | undefined): number {
  return parseHours(n);
}

function fmtH(n: string | number | undefined): string {
  if (n === undefined || n === null || n === '') return '0';
  const x = typeof n === 'string' ? parseFloat(n) : Number(n);
  if (!Number.isFinite(x)) return '0';
  return x.toLocaleString('es-MX', { maximumFractionDigits: 2 });
}

function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

function activityDeadlineIso(a: Actividad): string | null {
  return a.revisionHasta ?? a.revisionDesde ?? null;
}

function daysFromToday(iso: string): number | null {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86400000);
}

function isPastDueDate(iso: string): boolean {
  const d = new Date(`${iso}T12:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return d < today;
}

function derivePriority(a: Actividad): {
  code: string;
  label: string;
  tone: 'critical' | 'warning' | 'neutral' | 'muted';
} {
  if (a.estado === 'COMPLETADA' || a.estado === 'DADA_BAJA') {
    return { code: 'P4', label: 'Cerrada', tone: 'muted' };
  }
  const due = activityDeadlineIso(a);
  if (!due) return { code: 'P3', label: 'Normal', tone: 'neutral' };
  const days = daysFromToday(due);
  if (days === null) return { code: 'P3', label: 'Normal', tone: 'neutral' };
  if (days < 0) return { code: 'P1', label: 'Atrasada', tone: 'critical' };
  if (days <= 3) return { code: 'P1', label: 'Urgente', tone: 'critical' };
  if (days <= 7) return { code: 'P2', label: 'Próxima', tone: 'warning' };
  return { code: 'P3', label: 'Normal', tone: 'neutral' };
}

function groupActivitiesByProyecto(activities: Actividad[]) {
  const map = new Map<
    string,
    { key: string; nombre: string | null; items: Actividad[] }
  >();
  for (const a of activities) {
    const key = a.proyecto?.id ?? '__sin__';
    const nombre =
      key === '__sin__' ? null : (a.proyecto?.nombreProyecto ?? null);
    let g = map.get(key);
    if (!g) {
      g = { key, nombre, items: [] };
      map.set(key, g);
    }
    g.items.push(a);
  }
  return [...map.values()].sort((a, b) => {
    const la = (a.nombre ?? 'Sin proyecto').toLowerCase();
    const lb = (b.nombre ?? 'Sin proyecto').toLowerCase();
    return la.localeCompare(lb, 'es', { sensitivity: 'base' });
  });
}

function riskSummary(a: Actividad): { text: string; tone: 'ok' | 'warn' | 'bad' } {
  if (a.estado === 'COMPLETADA' || a.estado === 'DADA_BAJA') {
    return { text: '—', tone: 'ok' };
  }
  const due = activityDeadlineIso(a);
  if (!due) return { text: 'Sin riesgo fecha', tone: 'ok' };
  if (isPastDueDate(due)) return { text: 'Incumplida', tone: 'bad' };
  const days = daysFromToday(due);
  if (days !== null && days <= 3) return { text: 'Alto', tone: 'warn' };
  return { text: 'Controlado', tone: 'ok' };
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

function DashTaskActions({
  a,
  rol,
  userId,
  actMenuId,
  setActMenuId,
  startT,
  stopT,
  setTimeModal,
  setDiaTrabajo,
  setHorasManual,
  baja,
  hardDelete,
}: {
  a: Actividad;
  rol: UserRole | undefined;
  userId: string | undefined;
  actMenuId: string | null;
  setActMenuId: React.Dispatch<React.SetStateAction<string | null>>;
  startT: { mutate: (id: string) => void };
  stopT: { mutate: (id: string) => void };
  setTimeModal: (id: string | null) => void;
  setDiaTrabajo: (d: string) => void;
  setHorasManual: (n: number) => void;
  baja: { mutate: (id: string) => void };
  hardDelete: { mutate: (id: string) => void };
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const showTimer =
    rol === 'RESPONSABLE' && userIsActivityResponsable(a, userId);

  useEffect(() => {
    if (actMenuId !== a.id) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setActMenuId(null);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [actMenuId, a.id, setActMenuId]);

  return (
    <div ref={wrapRef} className="act-dash-card__actions">
      <button
        type="button"
        className="act-dash-kebab"
        aria-label="Más acciones"
        aria-expanded={actMenuId === a.id}
        onClick={(e) => {
          e.stopPropagation();
          setActMenuId((prev) => (prev === a.id ? null : a.id));
        }}
      >
        ⋯
      </button>
      <AnimatePresence>
        {actMenuId === a.id && (
          <motion.div
            className="act-dash-kebab-menu"
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
          >
            {showTimer && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    startT.mutate(a.id);
                    setActMenuId(null);
                  }}
                >
                  ▶ Iniciar temporizador
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopT.mutate(a.id);
                    setActMenuId(null);
                  }}
                >
                  ■ Detener temporizador
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimeModal(a.id);
                    setDiaTrabajo(new Date().toISOString().slice(0, 10));
                    setHorasManual(1);
                    setActMenuId(null);
                  }}
                >
                  Registrar horas…
                </button>
              </>
            )}
            <button
              type="button"
              className="danger"
              onClick={() => {
                if (
                  confirm(
                    '¿Dar de baja esta actividad? (no se elimina del sistema)',
                  )
                ) {
                  baja.mutate(a.id);
                }
                setActMenuId(null);
              }}
            >
              Dar de baja
            </button>
            {isSuperadmin(rol) && (
              <button
                type="button"
                className="danger"
                onClick={() => {
                  if (
                    confirm(
                      '¿Eliminar permanentemente? Solo la cuenta de administración global puede hacerlo.',
                    )
                  ) {
                    hardDelete.mutate(a.id);
                  }
                  setActMenuId(null);
                }}
              >
                Eliminar
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ActivityOperativaCard({
  a,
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
}: {
  a: Actividad;
  rol: UserRole | undefined;
  userId: string | undefined;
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
  actMenuId: string | null;
  setActMenuId: React.Dispatch<React.SetStateAction<string | null>>;
  startT: { mutate: (id: string) => void };
  stopT: { mutate: (id: string) => void };
  setTimeModal: (id: string | null) => void;
  setDiaTrabajo: (d: string) => void;
  setHorasManual: (n: number) => void;
  baja: { mutate: (id: string) => void };
  hardDelete: { mutate: (id: string) => void };
  onOpenCollaboration?: (a: Actividad) => void;
}) {
  const plan = parseH(a.duracionEstimadaHoras);
  const reg = a.horasRegistradas ?? 0;
  const showCombo =
    (rol === 'RESPONSABLE' && userIsActivityResponsable(a, userId)) ||
    rol === 'SUPERVISOR' ||
    rol === 'DIRECCION' ||
    rol === 'SUPERADMIN';
  const catalogCodes = opcionesEstado(rol);
  const estadoOptionsList = catalogCodes.includes(a.estado)
    ? catalogCodes
    : [...catalogCodes, a.estado];
  const rowEstadoOptions = mergeEstadoOptionsForRow(
    estadoCatalog,
    estadoOptionsList,
  );
  const estadosSistemaValues = estadoCatalog
    .filter((o) => o.esSistema)
    .map((o) => o.value);
  const protectedEstadoValues =
    estadosSistemaValues.length > 0
      ? estadosSistemaValues
      : [...ESTADOS_SISTEMA_CODIGOS];
  const pr = derivePriority(a);
  const rk = riskSummary(a);
  const accent = CARD_ACCENT[a.estado] ?? '#64748b';
  let fillPct = 0;
  if (plan > 0) fillPct = Math.min(100, (reg / plan) * 100);
  else if (reg > 0) fillPct = 100;
  const pct =
    plan > 0 ? Math.min(999, Math.round((reg / plan) * 100)) : reg > 0 ? null : 0;
  const cotizado = activityExplicitCosto(a);
  const imputado =
    cotizado !== null && plan > 0 && cotizado > 0
      ? (reg / plan) * cotizado
      : null;
  const disponible =
    cotizado !== null && imputado !== null ? cotizado - imputado : null;

  return (
    <motion.article
      layout
      className="act-dash-card"
      style={{ ['--act-accent' as string]: accent }}
    >
      <div className="act-dash-card__accent" aria-hidden />
      <div className="act-dash-card__proyecto-row">
        <ActProyectoBadge nombre={a.proyecto?.nombreProyecto} />
      </div>
      <header className="act-dash-card__head">
        <span className="act-dash-pill act-dash-pill--cliente">
          {a.empresa?.razonSocial ?? '—'}
        </span>
        <div className="act-dash-card__head-right">
          {showCombo ? (
            <CreatableColorBadge
              value={a.estado}
              options={rowEstadoOptions}
              onChange={(estado) => patchEstado.mutate({ id: a.id, estado })}
              onCreate={onEstadoCatalogCreate}
              onOptionUpdate={onEstadoCatalogUpdate}
              onOptionDelete={onEstadoCatalogDelete}
              normalizeNewValue={(label) => {
                const s = label.trim().toUpperCase().replace(/\s+/g, '_');
                const code = s.replace(/[^A-Z0-9_]/g, '');
                return code || 'ESTADO_NUEVO';
              }}
              protectedValues={protectedEstadoValues}
              allowDelete
              searchPlaceholder="Buscar o crear estado…"
              footerHint="Nombre y colores del catálogo se guardan en el servidor para todo el equipo."
            />
          ) : (
            <span className="act-dash-estado-read">{a.estado.replace(/_/g, ' ')}</span>
          )}
          <DashTaskActions
            a={a}
            rol={rol}
            userId={userId}
            actMenuId={actMenuId}
            setActMenuId={setActMenuId}
            startT={startT}
            stopT={stopT}
            setTimeModal={setTimeModal}
            setDiaTrabajo={setDiaTrabajo}
            setHorasManual={setHorasManual}
            baja={baja}
            hardDelete={hardDelete}
          />
        </div>
      </header>
      <h3 className="act-dash-card__title">{a.titulo}</h3>
      <div className="act-dash-card__equipo">
        <ActEquipoColumn
          a={a}
          rol={rol}
          userId={userId}
          patchEquipo={patchEquipo}
          responsableOptions={responsableEquipoOptions}
          misSupervisoresLocal={misSupervisoresEquipo}
        />
      </div>
      <div className="act-dash-card__metrics">
        <div className="act-dash-metric">
          <span className="act-dash-metric__k">Horas</span>
          <div className="act-dash-hours-ring">
            <div className="act-dash-hours-bar">
              <motion.div
                className="act-dash-hours-fill"
                initial={false}
                animate={{ width: `${fillPct}%` }}
                transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
              />
            </div>
            <span className="act-dash-metric__v">
              {fmtH(reg)}h / {fmtH(plan)}h
              {pct !== null && (
                <span className="act-dash-metric__pct"> · {pct}%</span>
              )}
            </span>
          </div>
        </div>
        {canSeeCosts(rol) && (
          <div className="act-dash-econ">
            <div>
              <span className="act-dash-econ__k">Cotiz.</span>
              <span className="act-dash-econ__v">
                {cotizado !== null
                  ? formatCurrencyAmount(String(cotizado), 'MXN')
                  : '—'}
              </span>
            </div>
            <div>
              <span className="act-dash-econ__k">Imput.</span>
              <span className="act-dash-econ__v">
                {imputado !== null && Number.isFinite(imputado)
                  ? formatCurrencyAmount(String(imputado), 'MXN')
                  : '—'}
              </span>
            </div>
            <div>
              <span className="act-dash-econ__k">Disp.</span>
              <span
                className={`act-dash-econ__v${disponible !== null && disponible < 0 ? ' act-dash-econ__v--neg' : ''}`}
              >
                {disponible !== null && Number.isFinite(disponible)
                  ? formatCurrencyAmount(disponible, 'MXN')
                  : '—'}
              </span>
            </div>
          </div>
        )}
      </div>
      <div className="act-dash-card__timeline">
        <ActCronogramaColumn
          a={a}
          canEdit={showCombo}
          patchDates={{
            mutate: (p) =>
              patchActivityFields.mutate({
                id: p.id,
                body: {
                  ...(p.inicioPlaneado !== undefined && {
                    inicioPlaneado: p.inicioPlaneado,
                  }),
                  ...(p.revisionDesde !== undefined && {
                    revisionDesde: p.revisionDesde,
                  }),
                  ...(p.revisionHasta !== undefined && {
                    revisionHasta: p.revisionHasta,
                  }),
                },
              }),
            isPending: patchActivityFields.isPending,
          }}
        />
      </div>
      <footer className="act-dash-card__chips">
        <span className={`act-dash-chip act-dash-chip--prio-${pr.tone}`}>
          {pr.code} {pr.label}
        </span>
        {rk.text !== '—' && (
          <span className={`act-dash-chip act-dash-chip--risk-${rk.tone}`}>
            {rk.text}
          </span>
        )}
        {crmCapabilities.collaboration.commentActivity(rol) &&
          onOpenCollaboration && (
            <button
              type="button"
              className="act-dash-chip act-dash-chip--collab"
              onClick={(e) => {
                e.stopPropagation();
                onOpenCollaboration(a);
              }}
            >
              Colaborar
            </button>
          )}
      </footer>
    </motion.article>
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
}: ActividadesDashboardProps) {
  const totalVista =
    typeof totalListado === 'number'
      ? totalListado
      : aggregatedActivities.length;

  const renderOperativaCard = (a: Actividad) => (
    <ActivityOperativaCard
      key={a.id}
      a={a}
      rol={rol}
      userId={userId}
      opcionesEstado={opcionesEstado}
      estadoCatalog={estadoCatalog}
      onEstadoCatalogCreate={onEstadoCatalogCreate}
      onEstadoCatalogUpdate={onEstadoCatalogUpdate}
      onEstadoCatalogDelete={onEstadoCatalogDelete}
      patchEstado={patchEstado}
      patchEquipo={patchEquipo}
      patchActivityFields={patchActivityFields}
      responsableEquipoOptions={responsableEquipoOptions}
      misSupervisoresEquipo={misSupervisoresEquipo}
      actMenuId={actMenuId}
      setActMenuId={setActMenuId}
      startT={startT}
      stopT={stopT}
      setTimeModal={setTimeModal}
      setDiaTrabajo={setDiaTrabajo}
      setHorasManual={setHorasManual}
      baja={baja}
      hardDelete={hardDelete}
      onOpenCollaboration={onOpenCollaboration}
    />
  );

  return (
    <div className="act-dash">
      <div className="act-dash-body">
        <section className="act-dash-main" aria-labelledby="act-dash-main-title">
          <div className="act-dash-main__head">
            <h2 id="act-dash-main-title" className="act-dash-main__title">
              Actividades operativas
              <span className="act-dash-main__count">
                {' '}
                ({activities.length}
                {totalVista !== activities.length
                  ? ` de ${totalVista}`
                  : ''}
                )
              </span>
            </h2>
          </div>
          {agruparPorProyecto ? (
            <motion.div
              className="act-dash-groups"
              layout
              transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
            >
              {groupActivitiesByProyecto(activities).map((g) => (
                <motion.section
                  key={g.key}
                  className="act-dash-proyecto-group"
                  aria-label={g.nombre ?? 'Sin proyecto'}
                  layout
                  initial={false}
                  transition={{ duration: 0.2 }}
                >
                  <div className="act-dash-proyecto-group__head">
                    <ActProyectoBadge nombre={g.nombre} />
                    <span className="act-dash-proyecto-group__count">
                      {g.items.length}
                    </span>
                  </div>
                  <div className="act-dash-grid">
                    {g.items.map((a) => renderOperativaCard(a))}
                  </div>
                </motion.section>
              ))}
            </motion.div>
          ) : (
            <motion.div
              className="act-dash-grid"
              layout
              transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
            >
              {activities.map((a) => renderOperativaCard(a))}
            </motion.div>
          )}
          <AnimatePresence>
            {activities.length === 0 && (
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
            <CalendarMiniWidget activities={aggregatedActivities} />
          </motion.div>
          <ProximosVencimientosWidget activities={aggregatedActivities} />
          <EstadoDistributionWidget activities={aggregatedActivities} />
          <FocusTeamWidget activities={aggregatedActivities} />
        </aside>
      </div>
    </div>
  );
}
