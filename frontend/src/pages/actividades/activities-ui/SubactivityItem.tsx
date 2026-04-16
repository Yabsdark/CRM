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
import {
  buildEstadoCodesForCombo,
  ESTADOS_SISTEMA_CODIGOS,
  mergeEstadoOptionsForRow,
} from '../ActividadesTableTree';
import { ActCronogramaColumn } from '../ActCronogramaInline';

function fullName(
  person:
    | { nombre?: string | null; apellido?: string | null }
    | null
    | undefined,
): string {
  const raw = `${person?.nombre ?? ''} ${person?.apellido ?? ''}`.trim();
  return raw || 'Sin asignar';
}

function initials(name: string): string {
  const chunks = name.split(/\s+/).filter(Boolean);
  if (!chunks.length) return '?';
  return chunks
    .slice(0, 2)
    .map((c) => c[0]?.toUpperCase() ?? '')
    .join('');
}

function parseH(n: string | number | undefined): number {
  if (n === undefined || n === null || n === '') return 0;
  const x = typeof n === 'string' ? parseFloat(n) : Number(n);
  return Number.isFinite(x) ? x : 0;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function personaId(p: ActividadPersona | null | undefined): string | null {
  return p?.id ?? null;
}

export function SubactivityItem({
  activity,
  index,
  rol,
  opcionesEstado,
  estadoCatalog,
  onEstadoCatalogCreate,
  onEstadoCatalogUpdate,
  onEstadoCatalogDelete,
  onPatchFields,
  patchFieldsPending,
  responsableOptions,
  supervisorOptions,
  canEditFields = false,
  canEditDates = false,
  patchDatesPending = false,
  onUpdateDates,
}: {
  activity: Actividad;
  index: number;
  rol: UserRole | undefined;
  opcionesEstado: (r: UserRole | undefined) => string[];
  estadoCatalog: ColorBadgeOption[];
  onEstadoCatalogCreate: (opt: ColorBadgeOption) => Promise<void>;
  onEstadoCatalogUpdate: (opt: ColorBadgeOption) => Promise<void>;
  onEstadoCatalogDelete: (codigo: string) => Promise<void>;
  onPatchFields: (payload: { id: string; body: Record<string, unknown> }) => void;
  patchFieldsPending?: boolean;
  responsableOptions: PublicUser[];
  supervisorOptions: ActividadPersona[];
  canEditFields?: boolean;
  canEditDates?: boolean;
  patchDatesPending?: boolean;
  onUpdateDates?: (payload: {
    id: string;
    inicioPlaneado?: string;
    revisionDesde?: string | null;
    revisionHasta?: string | null;
  }) => void;
}) {
  const responsableName = fullName(activity.responsable);
  const supervisorName = fullName(
    activity.supervisorVista ?? activity.supervisorAsignador,
  );
  const canEditResponsable =
    rol === 'SUPERVISOR' || rol === 'DIRECCION' || rol === 'SUPERADMIN';
  const canEditSupervisor = canEditFields;
  const plan = parseH(activity.duracionEstimadaHoras);
  const reg = activity.horasRegistradas ?? 0;
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(activity.titulo);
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

  const commitTitle = () => {
    const next = titleDraft.trim();
    if (!next) {
      setEditingTitle(false);
      setTitleDraft(activity.titulo);
      return;
    }
    if (next !== activity.titulo) {
      onPatchFields({
        id: activity.id,
        body: { titulo: next },
      });
    }
    setEditingTitle(false);
  };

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

  const resInitials = initials(responsableName);
  const supInitials = initials(supervisorName);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 6, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: Math.min(index * 0.03, 0.2), duration: 0.2 }}
      className="rounded-xl border border-slate-800/80 bg-slate-950/50 px-3 py-2.5"
    >
      <div className="flex items-start justify-between gap-3">
        {editingTitle ? (
          <input
            type="text"
            value={titleDraft}
            disabled={!canEditFields || patchFieldsPending}
            onChange={(e) => setTitleDraft(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitTitle();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setTitleDraft(activity.titulo);
                setEditingTitle(false);
              }
            }}
            className="min-w-0 flex-1 rounded-md border border-cyan-500/35 bg-slate-900/85 px-2 py-1 text-[12px] font-semibold text-slate-100 outline-none ring-cyan-400/30 focus-visible:ring-2"
            aria-label="Nombre de subactividad"
          />
        ) : (
          <button
            type="button"
            disabled={!canEditFields || patchFieldsPending}
            onClick={(e) => {
              e.stopPropagation();
              if (!canEditFields || patchFieldsPending) return;
              setTitleDraft(activity.titulo);
              setEditingTitle(true);
            }}
            className={`min-w-0 flex-1 truncate text-left text-[12px] font-semibold ${
              canEditFields ? 'text-slate-100 hover:text-cyan-100' : 'text-slate-100'
            }`}
            title={canEditFields ? 'Editar nombre de subactividad' : undefined}
          >
            {activity.titulo}
          </button>
        )}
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
          <span className="shrink-0 rounded-full bg-slate-800/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-200 ring-1 ring-slate-700/50">
            {activity.estado.replace(/_/g, ' ')}
          </span>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex size-5 items-center justify-center rounded-full bg-teal-900/35 text-[9px] font-semibold text-teal-100 ring-1 ring-teal-700/40">
            {resInitials}
          </span>
          <span className="text-slate-400">Responsable:</span>
          {canEditResponsable ? (
            <select
              value={activity.idResponsable}
              disabled={patchFieldsPending}
              onChange={(e) => {
                const idResponsable = e.target.value;
                onPatchFields({
                  id: activity.id,
                  body: { idResponsable, responsablesIds: [idResponsable] },
                });
              }}
              className="max-w-[180px] rounded-md border border-slate-700/70 bg-slate-900/85 px-1.5 py-0.5 text-[11px] text-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/40"
              title="Cambiar responsable"
            >
              {responsableOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {`${u.nombre} ${u.apellido}`.trim()}
                </option>
              ))}
            </select>
          ) : (
            <span className="max-w-[180px] truncate text-slate-200">{responsableName}</span>
          )}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex size-5 items-center justify-center rounded-full bg-violet-900/35 text-[9px] font-semibold text-violet-100 ring-1 ring-violet-700/40">
            {supInitials}
          </span>
          <span className="text-slate-400">Supervisor:</span>
          {canEditSupervisor ? (
            <select
              value={
                activity.idSupervisorAsignador ??
                personaId(activity.supervisorVista) ??
                personaId(activity.supervisorAsignador) ??
                ''
              }
              disabled={patchFieldsPending}
              onChange={(e) => {
                const v = e.target.value;
                onPatchFields({
                  id: activity.id,
                  body: { idSupervisorAsignador: v || null },
                });
              }}
              className="max-w-[180px] rounded-md border border-slate-700/70 bg-slate-900/85 px-1.5 py-0.5 text-[11px] text-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/40"
              title="Cambiar supervisor"
            >
              <option value="">Sin supervisor</option>
              {supervisorOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {`${u.nombre} ${u.apellido}`.trim()}
                </option>
              ))}
            </select>
          ) : (
            <span className="max-w-[180px] truncate text-slate-200">{supervisorName}</span>
          )}
        </span>
        <span className="inline-flex items-center gap-1 rounded-md bg-slate-900/90 px-1.5 py-0.5 text-[10px] font-medium text-slate-300 ring-1 ring-slate-700/60">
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
              className="w-[3.8rem] rounded border border-cyan-500/35 bg-slate-950/85 px-1 py-0.5 text-[10px] text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/40"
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
              className={`${canEditFields ? 'hover:text-cyan-100' : ''}`}
              title={canEditFields ? 'Editar horas planeadas (H:MM)' : undefined}
            >
              {formatDecimalHoursAsHM(plan)}h
            </button>
          )}
          <span className="text-slate-500">plan</span>
        </span>
      </div>
      <div className="mt-2 rounded-xl border border-slate-800/70 bg-slate-950/40 p-2.5">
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
