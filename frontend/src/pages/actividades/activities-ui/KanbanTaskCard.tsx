import { motion } from 'motion/react';
import type { Actividad } from '../../../lib/api';
import { ActivityCard, type ActivityCardProps } from './ActivityCard';

type CardProps = Omit<ActivityCardProps, 'a' | 'index'>;

const LAYOUT_SPRING = { type: 'spring' as const, stiffness: 420, damping: 34 };

/** MIME usado en dataTransfer al arrastrar una tarjeta hacia otra columna. */
export const KANBAN_DND_TYPE = 'application/x-crm-kanban-actividad';

export function KanbanTaskCard({
  activity,
  cardProps,
  index,
}: {
  activity: Actividad;
  cardProps: CardProps;
  index: number;
}) {
  const compact = cardProps.layoutDensity === 'compact';
  return (
    <motion.div
      layout
      transition={{ layout: LAYOUT_SPRING }}
      className="relative flex gap-0"
    >
      <div className={`relative shrink-0 ${compact ? 'w-7' : 'w-9'}`}>
        <div
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData(KANBAN_DND_TYPE, activity.id);
            e.dataTransfer.setData('text/plain', activity.id);
            e.dataTransfer.effectAllowed = 'move';
          }}
          className="absolute left-0 top-1/2 z-20 flex -translate-y-1/2 cursor-grab flex-col items-center gap-0.5 rounded-lg border border-slate-700/60 bg-slate-950/90 px-1.5 py-2 text-slate-500 shadow-sm backdrop-blur-sm transition hover:border-cyan-500/35 hover:text-cyan-200/90 active:cursor-grabbing"
          title="Arrastrar a otra columna"
          aria-label="Arrastrar tarjeta a otra columna"
          role="button"
          tabIndex={0}
          onKeyDown={(ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') ev.preventDefault();
          }}
        >
          <span className="pointer-events-none flex flex-col gap-0.5" aria-hidden>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <span key={i} className="h-1 w-1 rounded-full bg-current opacity-75" />
            ))}
          </span>
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <ActivityCard a={activity} index={index} {...cardProps} />
      </div>
    </motion.div>
  );
}
