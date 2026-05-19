export type ActivityPrioridad = 'URGENTE' | 'ALTA' | 'MEDIA' | 'BAJA';

export const ACTIVITY_PRIORIDAD_VALUES: ActivityPrioridad[] = [
  'URGENTE',
  'ALTA',
  'MEDIA',
  'BAJA',
];

export const DEFAULT_ACTIVITY_PRIORIDAD: ActivityPrioridad = 'MEDIA';

const META: Record<
  ActivityPrioridad,
  {
    label: string;
    order: number;
    className: string;
    classNameLight: string;
  }
> = {
  URGENTE: {
    label: 'Urgente',
    order: 1,
    className: 'bg-rose-500/20 text-rose-100 ring-rose-400/45',
    classNameLight: 'bg-rose-100 text-rose-800 ring-rose-300/70',
  },
  ALTA: {
    label: 'Alta',
    order: 2,
    className: 'bg-amber-500/20 text-amber-100 ring-amber-400/40',
    classNameLight: 'bg-amber-100 text-amber-900 ring-amber-300/65',
  },
  MEDIA: {
    label: 'Media',
    order: 3,
    className: 'bg-sky-500/15 text-sky-100 ring-sky-400/35',
    classNameLight: 'bg-sky-100 text-sky-800 ring-sky-300/60',
  },
  BAJA: {
    label: 'Baja',
    order: 4,
    className: 'bg-slate-600/40 text-slate-300 ring-slate-500/50',
    classNameLight: 'bg-slate-100 text-slate-600 ring-slate-300/70',
  },
};

export function resolveActivityPrioridad(
  value: ActivityPrioridad | null | undefined,
): ActivityPrioridad {
  if (value && ACTIVITY_PRIORIDAD_VALUES.includes(value)) {
    return value;
  }
  return DEFAULT_ACTIVITY_PRIORIDAD;
}

export function prioridadMeta(
  value: ActivityPrioridad | null | undefined,
  opts?: { surfaceLight?: boolean },
) {
  const base = META[resolveActivityPrioridad(value)];
  return {
    label: base.label,
    order: base.order,
    className: opts?.surfaceLight ? base.classNameLight : base.className,
  };
}
