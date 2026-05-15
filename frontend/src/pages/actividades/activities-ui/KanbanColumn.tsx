import { AnimatePresence, motion } from 'motion/react';
import type { Actividad } from '../../../lib/api';
import type { ActivityCardProps } from './ActivityCard';
import { ActivityStatusPill } from './ActivityStatusPill';
import { KANBAN_COLUMN_DND_TYPE } from './kanbanColumnOrder';
import { KanbanTaskCard, KANBAN_DND_TYPE } from './KanbanTaskCard';

type CardProps = Omit<ActivityCardProps, 'a' | 'index'>;

const LAYOUT_SPRING = { type: 'spring' as const, stiffness: 420, damping: 34 };

function hasColumnDrag(types: readonly string[]): boolean {
  return Array.from(types).includes(KANBAN_COLUMN_DND_TYPE);
}

export function KanbanColumn({
  estado,
  title,
  subtitle,
  accentClassName,
  items,
  cardProps,
  embedded = false,
  surfaceLight = false,
  dropTargetActive,
  onDragHoverColumn,
  onMoveCardToColumn,
  columnHeaderDropActive,
  onColumnDragHover,
  onReorderColumn,
}: {
  estado: string;
  title: string;
  subtitle: string;
  accentClassName: string;
  items: Actividad[];
  cardProps: CardProps;
  embedded?: boolean;
  surfaceLight?: boolean;
  dropTargetActive: boolean;
  onDragHoverColumn: () => void;
  onMoveCardToColumn: (activityId: string, targetEstado: string) => void;
  /** Resaltado del encabezado al arrastrar otra columna encima. */
  columnHeaderDropActive: boolean;
  /** Indica que esta columna es la zona activa al arrastrar columnas. */
  onColumnDragHover: () => void;
  onReorderColumn: (fromEstado: string, toEstado: string) => void;
}) {
  const shellLight =
    'border-slate-200/95 bg-white shadow-[0_8px_22px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/70';
  const shellDark =
    'border-slate-800/70 bg-slate-950/35 shadow-[0_8px_26px_rgba(0,0,0,0.28)] ring-slate-800/40';
  const shellDropLight =
    'border-blue-500/45 bg-blue-50/95 ring-2 ring-blue-400/30';
  const shellDropDark = 'border-cyan-500/45 bg-cyan-950/25 ring-2 ring-cyan-400/35';

  return (
    <motion.section
      layout
      transition={{ layout: LAYOUT_SPRING }}
      className={`act-kanban-column flex flex-col rounded-2xl border ring-1 transition-[box-shadow,background-color,border-color] duration-200 ${
        embedded ? 'min-h-[14rem] p-2.5' : 'min-h-[18rem] p-3.5'
      } ${
        dropTargetActive
          ? surfaceLight
            ? shellDropLight
            : shellDropDark
          : surfaceLight
            ? shellLight
            : shellDark
      }`}
      onDragOver={(e) => {
        if (hasColumnDrag(e.dataTransfer.types)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          onColumnDragHover();
          return;
        }
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        onDragHoverColumn();
      }}
      onDrop={(e) => {
        e.preventDefault();
        const colFrom = e.dataTransfer.getData(KANBAN_COLUMN_DND_TYPE);
        if (colFrom) {
          if (colFrom !== estado) {
            onReorderColumn(colFrom, estado);
          }
          return;
        }
        const id =
          e.dataTransfer.getData(KANBAN_DND_TYPE) ||
          e.dataTransfer.getData('text/plain');
        if (!id) return;
        onMoveCardToColumn(id, estado);
      }}
    >
      <header
        className={`rounded-xl border ring-1 transition-[box-shadow] duration-200 ${
          embedded ? 'mb-2 px-1.5 py-1.5' : 'mb-3 px-2 py-2'
        } ${
          columnHeaderDropActive
            ? `${accentClassName} ring-2 ring-violet-400/50 shadow-[0_0_20px_rgba(139,92,246,0.2)]`
            : accentClassName
        }`}
        onDragOver={(e) => {
          if (!hasColumnDrag(e.dataTransfer.types)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          onColumnDragHover();
        }}
        onDrop={(e) => {
          const colFrom = e.dataTransfer.getData(KANBAN_COLUMN_DND_TYPE);
          if (!colFrom) return;
          e.preventDefault();
          e.stopPropagation();
          if (colFrom !== estado) {
            onReorderColumn(colFrom, estado);
          }
        }}
      >
        <div className="flex items-start gap-1.5">
          <div
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(KANBAN_COLUMN_DND_TYPE, estado);
              e.dataTransfer.effectAllowed = 'move';
            }}
            className={
              surfaceLight
                ? 'mt-0.5 flex shrink-0 cursor-grab flex-col gap-0.5 rounded-md border border-slate-200 bg-slate-100 px-1 py-1.5 text-slate-600 transition hover:border-blue-300 hover:text-blue-900 active:cursor-grabbing'
                : 'mt-0.5 flex shrink-0 cursor-grab flex-col gap-0.5 rounded-md border border-slate-600/50 bg-slate-900/80 px-1 py-1.5 text-slate-500 transition hover:border-violet-500/40 hover:text-violet-200/90 active:cursor-grabbing'
            }
            title="Arrastrar columna (orden)"
            aria-label="Reordenar columna"
            role="button"
            tabIndex={0}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter' || ev.key === ' ') ev.preventDefault();
            }}
          >
            <span className="pointer-events-none flex flex-col gap-px" aria-hidden>
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-0.5 w-3 rounded-full bg-current opacity-70" />
              ))}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p
                  className={`font-semibold ${surfaceLight ? 'text-slate-900' : 'text-slate-100'} ${embedded ? 'text-[11px]' : 'text-[12px]'}`}
                >
                  {title}
                </p>
                <p
                  className={`${surfaceLight ? 'text-slate-600' : 'text-slate-400'} ${embedded ? 'text-[9px] leading-tight' : 'text-[10px]'}`}
                >
                  {subtitle}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <ActivityStatusPill estado={estado} />
                <span
                  className={
                    surfaceLight
                      ? 'rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-800 ring-1 ring-slate-200/90'
                      : 'rounded-md bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300 ring-1 ring-slate-700/60'
                  }
                >
                  {items.length}
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <motion.div
        layout
        transition={{ layout: LAYOUT_SPRING }}
        className={`act-kanban-column-body flex min-h-[6rem] flex-1 flex-col ${
          embedded
            ? 'act-kanban-column-scroll max-h-[min(52vh,340px)] gap-2 overflow-y-auto overflow-x-hidden pr-0.5'
            : 'min-h-[8rem] gap-2.5'
        }`}
      >
        <AnimatePresence mode="popLayout">
          {items.map((activity, index) => (
            <motion.div
              key={activity.id}
              layout
              transition={{ layout: LAYOUT_SPRING }}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
            >
              <KanbanTaskCard
                activity={activity}
                cardProps={cardProps}
                index={index}
              />
            </motion.div>
          ))}
        </AnimatePresence>
        {items.length === 0 && (
          <motion.div
            layout
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={`flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed px-3 py-8 text-center text-[12px] transition-colors ${
              dropTargetActive
                ? surfaceLight
                  ? 'border-blue-500/45 bg-blue-50 text-blue-900'
                  : 'border-cyan-500/40 bg-cyan-950/20 text-cyan-100/90'
                : surfaceLight
                  ? 'border-slate-200 bg-slate-50/90 text-slate-600'
                  : 'border-slate-800/80 bg-slate-950/35 text-slate-500'
            }`}
          >
            {dropTargetActive ? 'Suelta aquí para mover' : 'Sin actividades en esta columna.'}
          </motion.div>
        )}
      </motion.div>
    </motion.section>
  );
}
