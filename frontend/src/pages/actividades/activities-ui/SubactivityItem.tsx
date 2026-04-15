import { motion } from 'motion/react';
import type { Actividad } from '../../../lib/api';
import { formatDecimalHoursAsHM } from '../../../lib/hoursFormat';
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

function statusClass(estado: string): string {
  if (estado === 'COMPLETADA') {
    return 'bg-emerald-900/35 text-emerald-200 ring-emerald-700/45';
  }
  if (estado === 'EN_PROGRESO') {
    return 'bg-sky-900/35 text-sky-200 ring-sky-700/45';
  }
  if (estado === 'DADA_BAJA') {
    return 'bg-slate-800/60 text-slate-300 ring-slate-700/50';
  }
  if (estado === 'LISTO_REVISAR_A' || estado === 'LISTO_REVISAR_B') {
    return 'bg-amber-900/35 text-amber-100 ring-amber-700/40';
  }
  return 'bg-slate-800/80 text-slate-200 ring-slate-700/50';
}

function hoursLabel(activity: Actividad): string {
  const horas = activity.horasRegistradas ?? 0;
  return `${formatDecimalHoursAsHM(horas)}h`;
}

export function SubactivityItem({
  activity,
  index,
  canEditDates = false,
  patchDatesPending = false,
  onUpdateDates,
}: {
  activity: Actividad;
  index: number;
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
        <h4 className="min-w-0 flex-1 truncate text-[12px] font-semibold text-slate-100">
          {activity.titulo}
        </h4>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ${statusClass(activity.estado)}`}
        >
          {activity.estado.replace(/_/g, ' ')}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex size-5 items-center justify-center rounded-full bg-teal-900/35 text-[9px] font-semibold text-teal-100 ring-1 ring-teal-700/40">
            {resInitials}
          </span>
          <span className="text-slate-400">Responsable:</span>
          <span className="max-w-[180px] truncate text-slate-200">{responsableName}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex size-5 items-center justify-center rounded-full bg-violet-900/35 text-[9px] font-semibold text-violet-100 ring-1 ring-violet-700/40">
            {supInitials}
          </span>
          <span className="text-slate-400">Supervisor:</span>
          <span className="max-w-[180px] truncate text-slate-200">{supervisorName}</span>
        </span>
        <span className="rounded-md bg-slate-900/90 px-1.5 py-0.5 text-[10px] font-medium text-slate-300 ring-1 ring-slate-700/60">
          {hoursLabel(activity)}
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
