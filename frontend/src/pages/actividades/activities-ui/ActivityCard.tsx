import { motion } from 'motion/react';
import {
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { ActHorasInline } from '../ActHorasInline';
import { ActCronogramaColumn } from '../ActCronogramaInline';
import { ActEquipoColumn } from '../ActEquipoInline';
import { ActProyectoBadge } from '../../../components/ActProyectoBadge';
import {
  CreatableColorBadge,
  type ColorBadgeOption,
} from '../../../components/CreatableColorBadge';
import {
  canEditActividadOperativa,
  canEditActividadPadreComoGestor,
  userIsActivityResponsable,
} from '../../../lib/actividadPermissions';
import type { Actividad, ActividadPersona, PublicUser } from '../../../lib/api';
import type { ActivityPrioridad } from '../activityPrioridad';
import { crmCapabilities } from '../../../lib/crmCapabilities';
import { type UserRole } from '../../../lib/roles';
import {
  buildEstadoCodesForCombo,
  ESTADOS_SISTEMA_CODIGOS,
  mergeEstadoOptionsForRow,
} from '../ActividadesTableTree';
import {
  isAtrasadaAct,
} from '../activitiesDashboardSelectors';
import { EditableTitle } from './EditableTitle';
import { ProgressBar } from './ProgressBar';
import { SubactivityForm } from './SubactivityForm';
import { SubactivitySection } from './SubactivitySection';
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
  allActivitiesForSubactivities: Actividad[];
  /** Tarjetas más densas (p. ej. Kanban dentro de la tabla). `minimal` = solo título, prioridad y equipo (Kanban embebido). */
  layoutDensity?: 'default' | 'compact' | 'minimal';
  /** Kanban embebido bajo la actividad: oculta cliente/proyecto en la tarjeta (ya visibles arriba). */
  hideCardProjectContext?: boolean;
  createSubactivityFromBase: {
    mutateAsync: (p: {
      projectId: string;
      baseActivityId: string;
      parentActivityId: string;
      titulo: string;
      idResponsable: string;
      prioridad?: ActivityPrioridad;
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
      prioridad?: ActivityPrioridad;
      inicioPlaneado?: string;
      revisionDesde?: string | null;
      revisionHasta?: string | null;
    }) => Promise<unknown>;
    isPending: boolean;
  };
  /** Tarjeta en tablero / tabla con fondo claro (#fff / slate-50). */
  surfaceLight?: boolean;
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
  allActivitiesForSubactivities,
  layoutDensity = 'default',
  hideCardProjectContext = false,
  createSubactivityFromBase,
  createSubactivityFallback,
  surfaceLight = false,
}: ActivityCardProps) {
  const [addSubCompactOpen, setAddSubCompactOpen] = useState(false);
  const [subsSectionOpen, setSubsSectionOpen] = useState(false);
  const realSubs = useMemo(() => {
    if (!a.idProyecto) return [] as Actividad[];
    return allActivitiesForSubactivities
      .filter(
      (x) =>
        x.id !== a.id &&
        x.activo &&
        x.idProyecto === a.idProyecto &&
        x.idActividadPadre === a.id,
      )
      .sort((x, y) => {
        const xa = x.createdAt ?? '';
        const ya = y.createdAt ?? '';
        return xa.localeCompare(ya);
      });
  }, [a, allActivitiesForSubactivities]);
  const plan = parseH(a.duracionEstimadaHoras);
  const reg = a.horasRegistradas ?? 0;
  const showCombo = canEditActividadOperativa(rol, a, userId);
  const canRegistrarseHoras =
    rol === 'RESPONSABLE' && userIsActivityResponsable(a, userId);
  const estadoOptionsList = useMemo(() => {
    const sistema = opcionesEstado(rol);
    return buildEstadoCodesForCombo(rol, sistema, a.estado, estadoCatalog);
  }, [rol, a.estado, estadoCatalog, opcionesEstado]);
  const rowEstadoOptions = useMemo(
    () => mergeEstadoOptionsForRow(estadoCatalog, estadoOptionsList),
    [estadoCatalog, estadoOptionsList],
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

  const atrasada = isAtrasadaAct(a);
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
  const dueSoon =
    !atrasada &&
    activityDeadlineIso(a) &&
    daysFromToday(activityDeadlineIso(a)!) !== null &&
    (daysFromToday(activityDeadlineIso(a)!) ?? 99) <= 7;
  const compact = layoutDensity === 'compact';
  const minimal = layoutDensity === 'minimal';

  const avatarPeople = useMemo(() => {
    const out: { id: string; nombre: string; apellido: string }[] = [];
    if (a.responsable) {
      out.push({
        id: a.responsable.id,
        nombre: a.responsable.nombre,
        apellido: a.responsable.apellido,
      });
    }
    for (const p of a.responsables ?? []) {
      if (out.length >= 3) break;
      if (!out.some((x) => x.id === p.id)) {
        out.push({ id: p.id, nombre: p.nombre, apellido: p.apellido });
      }
    }
    return out;
  }, [a.responsable, a.responsables]);

  if (minimal) {
    return (
      <motion.article
        layout
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: Math.min(index * 0.04, 0.28), duration: 0.22 }}
        className={`group relative overflow-hidden rounded-xl border bg-gradient-to-br ring-1 transition ${
          surfaceLight
            ? 'from-white to-slate-50/95 shadow-sm ring-slate-200/80 hover:ring-blue-300/25'
            : 'from-[#0b1428]/95 to-[#060d1a]/95 ring-slate-800/70 hover:ring-cyan-500/25'
        } ${
          atrasada
            ? surfaceLight
              ? 'border-rose-300/80'
              : 'border-rose-500/35'
            : dueSoon
              ? surfaceLight
                ? 'border-amber-200/90'
                : 'border-amber-500/25'
              : surfaceLight
                ? 'border-slate-200/90'
                : 'border-slate-700/55'
        }`}
        style={{ ['--act-accent' as string]: accent }}
      >
        <div
          className="absolute inset-x-0 top-0 h-0.5 bg-[var(--act-accent)] opacity-90"
          aria-hidden
        />
        <div className="flex items-start justify-between gap-3 px-3 py-2.5">
          <div className="min-w-0 flex-1">
            <EditableTitle
              variant="card"
              lightSurface={surfaceLight}
              className="min-w-0 text-[0.8125rem] font-semibold leading-snug"
              instanceId={a.id}
              value={a.titulo}
              editable={showCombo}
              disabled={patchActivityFields.isPending}
              onCommit={(next) => {
                if (next !== a.titulo) {
                  patchActivityFields.mutate({
                    id: a.id,
                    body: { titulo: next },
                  });
                }
              }}
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ring-1 ${
                  pr.tone === 'critical'
                    ? surfaceLight
                      ? 'bg-rose-100 text-rose-900 ring-rose-200/80'
                      : 'bg-rose-950/50 text-rose-100 ring-rose-700/40'
                    : pr.tone === 'warning'
                      ? surfaceLight
                        ? 'bg-amber-100 text-amber-950 ring-amber-200/70'
                        : 'bg-amber-950/40 text-amber-100 ring-amber-700/35'
                      : surfaceLight
                        ? 'bg-slate-100 text-slate-700 ring-slate-200/80'
                        : 'bg-slate-800/70 text-slate-300 ring-slate-600/50'
                }`}
              >
                {pr.code} · {pr.label}
              </span>
              <span
                className={
                  surfaceLight
                    ? 'rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-slate-700 ring-1 ring-slate-200/80'
                    : 'rounded-md bg-slate-900/80 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-slate-400 ring-1 ring-slate-700/55'
                }
              >
                {a.estado.replace(/_/g, ' ')}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div className="flex flex-row-reverse items-center justify-end -space-x-1.5 space-x-reverse">
              {avatarPeople.map((p) => (
                <span
                  key={p.id}
                  className={
                    surfaceLight
                      ? 'relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-white bg-slate-200 text-[10px] font-bold text-slate-800'
                      : 'relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-slate-900 bg-slate-800 text-[10px] font-bold text-slate-200'
                  }
                  title={`${p.nombre} ${p.apellido}`}
                >
                  {(p.nombre[0] ?? '?') + (p.apellido[0] ?? '')}
                </span>
              ))}
            </div>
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
      </motion.article>
    );
  }

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.35), duration: 0.28 }}
      whileHover={compact ? { y: -1 } : { y: -2 }}
      className={`group relative flex flex-col overflow-hidden border bg-gradient-to-br ring-1 transition ${
        surfaceLight
          ? 'from-white via-white to-slate-50/95 ring-slate-200/80 shadow-[0_8px_28px_rgba(15,23,42,0.06)] hover:shadow-[0_12px_32px_rgba(59,130,246,0.08)] hover:ring-blue-300/35'
          : 'from-[#071127]/95 via-[#0a142d]/95 to-[#060d20]/95'
      } ${
        compact
          ? surfaceLight
            ? 'rounded-2xl'
            : 'rounded-2xl shadow-[0_8px_28px_rgba(2,6,23,0.45)] hover:shadow-[0_12px_32px_rgba(8,145,178,0.1)] hover:ring-cyan-400/15'
          : surfaceLight
            ? 'rounded-3xl'
            : 'rounded-3xl shadow-[0_14px_42px_rgba(2,6,23,0.62)] hover:shadow-[0_20px_50px_rgba(8,145,178,0.14)] hover:ring-cyan-400/20'
      } ${
        atrasada
          ? surfaceLight
            ? 'border-rose-300/80 ring-rose-100/50'
            : 'border-rose-500/35 ring-rose-500/15'
          : dueSoon
            ? surfaceLight
              ? 'border-amber-200/80 ring-amber-100/40'
              : 'border-amber-500/25 ring-amber-500/10'
            : surfaceLight
              ? 'border-slate-200/95 ring-slate-100/60'
              : 'border-slate-700/60 ring-slate-800/80'
      }`}
      style={{ ['--act-accent' as string]: accent }}
    >
      <div
        className="absolute inset-x-0 top-0 h-0.5 bg-[var(--act-accent)] opacity-90"
        aria-hidden
      />
      <div
        className={`flex flex-1 flex-col ${compact ? 'gap-2 p-3 pt-2.5' : 'gap-3 p-4 pt-3.5'}`}
      >
        <div
          className={`flex items-start gap-2 ${
            hideCardProjectContext ? 'justify-end' : 'justify-between'
          }`}
        >
          {!hideCardProjectContext ? (
            <div className={compact ? 'space-y-1' : 'space-y-2'}>
              <ActProyectoBadge nombre={a.proyecto?.nombreProyecto} />
              <span
                className={`max-w-full truncate rounded-full font-semibold uppercase tracking-[0.14em] ring-1 ${
                  surfaceLight
                    ? 'bg-slate-100 text-slate-700 ring-slate-200/80'
                    : 'bg-slate-900/70 text-slate-300 ring-slate-700/50'
                } ${
                  compact
                    ? 'px-2 py-0.5 text-[9px]'
                    : 'px-2.5 py-1 text-[10px]'
                }`}
              >
                {a.empresa?.razonSocial ?? 'Sin empresa'}
              </span>
            </div>
          ) : (
            <span className="sr-only">
              {a.proyecto?.nombreProyecto ?? ''} ·{' '}
              {a.empresa?.razonSocial ?? 'Sin empresa'}
            </span>
          )}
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
              <span
                className={
                  surfaceLight
                    ? 'rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-700 ring-1 ring-slate-200/80'
                    : 'rounded-md bg-slate-800/80 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-300 ring-1 ring-slate-600/50'
                }
              >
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
          {atrasada && (
            <span
              className={
                surfaceLight
                  ? 'rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-900 ring-1 ring-rose-200/80'
                  : 'rounded-md bg-rose-950/50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-200 ring-1 ring-rose-700/40'
              }
            >
              Atrasada
            </span>
          )}
          {dueSoon && !atrasada && (
            <span
              className={
                surfaceLight
                  ? 'rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-950 ring-1 ring-amber-200/80'
                  : 'rounded-md bg-amber-950/40 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-100 ring-1 ring-amber-700/35'
              }
            >
              Vence pronto
            </span>
          )}
        </header>

        <EditableTitle
          variant="card"
          lightSurface={surfaceLight}
          className={compact ? 'min-w-0 text-[0.82rem] leading-snug' : 'min-w-0'}
          instanceId={a.id}
          value={a.titulo}
          editable={showCombo}
          disabled={patchActivityFields.isPending}
          onCommit={(next) => {
            if (next !== a.titulo) {
              patchActivityFields.mutate({
                id: a.id,
                body: { titulo: next },
              });
            }
          }}
        />

        <div
          className={`act-dash-card__equipo rounded-xl border ${
            surfaceLight
              ? 'border-slate-200 bg-slate-50/90 [&_.act-equipo-badge-name]:text-slate-700'
              : 'border-slate-800/70 bg-slate-950/35 [&_.act-equipo-badge-name]:text-slate-300'
          } ${compact ? 'p-2 text-[11px]' : 'p-2.5 text-[13px]'}`}
        >
          <ActEquipoColumn
            a={a}
            rol={rol}
            userId={userId}
            patchEquipo={patchEquipo}
            responsableOptions={responsableEquipoOptions}
            misSupervisoresLocal={misSupervisoresEquipo}
          />
        </div>

        <div
          className={`rounded-xl border ${
            surfaceLight
              ? 'border-slate-200 bg-white/90'
              : 'border-slate-800/70 bg-slate-950/55'
          } ${compact ? 'p-2' : 'p-2.5'}`}
        >
          <span
            className={
              surfaceLight
                ? 'text-[10px] font-semibold uppercase tracking-wider text-slate-500'
                : 'text-[10px] font-semibold uppercase tracking-wider text-slate-500'
            }
          >
            Horas registradas / plan
          </span>
          <div className="mt-1 space-y-1">
            <ProgressBar
              value={fillPct}
              ariaLabel="Consumo de horas vs plan"
              trackClassName={surfaceLight ? 'bg-slate-200' : 'bg-slate-800'}
            />
            <ActHorasInline
              reg={reg}
              plan={plan}
              pct={pct}
              canEditPlan={showCombo}
              canOpenRegisterHours={canRegistrarseHoras}
              isPatching={patchActivityFields.isPending}
              onPatchPlan={(duracionEstimadaHoras) =>
                patchActivityFields.mutate({
                  id: a.id,
                  body: { duracionEstimadaHoras },
                })
              }
              onOpenRegisterHours={() => {
                setTimeModal(a.id);
                setDiaTrabajo(new Date().toISOString().slice(0, 10));
                setHorasManual(1);
              }}
            />
          </div>
        </div>

        <div
          className={`rounded-xl border ${
            surfaceLight
              ? 'border-slate-200 bg-slate-50/80'
              : 'border-slate-800/70 bg-slate-950/40'
          } ${compact ? 'p-2' : 'p-2.5'}`}
        >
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

        <footer
          className={`flex flex-wrap items-center gap-2 border-t ${
            surfaceLight ? 'border-slate-200' : 'border-slate-800/80'
          } ${compact ? 'pt-2' : 'pt-2.5'}`}
        >
          <span
            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ${
              pr.tone === 'critical'
                ? surfaceLight
                  ? 'bg-rose-100 text-rose-900 ring-rose-200/80'
                  : 'bg-rose-950/40 text-rose-100 ring-rose-800/50'
                : pr.tone === 'warning'
                  ? surfaceLight
                    ? 'bg-amber-100 text-amber-950 ring-amber-200/70'
                    : 'bg-amber-950/35 text-amber-100 ring-amber-800/40'
                  : pr.tone === 'muted'
                    ? surfaceLight
                      ? 'bg-slate-100 text-slate-500 ring-slate-200/80'
                      : 'bg-slate-800/60 text-slate-400 ring-slate-700/50'
                    : surfaceLight
                      ? 'bg-slate-100 text-slate-800 ring-slate-200/80'
                      : 'bg-slate-800/50 text-slate-300 ring-slate-700/40'
            }`}
          >
            {pr.code} {pr.label}
          </span>
          {rk.text !== '—' && (
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ring-1 ${
                rk.tone === 'bad'
                  ? surfaceLight
                    ? 'bg-rose-100 text-rose-900 ring-rose-200/80'
                    : 'bg-rose-950/40 text-rose-100 ring-rose-800/45'
                  : rk.tone === 'warn'
                    ? surfaceLight
                      ? 'bg-amber-100 text-amber-950 ring-amber-200/70'
                      : 'bg-amber-950/35 text-amber-100 ring-amber-800/40'
                    : surfaceLight
                      ? 'bg-emerald-50 text-emerald-900 ring-emerald-200/70'
                      : 'bg-emerald-950/30 text-emerald-100 ring-emerald-800/35'
              }`}
            >
              {rk.text}
            </span>
          )}
          {canRegistrarseHoras ? (
            <button
              type="button"
              className={
                surfaceLight
                  ? 'rounded-md border border-emerald-300/80 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-900 transition hover:border-emerald-400 hover:bg-emerald-100/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500/40'
                  : 'rounded-md border border-emerald-700/45 bg-emerald-950/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-100 transition hover:border-emerald-500/55 hover:bg-emerald-900/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400/55'
              }
              onClick={(e) => {
                e.stopPropagation();
                setTimeModal(a.id);
                setDiaTrabajo(new Date().toISOString().slice(0, 10));
                setHorasManual(1);
              }}
            >
              Registrar horas…
            </button>
          ) : null}
          {crmCapabilities.collaboration.commentActivity(rol) &&
            onOpenCollaboration && (
              <button
                type="button"
                className={
                  surfaceLight
                    ? 'rounded-md border border-teal-300/80 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-900 transition hover:border-teal-400 hover:bg-teal-100/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500/45'
                    : 'rounded-md border border-teal-700/50 bg-teal-950/30 px-2 py-0.5 text-[10px] font-semibold text-teal-100 transition hover:border-teal-500/50 hover:bg-teal-900/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400/60'
                }
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCollaboration(a);
                }}
              >
                Colaborar
              </button>
            )}
          {canManageSubactivities ? (
            <button
              type="button"
              className={
                surfaceLight
                  ? 'rounded-md border border-blue-300/80 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-900 transition hover:border-blue-400 hover:bg-blue-100/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500/40'
                  : 'rounded-md border border-cyan-700/45 bg-cyan-950/20 px-2 py-0.5 text-[10px] font-semibold text-cyan-100 transition hover:border-cyan-500/50 hover:bg-cyan-900/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400/50'
              }
              onClick={(e) => {
                e.stopPropagation();
                if (compact) {
                  setAddSubCompactOpen((v) => !v);
                } else {
                  setSubsSectionOpen((v) => !v);
                }
              }}
            >
              {compact
                ? addSubCompactOpen
                  ? 'Cerrar subactividad'
                  : 'Añadir subactividad'
                : subsSectionOpen
                  ? 'Ocultar subactividades'
                  : 'Añadir subactividad'}
            </button>
          ) : null}
        </footer>

        {compact && canManageSubactivities && addSubCompactOpen ? (
          <div
            className={`space-y-2 border-t pt-2 ${
              surfaceLight ? 'border-slate-200' : 'border-slate-800/80'
            }`}
          >
            <SubactivityForm
              responsableOptions={responsableEquipoOptions}
              defaultResponsableId={a.idResponsable}
              isSubmitting={
                createSubactivityFromBase.isPending ||
                createSubactivityFallback.isPending
              }
              forceResponsableId={forceCreateSubResponsableId}
              surfaceLight={surfaceLight}
              onSubmit={async ({ titulo, idResponsable, prioridad }) => {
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
                    prioridad,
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
                    prioridad,
                  });
                }
                setAddSubCompactOpen(false);
              }}
            />
          </div>
        ) : null}

        {!compact && (
          <SubactivitySection
            parentActivity={a}
            subactivities={realSubs}
            canManage={canManageSubactivities}
            expanded={subsSectionOpen}
            onExpandedChange={setSubsSectionOpen}
            rol={rol}
            userId={userId}
            opcionesEstado={opcionesEstado}
            estadoCatalog={estadoCatalog}
            onEstadoCatalogCreate={onEstadoCatalogCreate}
            onEstadoCatalogUpdate={onEstadoCatalogUpdate}
            onEstadoCatalogDelete={onEstadoCatalogDelete}
            patchSubactivityFields={patchActivityFields}
            misSupervisoresLocal={misSupervisoresEquipo}
            patchDatesPending={patchActivityFields.isPending}
            responsableOptions={responsableEquipoOptions}
            isCreating={
              createSubactivityFromBase.isPending ||
              createSubactivityFallback.isPending
            }
            onOpenRegisterHours={
              canRegistrarseHoras
                ? (activityId) => {
                    setTimeModal(activityId);
                    setDiaTrabajo(new Date().toISOString().slice(0, 10));
                    setHorasManual(1);
                  }
                : undefined
            }
            onUpdateSubactivityDates={(payload) =>
              patchActivityFields.mutate({
                id: payload.id,
                body: {
                  ...(payload.inicioPlaneado !== undefined && {
                    inicioPlaneado: payload.inicioPlaneado,
                  }),
                  ...(payload.revisionDesde !== undefined && {
                    revisionDesde: payload.revisionDesde,
                  }),
                  ...(payload.revisionHasta !== undefined && {
                    revisionHasta: payload.revisionHasta,
                  }),
                },
              })
            }
            onCreate={async ({ titulo, idResponsable, prioridad }) => {
              if (!a.idProyecto) throw new Error('Esta actividad no esta vinculada a proyecto.');
              if (!a.idActividadBaseProyecto) {
                await createSubactivityFallback.mutateAsync({
                  parentActivityId: a.id,
                  idEmpresa: a.idEmpresa,
                  idProyecto: a.idProyecto,
                  titulo,
                  idResponsable,
                  prioridad,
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
                  prioridad,
                });
              }
            }}
            forceCreateSubResponsableId={forceCreateSubResponsableId}
            surfaceLight={surfaceLight}
          />
        )}
      </div>
    </motion.article>
  );
}
