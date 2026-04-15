import { motion } from 'motion/react';
import { formatDecimalHoursAsHM } from '../../../lib/hoursFormat';
import type { SubactivityMock } from './subactivityMock';
import { ProgressBar } from './ProgressBar';
import { StatusBadge } from './StatusBadge';
import { isPastDueDate } from '../activitiesDashboardSelectors';

function fmtShort(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

function dateSignal(iso: string, done: boolean): 'ok' | 'warn' | 'bad' {
  if (done) return 'ok';
  if (isPastDueDate(iso)) return 'bad';
  const t = new Date(`${iso}T12:00:00`).getTime();
  const lim = new Date();
  lim.setHours(0, 0, 0, 0);
  lim.setDate(lim.getDate() + 7);
  if (t <= lim.getTime()) return 'warn';
  return 'ok';
}

export function SubactivityRow({
  s,
  index,
}: {
  s: SubactivityMock;
  index: number;
}) {
  const done = s.estado === 'COMPLETADA';
  const sig = dateSignal(s.vencimientoIso, done);
  const dot =
    sig === 'bad'
      ? 'bg-rose-400 shadow-[0_0_0_3px_rgba(244,63,94,0.25)]'
      : sig === 'warn'
        ? 'bg-amber-400 shadow-[0_0_0_3px_rgba(251,191,36,0.2)]'
        : 'bg-emerald-400/80';

  return (
    <motion.tr
      layout
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03, duration: 0.2 }}
      className="border-t border-slate-800/80 bg-slate-950/40 text-[12px] text-slate-300"
    >
      <td className="py-2 pl-10 pr-2">
        <span className="font-medium text-slate-100">{s.titulo}</span>
      </td>
      <td className="py-2 pr-2 text-slate-400">{s.responsableLabel}</td>
      <td className="py-2 pr-2">
        <StatusBadge estado={s.estado} />
      </td>
      <td className="py-2 pr-2">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className={`inline-block size-1.5 shrink-0 rounded-full ${dot}`} />
          {fmtShort(s.vencimientoIso)}
        </span>
      </td>
      <td className="py-2 pr-2">
        <div className="flex flex-col gap-0.5">
          <ProgressBar value={s.avancePct} ariaLabel="Avance subactividad" />
          <span className="text-[10px] text-slate-500">{s.avancePct}%</span>
        </div>
      </td>
      <td className="py-2 pr-3 text-right tabular-nums text-slate-400">
        {formatDecimalHoursAsHM(s.horasReg)}h /{' '}
        {formatDecimalHoursAsHM(s.horasPlan)}h
      </td>
    </motion.tr>
  );
}
