import {
  ACTIVITY_PRIORIDAD_VALUES,
  prioridadMeta,
  type ActivityPrioridad,
} from './activityPrioridad';

export function PrioridadSelect({
  value,
  onChange,
  disabled,
  className = '',
  surfaceLight = false,
  'aria-label': ariaLabel = 'Prioridad',
}: {
  value: ActivityPrioridad;
  onChange: (next: ActivityPrioridad) => void;
  disabled?: boolean;
  className?: string;
  surfaceLight?: boolean;
  'aria-label'?: string;
}) {
  const meta = prioridadMeta(value, { surfaceLight });
  const selectBase = surfaceLight
    ? 'h-8 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-800 outline-none transition focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-400/25 disabled:cursor-not-allowed disabled:opacity-60'
    : 'h-8 rounded-lg border border-slate-700/70 bg-slate-900/90 px-2 text-[11px] font-semibold outline-none transition focus:border-cyan-400/45 focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-60';
  const optionClass = surfaceLight
    ? 'bg-white text-slate-800'
    : 'bg-slate-900 text-slate-100';

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as ActivityPrioridad)}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`${selectBase} ring-1 ${meta.className} ${className}`}
    >
      {ACTIVITY_PRIORIDAD_VALUES.map((code) => (
        <option key={code} value={code} className={optionClass}>
          {prioridadMeta(code, { surfaceLight }).label}
        </option>
      ))}
    </select>
  );
}
