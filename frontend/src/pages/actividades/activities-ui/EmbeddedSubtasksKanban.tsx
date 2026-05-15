import type { ColorBadgeOption } from '../../../components/CreatableColorBadge';
import type { Actividad } from '../../../lib/api';
import type { ActivityCardProps } from './ActivityCard';
import { KanbanBoard } from './KanbanBoard';

type CardProps = Omit<ActivityCardProps, 'a' | 'index'>;

export function EmbeddedSubtasksKanban({
  subs,
  estadoCatalog,
  cardProps,
  surfaceLight = false,
}: {
  subs: Actividad[];
  estadoCatalog: ColorBadgeOption[];
  cardProps: CardProps;
  surfaceLight?: boolean;
}) {
  if (subs.length === 0) {
    return (
      <div
        className={
          surfaceLight
            ? 'rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-[12px] leading-relaxed text-slate-600'
            : 'rounded-xl border border-dashed border-slate-700/55 bg-slate-950/40 px-4 py-10 text-center text-[12px] leading-relaxed text-slate-500'
        }
      >
        Sin subactividades aún. Puedes crearlas desde la vista de tarjetas o el
        detalle de la actividad.
      </div>
    );
  }

  return (
    <div
      className={
        surfaceLight
          ? 'rounded-xl border border-slate-200/95 bg-white p-1.5 shadow-sm ring-1 ring-slate-200/70 sm:p-2'
          : 'rounded-xl border border-slate-800/40 bg-slate-950/25 p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] ring-1 ring-slate-800/30 sm:p-2'
      }
    >
      <KanbanBoard
        activities={subs}
        estadoCatalog={estadoCatalog}
        cardProps={cardProps}
        embedded
        surfaceLight={surfaceLight}
      />
    </div>
  );
}
