import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { motion } from 'motion/react';
import type { ColorBadgeOption } from '../../../components/CreatableColorBadge';
import type { Actividad } from '../../../lib/api';
import type { ActivityCardProps } from './ActivityCard';
import {
  applySavedColumnOrder,
  clearSavedColumnOrder,
  loadSavedColumnOrder,
  moveColumnEstadoInOrder,
  saveColumnOrder,
} from './kanbanColumnOrder';
import {
  loadKanbanColumnWidthsMap,
  loadLegacyKanbanUniformWidth,
  saveKanbanColumnWidthsMap,
} from './kanbanColumnWidth';
import { KanbanColumn } from './KanbanColumn';

type CardProps = Omit<ActivityCardProps, 'a' | 'index'>;

export type KanbanColumnDef = {
  estado: string;
  title: string;
  subtitle: string;
  accentClassName: string;
};

/** Columnas estándar (siempre visibles, alineadas al backend). */
const BASE_STATUS_COLUMNS: KanbanColumnDef[] = [
  {
    estado: 'PENDIENTE',
    title: 'Pendiente',
    subtitle: 'Backlog operativo',
    accentClassName: 'border-violet-700/35 bg-violet-950/20 ring-violet-600/20',
  },
  {
    estado: 'EN_PROGRESO',
    title: 'En progreso',
    subtitle: 'Ejecución activa',
    accentClassName: 'border-sky-700/35 bg-sky-950/20 ring-sky-600/20',
  },
  {
    estado: 'LISTO_REVISAR_A',
    title: 'Listo revisar A',
    subtitle: 'Aprobación intermedia',
    accentClassName: 'border-amber-700/35 bg-amber-950/20 ring-amber-600/20',
  },
  {
    estado: 'LISTO_REVISAR_B',
    title: 'Listo revisar B',
    subtitle: 'Validación final',
    accentClassName: 'border-fuchsia-700/35 bg-fuchsia-950/20 ring-fuchsia-600/20',
  },
  {
    estado: 'COMPLETADA',
    title: 'Completada',
    subtitle: 'Trabajo concluido',
    accentClassName: 'border-emerald-700/35 bg-emerald-950/20 ring-emerald-600/20',
  },
  {
    estado: 'DADA_BAJA',
    title: 'Dada de baja',
    subtitle: 'No operativa',
    accentClassName: 'border-slate-700/35 bg-slate-900/40 ring-slate-600/20',
  },
];

const BASE_ESTADO_SET = new Set(BASE_STATUS_COLUMNS.map((c) => c.estado));

/** Acentos para estados fuera del set fijo (rotan de forma estable por código). */
const EXTRA_COLUMN_ACCENTS = [
  'border-teal-700/35 bg-teal-950/20 ring-teal-600/20',
  'border-cyan-700/35 bg-cyan-950/20 ring-cyan-600/20',
  'border-indigo-700/35 bg-indigo-950/20 ring-indigo-600/20',
  'border-rose-700/35 bg-rose-950/20 ring-rose-600/20',
  'border-lime-700/35 bg-lime-950/15 ring-lime-600/20',
  'border-pink-700/35 bg-pink-950/20 ring-pink-600/20',
];

function accentForCustomEstado(estado: string): string {
  let h = 0;
  for (let i = 0; i < estado.length; i += 1) {
    h = (h * 31 + estado.charCodeAt(i)) | 0;
  }
  return EXTRA_COLUMN_ACCENTS[Math.abs(h) % EXTRA_COLUMN_ACCENTS.length];
}

const KANBAN_HEADER_ACCENT_LIGHT: Record<string, string> = {
  PENDIENTE: 'border-violet-200/90 bg-violet-50 ring-violet-200/75',
  EN_PROGRESO: 'border-sky-200/90 bg-sky-50 ring-sky-200/75',
  LISTO_REVISAR_A: 'border-amber-200/90 bg-amber-50 ring-amber-200/70',
  LISTO_REVISAR_B: 'border-fuchsia-200/90 bg-fuchsia-50 ring-fuchsia-200/75',
  COMPLETADA: 'border-emerald-200/90 bg-emerald-50 ring-emerald-200/75',
  DADA_BAJA: 'border-slate-200/90 bg-slate-100 ring-slate-200/75',
};

const EXTRA_LIGHT_HEADER_ACCENTS = [
  'border-teal-200/90 bg-teal-50 ring-teal-200/75',
  'border-cyan-200/90 bg-cyan-50 ring-cyan-200/75',
  'border-indigo-200/90 bg-indigo-50 ring-indigo-200/75',
  'border-rose-200/90 bg-rose-50 ring-rose-200/75',
  'border-lime-200/90 bg-lime-50 ring-lime-200/70',
  'border-pink-200/90 bg-pink-50 ring-pink-200/75',
];

function lightHeaderAccentForCustomEstado(estado: string): string {
  let h = 0;
  for (let i = 0; i < estado.length; i += 1) {
    h = (h * 31 + estado.charCodeAt(i)) | 0;
  }
  return EXTRA_LIGHT_HEADER_ACCENTS[
    Math.abs(h) % EXTRA_LIGHT_HEADER_ACCENTS.length
  ];
}

function columnWidthBounds(embedded: boolean): {
  defaultW: number;
  minW: number;
  maxW: number;
} {
  if (embedded) {
    return { defaultW: 288, minW: 220, maxW: 520 };
  }
  return { defaultW: 360, minW: 280, maxW: 560 };
}

/**
 * Columnas base + una columna por cada estado presente en los datos que no sea
 * de los seis fijos (p. ej. estados creados en el catálogo). Así las tarjetas no
 * “desaparecen” al cambiar a un estado personalizado.
 */
function buildKanbanColumns(
  activities: Actividad[],
  estadoCatalog: ColorBadgeOption[],
): KanbanColumnDef[] {
  const extraEstados = new Set<string>();
  for (const row of activities) {
    const key = row.estado || 'PENDIENTE';
    if (!BASE_ESTADO_SET.has(key)) {
      extraEstados.add(key);
    }
  }

  const catalogByCodigo = new Map(
    estadoCatalog.map((o) => [o.value, o] as const),
  );

  const sortedExtra = [...extraEstados].sort((a, b) =>
    a.localeCompare(b, 'es', { sensitivity: 'base' }),
  );

  const dynamicCols: KanbanColumnDef[] = sortedExtra.map((estado) => {
    const opt = catalogByCodigo.get(estado);
    return {
      estado,
      title: opt?.label ?? estado.replace(/_/g, ' '),
      subtitle: opt
        ? 'Estado del catálogo'
        : 'Personalizado · sincronizando etiqueta…',
      accentClassName: accentForCustomEstado(estado),
    };
  });

  return [...BASE_STATUS_COLUMNS, ...dynamicCols];
}

export function KanbanBoard({
  activities,
  estadoCatalog,
  cardProps,
  embedded = false,
  surfaceLight = false,
}: {
  activities: Actividad[];
  estadoCatalog: ColorBadgeOption[];
  cardProps: CardProps;
  /** Tablero dentro de fila expandida: columnas más estrechas, sin ayuda superior. */
  embedded?: boolean;
  /** Alineado al modo claro (SaaS) del dashboard. */
  surfaceLight?: boolean;
}) {
  const [dropHoverEstado, setDropHoverEstado] = useState<string | null>(null);
  const [columnDragHoverEstado, setColumnDragHoverEstado] = useState<
    string | null
  >(null);
  const [savedColumnOrder, setSavedColumnOrder] = useState<string[] | null>(
    () => loadSavedColumnOrder(),
  );

  useEffect(() => {
    const clear = () => {
      setDropHoverEstado(null);
      setColumnDragHoverEstado(null);
    };
    window.addEventListener('dragend', clear);
    return () => window.removeEventListener('dragend', clear);
  }, []);

  const columns = useMemo(
    () => buildKanbanColumns(activities, estadoCatalog),
    [activities, estadoCatalog],
  );

  const displayColumns = useMemo(
    () => applySavedColumnOrder(columns, savedColumnOrder),
    [columns, savedColumnOrder],
  );

  const kanbanColumnsForUi = useMemo(() => {
    if (!surfaceLight) return displayColumns;
    return displayColumns.map((c) => ({
      ...c,
      accentClassName:
        KANBAN_HEADER_ACCENT_LIGHT[c.estado] ??
        lightHeaderAccentForCustomEstado(c.estado),
    }));
  }, [displayColumns, surfaceLight]);

  const { defaultW, minW, maxW } = columnWidthBounds(embedded);
  const [widthsByEstado, setWidthsByEstado] = useState<
    Record<string, number>
  >({});
  const widthsRef = useRef(widthsByEstado);
  widthsRef.current = widthsByEstado;
  const embeddedModeRef = useRef(embedded);

  const displayColumnEstadosKey = displayColumns.map((c) => c.estado).join('|');

  useEffect(() => {
    const modeSwitched = embeddedModeRef.current !== embedded;
    embeddedModeRef.current = embedded;
    const stored = loadKanbanColumnWidthsMap(embedded, minW, maxW);
    const legacyUniform = loadLegacyKanbanUniformWidth(
      embedded,
      minW,
      maxW,
    );
    setWidthsByEstado((prev) => {
      const next: Record<string, number> = {};
      for (const col of displayColumns) {
        const e = col.estado;
        const fromPrev = modeSwitched ? undefined : prev[e];
        const fromStored = stored[e];
        const base =
          fromStored ?? fromPrev ?? legacyUniform ?? defaultW;
        next[e] = Math.min(maxW, Math.max(minW, Math.round(base)));
      }
      return next;
    });
  }, [displayColumnEstadosKey, embedded, defaultW, minW, maxW]);

  const startResizeColumn = useCallback(
    (estado: string, event: React.MouseEvent) => {
      event.preventDefault();
      const startX = event.clientX;
      const startW = Math.min(
        maxW,
        Math.max(minW, widthsRef.current[estado] ?? defaultW),
      );
      let currentW = startW;
      let liveMap: Record<string, number> = { ...widthsRef.current };
      const onMove = (ev: MouseEvent) => {
        const dx = ev.clientX - startX;
        currentW = Math.min(maxW, Math.max(minW, Math.round(startW + dx)));
        liveMap = { ...liveMap, [estado]: currentW };
        setWidthsByEstado(liveMap);
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        const merged = { ...liveMap, [estado]: currentW };
        const pruned: Record<string, number> = {};
        for (const c of displayColumns) {
          pruned[c.estado] = merged[c.estado] ?? defaultW;
        }
        setWidthsByEstado(pruned);
        saveKanbanColumnWidthsMap(pruned, embedded);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [embedded, minW, maxW, defaultW, displayColumnEstadosKey],
  );

  const byEstado = useMemo(() => {
    const m = new Map<string, Actividad[]>();
    for (const row of activities) {
      const key = row.estado || 'PENDIENTE';
      const arr = m.get(key) ?? [];
      arr.push(row);
      m.set(key, arr);
    }
    return m;
  }, [activities]);

  const moveCardToColumn = useCallback(
    (activityId: string, targetEstado: string) => {
      const act = activities.find((x) => x.id === activityId);
      const from = act?.estado || 'PENDIENTE';
      if (from === targetEstado) return;
      cardProps.patchEstado.mutate({ id: activityId, estado: targetEstado });
    },
    [activities, cardProps.patchEstado],
  );

  const reorderColumn = useCallback(
    (fromEstado: string, toEstado: string) => {
      setSavedColumnOrder((prev) => {
        const merged = applySavedColumnOrder(columns, prev);
        const order = merged.map((c) => c.estado);
        const next = moveColumnEstadoInOrder(order, fromEstado, toEstado);
        saveColumnOrder(next);
        return next;
      });
    },
    [columns],
  );

  return (
    <div
      className={`act-kanban-root ${
        embedded ? 'act-kanban-embed-scroll pb-1.5' : 'overflow-x-auto pb-2'
      }`}
    >
      {!embedded && (
        <div className="mb-2.5 flex flex-wrap items-start justify-between gap-2">
          <p
            className={
              surfaceLight
                ? 'act-kanban-help max-w-xl text-[11px] text-slate-600'
                : 'act-kanban-help max-w-xl text-[11px] text-slate-500'
            }
          >
            <span
              className={
                surfaceLight ? 'font-medium text-slate-700' : 'font-medium text-slate-400'
              }
            >
              Tarjetas:
            </span>{' '}
            Arrastra desde la izquierda → suelta en la columna.
            <span
              className={surfaceLight ? 'mx-1.5 text-slate-400' : 'mx-1.5 text-slate-600'}
            >
              ·
            </span>
            <span
              className={
                surfaceLight ? 'font-medium text-slate-700' : 'font-medium text-slate-400'
              }
            >
              Columnas:
            </span>{' '}
            arrastra el asa en el encabezado → suelta sobre otra columna para
            reordenar (se guarda en este navegador).
            <span
              className={surfaceLight ? 'mx-1.5 text-slate-400' : 'mx-1.5 text-slate-600'}
            >
              ·
            </span>
            <span
              className={
                surfaceLight ? 'font-medium text-slate-700' : 'font-medium text-slate-400'
              }
            >
              Ancho:
            </span>{' '}
            arrastra el separador a la derecha de una columna para cambiar solo esa
            columna (se guarda en este navegador).
          </p>
          <button
            type="button"
            className={
              surfaceLight
                ? 'shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-medium text-slate-700 shadow-sm transition hover:border-blue-300 hover:bg-slate-50'
                : 'shrink-0 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2.5 py-1 text-[10px] font-medium text-slate-400 transition hover:border-slate-500/60 hover:text-slate-200'
            }
            onClick={() => {
              clearSavedColumnOrder();
              setSavedColumnOrder(null);
            }}
          >
            Orden de columnas por defecto
          </button>
        </div>
      )}
      <motion.div layout className="flex min-w-max items-stretch">
        {kanbanColumnsForUi.map((column) => (
          <Fragment key={column.estado}>
            <div
              className="shrink-0 min-w-0"
              style={{
                width: widthsByEstado[column.estado] ?? defaultW,
              }}
            >
              <KanbanColumn
                estado={column.estado}
                title={column.title}
                subtitle={column.subtitle}
                accentClassName={column.accentClassName}
                items={byEstado.get(column.estado) ?? []}
                cardProps={cardProps}
                embedded={embedded}
                surfaceLight={surfaceLight}
                dropTargetActive={
                  dropHoverEstado === column.estado &&
                  columnDragHoverEstado === null
                }
                onDragHoverColumn={() => setDropHoverEstado(column.estado)}
                onMoveCardToColumn={moveCardToColumn}
                columnHeaderDropActive={
                  columnDragHoverEstado === column.estado
                }
                onColumnDragHover={() =>
                  setColumnDragHoverEstado(column.estado)
                }
                onReorderColumn={reorderColumn}
              />
            </div>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label={`Redimensionar ancho de la columna ${column.title}`}
              title={`Arrastra para cambiar solo el ancho de «${column.title}»`}
              onMouseDown={(e) => startResizeColumn(column.estado, e)}
              className="group/kres relative z-[2] flex w-2.5 shrink-0 cursor-col-resize select-none items-stretch justify-center self-stretch py-2"
            >
              <span
                className={
                  surfaceLight
                    ? 'pointer-events-none my-auto flex h-14 w-full flex-col items-center justify-center gap-0.5 rounded-full border border-slate-200 bg-white px-0.5 opacity-90 shadow-sm transition group-hover/kres:border-blue-300 group-hover/kres:bg-slate-50 group-hover/kres:opacity-100'
                    : 'pointer-events-none my-auto flex h-14 w-full flex-col items-center justify-center gap-0.5 rounded-full border border-slate-700/50 bg-slate-950/70 px-0.5 opacity-80 shadow-sm transition group-hover/kres:border-cyan-500/40 group-hover/kres:bg-slate-900/90 group-hover/kres:opacity-100'
                }
              >
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <span
                    key={i}
                    className={
                      surfaceLight
                        ? 'h-0.5 w-0.5 rounded-full bg-slate-400 group-hover/kres:bg-blue-500/80'
                        : 'h-0.5 w-0.5 rounded-full bg-slate-400 group-hover/kres:bg-cyan-200/80'
                    }
                    aria-hidden
                  />
                ))}
              </span>
            </div>
          </Fragment>
        ))}
      </motion.div>
    </div>
  );
}
