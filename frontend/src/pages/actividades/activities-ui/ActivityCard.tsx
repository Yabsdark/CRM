import { AnimatePresence, motion } from 'motion/react';
import {
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { ActCronogramaColumn } from '../ActCronogramaInline';
import { ActEquipoColumn } from '../ActEquipoInline';
import { ActProyectoBadge } from '../../../components/ActProyectoBadge';
import {
  CreatableColorBadge,
  type ColorBadgeOption,
} from '../../../components/CreatableColorBadge';
import { userIsActivityResponsable } from '../../../lib/actividadPermissions';
import type { Actividad, ActividadPersona, PublicUser } from '../../../lib/api';
import { formatCurrencyAmount } from '../../../lib/currency';
import { crmCapabilities } from '../../../lib/crmCapabilities';
import { canSeeCosts, type UserRole } from '../../../lib/roles';
import {
  ESTADOS_SISTEMA_CODIGOS,
  mergeEstadoOptionsForRow,
} from '../ActividadesTableTree';
import {
  activityExplicitCosto,
  isAtrasadaAct,
} from '../activitiesDashboardSelectors';
import { ProgressBar } from './ProgressBar';
import { SubactivityList, SubactivitySummaryChips } from './SubactivityList';
import { buildMockSubactivities, summarizeSubactivities } from './subactivityMock';
import { TaskActionsMenu } from './TaskActionsMenu';

const CARD_ACCENT: Record<string, string> = {
  PENDIENTE: '#8b5cf6',
  EN_PROGRESO: '#3b82f6',
  LISTO_REVISAR_A: '#f59e0b',
  LISTO_REVISAR_B: '#f97316',
  COMPLETADA: '#10b981',
  DADA_BAJA: '#64748b',
};

function parseH(n: string | number | undefined): number {
  if (n === undefined || n === null || n === '') return 0;
  const x = typeof n === 'string' ? parseFloat(n) : Number(n);
  return Number.isFinite(x) ? x : 0;
}

function fmtH(n: string | number | undefined): string {
  if (n === undefined || n === null || n === '') return '0';
  const x = typeof n === 'string' ? parseFloat(n) : Number(n);
  if (!Number.isFinite(x)) return '0';
  return x.toLocaleString('es-MX', { maximumFractionDigits: 2 });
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

export type ActivityCardProps = {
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
  setActMenuId: Dispatch<SetStateAction<string | null>>;
  startT: { mutate: (id: string) => void };
  stopT: { mutate: (id: string) => void };
  setTimeModal: (id: string | null) => void;
  setDiaTrabajo: (d: string) => void;
  setHorasManual: (n: number) => void;
  baja: { mutate: (id: string) => void };
  hardDelete: { mutate: (id: string) => void };
  onOpenCollaboration?: (a: Actividad) => void;
  index?: number;
};

export function ActivityCard({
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
  index = 0,
}: ActivityCardProps) {
  const [subsOpen, setSubsOpen] = useState(false);
  const mockSubs = useMemo(() => buildMockSubactivities(a), [a]);
  const rollup = useMemo(() => summarizeSubactivities(mockSubs), [mockSubs]);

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

  const atrasada = isAtrasadaAct(a);
  const dueSoon =
    !atrasada &&
    activityDeadlineIso(a) &&
    daysFromToday(activityDeadlineIso(a)!) !== null &&
    (daysFromToday(activityDeadlineIso(a)!) ?? 99) <= 7;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.35), duration: 0.28 }}
      whileHover={{ y: -2 }}
      className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-gradient-to-b from-slate-900/95 to-slate-950/98 shadow-[0_12px_40px_rgba(0,0,0,0.35)] ring-1 transition hover:ring-teal-500/25 ${
        atrasada
          ? 'border-rose-500/35 ring-rose-500/15'
          : dueSoon
            ? 'border-amber-500/25 ring-amber-500/10'
            : 'border-slate-700/60 ring-slate-800/80'
      }`}
      style={{ ['--act-accent' as string]: accent }}
    >
      <div
        className="absolute inset-x-0 top-0 h-0.5 bg-[var(--act-accent)] opacity-90"
        aria-hidden
      />
      <div className="flex flex-1 flex-col gap-2.5 p-4 pt-3.5">
        <div className="flex items-start justify-between gap-2">
          <ActProyectoBadge nombre={a.proyecto?.nombreProyecto} />
          <div className="flex shrink-0 items-center gap-1.5">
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
              <span className="rounded-md bg-slate-800/80 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-300 ring-1 ring-slate-600/50">
                {a.estado.replace(/_/g, ' ')}
              </span>
            )}
            <TaskActionsMenu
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
        </div>

        <header className="flex flex-wrap items-center gap-2">
          <span className="max-w-full truncate rounded-md bg-slate-800/70 px-2 py-1 text-[11px] font-medium text-slate-200 ring-1 ring-slate-600/50">
            {a.empresa?.razonSocial ?? '—'}
          </span>
          {atrasada && (
            <span className="rounded-md bg-rose-950/50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-200 ring-1 ring-rose-700/40">
              Atrasada
            </span>
          )}
          {dueSoon && !atrasada && (
            <span className="rounded-md bg-amber-950/40 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-100 ring-1 ring-amber-700/35">
              Vence pronto
            </span>
          )}
        </header>

        <h3 className="text-base font-semibold leading-snug tracking-tight text-slate-50">
          {a.titulo}
        </h3>

        <div className="act-dash-card__equipo text-[13px] [&_.act-equipo-badge-name]:text-slate-300">
          <ActEquipoColumn
            a={a}
            rol={rol}
            userId={userId}
            patchEquipo={patchEquipo}
            responsableOptions={responsableEquipoOptions}
            misSupervisoresLocal={misSupervisoresEquipo}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Horas registradas / plan
            </span>
            <div className="mt-1 space-y-1">
              <ProgressBar
                value={fillPct}
                ariaLabel="Consumo de horas vs plan"
                trackClassName="bg-slate-800"
              />
              <div className="flex items-baseline justify-between text-[12px] text-slate-400">
                <span className="tabular-nums text-slate-200">
                  {fmtH(reg)}h / {fmtH(plan)}h
                </span>
                {pct !== null && (
                  <span className="text-slate-500">{pct}%</span>
                )}
              </div>
            </div>
          </div>
          {canSeeCosts(rol) && (
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-2.5 text-[11px]">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-slate-500">Cotiz.</div>
                  <div className="mt-0.5 font-medium text-slate-200">
                    {cotizado !== null
                      ? formatCurrencyAmount(String(cotizado), 'MXN')
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Imput.</div>
                  <div className="mt-0.5 font-medium text-slate-200">
                    {imputado !== null && Number.isFinite(imputado)
                      ? formatCurrencyAmount(String(imputado), 'MXN')
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Disp.</div>
                  <div
                    className={`mt-0.5 font-medium ${
                      disponible !== null && disponible < 0
                        ? 'text-rose-300'
                        : 'text-slate-200'
                    }`}
                  >
                    {disponible !== null && Number.isFinite(disponible)
                      ? formatCurrencyAmount(disponible, 'MXN')
                      : '—'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-800/70 bg-slate-950/35 p-2.5">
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

        <footer className="flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-2.5">
          <span
            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ${
              pr.tone === 'critical'
                ? 'bg-rose-950/40 text-rose-100 ring-rose-800/50'
                : pr.tone === 'warning'
                  ? 'bg-amber-950/35 text-amber-100 ring-amber-800/40'
                  : pr.tone === 'muted'
                    ? 'bg-slate-800/60 text-slate-400 ring-slate-700/50'
                    : 'bg-slate-800/50 text-slate-300 ring-slate-700/40'
            }`}
          >
            {pr.code} {pr.label}
          </span>
          {rk.text !== '—' && (
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ring-1 ${
                rk.tone === 'bad'
                  ? 'bg-rose-950/40 text-rose-100 ring-rose-800/45'
                  : rk.tone === 'warn'
                    ? 'bg-amber-950/35 text-amber-100 ring-amber-800/40'
                    : 'bg-emerald-950/30 text-emerald-100 ring-emerald-800/35'
              }`}
            >
              {rk.text}
            </span>
          )}
          {crmCapabilities.collaboration.commentActivity(rol) &&
            onOpenCollaboration && (
              <button
                type="button"
                className="rounded-md border border-teal-700/50 bg-teal-950/30 px-2 py-0.5 text-[10px] font-semibold text-teal-100 transition hover:border-teal-500/50 hover:bg-teal-900/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400/60"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCollaboration(a);
                }}
              >
                Colaborar
              </button>
            )}
        </footer>

        <div className="border-t border-slate-800/60 pt-2.5">
          <button
            type="button"
            className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-slate-950/40 px-2.5 py-2 text-left text-[12px] text-slate-300 transition hover:border-slate-600 hover:bg-slate-900/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400/60"
            aria-expanded={subsOpen}
            onClick={() => setSubsOpen((v) => !v)}
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Subactividades (vista previa)
              </span>
              <span className="mt-0.5 block">
                <SubactivitySummaryChips rollup={rollup} />
              </span>
            </span>
            <motion.span
              aria-hidden
              animate={{ rotate: subsOpen ? 180 : 0 }}
              className="shrink-0 text-slate-500"
            >
              ▾
            </motion.span>
          </button>
          <AnimatePresence initial={false}>
            {subsOpen && (
              <motion.div
                key="subs"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
                className="overflow-hidden"
              >
                <div className="mt-2">
                  <SubactivityList items={mockSubs} rollup={rollup} dense />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.article>
  );
}
