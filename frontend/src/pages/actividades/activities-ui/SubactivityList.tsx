import { AnimatePresence } from 'motion/react';
import type { SubactivityMock, SubactivityRollup } from './subactivityMock';
import { SubactivityRow } from './SubactivityRow';

export function SubactivityList({
  items,
  rollup,
  dense,
}: {
  items: SubactivityMock[];
  rollup: SubactivityRollup;
  dense?: boolean;
}) {
  if (!items.length) return null;

  return (
    <div
      className={
        dense
          ? 'overflow-hidden rounded-lg border border-slate-800/90 bg-slate-950/50'
          : ''
      }
    >
      <table className="w-full border-collapse text-left">
        {!dense && (
          <thead>
            <tr className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="pb-1 pl-10 pr-2 font-medium">Subactividad</th>
              <th className="pb-1 pr-2 font-medium">Responsable</th>
              <th className="pb-1 pr-2 font-medium">Estado</th>
              <th className="pb-1 pr-2 font-medium">Vence</th>
              <th className="pb-1 pr-2 font-medium">Avance</th>
              <th className="pb-1 pr-3 text-right font-medium">Horas</th>
            </tr>
          </thead>
        )}
        <tbody>
          <AnimatePresence initial={false}>
            {items.map((s, i) => (
              <SubactivityRow key={s.id} s={s} index={i} />
            ))}
          </AnimatePresence>
        </tbody>
      </table>
      <p className="border-t border-slate-800/80 px-3 py-1.5 text-[10px] text-slate-500">
        Vista previa: {rollup.total} subactividades · {rollup.completadas} completadas ·{' '}
        {rollup.pendientes} pendientes · {rollup.atrasadas} atrasadas
      </p>
    </div>
  );
}

export function SubactivitySummaryChips({ rollup }: { rollup: SubactivityRollup }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="rounded-md bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-300 ring-1 ring-slate-700/80">
        {rollup.total} sub
      </span>
      <span className="rounded-md bg-emerald-950/50 px-1.5 py-0.5 text-[10px] text-emerald-200/90 ring-1 ring-emerald-800/40">
        {rollup.completadas} ok
      </span>
      <span className="rounded-md bg-slate-800/60 px-1.5 py-0.5 text-[10px] text-slate-400 ring-1 ring-slate-700/60">
        {rollup.pendientes} pend.
      </span>
      {rollup.atrasadas > 0 && (
        <span className="rounded-md bg-rose-950/40 px-1.5 py-0.5 text-[10px] text-rose-200 ring-1 ring-rose-800/50">
          {rollup.atrasadas} atras.
        </span>
      )}
    </div>
  );
}
