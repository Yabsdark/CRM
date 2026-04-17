import { AnimatePresence, motion } from 'motion/react';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { ActCronogramaColumn } from './ActCronogramaInline';
import { ActEquipoColumn } from './ActEquipoInline';
import { ActProyectoBadge } from '../../components/ActProyectoBadge';
import {
  CreatableColorBadge,
  type ColorBadgeOption,
} from '../../components/CreatableColorBadge';
import { EmbeddedSubtasksKanban } from './activities-ui/EmbeddedSubtasksKanban';
import type { ActivityCardProps } from './activities-ui/ActivityCard';
import { SubactivityForm } from './activities-ui/SubactivityForm';
import { SubtasksProgressDonut } from './activities-ui/SubtasksProgressDonut';
import { isAtrasadaAct } from './activitiesDashboardSelectors';
import {
  canEditActividadOperativa,
  canEditActividadPadreComoGestor,
  userIsActivityResponsable,
} from '../../lib/actividadPermissions';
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

function parseTarifaHora(s?: string | null): number | null {
  if (s == null || s === '') return null;
  const n = parseFloat(String(s));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Tarifa del responsable principal; si no, promedio de co-responsables con tarifa. */
function tarifaHoraResponsableActividad(a: Actividad): number | null {
  const primary = parseTarifaHora(a.responsable?.tarifaHonorariosHora);
  if (primary != null) return primary;
  const rates = (a.responsables ?? [])
    .map((p) => parseTarifaHora(p.tarifaHonorariosHora))
    .filter((x): x is number => x != null);
  if (rates.length === 0) return null;
  return rates.reduce((sum, x) => sum + x, 0) / rates.length;
}

function imputadoCostoForActividad(a: Actividad): {
  imputado: number | null;
  imputadoTitle: string;
} {
  const cotRaw = a.costoEstimado;
  const cotizado =
    cotRaw != null && cotRaw !== '' ? parseFloat(String(cotRaw)) : null;
  const plan = parseHNum(a.duracionEstimadaHoras);
  const reg = a.horasRegistradas ?? 0;
  const tarifa = tarifaHoraResponsableActividad(a);

  if (tarifa != null) {
    if (reg > 0) {
      return {
        imputado: reg * tarifa,
        imputadoTitle: `Horas registradas (${fmtH(reg)} h) × tarifa (${tarifa}/h)`,
      };
    }
    return {
      imputado: 0,
      imputadoTitle: 'Sin horas registradas; imputado por honorarios = $0',
    };
  }

  if (cotizado !== null && Number.isFinite(cotizado) && plan > 0) {
    return {
      imputado: (reg / plan) * cotizado,
      imputadoTitle:
        reg > 0
          ? 'Proporción del costo estimado de la actividad (horas registradas / horas planeadas)'
          : 'Sin horas registradas sobre el costo estimado',
    };
  }

  return {
    imputado: null,
    imputadoTitle:
      reg > 0
        ? 'Configura tarifa del responsable o costo estimado de la actividad para ver imputado'
        : 'Sin tarifa ni costo estimado para calcular imputado',
  };
}

function imputadoCostoForProject(
  tasks: Actividad[],
  aggReg: number,
  cotizadoProyecto: number | null,
  budgetH: number,
): { imputado: number | null; imputadoTitle: string } {
  let sumTarifa = 0;
  let anyHours = false;
  let missingTarifaWithHours = false;
  for (const t of tasks) {
    const r = t.horasRegistradas ?? 0;
    if (r <= 0) continue;
    anyHours = true;
    const tar = tarifaHoraResponsableActividad(t);
    if (tar == null) {
      missingTarifaWithHours = true;
      break;
    }
    sumTarifa += r * tar;
  }

  if (anyHours && !missingTarifaWithHours) {
    return {
      imputado: sumTarifa,
      imputadoTitle:
        'Suma de (horas × tarifa del responsable) por cada actividad raíz del proyecto',
    };
  }

  if (cotizadoProyecto !== null && budgetH > 0) {
    return {
      imputado: (aggReg / budgetH) * cotizadoProyecto,
      imputadoTitle: missingTarifaWithHours
        ? 'Reparto proporcional al presupuesto (hay actividades con horas y sin tarifa en responsable)'
        : 'Reparto proporcional al presupuesto (horas del proyecto / horas planeadas)',
    };
  }

  return {
    imputado: null,
    imputadoTitle: 'Sin presupuesto o horas planeadas del proyecto para calcular imputado',
  };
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
    pendientes: Math.max(0, subactivities.length - completadas - atrasadas),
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
    plan > 0 ? Math.min(999, Math.round((reg / plan) * 100)) : null;
  const overPlan = plan > 0 && reg > plan;
  return (
    <div className="act-hours-metric-card">
      <div className="act-hours-metric-card__head">
        <span className="act-hours-metric-card__title">Horas</span>
        {pct !== null && (
          <span
            className={`act-hours-metric-card__pill${overPlan ? ' act-hours-metric-card__pill--over' : ''}`}
            title={
              overPlan
                ? `${pct}% del plan — por encima del presupuestado`
                : `${pct}% del plan presupuestado`
            }
          >
            {pct}%{overPlan ? ' · +' : ''}
          </span>
        )}
      </div>
      <p className="act-hours-metric-card__subtitle">Registradas / presupuestadas</p>
      <div className="act-hours-metric-card__track">
        <motion.div
          className="act-hours-bar-fill"
          initial={false}
          animate={{ width: `${fillPct}%`, backgroundColor: fillColor }}
          transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
        />
      </div>
      <div className="act-hours-metric-card__values">
        <span className="act-hours-metric-card__pair">
          {fmtH(reg)}h / {fmtH(plan)}h
        </span>
      </div>
    </div>
  );
}

function EconomicSummaryCard({
  cotizado,
  imputado,
  disponible,
  moneda,
  label = 'Económico',
  imputadoTitle,
}: {
  cotizado: number | null;
  imputado: number | null;
  disponible: number | null;
  moneda?: string | null;
  label?: string;
  imputadoTitle?: string;
}) {
  const consumoPct =
    cotizado !== null && cotizado > 0 && imputado !== null
      ? Math.max(0, Math.round((imputado / cotizado) * 100))
      : null;
  const consumoPctVisual = consumoPct !== null ? Math.min(consumoPct, 100) : 0;
  const tone =
    consumoPct === null ? 'idle' : consumoPct > 100 ? 'danger' : consumoPct >= 85 ? 'warn' : 'ok';

  return (
    <div className="act-econ-card">
      <div className="act-econ-card__head">
        <span className="act-econ-card__title">{label}</span>
        <span className={`act-econ-badge act-econ-badge--${tone}`}>
          {consumoPct !== null ? `${consumoPct}% usado` : 'Sin base'}
        </span>
      </div>
      <div className="act-econ-bar" aria-hidden>
        <div
          className={`act-econ-bar__fill act-econ-bar__fill--${tone}`}
          style={{ width: `${consumoPctVisual}%` }}
        />
      </div>
      <dl className="act-econ-grid">
        <div className="act-econ-metric">
          <dt className="act-econ-metric__k">Cotizado</dt>
          <dd className="act-econ-metric__v">
            {cotizado !== null && Number.isFinite(cotizado)
              ? formatCurrencyAmount(cotizado, moneda)
              : '—'}
          </dd>
        </div>
        <div className="act-econ-metric">
          <dt className="act-econ-metric__k">Imputado</dt>
          <dd
            className="act-econ-metric__v"
            title={imputadoTitle ?? 'Costo imputado según horas y tarifa o reparto presupuestal'}
          >
            {imputado !== null && Number.isFinite(imputado)
              ? formatCurrencyAmount(imputado, moneda)
              : '—'}
          </dd>
        </div>
        <div
          className={`act-econ-metric${disponible !== null && disponible < 0 ? ' act-econ-metric--neg' : ''}`}
        >
          <dt className="act-econ-metric__k">Disponible</dt>
          <dd className="act-econ-metric__v">
            {disponible !== null && Number.isFinite(disponible)
              ? formatCurrencyAmount(disponible, moneda)
              : '—'}
          </dd>
        </div>
      </dl>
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
  const moneda = a.proyecto?.monedaPresupuesto ?? 'MXN';
  const { imputado, imputadoTitle } = imputadoCostoForActividad(a);
  const disponible =
    cotizado !== null && imputado !== null ? cotizado - imputado : null;
  return (
    <EconomicSummaryCard
      cotizado={cotizado}
      imputado={imputado}
      disponible={disponible}
      moneda={moneda}
      imputadoTitle={imputadoTitle}
    />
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
  const pct =
    budgetHours > 0
      ? Math.min(999, Math.round((reg / budgetHours) * 100))
      : null;
  const overPlan = budgetHours > 0 && reg > budgetHours;
  return (
    <div className="act-hours-metric-card act-hours-metric-card--project">
      <div className="act-hours-metric-card__head">
        <span className="act-hours-metric-card__title">Horas</span>
        {pct !== null && (
          <span
            className={`act-hours-metric-card__pill${overPlan ? ' act-hours-metric-card__pill--over' : ''}`}
            title={
              overPlan
                ? `${pct}% del plan — por encima del presupuestado`
                : `${pct}% del plan presupuestado`
            }
          >
            {pct}%{overPlan ? ' · +' : ''}
          </span>
        )}
      </div>
      <p className="act-hours-metric-card__subtitle">Registradas / presupuestadas</p>
      <div className="act-hours-metric-card__track act-hours-metric-card__track--wide">
        <motion.div
          className="act-hours-bar-fill"
          initial={false}
          animate={{ width: `${fillPct}%`, backgroundColor: fillColor }}
          transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
        />
      </div>
      <div className="act-hours-metric-card__values">
        <span className="act-hours-metric-card__pair">
          {fmtH(reg)}h / {fmtH(budgetHours)}h
        </span>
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
            {canEditActividadPadreComoGestor(rol) ? (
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
            ) : null}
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
  bundleContext = 'standalone',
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
  /** Fila de actividad bajo la cabecera de proyecto (indentación / jerarquía). */
  bundleContext?: 'standalone' | 'underProject';
}) {
  const plan = parseHNum(a.duracionEstimadaHoras);
  const reg = a.horasRegistradas ?? 0;
  const showCombo = canEditActividadOperativa(rol, a, userId);

  const rowAreaOptions = mergeAreaOptionsForRow(a.area);
  const areaValue = (a.area ?? '').trim();

  const [subsOpen, setSubsOpen] = useState(false);
  const [addSubRowOpen, setAddSubRowOpen] = useState(false);
  const realSubs = useMemo(
    () => buildRealSubactivitiesForParent(a, allActivities),
    [a, allActivities],
  );
  const rollup = useMemo(
    () => rollupFromSubactivities(realSubs),
    [realSubs],
  );
  const isParentMacroRow = !a.idActividadPadre;
  const canManageSubactivities =
    isParentMacroRow &&
    !!a.idProyecto &&
    !!a.idActividadBaseProyecto &&
    (canEditActividadPadreComoGestor(rol) ||
      (rol === 'RESPONSABLE' && userIsActivityResponsable(a, userId)));
  const forceCreateSubResponsableId =
    rol === 'RESPONSABLE' && !canEditActividadPadreComoGestor(rol) && userId
      ? userId
      : undefined;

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
      hideCardProjectContext: true,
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
        bundleContext === 'underProject' ? 'act-tree-bundle-under-project' : ''
      } ${
        subsOpen
          ? 'act-tree-row-bundle--open act-tree-nested-bundle'
          : 'hover:bg-slate-800/12'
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
          {bundleContext === 'underProject' ? (
            <span
              className="act-col-cli-text act-tree-cell-same-as-project"
              title={a.empresa?.razonSocial ?? 'Mismo cliente que la fila de proyecto'}
            >
              <span className="sr-only">{a.empresa?.razonSocial ?? '—'}</span>
              <span aria-hidden>·</span>
            </span>
          ) : (
            <span className="act-col-cli-text" title={a.empresa?.razonSocial ?? ''}>
              {a.empresa?.razonSocial ?? '—'}
            </span>
          )}
        </div>
        <div className={`${TREE_GRID_CELL} act-col-prj`}>
          {bundleContext === 'underProject' ? (
            <span
              className="act-tree-cell-same-as-project act-proyecto-badge-replaced"
              title={a.proyecto?.nombreProyecto ?? 'Mismo proyecto que la fila superior'}
            >
              <span className="sr-only">{a.proyecto?.nombreProyecto ?? ''}</span>
              <span aria-hidden>·</span>
            </span>
          ) : (
            <ActProyectoBadge nombre={a.proyecto?.nombreProyecto} />
          )}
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
              <strong className="act-tree-task-title act-tree-task-title--child">
                {a.titulo}
              </strong>
              {a.autoAsignada && (
                <span className="pill tiny" style={{ marginLeft: 6 }}>
                  auto
                </span>
              )}
              <span className="text-[10px] text-slate-500">
                {rollup.total} sub · {rollup.completadas} ok · {rollup.atrasadas}{' '}
                atras.
              </span>
              {canManageSubactivities ? (
                <button
                  type="button"
                  className="shrink-0 rounded-md border border-cyan-700/45 bg-cyan-950/25 px-2 py-0.5 text-[10px] font-semibold text-cyan-100 transition hover:border-cyan-500/50 hover:bg-cyan-900/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400/50"
                  onClick={() => setAddSubRowOpen((v) => !v)}
                >
                  {addSubRowOpen ? 'Cerrar' : 'Añadir subactividad'}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      <div className={`${TREE_GRID_CELL} act-col-area`}>
        <div className="act-area-cell-surface">
          {showCombo ? (
            <CreatableColorBadge
              value={areaValue}
              options={rowAreaOptions}
              wrapClassName="act-area-badge-wrap"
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
      </div>
      <div className={`${TREE_GRID_CELL} act-col-equipo`}>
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
      <div className={`${TREE_GRID_CELL} act-col-estado`}>
        {rollup.total > 0 ? (
          <div className="act-estado-row act-estado-row--parent-subs-only">
            <SubtasksProgressDonut
              totalTasks={rollup.total}
              completedTasks={rollup.completadas}
              delayedTasks={rollup.atrasadas}
            />
          </div>
        ) : (
          <span className="act-tree-muted" title="El estado operativo se gestiona en cada subactividad">
            —
          </span>
        )}
      </div>
      <div className={`${TREE_GRID_CELL} act-col-horas`}>
        <ActHoursBar plan={plan} reg={reg} />
      </div>
      <div className={`${TREE_GRID_CELL} act-col-econ`}>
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
      {addSubRowOpen && canManageSubactivities ? (
        <div className="border-t border-slate-800/55 bg-slate-950/40 px-6 py-4 sm:px-8">
          <SubactivityForm
            responsableOptions={responsableEquipoOptions}
            defaultResponsableId={a.idResponsable}
            isSubmitting={createSubactivityFromBase.isPending}
            forceResponsableId={forceCreateSubResponsableId}
            onSubmit={async ({ titulo, idResponsable }) => {
              if (!a.idProyecto || !a.idActividadBaseProyecto) {
                throw new Error(
                  'Esta actividad no esta vinculada a proyecto/actividad base.',
                );
              }
              await createSubactivityFromBase.mutateAsync({
                projectId: a.idProyecto,
                baseActivityId: a.idActividadBaseProyecto,
                parentActivityId: a.id,
                titulo,
                idResponsable,
              });
              setAddSubRowOpen(false);
              setSubsOpen(true);
            }}
          />
        </div>
      ) : null}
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
            <span className="act-th-main">Subtareas</span>
            <span className="act-th-sub">Progreso (estado en Kanban)</span>
          </div>
          <div className={TREE_GRID_CELL} role="columnheader">
            <span className="act-th-main">Horas</span>
            <span className="act-th-sub">Registradas / presupuestadas</span>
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
            const presupuestoProyecto = canSeeCosts(rol)
              ? parseFloat(String(g.proyecto.presupuestoVenta ?? ''))
              : NaN;
            const cotizadoProyecto = Number.isFinite(presupuestoProyecto)
              ? presupuestoProyecto
              : null;
            const { imputado: imputadoProyecto, imputadoTitle: imputadoProyectoTitle } =
              imputadoCostoForProject(g.tasks, agg.reg, cotizadoProyecto, budgetH);
            const disponibleProyecto =
              cotizadoProyecto !== null && imputadoProyecto !== null
                ? cotizadoProyecto - imputadoProyecto
                : null;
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
                  <div className={`${TREE_GRID_CELL} act-col-horas`}>
                    <ProjectHoursBar reg={agg.reg} budgetHours={budgetH} />
                  </div>
                  <div className={`${TREE_GRID_CELL} act-col-econ act-col-econ-parent`}>
                    {canSeeCosts(rol) ? (
                      <EconomicSummaryCard
                        label="Proyecto"
                        cotizado={cotizadoProyecto}
                        imputado={imputadoProyecto}
                        disponible={disponibleProyecto}
                        moneda={g.proyecto.monedaPresupuesto}
                        imputadoTitle={imputadoProyectoTitle}
                      />
                    ) : (
                      <span className="act-tree-muted act-econ-na">—</span>
                    )}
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
                        bundleContext="underProject"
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
