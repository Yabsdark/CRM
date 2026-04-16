import { useMemo } from 'react';

export type SubtasksProgressDonutProps = {
  totalTasks: number;
  completedTasks: number;
  delayedTasks: number;
  /** Diámetro en px (encaja en celda estado) */
  size?: number;
  className?: string;
};

const COMPLETED_STROKE = '#10b981';
const DELAYED_STROKE = '#f97316';
const PENDING_STROKE = 'rgba(51, 65, 85, 0.95)';
const TRACK_STROKE = 'rgba(15, 23, 42, 0.92)';

function clampSubtaskCounts(
  total: number,
  completed: number,
  delayed: number,
): { total: number; completed: number; delayed: number; pending: number } {
  const T = Math.max(0, Math.round(total));
  const c = Math.min(Math.max(0, Math.round(completed)), T);
  const d = Math.min(Math.max(0, Math.round(delayed)), T - c);
  const p = Math.max(0, T - c - d);
  return { total: T, completed: c, delayed: d, pending: p };
}

/**
 * Mini dona de progreso de subactividades (completadas / atrasadas / pendientes).
 * Estilo alineado con las tarjetas de horas (track oscuro, acentos semánticos).
 */
export function SubtasksProgressDonut({
  totalTasks,
  completedTasks,
  delayedTasks,
  size = 40,
  className = '',
}: SubtasksProgressDonutProps) {
  const { total, completed, delayed, pending } = useMemo(
    () => clampSubtaskCounts(totalTasks, completedTasks, delayedTasks),
    [totalTasks, completedTasks, delayedTasks],
  );

  const pct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;

  const vb = 44;
  const cx = 22;
  const cy = 22;
  const r = 15.25;
  const strokeWidth = 3.85;
  const circ = 2 * Math.PI * r;

  const lenC = total > 0 ? (completed / total) * circ : 0;
  const lenD = total > 0 ? (delayed / total) * circ : 0;
  const lenP = total > 0 ? (pending / total) * circ : 0;

  const titleParts = [
    `${total} subtarea${total !== 1 ? 's' : ''}`,
    `${completed} completada${completed !== 1 ? 's' : ''}`,
    `${delayed} atrasada${delayed !== 1 ? 's' : ''}`,
    `${pending} pendiente${pending !== 1 ? 's' : ''}`,
    `${pct}% avance`,
  ];

  return (
    <span
      className={`act-subtasks-donut-wrap ${className}`.trim()}
      title={titleParts.join(' · ')}
      role="img"
      aria-label={titleParts.join(', ')}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${vb} ${vb}`}
        className="act-subtasks-donut"
        aria-hidden
      >
        {/* Track (misma familia visual que barra vacía de horas) */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={TRACK_STROKE}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          className="act-subtasks-donut__track"
        />
        {total > 0 && (
          <g
            transform={`rotate(-90 ${cx} ${cy})`}
            className="act-subtasks-donut__segments"
          >
            {lenP > 0.02 && (
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={PENDING_STROKE}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={`${lenP} ${circ - lenP}`}
                strokeDashoffset={-(lenC + lenD)}
                className="act-subtasks-donut__arc act-subtasks-donut__arc--pending"
              />
            )}
            {lenD > 0.02 && (
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={DELAYED_STROKE}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={`${lenD} ${circ - lenD}`}
                strokeDashoffset={-lenC}
                className="act-subtasks-donut__arc act-subtasks-donut__arc--delayed"
              />
            )}
            {lenC > 0.02 && (
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={COMPLETED_STROKE}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={`${lenC} ${circ - lenC}`}
                strokeDashoffset={0}
                className="act-subtasks-donut__arc act-subtasks-donut__arc--done"
              />
            )}
          </g>
        )}
        <text
          x={cx}
          y={cy}
          textAnchor="middle"
          dominantBaseline="central"
          className="act-subtasks-donut__pct"
        >
          {pct}%
        </text>
      </svg>
    </span>
  );
}
