import { motion } from 'motion/react';
import { formatCurrencyAmount } from '../../../lib/currency';
import { canSeeCosts, type UserRole } from '../../../lib/roles';
import {
  formatKpiHoursPair,
  type DashboardKpiRowModel,
} from '../activitiesDashboardSelectors';

export function ActivitiesKPIs({
  kpis,
  rol,
  liveTransport,
  surfaceLight = false,
}: {
  kpis: DashboardKpiRowModel;
  rol: UserRole | undefined;
  liveTransport?: 'ws' | 'http';
  surfaceLight?: boolean;
}) {
  const canEcon = canSeeCosts(rol);
  const liveHint =
    liveTransport === 'ws'
      ? 'Tiempo real (WS)'
      : 'Sincronizado por API';

  const items = [
    { key: 'total', label: 'Total actividades', value: String(kpis.total) },
    { key: 'pend', label: 'Pendientes', value: String(kpis.pendientes) },
    {
      key: 'atr',
      label: 'Atrasadas',
      value: String(kpis.atrasadas),
      warn: kpis.atrasadas > 0,
    },
    {
      key: 'hrs',
      label: 'Horas reg. / plan',
      value: formatKpiHoursPair(kpis.hReg, kpis.hPlan),
      mono: true,
    },
    {
      key: 'last',
      label: canEcon ? 'Disp. estimada' : 'Activas',
      value: canEcon
        ? formatCurrencyAmount(String(Math.max(0, kpis.dispApprox)), 'MXN')
        : String(kpis.activasCount),
    },
  ];

  return (
    <motion.section
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className={
        surfaceLight
          ? 'mb-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.06),0_12px_32px_rgba(15,23,42,0.06)]'
          : 'mb-6 rounded-3xl border border-slate-800/70 bg-gradient-to-br from-[#08132a]/95 via-[#090f22]/95 to-[#050a1a]/95 p-5 shadow-[0_20px_54px_rgba(2,6,23,0.48)] ring-1 ring-slate-800/50'
      }
      aria-labelledby="act-exec-kpi-heading"
    >
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2
            id="act-exec-kpi-heading"
            className={
              surfaceLight
                ? 'text-base font-semibold tracking-tight text-slate-900'
                : 'text-base font-semibold tracking-tight text-slate-50'
            }
          >
            Indicadores ejecutivos
          </h2>
          <p
            className={
              surfaceLight ? 'text-[11px] text-slate-600' : 'text-[11px] text-slate-400'
            }
          >
            Mismo subconjunto mostrado en la tabla (página actual + filtros) ·{' '}
            {liveHint}
          </p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {items.map((it, i) => (
          <motion.div
            key={it.key}
            layout
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04, duration: 0.22 }}
            className={`rounded-2xl border px-3 py-3 ${
              surfaceLight
                ? 'shadow-[0_4px_14px_rgba(15,23,42,0.06)]'
                : 'shadow-[0_10px_22px_rgba(2,6,23,0.38)]'
            } ${
              it.warn
                ? surfaceLight
                  ? 'border-[#EF4444]/35 bg-red-50 ring-1 ring-red-100'
                  : 'border-rose-500/30 bg-rose-950/20 ring-1 ring-rose-500/20'
                : surfaceLight
                  ? 'border-slate-200 bg-white ring-1 ring-slate-100/80'
                  : 'border-slate-800/80 bg-slate-950/50 ring-1 ring-slate-800/45'
            }`}
          >
            <div
              className={
                surfaceLight
                  ? 'text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500'
                  : 'text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500'
              }
            >
              {it.label}
            </div>
            <motion.div
              key={it.value}
              className={`mt-1 text-lg font-bold tracking-tight ${surfaceLight ? 'text-slate-900' : 'text-slate-50'} ${it.mono ? 'font-mono text-base' : ''}`}
              initial={{ opacity: 0.5 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.18 }}
            >
              {it.value}
            </motion.div>
            <div
              className={
                surfaceLight
                  ? 'mt-1 h-px w-full bg-gradient-to-r from-transparent via-slate-200 to-transparent'
                  : 'mt-1 h-px w-full bg-gradient-to-r from-transparent via-slate-700/60 to-transparent'
              }
            />
          </motion.div>
        ))}
      </div>
    </motion.section>
  );
}
