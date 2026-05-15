import { motion } from 'motion/react';
import type { Actividad } from '../../../lib/api';
import { formatDecimalHoursAsHM } from '../../../lib/hoursFormat';
import type { FlowProjectSection } from '../activitiesFlowChartModel';

const NODE_ACCENT: Record<string, string> = {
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

function fmtDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

function activityDeadlineIso(a: Actividad): string | null {
  return a.revisionHasta ?? a.revisionDesde ?? null;
}

function estadoLabel(estado: string): string {
  return estado.replace(/_/g, ' ');
}

/** Tarjeta compacta: actividad o subactividad en el diagrama. */
function FlowActivityCard({
  activity: a,
  variant,
}: {
  activity: Actividad;
  variant: 'activity' | 'sub';
}) {
  const accent = NODE_ACCENT[a.estado] ?? '#64748b';
  const due = activityDeadlineIso(a);
  const plan = parseH(a.duracionEstimadaHoras);
  const reg = a.horasRegistradas ?? 0;
  const isSub = variant === 'sub';

  return (
    <div
      className={`relative overflow-hidden rounded-xl border bg-slate-950/55 ring-1 transition ${
        isSub
          ? 'min-w-[200px] max-w-[260px] border-emerald-800/45 ring-emerald-900/35'
          : 'min-w-[220px] max-w-[300px] border-slate-800/75 ring-slate-800/50'
      }`}
      style={{
        ['--flow-accent' as string]: accent,
      }}
    >
      <div
        className="absolute inset-x-0 top-0 h-0.5 bg-[var(--flow-accent)] opacity-90"
        aria-hidden
      />
      <div className="p-2.5 pt-3">
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 flex-1 text-[12px] font-semibold leading-snug text-slate-100">
            {a.titulo}
          </p>
          <span
            className="shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-100 ring-1 ring-white/15"
            style={{ backgroundColor: `${accent}33` }}
          >
            {estadoLabel(a.estado)}
          </span>
        </div>
        <dl className="mt-2 grid grid-cols-3 gap-x-1 gap-y-0.5 text-[10px]">
          <div>
            <dt className="font-semibold uppercase tracking-wide text-slate-500">
              Inicio
            </dt>
            <dd className="tabular-nums text-slate-200">
              {fmtDateShort(a.inicioPlaneado)}
            </dd>
          </div>
          <div>
            <dt className="font-semibold uppercase tracking-wide text-slate-500">
              Rev.
            </dt>
            <dd className="tabular-nums text-slate-200">
              {fmtDateShort(a.revisionDesde ?? a.revisionHasta)}
            </dd>
          </div>
          <div>
            <dt className="font-semibold uppercase tracking-wide text-slate-500">
              Vence
            </dt>
            <dd className="tabular-nums text-slate-200">
              {fmtDateShort(due)}
            </dd>
          </div>
        </dl>
        <p className="mt-1.5 text-[10px] tabular-nums text-slate-400">
          <span className="text-slate-500">Horas </span>
          <span className="font-medium text-slate-200">
            {formatDecimalHoursAsHM(reg)}h / {formatDecimalHoursAsHM(plan)}h
          </span>
          <span className="text-slate-500"> plan</span>
        </p>
      </div>
    </div>
  );
}

/** Nodo raíz del flujo: proyecto. */
function FlowProjectNode({
  nombre,
  empresaLabel,
}: {
  nombre: string;
  empresaLabel?: string;
}) {
  return (
    <div className="flex shrink-0 flex-col justify-center">
      <div className="w-[200px] rounded-xl border border-cyan-500/35 bg-gradient-to-br from-cyan-950/80 via-slate-950/90 to-[#060d1e]/95 p-3 shadow-[0_12px_36px_rgba(8,145,178,0.12)] ring-1 ring-cyan-500/25 sm:w-[220px]">
        <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-cyan-200/80">
          Proyecto
        </p>
        <p className="mt-1.5 text-[13px] font-bold leading-snug text-slate-50">
          {nombre}
        </p>
        {empresaLabel ? (
          <p className="mt-1 line-clamp-2 text-[10px] text-slate-400">
            {empresaLabel}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Conector horizontal tipo diagrama (línea ortogonal simple). */
function FlowHorizontalEdge() {
  return (
    <div
      className="hidden shrink-0 flex-col justify-center sm:flex"
      aria-hidden
    >
      <div className="h-px w-8 bg-gradient-to-r from-cyan-500/45 to-cyan-500/20 sm:w-12" />
    </div>
  );
}

function FlowBranchRow({ branch }: { branch: FlowProjectSection['roots'][0] }) {
  const { activity, children } = branch;
  const hasChildren = children.length > 0;

  return (
    <div className="flex flex-wrap items-stretch gap-3 sm:gap-4">
      <FlowActivityCard activity={activity} variant="activity" />
      {hasChildren ? (
        <div className="flex min-w-0 items-stretch gap-2 sm:gap-3">
          <div
            className="hidden w-px shrink-0 bg-gradient-to-b from-cyan-500/35 via-cyan-500/15 to-emerald-500/25 sm:block"
            aria-hidden
          />
          <div className="flex flex-col gap-2 border-l border-cyan-500/20 pl-3 sm:border-l-0 sm:pl-0">
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-500 sm:mb-0.5">
              Subactividades
            </p>
            <div className="flex flex-col gap-2">
              {children.map((sub) => (
                <FlowActivityCard key={sub.id} activity={sub} variant="sub" />
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ActivitiesFlowView({
  sections,
  surfaceLight = false,
}: {
  sections: FlowProjectSection[];
  surfaceLight?: boolean;
}) {
  if (sections.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className={
          surfaceLight
            ? 'rounded-2xl border border-dashed border-slate-300/90 bg-slate-50/90 px-6 py-12 text-center ring-1 ring-slate-200/70'
            : 'rounded-2xl border border-dashed border-slate-700/70 bg-slate-950/40 px-6 py-12 text-center ring-1 ring-slate-800/45'
        }
      >
        <p
          className={
            surfaceLight
              ? 'text-[14px] font-medium text-slate-800'
              : 'text-[14px] font-medium text-slate-200'
          }
        >
          Sin datos para el diagrama
        </p>
        <p
          className={
            surfaceLight
              ? 'mx-auto mt-2 max-w-md text-[12px] text-slate-600'
              : 'mx-auto mt-2 max-w-md text-[12px] text-slate-500'
          }
        >
          Ajusta los filtros o registra actividades con proyecto. El diagrama
          muestra proyecto → actividades → subactividades según el mismo criterio
          que el tablero y la tabla.
        </p>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="act-flow-view space-y-8"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
    >
      <div
        className={
          surfaceLight
            ? 'rounded-2xl border border-slate-200/90 bg-white/90 px-3 py-2.5 ring-1 ring-slate-200/70'
            : 'rounded-2xl border border-slate-800/70 bg-slate-950/35 px-3 py-2.5 ring-1 ring-slate-800/45'
        }
      >
        <p
          className={
            surfaceLight ? 'text-[11px] text-slate-600' : 'text-[11px] text-slate-400'
          }
        >
          <span
            className={
              surfaceLight
                ? 'font-semibold text-slate-800'
                : 'font-semibold text-slate-300'
            }
          >Diagrama de flujo</span>
          {' · '}
          Cada bloque resume fechas y horas como en las tarjetas de actividad. Las
          ramas conectan proyecto, actividades principales y subactividades.
        </p>
      </div>

      {sections.map((section, sIdx) => (
        <motion.section
          key={section.projectId}
          layout
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: Math.min(sIdx * 0.04, 0.2), duration: 0.22 }}
          className={
            surfaceLight
              ? 'overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-br from-white via-slate-50 to-slate-100/90 p-4 shadow-[0_14px_42px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/70'
              : 'overflow-hidden rounded-3xl border border-slate-800/70 bg-gradient-to-br from-[#071127]/95 via-[#0a142d]/92 to-[#060d20]/95 p-4 shadow-[0_14px_42px_rgba(2,6,23,0.55)] ring-1 ring-slate-800/50'
          }
          aria-label={`Proyecto ${section.nombre}`}
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <FlowProjectNode
              nombre={section.nombre}
              empresaLabel={section.empresaLabel}
            />
            <FlowHorizontalEdge />
            <div className="min-w-0 flex-1 space-y-4 overflow-x-auto pb-1">
              {section.roots.map((branch) => (
                <FlowBranchRow key={branch.activity.id} branch={branch} />
              ))}
            </div>
          </div>
        </motion.section>
      ))}
    </motion.div>
  );
}
