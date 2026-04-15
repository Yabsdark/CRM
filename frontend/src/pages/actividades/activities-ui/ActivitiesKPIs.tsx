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
}: {
  kpis: DashboardKpiRowModel;
  rol: UserRole | undefined;
  liveTransport?: 'ws' | 'http';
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
    <section
      className="mb-6 rounded-2xl border border-slate-800/70 bg-gradient-to-br from-slate-950/90 via-slate-900/80 to-slate-950/95 p-4 shadow-[0_16px_48px_rgba(0,0,0,0.35)] ring-1 ring-slate-800/50"
      aria-labelledby="act-exec-kpi-heading"
    >
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2
            id="act-exec-kpi-heading"
            className="text-sm font-semibold tracking-tight text-slate-100"
          >
            Indicadores ejecutivos
          </h2>
          <p className="text-[11px] text-slate-500">
            Corte operativo · {liveHint}
          </p>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {items.map((it, i) => (
          <motion.div
            key={it.key}
            layout
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04, duration: 0.22 }}
            className={`rounded-xl border px-3 py-2.5 ${
              it.warn
                ? 'border-rose-500/25 bg-rose-950/20'
                : 'border-slate-800/80 bg-slate-950/50'
            }`}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {it.label}
            </div>
            <motion.div
              key={it.value}
              className={`mt-1 text-lg font-bold tracking-tight text-slate-50 ${it.mono ? 'font-mono text-base' : ''}`}
              initial={{ opacity: 0.5 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.18 }}
            >
              {it.value}
            </motion.div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
