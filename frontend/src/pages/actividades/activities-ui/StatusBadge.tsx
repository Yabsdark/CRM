const PALETTE: Record<
  string,
  { ring: string; bg: string; fg: string }
> = {
  PENDIENTE: {
    ring: 'ring-violet-500/35',
    bg: 'bg-violet-500/15',
    fg: 'text-violet-200',
  },
  EN_PROGRESO: {
    ring: 'ring-sky-500/35',
    bg: 'bg-sky-500/15',
    fg: 'text-sky-200',
  },
  LISTO_REVISAR_A: {
    ring: 'ring-amber-500/35',
    bg: 'bg-amber-500/15',
    fg: 'text-amber-100',
  },
  LISTO_REVISAR_B: {
    ring: 'ring-orange-500/35',
    bg: 'bg-orange-500/15',
    fg: 'text-orange-100',
  },
  COMPLETADA: {
    ring: 'ring-emerald-500/35',
    bg: 'bg-emerald-500/15',
    fg: 'text-emerald-100',
  },
  DADA_BAJA: {
    ring: 'ring-slate-500/30',
    bg: 'bg-slate-700/50',
    fg: 'text-slate-300',
  },
};

export function StatusBadge({
  estado,
  className = '',
}: {
  estado: string;
  className?: string;
}) {
  const p = PALETTE[estado] ?? {
    ring: 'ring-slate-500/25',
    bg: 'bg-slate-700/40',
    fg: 'text-slate-200',
  };
  return (
    <span
      className={`inline-flex max-w-full items-center truncate rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ring-1 ${p.ring} ${p.bg} ${p.fg} ${className}`}
      title={estado.replace(/_/g, ' ')}
    >
      {estado.replace(/_/g, ' ')}
    </span>
  );
}
