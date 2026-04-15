export function MiniStatBlock({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: string;
  tone?: 'default' | 'good' | 'warn' | 'bad';
}) {
  const toneClass =
    tone === 'good'
      ? 'text-emerald-100'
      : tone === 'warn'
        ? 'text-amber-100'
        : tone === 'bad'
          ? 'text-rose-100'
          : 'text-slate-100';

  return (
    <div className="rounded-lg border border-slate-800/80 bg-slate-950/55 px-2.5 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <p className={`mt-1 truncate text-[12px] font-semibold ${toneClass}`}>{value}</p>
    </div>
  );
}
