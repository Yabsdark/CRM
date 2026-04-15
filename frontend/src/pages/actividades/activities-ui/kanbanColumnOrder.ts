export const KANBAN_COLUMN_ORDER_STORAGE_KEY = 'crm.kanban-column-order.v1';

/** MIME para reordenar columnas (distinto al de tarjetas). */
export const KANBAN_COLUMN_DND_TYPE = 'application/x-crm-kanban-column';

export function loadSavedColumnOrder(): string[] | null {
  try {
    const raw = localStorage.getItem(KANBAN_COLUMN_ORDER_STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as unknown;
    if (!Array.isArray(p) || !p.every((x) => typeof x === 'string')) {
      return null;
    }
    return p;
  } catch {
    return null;
  }
}

export function saveColumnOrder(estados: string[]): void {
  try {
    localStorage.setItem(
      KANBAN_COLUMN_ORDER_STORAGE_KEY,
      JSON.stringify(estados),
    );
  } catch {
    /* private mode / quota */
  }
}

export function clearSavedColumnOrder(): void {
  try {
    localStorage.removeItem(KANBAN_COLUMN_ORDER_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

type ColumnWithEstado = { estado: string };

/**
 * Aplica el orden guardado; las columnas nuevas (p. ej. estado custom) se añaden al final.
 */
export function applySavedColumnOrder<T extends ColumnWithEstado>(
  columns: T[],
  saved: string[] | null | undefined,
): T[] {
  if (!saved?.length) return columns;
  const map = new Map(columns.map((c) => [c.estado, c] as const));
  const out: T[] = [];
  for (const id of saved) {
    const c = map.get(id);
    if (c) {
      out.push(c);
      map.delete(id);
    }
  }
  for (const c of columns) {
    if (map.has(c.estado)) {
      out.push(map.get(c.estado)!);
    }
  }
  return out;
}

export function moveColumnEstadoInOrder(
  order: string[],
  fromEstado: string,
  toEstado: string,
): string[] {
  const i = order.indexOf(fromEstado);
  const j = order.indexOf(toEstado);
  if (i < 0 || j < 0 || i === j) return order;
  const next = [...order];
  next.splice(i, 1);
  next.splice(j, 0, fromEstado);
  return next;
}
