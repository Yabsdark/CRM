/** Mapa estado → ancho (px). */
const KEY_MAP_FULL = 'crm.kanban-column-widths-map.v2';
const KEY_MAP_EMBEDDED = 'crm.kanban-column-widths-map-embedded.v2';

/** Valores v1 (un solo ancho para todas); se usa como respaldo al migrar. */
const KEY_LEGACY_FULL = 'crm.kanban-column-width-px.v1';
const KEY_LEGACY_EMBEDDED = 'crm.kanban-column-width-embedded-px.v1';

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function loadLegacyKanbanUniformWidth(
  embedded: boolean,
  min: number,
  max: number,
): number | null {
  const key = embedded ? KEY_LEGACY_EMBEDDED : KEY_LEGACY_FULL;
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return null;
    const n = Number(raw);
    if (!Number.isFinite(n)) return null;
    return clamp(n, min, max);
  } catch {
    return null;
  }
}

/** Lee el mapa guardado (solo claves válidas y números finitos). */
export function loadKanbanColumnWidthsMap(
  embedded: boolean,
  minW: number,
  maxW: number,
): Record<string, number> {
  const key = embedded ? KEY_MAP_EMBEDDED : KEY_MAP_FULL;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const p = JSON.parse(raw) as unknown;
    if (!p || typeof p !== 'object' || Array.isArray(p)) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(p as Record<string, unknown>)) {
      if (typeof k !== 'string' || k.length === 0) continue;
      const n = typeof v === 'number' ? v : Number(v);
      if (!Number.isFinite(n)) continue;
      out[k] = clamp(n, minW, maxW);
    }
    return out;
  } catch {
    return {};
  }
}

export function saveKanbanColumnWidthsMap(
  map: Record<string, number>,
  embedded: boolean,
): void {
  const key = embedded ? KEY_MAP_EMBEDDED : KEY_MAP_FULL;
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    /* private mode / quota */
  }
}
