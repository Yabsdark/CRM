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
  const stripClass = compact ? 'w-9' : 'w-11';
  const surfaceLight = cardProps.surfaceLight === true;
  const dragStripClass = surfaceLight
    ? `z-20 flex h-full min-h-[5rem] flex-1 cursor-grab touch-none flex-col items-center justify-center gap-1 rounded-l-2xl border-y border-l border-slate-200 bg-slate-50 px-1.5 py-2 text-slate-500 shadow-sm transition hover:border-blue-300 hover:text-blue-800 active:cursor-grabbing ${compact ? 'min-h-[4.5rem] rounded-l-xl' : ''}`
    : `z-20 flex h-full min-h-[5rem] flex-1 cursor-grab touch-none flex-col items-center justify-center gap-1 rounded-l-2xl border-y border-l border-slate-700/60 bg-slate-950/90 px-1.5 py-2 text-slate-500 shadow-sm backdrop-blur-sm transition hover:border-cyan-500/40 hover:text-cyan-200/90 active:cursor-grabbing ${compact ? 'min-h-[4.5rem] rounded-l-xl' : ''}`;
  return (
    <motion.div
      layout
      transition={{ layout: LAYOUT_SPRING }}
      className="relative flex items-stretch gap-0"
    >
      {/* Toda la franja izquierda a la altura de la tarjeta = zona de arrastre usable */}
      <div className={`relative flex shrink-0 flex-col self-stretch ${stripClass}`}>
        <div
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData(KANBAN_DND_TYPE, activity.id);
            e.dataTransfer.setData('text/plain', activity.id);
            e.dataTransfer.effectAllowed = 'move';
          }}
          className={`${dragStripClass}`}
          title="Arrastrar desde aquí a otra columna"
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
