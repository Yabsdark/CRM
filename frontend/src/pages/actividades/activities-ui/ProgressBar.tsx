import { motion } from 'motion/react';

type Props = {
  value: number;
  className?: string;
  trackClassName?: string;
  fillClassName?: string;
  ariaLabel?: string;
};

export function ProgressBar({
  value,
  className = '',
  trackClassName = 'bg-slate-800/80',
  fillClassName,
  ariaLabel = 'Avance',
}: Props) {
  const pct = Math.max(0, Math.min(100, value));
  const over = pct > 100;
  const fill =
    fillClassName ??
    (over
      ? 'bg-rose-500/90'
      : pct >= 85
        ? 'bg-emerald-400/90'
        : 'bg-teal-400/85');

  return (
    <div
      className={`h-1.5 w-full overflow-hidden rounded-full ${trackClassName} ${className}`}
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <motion.div
        className={`h-full rounded-full ${fill}`}
        initial={false}
        animate={{ width: `${Math.min(100, pct)}%` }}
        transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
      />
    </div>
  );
}
