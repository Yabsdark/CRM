import { AnimatePresence, motion } from 'motion/react';
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ActCronogramaColumn } from './ActCronogramaInline';
import { ActEquipoColumn } from './ActEquipoInline';
import { ActProyectoBadge } from '../../components/ActProyectoBadge';
import {
  CreatableColorBadge,
  type ColorBadgeOption,
} from '../../components/CreatableColorBadge';
import { StatusBadge } from '../../components/StatusBadge';
import { EmbeddedSubtasksKanban } from './activities-ui/EmbeddedSubtasksKanban';
import type { ActivityCardProps } from './activities-ui/ActivityCard';
import { isAtrasadaAct } from './activitiesDashboardSelectors';
import { userIsActivityResponsable } from '../../lib/actividadPermissions';
import type { Actividad, ActividadPersona, PublicUser } from '../../lib/api';
import { formatCurrencyAmount } from '../../lib/currency';
import { formatDecimalHoursAsHM } from '../../lib/hoursFormat';
import { canSeeCosts, isSuperadmin, type UserRole } from '../../lib/roles';

/**
 * Códigos mostrados en el combobox de estado: además de los del sistema para el rol,
 * incluye todo el catálogo para dirección/supervisor/superadmin (estados personalizados).
 * Sin esto, solo existían 6 opciones y un estado creado en catálogo no era seleccionable.
 */
export function buildEstadoCodesForCombo(
  rol: UserRole | undefined,
  sistemaCodes: string[],
  currentEstado: string,
  catalog: ColorBadgeOption[],
): string[] {
  const codeSet = new Set<string>();
  const base = sistemaCodes.includes(currentEstado)
    ? sistemaCodes
    : [...sistemaCodes, currentEstado];
  for (const c of base) {
    codeSet.add(c);
  }

  const fullCatalog =
    rol === 'SUPERVISOR' ||
    rol === 'DIRECCION' ||
    rol === 'SUPERADMIN';

  if (fullCatalog) {
    for (const o of catalog) {
      codeSet.add(o.value);
    }
  } else if (rol === 'RESPONSABLE') {
    for (const o of catalog) {
      if (!o.esSistema) {
        codeSet.add(o.value);
      }
    }
  }

  const head = sistemaCodes.filter((c) => codeSet.has(c));
  const sistemaSet = new Set(sistemaCodes);
  const tail = [...codeSet]
    .filter((c) => !sistemaSet.has(c))
    .sort((a, b) =>
      a.localeCompare(b, 'es', { sensitivity: 'base' }),
    );
  return [...head, ...tail];
}

/** Colores alineados con el selector de estado anterior (badges). */
const ESTADO_DOT: Record<string, string> = {
  PENDIENTE: '#7c3aed',
  EN_PROGRESO: '#2563eb',
  LISTO_REVISAR_A: '#d97706',
  LISTO_REVISAR_B: '#ea580c',
  COMPLETADA: '#059669',
  DADA_BAJA: '#9ca3af',
};

const ESTADO_BG: Record<string, string> = {
  PENDIENTE: '#ede9fe',
  EN_PROGRESO: '#dbeafe',
  LISTO_REVISAR_A: '#fef3c7',
  LISTO_REVISAR_B: '#ffedd5',
  COMPLETADA: '#d1fae5',
  DADA_BAJA: '#f3f4f6',
};

const ESTADO_FG: Record<string, string> = {
  PENDIENTE: '#5b21b6',
  EN_PROGRESO: '#1d4ed8',
  LISTO_REVISAR_A: '#b45309',
  LISTO_REVISAR_B: '#c2410c',
  COMPLETADA: '#047857',
  DADA_BAJA: '#6b7280',
};

/** Códigos del sistema (no eliminables); respaldo si el catálogo aún no cargó. */
export const ESTADOS_SISTEMA_CODIGOS: readonly string[] = [
  'PENDIENTE',
  'EN_PROGRESO',
  'LISTO_REVISAR_A',
  'LISTO_REVISAR_B',
  'COMPLETADA',
  'DADA_BAJA',
];

function labelEstadoCode(c: string) {
  return c.replace(/_/g, ' ');
}

function estadoCodesToNotionOptions(codes: string[]): ColorBadgeOption[] {
  return codes.map((code) => ({
    value: code,
    label: labelEstadoCode(code),
    bgColor: ESTADO_BG[code] ?? '#f3f4f6',
    textColor: ESTADO_FG[code] ?? '#374151',
    dotColor: ESTADO_DOT[code] ?? '#6b7280',
  }));
}

/** Combina catálogo del servidor con códigos permitidos para la fila (fallback local). */
export function mergeEstadoOptionsForRow(
  catalog: ColorBadgeOption[],
  codes: string[],
): ColorBadgeOption[] {
  return codes.map((code) => {
    const fromServer = catalog.find((c) => c.value === code);
    if (fromServer) return fromServer;
    return estadoCodesToNotionOptions([code])[0];
  });
}

const AREA_PRESETS: ColorBadgeOption[] = [
  {
    value: 'FISCAL',
    label: 'FISCAL',
    bgColor: '#132337',
    textColor: '#e2e8f0',
    dotColor: '#38bdf8',
  },
  {
    value: 'AUDITORIA',
    label: 'AUDITORÍA',
    bgColor: '#3b2f0a',
    textColor: '#fef9c3',
    dotColor: '#f59e0b',
  },
];

function mergeAreaOptionsForRow(current: string | null | undefined): ColorBadgeOption[] {
  const v = (current ?? '').trim();
  const base = [...AREA_PRESETS];
  if (!v) return base;
  if (base.some((o) => o.value === v)) return base;
  return [
    ...base,
    {
      value: v,
      label: v.replace(/_/g, ' '),
      bgColor: '#1e293b',
      textColor: '#f1f5f9',
      dotColor: '#94a3b8',
    },
  ];
}

const TREE_GRID_CELL = 'act-tree-grid-cell min-w-0';

export type ActividadGroup =
  | {
      kind: 'project';
      projectId: string;
      proyecto: NonNullable<Actividad['proyecto']>;
      tasks: Actividad[];
    }
  | { kind: 'orphan'; task: Actividad };

function fmtH(n: string | number | undefined) {
  return formatDecimalHoursAsHM(parseHNum(n));
}

function parseHNum(n: string | number | undefined): number {
  if (n === undefined || n === null || n === '') return 0;
  const x = typeof n === 'string' ? parseFloat(n) : Number(n);
  return Number.isFinite(x) ? x : 0;
}

function personLabel(p?: { nombre: string; apellido: string } | null): string {
  if (!p) return '—';
  return `${p.nombre} ${p.apellido}`.trim();
}

function aggregateProjectTasks(tasks: Actividad[]) {
  let plan = 0;
  let reg = 0;
  let minStart = '';
  let maxEnd = '';
  for (const t of tasks) {
    plan += parseHNum(t.duracionEstimadaHoras);
    reg += t.horasRegistradas ?? 0;
    if (!minStart || t.inicioPlaneado < minStart) minStart = t.inicioPlaneado;
    const end = t.revisionHasta ?? t.revisionDesde ?? '';
    if (end && (!maxEnd || end > maxEnd)) maxEnd = end;
  }
  const leader =
    tasks[0].empresa?.socioResponsable ?? tasks[0].responsable ?? null;
  return { plan, reg, minStart, maxEnd: maxEnd || null, leader };
}

function buildRealSubactivitiesForParent(
  parent: Actividad,
  all: Actividad[],
): Actividad[] {
  if (!parent.id || !parent.idProyecto) return [];
  return all
    .filter(
      (x) =>
        x.id !== parent.id &&
        x.activo !== false &&
        x.idProyecto === parent.idProyecto &&
        x.idActividadPadre === parent.id,
    )
    .sort((x, y) => {
      const xa = x.createdAt ?? '';
      const ya = y.createdAt ?? '';
      return xa.localeCompare(ya);
    });
}

function rollupFromSubactivities(subactivities: Actividad[]) {
  let completadas = 0;
  let atrasadas = 0;
  for (const s of subactivities) {
    if (s.estado === 'COMPLETADA') completadas += 1;
    else if (isAtrasadaAct(s)) atrasadas += 1;
  }
  return {
    total: subactivities.length,
    completadas,
    pendientes: subactivities.length - completadas,
    atrasadas,
  };
}

/** Horas presupuestadas del proyecto (API) o, si no hay, suma de estimaciones de tareas. */
function projectBudgetHours(
  proyecto: NonNullable<Actividad['proyecto']>,
  tasks: Actividad[],
): number {
  const base = proyecto.horasPlaneadasBase;
  if (base != null && base !== '') {
    const p = parseHNum(base);
    if (p > 0) return p;
  }
  return aggregateProjectTasks(tasks).plan;
}

function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

function isPastDueDate(iso: string): boolean {
  const d = new Date(`${iso}T12:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return d < today;
}

function activityDeadlineIso(a: Actividad): string | null {
  return a.revisionHasta ?? a.revisionDesde ?? null;
}

/** Días hasta la fecha (negativo = atraso). */
function daysFromToday(iso: string): number | null {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86400000);
}

/** Prioridad operativa derivada de plazo (sin campo en API). */
function derivePriority(a: Actividad): {
  code: string;
  label: string;
  tone: 'critical' | 'warning' | 'neutral' | 'muted';
} {
  if (a.estado === 'COMPLETADA' || a.estado === 'DADA_BAJA') {
    return { code: 'P4', label: 'Cerrada', tone: 'muted' };
  }
  const due = activityDeadlineIso(a);
  if (!due) {
    return { code: 'P3', label: 'Normal', tone: 'neutral' };
  }
  const days = daysFromToday(due);
  if (days === null) return { code: 'P3', label: 'Normal', tone: 'neutral' };
  if (days < 0) return { code: 'P1', label: 'Atrasada', tone: 'critical' };
  if (days <= 3) return { code: 'P1', label: 'Urgente', tone: 'critical' };
  if (days <= 7) return { code: 'P2', label: 'Próxima', tone: 'warning' };
  return { code: 'P3', label: 'Normal', tone: 'neutral' };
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

function ParentPlanVencimiento({
  minStart,
  maxEnd,
}: {
  minStart: string;
  maxEnd: string | null;
}) {
  if (!minStart) {
    return (
      <span className="act-date-range act-date-range--parent muted">—</span>
    );
  }
  const a = formatDateShort(minStart);
  const b = maxEnd ? formatDateShort(maxEnd) : '—';
  return (
    <span className="act-date-range act-date-range--parent">
      {a} → {b}
    </span>
  );
}

function ActMiniAvatar({
  nombre,
  apellido,
  sm,
}: {
  nombre: string;
  apellido: string;
  sm?: boolean;
}) {
  const i = `${nombre[0] ?? ''}${apellido[0] ?? ''}`.toUpperCase() || '?';
  return (
    <span
      className={`act-mini-avatar ${sm ? 'act-mini-avatar--sm' : ''}`}
      aria-hidden
    >
      {i}
    </span>
  );
}

function ActHoursBar({ plan, reg }: { plan: number; reg: number }) {
  let fillPct = 0;
  let fillColor = '#10b981';
  if (plan > 0) {
    fillPct = Math.min(100, (reg / plan) * 100);
    fillColor = reg <= plan ? '#10b981' : '#dc2626';
  } else if (reg > 0) {
    fillPct = 100;
    fillColor = '#f59e0b';
  }
  const pct =
    plan > 0 ? Math.min(999, Math.round((reg / plan) * 100)) : reg > 0 ? null : 0;
  const overPlan = plan > 0 && reg > plan;
  return (
    <div className="act-hours-stack">
      <div className="act-hours-bar-track act-hours-bar-track--task">
        <motion.div
          className="act-hours-bar-fill"
          initial={false}
          animate={{ width: `${fillPct}%`, backgroundColor: fillColor }}
          transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
        />
      </div>
      <div className="act-hours-meta">
        <span className="act-hours-strong">
          {fmtH(reg)}h / {fmtH(plan)}h
        </span>
        {pct !== null && (
          <span
            className={`act-hours-pct${overPlan ? ' act-hours-pct--over' : ''}`}
          >
            {pct}%
            {overPlan ? ' · sobre plan' : ''}
          </span>
        )}
      </div>
    </div>
  );
}

function ActEconomicoColumn({ a, rol }: { a: Actividad; rol: UserRole | undefined }) {
  if (!canSeeCosts(rol)) {
    return <span className="act-tree-muted act-econ-na">—</span>;
  }
  const cotRaw = a.costoEstimado;
  const cotizado =
    cotRaw != null && cotRaw !== '' ? parseFloat(String(cotRaw)) : null;
  const plan = parseHNum(a.duracionEstimadaHoras);
  const reg = a.horasRegistradas ?? 0;
  const imputado =
    cotizado !== null && Number.isFinite(cotizado) && plan > 0
      ? (reg / plan) * cotizado
      : null;
  const disponible =
    cotizado !== null && imputado !== null ? cotizado - imputado : null;
  return (
    <div className="act-econ-col">
      <div className="act-econ-line">
        <span className="act-econ-k">Cotiz.</span>
        <span className="act-econ-v">
          {cotizado !== null && Number.isFinite(cotizado)
            ? formatCurrencyAmount(String(cotizado), 'MXN')
            : '—'}
        </span>
      </div>
      <div className="act-econ-line">
        <span className="act-econ-k">Imput.</span>
        <span className="act-econ-v" title="Proporcional a horas registradas / plan">
          {imputado !== null && Number.isFinite(imputado)
            ? formatCurrencyAmount(imputado, 'MXN')
            : '—'}
        </span>
      </div>
      <div
        className={`act-econ-line${disponible !== null && disponible < 0 ? ' act-econ-line--neg' : ''}`}
      >
        <span className="act-econ-k">Disp.</span>
        <span className="act-econ-v">
          {disponible !== null && Number.isFinite(disponible)
            ? formatCurrencyAmount(disponible, 'MXN')
            : '—'}
        </span>
      </div>
    </div>
  );
}

function ActEstadoPrioridadBlock({
  a,
  children,
}: {
  a: Actividad;
  children: ReactNode;
}) {
  const pr = derivePriority(a);
  const rk = riskSummary(a);
  return (
    <div className="act-estado-block">
      <div className="act-estado-row">{children}</div>
      <div className="act-meta-chips">
        <span className={`act-prio act-prio--${pr.tone}`} title="Prioridad derivada del plazo">
          {pr.code} {pr.label}
        </span>
        {rk.text !== '—' && (
          <span className={`act-risk act-risk--${rk.tone}`} title="Riesgo de plazo">
            {rk.text}
          </span>
        )}
      </div>
    </div>
  );
}

/** Proyecto: horas registradas (suma tareas) vs horas presupuestadas del proyecto. */
function ProjectHoursBar({
  reg,
  budgetHours,
}: {
  reg: number;
  budgetHours: number;
}) {
  let fillPct = 0;
  let fillColor = '#10b981';
  if (budgetHours > 0) {
    fillPct = Math.min(100, (reg / budgetHours) * 100);
    fillColor = reg <= budgetHours ? '#10b981' : '#dc2626';
  } else if (reg > 0) {
    fillPct = 100;
    fillColor = '#f59e0b';
  }
  return (
    <div>
      <div className="act-hours-bar-track act-hours-bar-track--wide">
        <motion.div
          className="act-hours-bar-fill"
          initial={false}
          animate={{ width: `${fillPct}%`, backgroundColor: fillColor }}
          transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
        />
      </div>
      <div className="act-hours-bar-label">
        <span className="act-hours-bar-strong">
          {fmtH(reg)}h / {fmtH(budgetHours)}h
        </span>
        <span className="act-hours-bar-sub">Registradas / presupuestadas</span>
      </div>
    </div>
  );
}

export type ActividadesTableTreeProps = {
  grouped: ActividadGroup[];
  rol: UserRole | undefined;
  userId: string | undefined;
  treeExpanded: Record<string, boolean>;
  setTreeExpanded: React.Dispatch<
    React.SetStateAction<Record<string, boolean>>
  >;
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
  allActivities: Actividad[];
  onOpenCollaboration?: (a: Actividad) => void;
  createSubactivityFromBase: {
    mutateAsync: (p: {
      projectId: string;
      baseActivityId: string;
      parentActivityId: string;
      titulo: string;
      idResponsable: string;
    }) => Promise<unknown>;
    isPending: boolean;
  };
};

type Props = ActividadesTableTreeProps;

function TaskActions({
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
    <div ref={wrapRef} className="act-actions-kebab-wrap">
      <button
        type="button"
        className="act-actions-kebab-btn"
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
            className="act-actions-kebab-menu"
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

function TaskRow({
  a,
  indent,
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
  allActivities,
  onOpenCollaboration,
  createSubactivityFromBase,
}: {
  a: Actividad;
  indent: boolean;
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
  allActivities: Actividad[];
  onOpenCollaboration?: (a: Actividad) => void;
  createSubactivityFromBase: {
    mutateAsync: (p: {
      projectId: string;
      baseActivityId: string;
      parentActivityId: string;
      titulo: string;
      idResponsable: string;
    }) => Promise<unknown>;
    isPending: boolean;
  };
}) {
  const plan = parseHNum(a.duracionEstimadaHoras);
  const reg = a.horasRegistradas ?? 0;
  const showCombo =
    (rol === 'RESPONSABLE' && userIsActivityResponsable(a, userId)) ||
    rol === 'SUPERVISOR' ||
    rol === 'DIRECCION' ||
    rol === 'SUPERADMIN';

  const rowAreaOptions = mergeAreaOptionsForRow(a.area);
  const areaValue = (a.area ?? '').trim();

  const catalogCodes = opcionesEstado(rol);
  const estadoOptionsList = buildEstadoCodesForCombo(
    rol,
    catalogCodes,
    a.estado,
    estadoCatalog,
  );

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

  const [subsOpen, setSubsOpen] = useState(false);
  const realSubs = useMemo(
    () => buildRealSubactivitiesForParent(a, allActivities),
    [a, allActivities],
  );
  const rollup = useMemo(
    () => rollupFromSubactivities(realSubs),
    [realSubs],
  );

  const embedCardProps: Omit<ActivityCardProps, 'a' | 'index'> = useMemo(
    () => ({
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
      allActivitiesForSubactivities: allActivities,
      createSubactivityFromBase,
      layoutDensity: 'compact' as const,
    }),
    [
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
      allActivities,
      createSubactivityFromBase,
    ],
  );

  return (
    <motion.div
      layout={false}
      className={`act-tree-row-bundle transition-[background-color,box-shadow] duration-300 ease-out ${
        subsOpen ? 'act-tree-row-bundle--open' : 'hover:bg-slate-800/12'
      }`}
    >
      <motion.div
        role="row"
        className="act-tree-grid act-tree-grid-row act-tree-child-row"
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, ease: [0.4, 0, 0.2, 1] }}
      >
        <div className={`${TREE_GRID_CELL} act-tree-chevron-cell`} aria-hidden />
        <div className={`${TREE_GRID_CELL} act-col-cli`}>
          <span className="act-col-cli-text" title={a.empresa?.razonSocial ?? ''}>
            {a.empresa?.razonSocial ?? '—'}
          </span>
        </div>
        <div className={`${TREE_GRID_CELL} act-col-prj`}>
          <ActProyectoBadge nombre={a.proyecto?.nombreProyecto} />
        </div>
        <div className={TREE_GRID_CELL}>
          <div
            className={
              indent ? 'act-tree-indent act-tree-indent--branch' : undefined
            }
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-600/60 bg-slate-900/50 text-slate-300 transition hover:border-teal-500/40 hover:text-teal-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400/60"
                aria-expanded={subsOpen}
                aria-label={
                  subsOpen
                    ? 'Ocultar subactividades de la fila'
                    : 'Mostrar subactividades de la fila'
                }
                onClick={() => setSubsOpen((v) => !v)}
              >
                <motion.span
                  aria-hidden
                  animate={{ rotate: subsOpen ? 90 : 0 }}
                  transition={{ duration: 0.2 }}
                  className="inline-block text-sm leading-none"
                >
                  ›
                </motion.span>
              </button>
              <strong className="act-tree-task-title">{a.titulo}</strong>
              {a.autoAsignada && (
                <span className="pill tiny" style={{ marginLeft: 6 }}>
                  auto
                </span>
              )}
              <span className="text-[10px] text-slate-500">
                {rollup.total} sub · {rollup.completadas} ok · {rollup.atrasadas}{' '}
                atras.
              </span>
            </div>
          </div>
        </div>
      <div className={`${TREE_GRID_CELL} act-col-area`}>
        {showCombo ? (
          <CreatableColorBadge
            value={areaValue}
            options={rowAreaOptions}
            onChange={(v) =>
              patchActivityFields.mutate({
                id: a.id,
                body: { area: v ? v : null },
              })
            }
            normalizeNewValue={(label) => {
              const s = label.trim().toUpperCase().replace(/\s+/g, '_');
              return s.replace(/[^A-Z0-9_]/g, '') || 'AREA_NUEVA';
            }}
            persistKey="crm-actividad-area-styles"
            allowDelete
            allowCreate
            allowEditColors
            searchPlaceholder="Buscar o crear área…"
            placeholder="Área"
            disabled={patchActivityFields.isPending}
            footerHint="La categoría de área se guarda en la actividad. Colores extra se recuerdan en este equipo."
          />
        ) : areaValue ? (
          <span className="act-area-read" title={areaValue}>
            {rowAreaOptions.find((o) => o.value === areaValue)?.label ??
              areaValue.replace(/_/g, ' ')}
          </span>
        ) : (
          <span className="act-tree-muted">—</span>
        )}
      </div>
      <div className={TREE_GRID_CELL}>
        <ActEquipoColumn
          a={a}
          rol={rol}
          userId={userId}
          patchEquipo={patchEquipo}
          responsableOptions={responsableEquipoOptions}
          misSupervisoresLocal={misSupervisoresEquipo}
        />
      </div>
      <div className={`${TREE_GRID_CELL} act-date-cell`}>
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
      <div className={TREE_GRID_CELL}>
        <ActEstadoPrioridadBlock a={a}>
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
            <StatusBadge estado={a.estado} />
          )}
        </ActEstadoPrioridadBlock>
      </div>
      <div className={TREE_GRID_CELL}>
        <ActHoursBar plan={plan} reg={reg} />
      </div>
      <div className={TREE_GRID_CELL}>
        <ActEconomicoColumn a={a} rol={rol} />
      </div>
        <div className={`${TREE_GRID_CELL} act-th-actions flex justify-end`}>
          <TaskActions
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
      </motion.div>
      <AnimatePresence initial={false}>
        {subsOpen && (
          <motion.div
            key={`${a.id}-subs-kanban`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{
              height: { duration: 0.3, ease: 'easeInOut' },
              opacity: { duration: 0.28, ease: 'easeInOut' },
            }}
            style={{ overflow: 'hidden' }}
            className="act-tree-expand-kanban"
          >
            <div className="act-tree-expand-kanban__inner px-6 py-6 sm:px-8 sm:py-8">
              <EmbeddedSubtasksKanban
                subs={realSubs}
                estadoCatalog={estadoCatalog}
                cardProps={embedCardProps}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function ActividadesTableTree({
  grouped,
  rol,
  userId,
  treeExpanded,
  setTreeExpanded,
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
  allActivities,
  onOpenCollaboration,
  createSubactivityFromBase,
}: Props) {
  return (
    <div className="table-wrap act-table-wide">
      <div
        className="data-table act-tree-table act-tree-grid-shell"
        role="treegrid"
        aria-label="Actividades por proyecto"
      >
        <div className="act-tree-grid act-tree-grid-header" role="row">
          <div className={`${TREE_GRID_CELL} act-tree-chevron-cell`} aria-hidden />
          <div className={TREE_GRID_CELL} role="columnheader">
            Cliente
          </div>
          <div className={TREE_GRID_CELL} role="columnheader">
            Proyecto
          </div>
          <div className={TREE_GRID_CELL} role="columnheader">
            Actividad
          </div>
          <div className={TREE_GRID_CELL} role="columnheader">
            <span className="act-th-main">Área</span>
            <span className="act-th-sub">Categoría</span>
          </div>
          <div className={TREE_GRID_CELL} role="columnheader">
            <span className="act-th-main">Equipo</span>
            <span className="act-th-sub">Resp. / Sup.</span>
          </div>
          <div className={TREE_GRID_CELL} role="columnheader">
            <span className="act-th-main">Cronograma</span>
            <span className="act-th-sub">Inicio · Revisión · Vence</span>
          </div>
          <div className={TREE_GRID_CELL} role="columnheader">
            <span className="act-th-main">Estado</span>
            <span className="act-th-sub">Prioridad · riesgo</span>
          </div>
          <div className={TREE_GRID_CELL} role="columnheader">
            <span className="act-th-main">Horas</span>
            <span className="act-th-sub">Reg. / plan · %</span>
          </div>
          <div className={TREE_GRID_CELL} role="columnheader">
            <span className="act-th-main">Económico</span>
            <span className="act-th-sub">Cotiz. · imput. · disp.</span>
          </div>
          <div
            className={`${TREE_GRID_CELL} act-th-actions text-right`}
            role="columnheader"
          >
            Acciones
          </div>
        </div>
        <div className="act-tree-grid-body" role="rowgroup">
          {grouped.map((g) => {
            if (g.kind === 'orphan') {
              const a = g.task;
              return (
                <TaskRow
                  key={a.id}
                  a={a}
                  indent={false}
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
                  allActivities={allActivities}
                  onOpenCollaboration={onOpenCollaboration}
                  createSubactivityFromBase={createSubactivityFromBase}
                />
              );
            }
            const agg = aggregateProjectTasks(g.tasks);
            const budgetH = projectBudgetHours(g.proyecto, g.tasks);
            const expanded = treeExpanded[g.projectId] ?? false;
            const leader = agg.leader;
            const presupuesto =
              canSeeCosts(rol) && g.proyecto.presupuestoVenta != null
                ? formatCurrencyAmount(
                    g.proyecto.presupuestoVenta,
                    g.proyecto.monedaPresupuesto,
                  )
                : '—';
            const empresaLabel = g.tasks[0].empresa?.razonSocial ?? '—';

            return (
              <Fragment key={g.projectId}>
                <div
                  role="row"
                  className="act-tree-grid act-tree-grid-row act-tree-parent-row"
                >
                  <div className={`${TREE_GRID_CELL} act-tree-chevron-cell`}>
                    <button
                      type="button"
                      className="act-tree-chevron"
                      aria-expanded={expanded}
                      aria-label={
                        expanded ? 'Colapsar tareas' : 'Expandir tareas'
                      }
                      onClick={() =>
                        setTreeExpanded((prev) => ({
                          ...prev,
                          [g.projectId]: !prev[g.projectId],
                        }))
                      }
                    >
                      <motion.span
                        animate={{ rotate: expanded ? 90 : 0 }}
                        transition={{
                          duration: 0.22,
                          ease: [0.4, 0, 0.2, 1],
                        }}
                        style={{ display: 'inline-block' }}
                      >
                        ›
                      </motion.span>
                    </button>
                  </div>
                  <div className={`${TREE_GRID_CELL} act-col-cli`}>
                    <span className="act-col-cli-text" title={empresaLabel}>
                      {empresaLabel}
                    </span>
                  </div>
                  <div className={`${TREE_GRID_CELL} act-col-prj`}>
                    <ActProyectoBadge nombre={g.proyecto.nombreProyecto} />
                  </div>
                  <div className={TREE_GRID_CELL}>
                    <span className="act-parent-task-hint muted small">
                      {g.tasks.length} tarea{g.tasks.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className={`${TREE_GRID_CELL} act-tree-muted`}>—</div>
                  <div className={TREE_GRID_CELL}>
                    {leader ? (
                      <div className="act-equipo-col act-equipo-col--parent">
                        <span className="act-equipo-k">Ref.</span>
                        <div className="act-person-inline">
                          <ActMiniAvatar
                            nombre={leader.nombre}
                            apellido={leader.apellido}
                          />
                          <span className="act-person-name">
                            {personLabel(leader)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <span className="act-tree-muted">—</span>
                    )}
                  </div>
                  <div className={`${TREE_GRID_CELL} act-date-cell`}>
                    <ParentPlanVencimiento
                      minStart={agg.minStart}
                      maxEnd={agg.maxEnd}
                    />
                  </div>
                  <div className={`${TREE_GRID_CELL} act-tree-muted`}>—</div>
                  <div className={TREE_GRID_CELL}>
                    <ProjectHoursBar reg={agg.reg} budgetHours={budgetH} />
                  </div>
                  <div
                    className={`${TREE_GRID_CELL} muted small act-col-econ-parent`}
                  >
                    {presupuesto}
                  </div>
                  <div className={`${TREE_GRID_CELL} act-tree-muted`}>—</div>
                </div>
                <AnimatePresence initial={false}>
                  {expanded &&
                    g.tasks.map((a) => (
                      <TaskRow
                        key={a.id}
                        a={a}
                        indent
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
                        allActivities={allActivities}
                        onOpenCollaboration={onOpenCollaboration}
                        createSubactivityFromBase={
                          createSubactivityFromBase
                        }
                      />
                    ))}
                </AnimatePresence>
              </Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}
