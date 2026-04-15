import { motion } from 'motion/react';

const STATUS_TONES: Record<string, { dot: string; shell: string; text: string }> = {
  PENDIENTE: {
    dot: 'bg-violet-300',
    shell: 'bg-violet-500/18 ring-violet-400/30',
    text: 'text-violet-100',
  },
  EN_PROGRESO: {
    dot: 'bg-sky-300',
    shell: 'bg-sky-500/18 ring-sky-400/30',
    text: 'text-sky-100',
  },
  LISTO_REVISAR_A: {
    dot: 'bg-amber-300',
    shell: 'bg-amber-500/18 ring-amber-400/30',
    text: 'text-amber-100',
  },
  LISTO_REVISAR_B: {
    dot: 'bg-orange-300',
    shell: 'bg-orange-500/18 ring-orange-400/30',
    text: 'text-orange-100',
  },
  COMPLETADA: {
    dot: 'bg-emerald-300',
    shell: 'bg-emerald-500/18 ring-emerald-400/30',
    text: 'text-emerald-100',
  },
  DADA_BAJA: {
    dot: 'bg-slate-300',
    shell: 'bg-slate-500/16 ring-slate-400/30',
    text: 'text-slate-200',
  },
};

export function ActivityStatusPill({
  estado,
  size = 'sm',
  className = '',
}: {
  estado: string;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const tone = STATUS_TONES[estado] ?? {
    dot: 'bg-slate-300',
    shell: 'bg-slate-500/15 ring-slate-500/25',
    text: 'text-slate-100',
  };
  const compact = size === 'sm';

  return (
    <motion.span
      whileHover={{ y: -0.5 }}
      transition={{ duration: 0.16 }}
      className={`inline-flex items-center gap-1.5 rounded-full ring-1 ${tone.shell} ${tone.text} ${
        compact
          ? 'px-2 py-0.5 text-[10px] font-semibold tracking-wide'
          : 'px-2.5 py-1 text-[11px] font-semibold tracking-wide'
      } ${className}`}
      title={estado.replace(/_/g, ' ')}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} aria-hidden />
      <span className="uppercase">{estado.replace(/_/g, ' ')}</span>
    </motion.span>
  );
}
