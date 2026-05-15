import { motion } from 'motion/react';
import type { ColorBadgeOption } from '../../../components/CreatableColorBadge';
import type { Actividad } from '../../../lib/api';
import { ActProyectoBadge } from '../../../components/ActProyectoBadge';
import { ActivityCard, type ActivityCardProps } from './ActivityCard';
import { KanbanBoard } from './KanbanBoard';

function groupActivitiesByProyecto(activities: Actividad[]) {
  const map = new Map<
    string,
    { key: string; nombre: string | null; items: Actividad[] }
  >();
  for (const a of activities) {
    const key = a.proyecto?.id ?? '__sin__';
    const nombre =
      key === '__sin__' ? null : (a.proyecto?.nombreProyecto ?? null);
    let g = map.get(key);
    if (!g) {
      g = { key, nombre, items: [] };
      map.set(key, g);
    }
    g.items.push(a);
  }
  return [...map.values()].sort((a, b) => {
    const la = (a.nombre ?? 'Sin proyecto').toLowerCase();
    const lb = (b.nombre ?? 'Sin proyecto').toLowerCase();
    return la.localeCompare(lb, 'es', { sensitivity: 'base' });
  });
}

type CardProps = Omit<ActivityCardProps, 'a' | 'index'>;

export function ActivityBoard({
  activities,
  agruparPorProyecto,
  estadoCatalog,
  cardProps,
  surfaceLight = false,
}: {
  activities: Actividad[];
  agruparPorProyecto: boolean;
  estadoCatalog: ColorBadgeOption[];
  cardProps: CardProps;
  surfaceLight?: boolean;
}) {
  const renderCard = (a: Actividad, index: number) => (
    <ActivityCard key={a.id} a={a} index={index} {...cardProps} />
  );

  if (!agruparPorProyecto) {
    return (
      <KanbanBoard
        activities={activities}
        estadoCatalog={estadoCatalog}
        cardProps={cardProps}
        surfaceLight={surfaceLight}
      />
    );
  }

  return (
    <motion.div
      className="flex flex-col gap-8"
      layout
      transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
    >
      {groupActivitiesByProyecto(activities).map((g) => (
        <motion.section
          key={g.key}
          layout
          aria-label={g.nombre ?? 'Sin proyecto'}
          className="space-y-3"
        >
          <div
            className={
              surfaceLight
                ? 'flex items-center justify-between gap-3 border-b border-slate-200 pb-2'
                : 'flex items-center justify-between gap-3 border-b border-slate-800/80 pb-2'
            }
          >
            <ActProyectoBadge nombre={g.nombre} />
            <span
              className={
                surfaceLight
                  ? 'rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800 ring-1 ring-slate-200/90'
                  : 'rounded-full bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-400 ring-1 ring-slate-700/60'
              }
            >
              {g.items.length}
            </span>
          </div>
          <div className="act-dash-grid">{g.items.map((a, i) => renderCard(a, i))}</div>
        </motion.section>
      ))}
    </motion.div>
  );
}
