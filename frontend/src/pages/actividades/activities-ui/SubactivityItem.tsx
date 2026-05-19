import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import {
  CreatableColorBadge,
  type ColorBadgeOption,
} from '../../../components/CreatableColorBadge';
import {
  formatDecimalHoursAsHM,
  parseHoursInputToDecimal,
} from '../../../lib/hoursFormat';
import type { UserRole } from '../../../lib/roles';
import type { Actividad, ActividadPersona, PublicUser } from '../../../lib/api';
import { ActEquipoColumn } from '../ActEquipoInline';
import {
  buildEstadoCodesForCombo,
  ESTADOS_SISTEMA_CODIGOS,
  mergeEstadoOptionsForRow,
} from '../ActividadesTableTree';
import { EditableTitle } from './EditableTitle';
import { ActCronogramaColumn } from '../ActCronogramaInline';
import { prioridadMeta, resolveActivityPrioridad } from '../activityPrioridad';
import { PrioridadSelect } from '../PrioridadSelect';

function parseH(n: string | number | undefined): number {
  if (n === undefined || n === null || n === '') return 0;
  const x = typeof n === 'string' ? parseFloat(n) : Number(n);
  return Number.isFinite(x) ? x : 0;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function SubactivityItem({
  activity,
  index,
  rol,
  userId,
  opcionesEstado,
  estadoCatalog,
  onEstadoCatalogCreate,
  onEstadoCatalogUpdate,
  onEstadoCatalogDelete,
  onPatchFields,
  patchFieldsPending,
  responsableOptions,
  misSupervisoresLocal,
  canEditFields = false,
  canEditDates = false,
  patchDatesPending = false,
  onUpdateDates,
  onOpenRegisterHours,
  surfaceLight = false,
}: {
  activity: Actividad;
  index: number;
  rol: UserRole | undefined;
  userId: string | undefined;
  opcionesEstado: (r: UserRole | undefined) => string[];
  estadoCatalog: ColorBadgeOption[];
  onEstadoCatalogCreate: (opt: ColorBadgeOption) => Promise<void>;
  onEstadoCatalogUpdate: (opt: ColorBadgeOption) => Promise<void>;
  onEstadoCatalogDelete: (codigo: string) => Promise<void>;
  onPatchFields: (payload: { id: string; body: Record<string, unknown> }) => void;
  patchFieldsPending?: boolean;
  responsableOptions: PublicUser[];
  misSupervisoresLocal: ActividadPersona[];
  canEditFields?: boolean;
  canEditDates?: boolean;
  patchDatesPending?: boolean;
  onUpdateDates?: (payload: {
    id: string;
    inicioPlaneado?: string;
    revisionDesde?: string | null;
    revisionHasta?: string | null;
  }) => void;
  onOpenRegisterHours?: (activityId: string) => void;
  surfaceLight?: boolean;
}) {
  const plan = parseH(activity.duracionEstimadaHoras);
  const reg = activity.horasRegistradas ?? 0;
  const [editingPlan, setEditingPlan] = useState(false);
  const [planDraft, setPlanDraft] = useState('');

  const estadoOptionsList = useMemo(() => {
    const sistema = opcionesEstado(rol);
    return buildEstadoCodesForCombo(rol, sistema, activity.estado, estadoCatalog);
  }, [rol, activity.estado, estadoCatalog, opcionesEstado]);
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
  const canRegisterHours = Boolean(onOpenRegisterHours);
  const prioridadValue = resolveActivityPrioridad(activity.prioridad);

  const commitPlan = () => {
    const parsed = parseHoursInputToDecimal(planDraft);
    if (parsed === null || parsed < 0) {
      setEditingPlan(false);
      return;
    }
    if (round2(parsed) !== round2(plan)) {
      onPatchFields({
        id: activity.id,
        body: { duracionEstimadaHoras: parsed },
      });
    }
    setEditingPlan(false);
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 6, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: Math.min(index * 0.03, 0.2), duration: 0.2 }}
      className={
        surfaceLight
          ? 'rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm ring-1 ring-slate-200/80'
          : 'rounded-xl border border-slate-800/80 bg-slate-950/50 px-3 py-2.5'
      }
    >
      <div className="min-w-0 space-y-1.5">
        <EditableTitle
          className="w-full min-w-0"
          instanceId={activity.id}
          value={activity.titulo}
          editable={canEditFields}
          allowWrap
          disabled={!!patchFieldsPending}
          onCommit={(next) => {
            if (next !== activity.titulo) {
              onPatchFields({
                id: activity.id,
                body: { titulo: next },
              });
            }
          }}
        />
        <div className="flex flex-wrap items-center gap-2">
          {canEditFields ? (
            <CreatableColorBadge
              value={activity.estado}
              options={rowEstadoOptions}
              onChange={(estado) =>
                onPatchFields({
                  id: activity.id,
                  body: { estado },
                })
              }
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
              footerHint="Catálogo compartido por el equipo."
              disabled={patchFieldsPending}
            />
          ) : (
            <span
              className={
                surfaceLight
                  ? 'inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700 ring-1 ring-slate-200'
                  : 'inline-flex rounded-full bg-slate-800/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-200 ring-1 ring-slate-700/50'
              }
            >
              {activity.estado.replace(/_/g, ' ')}
            </span>
          )}
          {canEditFields ? (
            <PrioridadSelect
              value={prioridadValue}
              onChange={(next) => {
                if (next !== resolveActivityPrioridad(activity.prioridad)) {
                  onPatchFields({
                    id: activity.id,
                    body: { prioridad: next },
                  });
                }
              }}
              disabled={patchFieldsPending}
              surfaceLight={surfaceLight}
              className="h-7 min-w-[5.5rem] px-1.5 text-[10px]"
            />
          ) : (
            <span
              className={`inline-flex h-7 items-center rounded-lg px-2 text-[10px] font-semibold ring-1 ${prioridadMeta(activity.prioridad, { surfaceLight }).className}`}
            >
              {prioridadMeta(activity.prioridad, { surfaceLight }).label}
            </span>
          )}
        </div>
      </div>
      <div
        className={
          surfaceLight
            ? 'mt-2 rounded-xl border border-slate-200 bg-slate-50/90 p-2 text-[12px] [&_.act-equipo-badge-name]:text-slate-600'
            : 'mt-2 rounded-xl border border-slate-800/70 bg-slate-950/40 p-2 text-[12px] [&_.act-equipo-badge-name]:text-slate-300'
        }
      >
        <ActEquipoColumn
          a={activity}
          rol={rol}
          userId={userId}
          patchEquipo={{
            mutate: ({ id, ...body }) => {
              onPatchFields({ id, body });
            },
            isPending: !!patchFieldsPending,
          }}
          responsableOptions={responsableOptions}
          misSupervisoresLocal={misSupervisoresLocal}
        />
      </div>
      <div
        className={`mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] ${
          surfaceLight ? 'text-slate-600' : 'text-slate-300'
        }`}
      >
        <span
          className={
            surfaceLight
              ? 'inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 ring-1 ring-slate-200'
              : 'inline-flex items-center gap-1 rounded-md bg-slate-900/90 px-1.5 py-0.5 text-[10px] font-medium text-slate-300 ring-1 ring-slate-700/60'
          }
        >
          <span>{`Horas ${formatDecimalHoursAsHM(reg)}h /`}</span>
          {editingPlan ? (
            <input
              type="text"
              value={planDraft}
              placeholder="0:00"
              disabled={!canEditFields || patchFieldsPending}
              onChange={(e) => setPlanDraft(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              onBlur={commitPlan}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitPlan();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setEditingPlan(false);
                }
              }}
              className={
                surfaceLight
                  ? 'w-[3.8rem] rounded border border-cyan-400/50 bg-white px-1 py-0.5 text-[10px] text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/35'
                  : 'w-[3.8rem] rounded border border-cyan-500/35 bg-slate-950/85 px-1 py-0.5 text-[10px] text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/40'
              }
              aria-label="Horas planeadas"
            />
          ) : (
            <button
              type="button"
              disabled={!canEditFields || patchFieldsPending}
              onClick={(e) => {
                e.stopPropagation();
                if (!canEditFields || patchFieldsPending) return;
                setPlanDraft(formatDecimalHoursAsHM(plan));
                setEditingPlan(true);
              }}
              className={
                canEditFields
                  ? surfaceLight
                    ? 'hover:text-cyan-700'
                    : 'hover:text-cyan-100'
                  : ''
              }
              title={canEditFields ? 'Editar horas planeadas (H:MM)' : undefined}
            >
              {formatDecimalHoursAsHM(plan)}h
            </button>
          )}
          <span className="text-slate-500">plan</span>
        </span>
        {canRegisterHours && onOpenRegisterHours && (
          <button
            type="button"
            className={
              surfaceLight
                ? 'rounded-md border border-emerald-300/80 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 transition hover:border-emerald-400 hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500/50'
                : 'rounded-md border border-emerald-700/45 bg-emerald-950/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-100 transition hover:border-emerald-500/55 hover:bg-emerald-900/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400/55'
            }
            onClick={(e) => {
              e.stopPropagation();
              onOpenRegisterHours(activity.id);
            }}
          >
            Registrar horas…
          </button>
        )}
      </div>
      <div
        className={
          surfaceLight
            ? 'mt-2 rounded-xl border border-slate-200 bg-slate-50/90 p-2.5'
            : 'mt-2 rounded-xl border border-slate-800/70 bg-slate-950/40 p-2.5'
        }
      >
        <ActCronogramaColumn
          a={activity}
          canEdit={canEditDates && Boolean(onUpdateDates)}
          patchDates={{
            mutate: (p) => {
              onUpdateDates?.({
                id: p.id,
                ...(p.inicioPlaneado !== undefined && {
                  inicioPlaneado: p.inicioPlaneado,
                }),
                ...(p.revisionDesde !== undefined && {
                  revisionDesde: p.revisionDesde,
                }),
                ...(p.revisionHasta !== undefined && {
                  revisionHasta: p.revisionHasta,
                }),
              });
            },
            isPending: patchDatesPending,
          }}
        />
      </div>
    </motion.article>
  );
}
