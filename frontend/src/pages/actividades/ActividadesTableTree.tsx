import { AnimatePresence, motion } from 'motion/react';
import { createPortal } from 'react-dom';
import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ActDatePopover } from './ActDatePopover';
import { ActCronogramaColumn } from './ActCronogramaInline';
import { ActEquipoColumn } from './ActEquipoInline';
import { ActProyectoBadge } from '../../components/ActProyectoBadge';
import {
  CreatableColorBadge,
  type ColorBadgeOption,
} from '../../components/CreatableColorBadge';
import { ActivityRowExpandedPanel } from './activities-ui/ActivityRowExpandedPanel';
import { EmbeddedSubtasksKanban } from './activities-ui/EmbeddedSubtasksKanban';
import type { ActivityCardProps } from './activities-ui/ActivityCard';
import { SubactivityForm } from './activities-ui/SubactivityForm';
import { EditableTitle } from './activities-ui/EditableTitle';
import { isAtrasadaAct } from './activitiesDashboardSelectors';
import {
  canEditActividadOperativa,
  canEditActividadPadreComoGestor,
  userIsActivityResponsable,
} from '../../lib/actividadPermissions';
import type { Actividad, ActividadPersona, PublicUser } from '../../lib/api';
import { formatCurrencyAmount } from '../../lib/currency';
import {
  formatDecimalHoursAsHM,
  parseHoursInputToDecimal,
} from '../../lib/hoursFormat';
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

/** Quién puede crear una actividad raíz bajo un proyecto (misma regla que subactividad en tarea). */
function canAddRootActivityInProject(
  tasks: Actividad[],
  rol: UserRole | undefined,
  userId: string | undefined,
): boolean {
  return tasks.some(
    (t) =>
      !t.idActividadPadre &&
      !!t.idProyecto &&
      (canEditActividadPadreComoGestor(rol) ||
        (rol === 'RESPONSABLE' && userIsActivityResponsable(t, userId))),
  );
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

/** Soporta importes con símbolos/espacios/separadores (ej. "$ 1,250,000.50"). */
function parseMoneyNum(n: string | number | null | undefined): number | null {
  if (n === undefined || n === null || n === '') return null;
  if (typeof n === 'number') return Number.isFinite(n) ? n : null;
  const raw = String(n).trim();
  if (!raw) return null;

  const cleaned = raw.replace(/[^\d.,-]/g, '');
  if (!cleaned) return null;

  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  const decimalSep =
    lastComma > lastDot ? ',' : lastDot > lastComma ? '.' : null;

  let normalized = cleaned;
  if (decimalSep === ',') {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (decimalSep === '.') {
    normalized = cleaned.replace(/,/g, '');
  } else {
    normalized = cleaned.replace(/[.,]/g, '');
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Editor flotante para horas plan (evita overflow del grid). */
function TablePlanHoursEditor({
  budgetHours,
  canEdit,
  isPatching,
  onSave,
}: {
  budgetHours: number;
  canEdit: boolean;
  isPatching: boolean;
  onSave: (n: number) => void;
}) {
  const hintId = useId();
  const anchorRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open || !anchorRef.current) {
      setPos(null);
      return;
    }
    const r = anchorRef.current.getBoundingClientRect();
    const popW = 280;
    const left = Math.min(
      Math.max(8, r.right - popW),
      window.innerWidth - popW - 8,
    );
    const top = r.bottom + 8;
    setPos({ top: Math.max(8, top), left });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const id = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (anchorRef.current?.contains(t)) return;
      if (popRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const commit = () => {
    const n = parseHoursInputToDecimal(draft);
    if (n === null || n < 0) {
      setDraft(formatDecimalHoursAsHM(budgetHours));
      setOpen(false);
      return;
    }
    if (round2(n) !== round2(budgetHours)) onSave(n);
    setOpen(false);
  };

  if (!canEdit) {
    return <span className="tabular-nums shrink-0">{fmtH(budgetHours)}h</span>;
  }

  const portal =
    open && pos
      ? createPortal(
          <motion.div
            style={{
              position: 'fixed',
              top: pos.top,
              left: pos.left,
              zIndex: 10060,
            }}
            initial={{ opacity: 0, scale: 0.97, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              ref={popRef}
              className="w-[280px] rounded-xl border border-slate-600/60 bg-slate-950/96 p-4 shadow-2xl shadow-black/50 ring-1 ring-teal-500/25 backdrop-blur-md"
              role="dialog"
              aria-label="Horas planificadas"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-teal-200/95">
                Horas plan
              </p>
              <p id={hintId} className="mt-1.5 text-[11px] leading-snug text-slate-400">
                Formato H:MM (ej. 1:45). Sirve como tope para el avance y el
                porcentaje.
              </p>
              <input
                ref={inputRef}
                type="text"
                inputMode="text"
                autoComplete="off"
                spellCheck={false}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commit();
                  }
                  if (e.key === 'Escape') setOpen(false);
                }}
                aria-describedby={hintId}
                className="mt-3 w-full rounded-lg border border-slate-600/70 bg-slate-900/90 px-3 py-2 text-[13px] tabular-nums text-slate-100 outline-none ring-teal-500/0 transition focus:border-teal-500/60 focus:ring-2 focus:ring-teal-500/25"
              />
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  className="rounded-lg border border-slate-600/60 bg-transparent px-3 py-1.5 text-[12px] font-medium text-slate-300 transition hover:bg-slate-800/80"
                  onClick={() => setOpen(false)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isPatching}
                  className="rounded-lg border border-teal-500/40 bg-teal-600/25 px-3 py-1.5 text-[12px] font-semibold text-teal-50 shadow-sm transition hover:bg-teal-500/35 disabled:opacity-50"
                  onClick={commit}
                >
                  Guardar
                </button>
              </div>
            </div>
          </motion.div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        disabled={isPatching}
        onClick={(e) => {
          e.stopPropagation();
          if (isPatching) return;
          if (open) {
            setOpen(false);
            return;
          }
          setDraft(formatDecimalHoursAsHM(budgetHours));
          setOpen(true);
        }}
        title="Editar horas planificadas"
        className="group inline-flex max-w-full shrink-0 items-center gap-1 rounded-md border border-transparent px-1 py-0.5 tabular-nums text-slate-200 transition hover:border-teal-500/40 hover:bg-teal-950/35 hover:text-teal-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-400/60 disabled:opacity-45"
      >
        <span>{fmtH(budgetHours)}h</span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="size-3 shrink-0 text-slate-500 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"
          aria-hidden
        >
          <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM12.172 7H11V6.172L9.828 5l-2.5 2.5a1 1 0 001.414 1.414L9.828 9H11v1.828L12.172 12h1.414L16 10.586 12.172 7z" />
        </svg>
      </button>
      {portal}
    </>
  );
}

/** Editor inline para presupuesto/límite monetario (actividad o proyecto). */
function TableBudgetEditor({
  amount,
  currency,
  canEdit,
  isPatching,
  onSave,
}: {
  amount: number;
  currency: string;
  canEdit: boolean;
  isPatching: boolean;
  onSave: (n: number) => void;
}) {
  const hintId = useId();
  const anchorRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open || !anchorRef.current) {
      setPos(null);
      return;
    }
    const r = anchorRef.current.getBoundingClientRect();
    const popW = 300;
    const left = Math.min(
      Math.max(8, r.right - popW),
      window.innerWidth - popW - 8,
    );
    const top = r.bottom + 8;
    setPos({ top: Math.max(8, top), left });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const id = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (anchorRef.current?.contains(t)) return;
      if (popRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const commit = () => {
    const raw = draft.trim().replace(',', '.');
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) {
      setDraft(String(round2(amount)));
      setOpen(false);
      return;
    }
    if (round2(n) !== round2(amount)) onSave(n);
    setOpen(false);
  };

  if (!canEdit) {
    return <span className="tabular-nums">{formatCurrencyCompact(amount, currency)}</span>;
  }

  const portal =
    open && pos
      ? createPortal(
          <motion.div
            style={{ position: 'fixed', top: pos.top, left: pos.left, zIndex: 10060 }}
            initial={{ opacity: 0, scale: 0.97, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              ref={popRef}
              className="w-[300px] rounded-xl border border-slate-600/60 bg-slate-950/96 p-4 shadow-2xl shadow-black/50 ring-1 ring-teal-500/25 backdrop-blur-md"
              role="dialog"
              aria-label="Límite de presupuesto"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-teal-200/95">
                Límite de presupuesto
              </p>
              <p id={hintId} className="mt-1.5 text-[11px] leading-snug text-slate-400">
                Escribe el monto máximo para esta fila ({currency}).
              </p>
              <input
                ref={inputRef}
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commit();
                  }
                  if (e.key === 'Escape') setOpen(false);
                }}
                aria-describedby={hintId}
                className="mt-3 w-full rounded-lg border border-slate-600/70 bg-slate-900/90 px-3 py-2 text-[13px] tabular-nums text-slate-100 outline-none ring-teal-500/0 transition focus:border-teal-500/60 focus:ring-2 focus:ring-teal-500/25"
              />
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  className="rounded-lg border border-slate-600/60 bg-transparent px-3 py-1.5 text-[12px] font-medium text-slate-300 transition hover:bg-slate-800/80"
                  onClick={() => setOpen(false)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isPatching}
                  className="rounded-lg border border-teal-500/40 bg-teal-600/25 px-3 py-1.5 text-[12px] font-semibold text-teal-50 shadow-sm transition hover:bg-teal-500/35 disabled:opacity-50"
                  onClick={commit}
                >
                  Guardar
                </button>
              </div>
            </div>
          </motion.div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        disabled={isPatching}
        onClick={(e) => {
          e.stopPropagation();
          if (isPatching) return;
          if (open) {
            setOpen(false);
            return;
          }
          setDraft(String(round2(amount)));
          setOpen(true);
        }}
        title="Editar límite de presupuesto"
        className="group inline-flex max-w-full shrink-0 items-center gap-1 rounded-md border border-transparent px-1 py-0.5 tabular-nums text-slate-100 transition hover:border-cyan-500/40 hover:bg-cyan-950/35 hover:text-cyan-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cyan-400/60 disabled:opacity-45"
      >
        <span>{formatCurrencyCompact(amount, currency)}</span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="size-3 shrink-0 text-slate-500 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"
          aria-hidden
        >
          <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM12.172 7H11V6.172L9.828 5l-2.5 2.5a1 1 0 001.414 1.414L9.828 9H11v1.828L12.172 12h1.414L16 10.586 12.172 7z" />
        </svg>
      </button>
      {portal}
    </>
  );
}

/** Valor guardado en BD para «disponible» manual (null = usar calculado). */
function parsePresupuestoDisponibleManual(
  raw: string | null | undefined,
): number | null {
  if (raw == null || raw === '') return null;
  const n = parseFloat(String(raw));
  return Number.isFinite(n) ? n : null;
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

/**
 * Monto de referencia para la actividad: `costoEstimado` explícito, o parte del
 * presupuesto del proyecto prorrateada por horas plan / horas plan del proyecto.
 */
function resolveCotizadoForActividad(
  a: Actividad,
  projectTasks: Actividad[] | undefined,
  cotizadoProyecto: number | null,
): { cotizado: number; source: 'actividad' | 'proyecto' } | null {
  const raw = a.costoEstimado;
  const explicit =
    raw != null && raw !== '' ? parseFloat(String(raw)) : Number.NaN;
  if (Number.isFinite(explicit) && explicit > 0) {
    return { cotizado: explicit, source: 'actividad' };
  }
  if (
    !a.proyecto ||
    !projectTasks ||
    projectTasks.length === 0 ||
    cotizadoProyecto == null ||
    cotizadoProyecto <= 0
  ) {
    return null;
  }
  const budgetH = projectBudgetHours(a.proyecto, projectTasks);
  const plan = parseHNum(a.duracionEstimadaHoras);
  if (budgetH <= 0 || plan <= 0) return null;
  return {
    cotizado: (plan / budgetH) * cotizadoProyecto,
    source: 'proyecto',
  };
}

function imputadoCostoForActividad(
  a: Actividad,
  cotizadoForMetrics: number | null,
): {
  imputado: number | null;
  imputadoTitle: string;
} {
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

  if (
    cotizadoForMetrics !== null &&
    Number.isFinite(cotizadoForMetrics) &&
    plan > 0
  ) {
    return {
      imputado: (reg / plan) * cotizadoForMetrics,
      imputadoTitle:
        reg > 0
          ? 'Imputado: horas registradas / horas plan × presupuesto de referencia'
          : 'Sin horas registradas sobre el presupuesto de referencia',
    };
  }

  return {
    imputado: null,
    imputadoTitle:
      reg > 0
        ? 'Configura tarifa del responsable, costo en la actividad o presupuesto del proyecto (con horas plan) para ver imputado'
        : 'Sin tarifa ni presupuesto de referencia para calcular imputado',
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
  const t0 = tasks[0];
  const leader =
    t0.empresa?.socioResponsable ??
    t0.responsable ??
    t0.supervisorVista ??
    t0.supervisorAsignador ??
    null;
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

/**
 * Presupuesto de proyecto en tabla:
 * 1) `presupuestoVenta` del proyecto;
 * 2) si falta, suma costos explícitos de actividades;
 * 3) si aún falta, suma "disponible manual" capturado en actividades.
 */
function projectBudgetFallbackFromTasks(tasks: Actividad[]): {
  amount: number;
  source: 'activity_cost' | 'activity_manual_disponible';
} | null {
  let sumCostoExplicito = 0;
  let sumDisponibleManual = 0;
  for (const t of tasks) {
    const explicit = parseMoneyNum(t.costoEstimado);
    if (explicit != null && explicit > 0) sumCostoExplicito += explicit;
    const manual = parsePresupuestoDisponibleManual(t.presupuestoDisponibleManual);
    if (manual != null && manual > 0) sumDisponibleManual += manual;
  }
  if (sumCostoExplicito > 0) {
    return { amount: sumCostoExplicito, source: 'activity_cost' };
  }
  if (sumDisponibleManual > 0) {
    return {
      amount: sumDisponibleManual,
      source: 'activity_manual_disponible',
    };
  }
  return null;
}

function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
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

function SubtasksListIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <line x1="8" y1="6" x2="21" y2="6" />
      <line x1="8" y1="12" x2="21" y2="12" />
      <line x1="8" y1="18" x2="21" y2="18" />
      <line x1="3" y1="6" x2="3.01" y2="6" />
      <line x1="3" y1="12" x2="3.01" y2="12" />
      <line x1="3" y1="18" x2="3.01" y2="18" />
    </svg>
  );
}

function toIsoDatePick(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseIsoToDatePick(iso: string | null | undefined): Date | undefined {
  if (!iso) return undefined;
  const d = new Date(`${String(iso).slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function ClientProjectIdentityBlock({
  clientName,
  projectNombre,
}: {
  clientName: string;
  projectNombre: string | null | undefined;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <div className="act-client-logo-ph shrink-0" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span
          className="truncate text-sm font-semibold tracking-tight text-[color:var(--act-tbl-cli-text,#334155)]"
          title={clientName}
        >
          {clientName}
        </span>
        <div className="min-w-0">
          <ActProyectoBadge nombre={projectNombre} className="max-w-full" />
        </div>
      </div>
    </div>
  );
}

function ParentTimeSubtasksColumn({
  startIso,
  endIso,
  taskCount,
  canEdit,
  isPending,
  onPatchStart,
  onPatchEnd,
}: {
  /** Preferir fechas del proyecto; si faltan, agregado de tareas. */
  startIso: string;
  endIso: string | null;
  taskCount: number;
  canEdit: boolean;
  isPending: boolean;
  onPatchStart: (iso: string) => void;
  onPatchEnd: (iso: string) => void;
}) {
  const [open, setOpen] = useState<'start' | 'end' | null>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const endRef = useRef<HTMLButtonElement>(null);
  const disabled = !canEdit || isPending;
  const anchorRef = open === 'end' ? endRef : startRef;
  const selected =
    open === 'start'
      ? parseIsoToDatePick(startIso)
      : open === 'end'
        ? parseIsoToDatePick(endIso)
        : undefined;

  const onPick = (d: Date) => {
    const iso = toIsoDatePick(d);
    if (open === 'start') onPatchStart(iso);
    else if (open === 'end') onPatchEnd(iso);
    setOpen(null);
  };

  return (
    <div className="act-time-subs-col flex min-w-0 flex-col gap-3">
      <div className="flex min-w-0 gap-2.5">
        <span
          className="mt-0.5 shrink-0 text-emerald-400/90"
          aria-hidden
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 22V4a1 1 0 0 1 1-1h8l3 5 3-5h2v16h-6" />
            <path d="M6 14h12" />
          </svg>
        </span>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">
            Milestones
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[8px] font-bold uppercase leading-none tracking-[0.12em] text-slate-500">
                Inicio
              </span>
              <button
                ref={startRef}
                type="button"
                disabled={disabled}
                className="rounded-md border border-slate-600/50 bg-slate-900/60 px-1.5 py-0.5 text-left text-[11px] font-semibold tabular-nums text-slate-100 shadow-sm transition hover:border-emerald-500/40 disabled:opacity-50"
                title={
                  canEdit
                    ? 'Cambiar fecha de inicio del proyecto'
                    : 'Sin permiso para editar'
                }
                onClick={(e) => {
                  e.stopPropagation();
                  if (disabled) return;
                  setOpen((p) => (p === 'start' ? null : 'start'));
                }}
              >
                {startIso?.trim()
                  ? formatDateShort(startIso)
                  : '—'}
              </button>
            </div>
            <span className="pt-3 text-slate-600" aria-hidden>
              →
            </span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[8px] font-bold uppercase leading-none tracking-[0.12em] text-slate-500">
                Fin
              </span>
              <button
                ref={endRef}
                type="button"
                disabled={disabled}
                className="rounded-md border border-slate-600/50 bg-slate-900/60 px-1.5 py-0.5 text-left text-[11px] font-semibold tabular-nums text-slate-100 shadow-sm transition hover:border-emerald-500/40 disabled:opacity-50"
                title={
                  canEdit
                    ? 'Cambiar fecha de fin planificada del proyecto'
                    : 'Sin permiso para editar'
                }
                onClick={(e) => {
                  e.stopPropagation();
                  if (disabled) return;
                  setOpen((p) => (p === 'end' ? null : 'end'));
                }}
              >
                {endIso?.trim() ? formatDateShort(endIso) : '—'}
              </button>
            </div>
          </div>
        </div>
      </div>
      <ActDatePopover
        open={open !== null}
        anchorRef={anchorRef}
        selected={selected}
        onSelect={onPick}
        onClose={() => setOpen(null)}
      />
      <div className="flex min-w-0 gap-2.5">
        <span
          className="mt-0.5 shrink-0 text-sky-400/90"
          aria-hidden
        >
          <SubtasksListIcon />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">
            Subtareas
          </div>
          <div className="text-sm font-semibold tabular-nums text-slate-200">
            {taskCount}
          </div>
        </div>
      </div>
    </div>
  );
}

function formatCurrencyCompact(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return formatCurrencyAmount(value, currency);
  }
}

/** Horas + presupuesto en una sola columna (sin etiquetas repetitivas). */
function HoursEconMetrics({
  reg,
  budgetHours,
  econEnabled,
  moneda,
  cotizado,
  imputado,
  disponible,
  econHint,
  canEditPlanHours = false,
  onPatchPlanHours,
  planHoursPatching = false,
  canEditBudget = false,
  onPatchBudget,
  budgetPatching = false,
  financialScopeLabel,
}: {
  reg: number;
  budgetHours: number;
  econEnabled: boolean;
  moneda: string;
  cotizado: number | null;
  imputado: number | null;
  disponible: number | null;
  econHint?: string;
  canEditPlanHours?: boolean;
  onPatchPlanHours?: (hours: number) => void;
  planHoursPatching?: boolean;
  canEditBudget?: boolean;
  onPatchBudget?: (amount: number) => void;
  budgetPatching?: boolean;
  financialScopeLabel?: string;
}) {
  let fillPct = 0;
  let fillColor = '#34d399';
  const overBudgetHours = budgetHours > 0 && reg > budgetHours;
  if (budgetHours > 0) {
    fillPct = Math.min(100, (reg / budgetHours) * 100);
    fillColor = reg <= budgetHours ? '#34d399' : '#fb7185';
  } else if (reg > 0) {
    fillPct = 100;
    fillColor = '#fbbf24';
  }
  const pct =
    budgetHours > 0 ? Math.min(999, Math.round((reg / budgetHours) * 100)) : null;

  const cotizadoSafe =
    cotizado !== null && Number.isFinite(cotizado) && cotizado > 0 ? cotizado : 0;
  const showEconBlock = econEnabled;
  const econFillPct =
    showEconBlock && imputado !== null && cotizadoSafe > 0
      ? Math.min(100, (imputado / cotizadoSafe) * 100)
      : 0;
  const econOver =
    showEconBlock &&
    imputado !== null &&
    cotizadoSafe > 0 &&
    imputado > cotizadoSafe;

  const planEditable = Boolean(canEditPlanHours && onPatchPlanHours);
  const budgetEditable = Boolean(canEditBudget && onPatchBudget);
  const hoursRight = (
    <span
      className={`inline-flex min-w-0 max-w-full flex-wrap items-baseline justify-end gap-x-0.5 text-right ${
        overBudgetHours ? 'text-rose-300' : 'text-slate-100'
      }`}
    >
      {pct != null ? (
        <span className="shrink-0 tabular-nums">{pct}% · </span>
      ) : null}
      <span className="shrink-0 tabular-nums">{fmtH(reg)}h</span>
      <span className="shrink-0 text-slate-500">/</span>
      <TablePlanHoursEditor
        budgetHours={budgetHours}
        canEdit={planEditable}
        isPatching={planHoursPatching}
        onSave={onPatchPlanHours ?? (() => {})}
      />
    </span>
  );

  return (
    <div className="act-metrics-col">
      <div className="act-metrics-col__block">
        <div className="act-metrics-col__head">
          <span className="act-metrics-col__label">Horas usado</span>
          <span className="act-metrics-col__value">{hoursRight}</span>
        </div>
        <div className="act-metrics-col__track act-metrics-col__track--thin">
          <motion.div
            className="act-metrics-col__fill"
            initial={false}
            animate={{ width: `${fillPct}%`, backgroundColor: fillColor }}
            transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
          />
        </div>
      </div>
      {showEconBlock ? (
        <div
          className="act-metrics-col__block"
          title={econHint ?? undefined}
        >
          <div className="act-metrics-col__head">
            <span className="act-metrics-col__label">Imputado</span>
            <span
              className={`act-metrics-col__value ${
                econOver ? 'text-rose-300' : 'text-slate-200'
              }`}
            >
              {imputado !== null && Number.isFinite(imputado)
                ? formatCurrencyCompact(imputado, moneda)
                : formatCurrencyCompact(0, moneda)}
            </span>
          </div>
          <div className="act-metrics-col__disponible-stack">
            <div className="act-metrics-col__disponible-label-row">
              <span className="act-metrics-col__label">Disponible</span>
              {financialScopeLabel ? (
                <span className="rounded border border-slate-600/60 bg-slate-900/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-slate-300">
                  {financialScopeLabel}
                </span>
              ) : null}
            </div>
            <div className="act-metrics-col__disponible-values" aria-live="polite">
              <span className="shrink-0 tabular-nums text-slate-100">
                {disponible !== null && Number.isFinite(disponible)
                  ? formatCurrencyCompact(disponible, moneda)
                  : formatCurrencyCompact(0, moneda)}
              </span>
              <span className="act-metrics-col__slash" aria-hidden>
                /
              </span>
              <TableBudgetEditor
                amount={cotizadoSafe}
                currency={moneda}
                canEdit={budgetEditable}
                isPatching={budgetPatching}
                onSave={onPatchBudget ?? (() => {})}
              />
            </div>
          </div>
          <div className="act-metrics-col__track act-metrics-col__track--thin act-metrics-col__track--econ">
            <div
              className={`act-metrics-col__fill ${econOver ? 'act-metrics-col__fill--danger' : 'act-metrics-col__fill--ok'}`}
              style={{ width: `${econFillPct}%` }}
            />
          </div>
        </div>
      ) : null}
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
  patchProjectBudget?: {
    mutate: (p: {
      id: string;
      presupuestoVenta?: number;
      horasPlaneadasBase?: number;
      fechaInicio?: string;
      fechaFinPlan?: string;
    }) => void;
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
  createSubactivityFallback: {
    mutateAsync: (p: {
      parentActivityId: string;
      idEmpresa: string;
      idProyecto: string;
      titulo: string;
      idResponsable: string;
      inicioPlaneado?: string;
      revisionDesde?: string | null;
      revisionHasta?: string | null;
    }) => Promise<unknown>;
    isPending: boolean;
  };
  /** Abre el modal de nueva actividad, con empresa/proyecto/actividad base acordes a la fila. */
  onRequestCreateActivity?: (defaults: {
    idEmpresa: string;
    idProyecto?: string | null;
    idActividadBaseProyecto?: string | null;
    /** Responsable sugerido (misma tarea de referencia); el modal compacto no muestra el selector. */
    idResponsable?: string | null;
  }) => void;
  surfaceLight?: boolean;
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

function TimeSubtasksColumn({
  a,
  rollup,
  showCombo,
  patchActivityFields,
}: {
  a: Actividad;
  rollup: { total: number; completadas: number; atrasadas: number };
  showCombo: boolean;
  patchActivityFields: {
    mutate: (p: { id: string; body: Record<string, unknown> }) => void;
    isPending: boolean;
  };
}) {
  return (
    <div className="act-time-subs-col flex min-w-0 flex-col gap-3">
      <ActCronogramaColumn
        a={a}
        layout="iconMilestones"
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
      <div className="flex min-w-0 gap-2.5">
        <span
          className="mt-0.5 shrink-0 text-sky-400/90"
          aria-hidden
        >
          <SubtasksListIcon />
        </span>
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
            Subtareas
          </div>
          <div className="text-sm font-semibold tabular-nums text-slate-200">
            {rollup.total}
          </div>
        </div>
      </div>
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
  createSubactivityFallback,
  bundleContext = 'standalone',
  projectEconContext,
  surfaceLight = false,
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
  createSubactivityFallback: {
    mutateAsync: (p: {
      parentActivityId: string;
      idEmpresa: string;
      idProyecto: string;
      titulo: string;
      idResponsable: string;
      inicioPlaneado?: string;
      revisionDesde?: string | null;
      revisionHasta?: string | null;
    }) => Promise<unknown>;
    isPending: boolean;
  };
  /** Fila de actividad bajo la cabecera de proyecto (indentación / jerarquía). */
  bundleContext?: 'standalone' | 'underProject';
  /** Contexto económico del proyecto (misma lista que la cabecera de grupo). */
  projectEconContext?: {
    tasks: Actividad[];
    cotizadoProyecto: number | null;
  };
  surfaceLight?: boolean;
}) {
  const plan = parseHNum(a.duracionEstimadaHoras);
  const reg = a.horasRegistradas ?? 0;
  const monedaAct = a.proyecto?.monedaPresupuesto ?? 'MXN';

  const projectTasksForEcon = useMemo(() => {
    if (projectEconContext?.tasks?.length) return projectEconContext.tasks;
    if (!a.idProyecto) return undefined;
    const roots = allActivities.filter(
      (x) =>
        x.idProyecto === a.idProyecto &&
        !x.idActividadPadre &&
        x.activo !== false,
    );
    return roots.length > 0 ? roots : undefined;
  }, [projectEconContext?.tasks, a.idProyecto, allActivities]);

  const cotizadoProyectoForRow = useMemo(() => {
    if (!canSeeCosts(rol)) return null;
    if (projectEconContext?.cotizadoProyecto != null) {
      return projectEconContext.cotizadoProyecto;
    }
    if (!a.proyecto) return null;
    return parseMoneyNum(a.proyecto.presupuestoVenta);
  }, [projectEconContext?.cotizadoProyecto, rol, a.proyecto]);

  const resolvedCot = useMemo(
    () =>
      resolveCotizadoForActividad(
        a,
        projectTasksForEcon,
        cotizadoProyectoForRow,
      ),
    [a, projectTasksForEcon, cotizadoProyectoForRow],
  );

  const cotizadoAct = resolvedCot?.cotizado ?? null;
  const econSourceRow = resolvedCot?.source ?? null;

  const { imputado: imputadoAct, imputadoTitle: imputadoActTitle } = useMemo(
    () => imputadoCostoForActividad(a, cotizadoAct),
    [a, cotizadoAct],
  );

  const disponibleComputed =
    cotizadoAct !== null && imputadoAct !== null
      ? cotizadoAct - imputadoAct
      : null;
  const manualDisponible = parsePresupuestoDisponibleManual(
    a.presupuestoDisponibleManual,
  );
  const disponibleAct =
    manualDisponible !== null ? manualDisponible : disponibleComputed;

  const econHintExtended = useMemo(() => {
    if (econSourceRow === 'proyecto') {
      return `${imputadoActTitle} · Parte del presupuesto del proyecto según horas plan de esta actividad vs. total del proyecto.`;
    }
    return imputadoActTitle;
  }, [imputadoActTitle, econSourceRow]);

  const showCombo = canEditActividadOperativa(rol, a, userId);
  const canEditDisponibleRow =
    canSeeCosts(rol) &&
    (canEditActividadPadreComoGestor(rol) ||
      userIsActivityResponsable(a, userId));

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
      createSubactivityFallback,
      layoutDensity: 'compact' as const,
      hideCardProjectContext: false,
      surfaceLight,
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
      createSubactivityFallback,
      surfaceLight,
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
          : surfaceLight
            ? 'hover:bg-slate-200/40'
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
        <div className={`${TREE_GRID_CELL} act-col-identity`}>
          <ClientProjectIdentityBlock
            clientName={a.empresa?.razonSocial ?? '—'}
            projectNombre={a.proyecto?.nombreProyecto}
          />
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
              <EditableTitle
                variant="inline"
                instanceId={a.id}
                value={a.titulo}
                editable={showCombo}
                disabled={patchActivityFields.isPending}
                allowWrap
                className="act-tree-task-title act-tree-task-title--child min-w-0 flex-1 basis-[min(100%,12rem)]"
                onCommit={(next) => {
                  if (next !== a.titulo) {
                    patchActivityFields.mutate({
                      id: a.id,
                      body: { titulo: next },
                    });
                  }
                }}
              />
              {a.autoAsignada && (
                <span className="pill tiny" style={{ marginLeft: 6 }}>
                  auto
                </span>
              )}
              <button
                type="button"
                disabled={!canManageSubactivities}
                title={
                  canManageSubactivities
                    ? 'Crear subactividad en esta tarea'
                    : 'No tienes permisos para añadir subactividad en esta tarea'
                }
                className="shrink-0 whitespace-nowrap rounded-md border border-slate-600/55 bg-transparent px-2 py-0.5 text-[10px] font-medium text-slate-300 transition hover:border-cyan-500/45 hover:bg-cyan-950/20 hover:text-cyan-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400/50 disabled:cursor-not-allowed disabled:opacity-45"
                onClick={() => {
                  if (!canManageSubactivities) return;
                  setAddSubRowOpen((v) => !v);
                }}
              >
                {addSubRowOpen ? 'Cerrar' : '+ Subactividad'}
              </button>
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
              style={
                surfaceLight
                  ? {
                      backgroundColor: '#ffffff',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 1px 2px rgba(15, 23, 42, 0.05)',
                    }
                  : {
                      backgroundColor: 'rgba(15, 23, 42, 0.96)',
                      border: '1px solid rgba(71, 85, 105, 0.92)',
                      boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.035)',
                    }
              }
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
      <div className={`${TREE_GRID_CELL} act-col-time-subs`}>
        <TimeSubtasksColumn
          a={a}
          rollup={rollup}
          showCombo={showCombo}
          patchActivityFields={patchActivityFields}
        />
      </div>
      <div className={`${TREE_GRID_CELL} act-col-metrics`}>
        <HoursEconMetrics
          reg={reg}
          budgetHours={plan}
          econEnabled={canSeeCosts(rol)}
          moneda={monedaAct}
          cotizado={cotizadoAct}
          imputado={imputadoAct}
          disponible={disponibleAct}
          econHint={econHintExtended}
          canEditPlanHours={showCombo}
          onPatchPlanHours={(hours) =>
            patchActivityFields.mutate({
              id: a.id,
              body: { duracionEstimadaHoras: hours },
            })
          }
          planHoursPatching={patchActivityFields.isPending}
          canEditBudget={canEditDisponibleRow}
          onPatchBudget={(amount) =>
            patchActivityFields.mutate({
              id: a.id,
              body: {
                costoEstimado: amount,
                presupuestoDisponibleManual: null,
              },
            })
          }
          budgetPatching={patchActivityFields.isPending}
          financialScopeLabel={econSourceRow === 'actividad' ? 'Actividad' : 'Proyecto'}
        />
      </div>
        <div
          className={`${TREE_GRID_CELL} act-th-actions flex items-center justify-end`}
        >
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
            isSubmitting={
              createSubactivityFromBase.isPending ||
              createSubactivityFallback.isPending
            }
            forceResponsableId={forceCreateSubResponsableId}
            onSubmit={async ({ titulo, idResponsable }) => {
              if (!a.idProyecto) {
                throw new Error(
                  'Esta actividad no esta vinculada a proyecto.',
                );
              }
              if (!a.idActividadBaseProyecto) {
                await createSubactivityFallback.mutateAsync({
                  parentActivityId: a.id,
                  idEmpresa: a.idEmpresa,
                  idProyecto: a.idProyecto,
                  titulo,
                  idResponsable,
                  inicioPlaneado: a.inicioPlaneado,
                  revisionDesde: a.revisionDesde,
                  revisionHasta: a.revisionHasta,
                });
              } else {
                await createSubactivityFromBase.mutateAsync({
                  projectId: a.idProyecto,
                  baseActivityId: a.idActividadBaseProyecto,
                  parentActivityId: a.id,
                  titulo,
                  idResponsable,
                });
              }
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
            <div className="act-tree-expand-kanban__stack">
              <ActivityRowExpandedPanel
                a={a}
                bundleTasks={[a, ...realSubs]}
                rol={rol}
                userId={userId}
                patchActivityFields={patchActivityFields}
                patchEquipo={patchEquipo}
                responsableEquipoOptions={responsableEquipoOptions}
                econEnabled={canSeeCosts(rol)}
                moneda={monedaAct}
                cotizado={cotizadoAct}
                imputado={imputadoAct}
                disponible={disponibleAct}
                disponibleComputed={disponibleComputed}
                disponibleManualActive={manualDisponible !== null}
                canEditDisponible={canEditDisponibleRow}
                econSource={econSourceRow}
                econHint={econHintExtended}
                surfaceLight={surfaceLight}
              />
              <div className="act-tree-expand-kanban__inner px-6 py-6 sm:px-8 sm:py-8">
                <EmbeddedSubtasksKanban
                  subs={realSubs}
                  estadoCatalog={estadoCatalog}
                  cardProps={embedCardProps}
                  surfaceLight={surfaceLight}
                />
              </div>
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
  patchProjectBudget,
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
  createSubactivityFallback,
  onRequestCreateActivity,
  surfaceLight = false,
}: Props) {
  return (
    <div
      className={
        surfaceLight
          ? 'table-wrap act-table-wide act-table-tree--surface-light'
          : 'table-wrap act-table-wide'
      }
    >
      <div
        className="data-table act-tree-table act-tree-grid-shell"
        role="treegrid"
        aria-label="Actividades por proyecto"
      >
        <div className="act-tree-grid act-tree-grid-header" role="row">
          <div className={`${TREE_GRID_CELL} act-tree-chevron-cell`} aria-hidden />
          <div className={`${TREE_GRID_CELL} act-col-identity`} role="columnheader">
            <span className="act-th-single">
              Cliente • Identificación del proyecto
            </span>
          </div>
          <div className={TREE_GRID_CELL} role="columnheader">
            <span className="act-th-single">Actividad</span>
          </div>
          <div className={TREE_GRID_CELL} role="columnheader">
            <span className="act-th-single">Área</span>
          </div>
          <div className={TREE_GRID_CELL} role="columnheader">
            <span className="act-th-single">Equipo</span>
          </div>
          <div className={`${TREE_GRID_CELL} act-col-time-subs`} role="columnheader">
            <span className="act-th-single">Tiempo y subtareas</span>
          </div>
          <div className={`${TREE_GRID_CELL} act-col-metrics`} role="columnheader">
            <span className="act-th-single">Métricas clave</span>
          </div>
          <div
            className={`${TREE_GRID_CELL} act-th-actions text-right`}
            role="columnheader"
          >
            <span className="act-th-single">Acciones</span>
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
                  createSubactivityFallback={createSubactivityFallback}
                  surfaceLight={surfaceLight}
                />
              );
            }
            const agg = aggregateProjectTasks(g.tasks);
            const budgetH = projectBudgetHours(g.proyecto, g.tasks);
            const expanded = treeExpanded[g.projectId] ?? false;
            const leader = agg.leader;
            const projectBudgetExplicit = canSeeCosts(rol)
              ? parseMoneyNum(g.proyecto.presupuestoVenta)
              : null;
            const projectBudgetFallback = canSeeCosts(rol)
              ? projectBudgetFallbackFromTasks(g.tasks)
              : null;
            const cotizadoProyecto =
              projectBudgetExplicit ?? projectBudgetFallback?.amount ?? null;
            const { imputado: imputadoProyecto, imputadoTitle: imputadoProyectoTitle } =
              projectBudgetFallback?.source === 'activity_manual_disponible' &&
              projectBudgetExplicit == null
                ? {
                    imputado: 0,
                    imputadoTitle:
                      'Proyecto sin presupuesto explícito: se muestra el disponible manual agregado de actividades.',
                  }
                : imputadoCostoForProject(
                    g.tasks,
                    agg.reg,
                    cotizadoProyecto,
                    budgetH,
                  );
            const disponibleProyecto =
              cotizadoProyecto !== null && imputadoProyecto !== null
                ? cotizadoProyecto - imputadoProyecto
                : null;
            const empresaLabel = g.tasks[0].empresa?.razonSocial ?? '—';
            const anchorTask =
              g.tasks.find((t) => t.idActividadBaseProyecto) ?? g.tasks[0];
            const canAddRootActivityAction =
              typeof onRequestCreateActivity === 'function' &&
              canAddRootActivityInProject(g.tasks, rol, userId);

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
                  <div className={`${TREE_GRID_CELL} act-col-identity`}>
                    <ClientProjectIdentityBlock
                      clientName={empresaLabel}
                      projectNombre={g.proyecto.nombreProyecto}
                    />
                  </div>
                  <div className={`${TREE_GRID_CELL} min-w-0`}>
                    <div className="flex min-w-0 flex-col items-start gap-1.5">
                      <span className="act-parent-task-hint muted small">
                        {g.tasks.length} tarea{g.tasks.length !== 1 ? 's' : ''}
                      </span>
                      <button
                        type="button"
                        disabled={!canAddRootActivityAction}
                        title={
                          canAddRootActivityAction
                            ? 'Crear nueva actividad en este proyecto'
                            : 'No tienes permisos para añadir actividad en este proyecto'
                        }
                        className="inline-flex max-w-full shrink-0 whitespace-nowrap rounded-md border border-slate-600/55 bg-transparent px-2 py-0.5 text-[10px] font-medium leading-tight text-slate-300 transition hover:border-emerald-500/45 hover:bg-emerald-950/20 hover:text-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400/50 disabled:cursor-not-allowed disabled:opacity-45"
                        onClick={() => {
                          if (!canAddRootActivityAction) return;
                          onRequestCreateActivity?.({
                            idEmpresa: anchorTask.idEmpresa,
                            idProyecto: g.projectId,
                            idActividadBaseProyecto:
                              anchorTask.idActividadBaseProyecto ?? null,
                            idResponsable: anchorTask.idResponsable,
                          });
                        }}
                      >
                        + Actividad
                      </button>
                    </div>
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
                  <div className={`${TREE_GRID_CELL} act-col-time-subs`}>
                    <ParentTimeSubtasksColumn
                      startIso={
                        (g.proyecto.fechaInicio &&
                          g.proyecto.fechaInicio.trim().slice(0, 10)) ||
                        agg.minStart ||
                        ''
                      }
                      endIso={
                        (g.proyecto.fechaFinPlan &&
                          g.proyecto.fechaFinPlan.trim().slice(0, 10)) ||
                        agg.maxEnd ||
                        null
                      }
                      taskCount={g.tasks.length}
                      canEdit={canEditActividadPadreComoGestor(rol)}
                      isPending={patchProjectBudget?.isPending ?? false}
                      onPatchStart={(iso) =>
                        patchProjectBudget?.mutate({
                          id: g.projectId,
                          fechaInicio: iso,
                        })
                      }
                      onPatchEnd={(iso) =>
                        patchProjectBudget?.mutate({
                          id: g.projectId,
                          fechaFinPlan: iso,
                        })
                      }
                    />
                  </div>
                  <div className={`${TREE_GRID_CELL} act-col-metrics`}>
                    {canSeeCosts(rol) ? (
                      <HoursEconMetrics
                        reg={agg.reg}
                        budgetHours={budgetH}
                        econEnabled
                        moneda={g.proyecto.monedaPresupuesto ?? 'MXN'}
                        cotizado={cotizadoProyecto}
                        imputado={imputadoProyecto}
                        disponible={disponibleProyecto}
                        econHint={imputadoProyectoTitle}
                        canEditPlanHours={canEditActividadPadreComoGestor(rol)}
                        onPatchPlanHours={(hours) =>
                          patchProjectBudget?.mutate({
                            id: g.projectId,
                            horasPlaneadasBase: hours,
                          })
                        }
                        planHoursPatching={patchProjectBudget?.isPending ?? false}
                        canEditBudget={canEditActividadPadreComoGestor(rol)}
                        onPatchBudget={(amount) =>
                          patchProjectBudget?.mutate({
                            id: g.projectId,
                            presupuestoVenta: amount,
                          })
                        }
                        budgetPatching={patchProjectBudget?.isPending ?? false}
                        financialScopeLabel="Proyecto"
                      />
                    ) : (
                      <HoursEconMetrics
                        reg={agg.reg}
                        budgetHours={budgetH}
                        econEnabled={false}
                        moneda={g.proyecto.monedaPresupuesto ?? 'MXN'}
                        cotizado={null}
                        imputado={null}
                        disponible={null}
                        canEditPlanHours={canEditActividadPadreComoGestor(rol)}
                        onPatchPlanHours={(hours) =>
                          patchProjectBudget?.mutate({
                            id: g.projectId,
                            horasPlaneadasBase: hours,
                          })
                        }
                        planHoursPatching={patchProjectBudget?.isPending ?? false}
                      />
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
                        projectEconContext={{
                          tasks: g.tasks,
                          cotizadoProyecto: cotizadoProyecto,
                        }}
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
                        createSubactivityFallback={
                          createSubactivityFallback
                        }
                        surfaceLight={surfaceLight}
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
