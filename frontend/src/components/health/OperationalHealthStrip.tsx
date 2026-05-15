import { motion } from 'motion/react';
import { useMemo } from 'react';
import type { Actividad } from '../../lib/api';
import { formatCurrencyAmount } from '../../lib/currency';
import {
  computeActividadesKpis,
  getStatusDistribution,
} from '../../pages/actividades/activitiesDashboardSelectors';

/** Salud operativa vs económica (costo de referencia alineado a tabla / presupuesto proyecto). */
export function OperationalHealthStrip({
  activities,
  canEcon,
}: {
  activities: Actividad[];
  canEcon: boolean;
}) {
  const k = useMemo(
    () =>
      computeActividadesKpis(activities, canEcon, {
        projectLookupActs: activities,
      }),
    [activities, canEcon],
  );
  const dist = useMemo(() => getStatusDistribution(activities), [activities]);
  const topEstado = dist[0];

  const sem =
    k.atrasadas > 0 ? 'bad' : k.pendientes > k.total * 0.6 ? 'warn' : 'ok';

  return (
    <motion.div
      className="crm-health-strip"
      layout
      initial={false}
      transition={{ duration: 0.22 }}
    >
      <div className={`crm-health-strip__sem crm-health-strip__sem--${sem}`} title="Salud operativa">
        <span className="crm-health-strip__sem-dot" aria-hidden />
        <span className="crm-health-strip__sem-label">
          {sem === 'ok' && 'Ritmo estable'}
          {sem === 'warn' && 'Alta carga pendiente'}
          {sem === 'bad' && 'Requiere atención (atrasos)'}
        </span>
      </div>
      <div className="crm-health-strip__k">
        <span className="muted">En filtro</span>
        <strong>{k.total}</strong> act.
      </div>
      <div className="crm-health-strip__k">
        <span className="muted">Horas reg / plan</span>
        <strong>
          {k.hReg.toFixed(1)} / {k.hPlan.toFixed(1)}
        </strong>
      </div>
      {topEstado && (
        <div className="crm-health-strip__k">
          <span className="muted">Estado dominante</span>
          <strong>{topEstado.estado.replace(/_/g, ' ')}</strong>
          <span className="muted small">({topEstado.count})</span>
        </div>
      )}
      {canEcon && (
        <div className="crm-health-strip__k">
          <span className="muted">Disp. estimada (act. con importe)</span>
          <strong>
            {formatCurrencyAmount(String(Math.max(0, k.dispApprox)), 'MXN')}
          </strong>
        </div>
      )}
    </motion.div>
  );
}
