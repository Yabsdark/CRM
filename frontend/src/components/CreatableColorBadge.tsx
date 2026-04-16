/**
 * Combobox estilo Notion reutilizable: badge con puntito, búsqueda, creación y edición de color.
 *
 * Eventos separados (crucial):
 * - Clic en el **puntito**: `stopPropagation` → popover de color (portal).
 * - Clic en **texto del badge o flecha**: menú de búsqueda/creación (portal opcional).
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent as ReactMouseEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { createPortal } from 'react-dom';

/** Opción con estilo tipo Notion (badge + colores opcionales). */
export type ColorBadgeOption = {
  value: string;
  label: string;
  bgColor?: string;
  textColor?: string;
  /** Color del puntito; si falta se usa el fondo del pill. */
  dotColor?: string;
  /** Si viene del servidor y es estado del sistema, no se puede eliminar. */
  esSistema?: boolean;
};

export type CreatableColorBadgeProps = {
  value: string;
  options: ColorBadgeOption[];
  /** Selección de un valor existente o recién creado. */
  onChange: (value: string) => void;
  /** Al crear una opción nueva desde el buscador. */
  onCreate?: (option: ColorBadgeOption) => void | Promise<void>;
  /** Al guardar nombre/colores en el editor (puntito o lista). */
  onOptionUpdate?: (option: ColorBadgeOption) => void | Promise<void>;
  /** Al eliminar una opción del catálogo local. */
  onOptionDelete?: (value: string) => void | Promise<void>;
  /**
   * Convierte el texto escrito en el valor persistido (p. ej. estados en MAYÚSCULAS).
   * Por defecto: `trim`.
   */
  normalizeNewValue?: (label: string) => string;
  /**
   * Persiste estilos en localStorage por clave (merge por `value`).
   * Útil para recolorear estados sin endpoint dedicado.
   */
  persistKey?: string;
  /** Menú principal en portal `document.body` (evita overflow en tablas). Default: true. */
  menuInPortal?: boolean;
  /** Mostrar "Eliminar opción" en el editor de color. Default: true. */
  allowDelete?: boolean;
  /** Valores que no se pueden borrar desde el editor (p. ej. estados del sistema). */
  protectedValues?: readonly string[];
  placeholder?: string;
  className?: string;
  /** Clase en el contenedor raíz (p. ej. ancho máximo en celdas de tabla). */
  wrapClassName?: string;
  style?: CSSProperties;
  allowCreate?: boolean;
  allowEditColors?: boolean;
  searchPlaceholder?: string;
  footerHint?: string;
  disabled?: boolean;
};

type PersistedStyles = Record<
  string,
  Partial<
    Pick<ColorBadgeOption, 'bgColor' | 'textColor' | 'dotColor' | 'label'>
  >
>;

function loadPersistedStyles(key: string): PersistedStyles {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const p = JSON.parse(raw) as unknown;
    return typeof p === 'object' && p !== null ? (p as PersistedStyles) : {};
  } catch {
    return {};
  }
}

function savePersistedOption(key: string, opt: ColorBadgeOption) {
  const all = loadPersistedStyles(key);
  all[opt.value] = {
    bgColor: opt.bgColor,
    textColor: opt.textColor,
    dotColor: opt.dotColor,
    label: opt.label,
  };
  localStorage.setItem(key, JSON.stringify(all));
}

function removePersistedOption(key: string, value: string) {
  const all = loadPersistedStyles(key);
  delete all[value];
  localStorage.setItem(key, JSON.stringify(all));
}

/** Mantiene en la lista las opciones creadas en cliente que aún no vienen del servidor. */
function mergeServerAndLocal(
  server: ColorBadgeOption[],
  local: ColorBadgeOption[],
): ColorBadgeOption[] {
  const serverValues = new Set(server.map((o) => o.value));
  const extras = local.filter((o) => !serverValues.has(o.value));
  return [...server, ...extras];
}

function applyPersistedMerge(
  opts: ColorBadgeOption[],
  persistKey: string | undefined,
): ColorBadgeOption[] {
  if (!persistKey) return opts;
  const persisted = loadPersistedStyles(persistKey);
  return opts.map((o) => ({ ...o, ...(persisted[o.value] ?? {}) }));
}

/** Convierte HSL (0–360, 0–100, 0–100) a HEX para el campo y persistencia. */
function hslToHex(h: number, s: number, l: number): string {
  h /= 360;
  s /= 100;
  l /= 100;
  let r: number;
  let g: number;
  let b: number;
  if (s === 0) {
    r = g = b = l;
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  const toHex = (x: number) =>
    Math.round(x * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function CreatableColorBadge(props: CreatableColorBadgeProps) {
  const {
    value,
    options,
    onChange,
    onCreate,
    onOptionUpdate,
    onOptionDelete,
    normalizeNewValue = (label: string) => label.trim(),
    persistKey,
    menuInPortal = true,
    allowDelete = true,
    protectedValues,
    placeholder,
    className,
    wrapClassName,
    style,
    allowCreate = true,
    allowEditColors = true,
    searchPlaceholder = 'Buscar o crear una opción…',
    footerHint,
    disabled = false,
  } = props;
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuPopoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [localOptions, setLocalOptions] = useState<ColorBadgeOption[]>(() =>
    applyPersistedMerge(
      allowCreate ? mergeServerAndLocal(options, []) : [...options],
      persistKey,
    ),
  );
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left: number;
    minWidth: number;
  } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState('');
  const [editingColor, setEditingColor] = useState<{ bg: string; fg: string } | null>(null);
  const [editingAnchor, setEditingAnchor] = useState<{
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    setLocalOptions((prev) => {
      const merged = allowCreate ? mergeServerAndLocal(options, prev) : [...options];
      return applyPersistedMerge(merged, persistKey);
    });
  }, [options, allowCreate, persistKey]);

  useLayoutEffect(() => {
    if (!open || !wrapRef.current) {
      setMenuPos(null);
      return;
    }
    const r = wrapRef.current.getBoundingClientRect();
    setMenuPos({
      top: r.bottom + 4,
      left: r.left,
      minWidth: Math.max(220, r.width),
    });
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const upd = () => {
      if (!wrapRef.current) return;
      const r = wrapRef.current.getBoundingClientRect();
      setMenuPos({
        top: r.bottom + 4,
        left: r.left,
        minWidth: Math.max(220, r.width),
      });
    };
    window.addEventListener('scroll', upd, true);
    window.addEventListener('resize', upd);
    return () => {
      window.removeEventListener('scroll', upd, true);
      window.removeEventListener('resize', upd);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (wrapRef.current?.contains(t)) return;
      if (menuInPortal && menuPopoverRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open, menuInPortal]);

  const effectiveOptions = allowCreate ? localOptions : options;

  const selected = effectiveOptions.find((o) => o.value === value) ?? null;

  const filtered = effectiveOptions.filter((o) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return o.label.toLowerCase().includes(q);
  });

  const qTrim = query.trim();
  const normalizedNew = qTrim ? normalizeNewValue(qTrim) : '';
  const exactExists = !!effectiveOptions.find(
    (o) =>
      o.label.toLowerCase() === qTrim.toLowerCase() ||
      (!!normalizedNew && o.value === normalizedNew),
  );

  const palette: Array<{ bg: string; fg: string }> = [
    { bg: '#ede9fe', fg: '#6d28d9' },
    { bg: '#e0f2fe', fg: '#0369a1' },
    { bg: '#dcfce7', fg: '#15803d' },
    { bg: '#fef9c3', fg: '#854d0e' },
    { bg: '#fee2e2', fg: '#b91c1c' },
  ];

  function colorForIndex(i: number) {
    const c = palette[i % palette.length];
    return c;
  }

  function renderPill(opt: ColorBadgeOption, i: number) {
    const colors = opt.bgColor
      ? { bg: opt.bgColor, fg: opt.textColor ?? '#111827' }
      : colorForIndex(i);
    return (
      <span
        className="ccb-trigger-pill"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          paddingInline: 10,
          paddingBlock: 4,
          borderRadius: 999,
          backgroundColor: colors.bg,
          color: colors.fg,
          fontSize: 12,
          fontWeight: 500,
        }}
      >
        {opt.label}
      </span>
    );
  }

  const triggerDot = selected
    ? (selected.dotColor ?? selected.bgColor ?? '#6b7280')
    : '#6b7280';

  function openColorEditorFromTrigger(e: ReactMouseEvent<HTMLButtonElement>) {
    e.stopPropagation();
    e.preventDefault();
    if (disabled || !selected || !allowEditColors) return;
    setOpen(false);
    setQuery('');
    const rect = (e.currentTarget as HTMLButtonElement).getBoundingClientRect();
    const idx = Math.max(
      0,
      effectiveOptions.findIndex((o) => o.value === value),
    );
    const baseColors = selected.bgColor
      ? { bg: selected.bgColor, fg: selected.textColor ?? '#111827' }
      : colorForIndex(idx);
    setEditingId(value);
    setEditingLabel(selected.label);
    setEditingColor({ bg: baseColors.bg, fg: baseColors.fg });
    setEditingAnchor({ x: rect.right, y: rect.top });
  }

  const triggerShellStyle: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    paddingInline: 4,
    paddingBlock: 2,
    borderRadius: 999,
    border: '1px solid #e5e7eb',
    backgroundColor: '#ffffff',
    minHeight: 32,
    ...style,
  };

  const chevron = (
    <motion.span
      aria-hidden="true"
      style={{ fontSize: 10, display: 'inline-block', color: '#6b7280' }}
      animate={{ rotate: open ? 180 : 0 }}
      transition={{ duration: 0.2, ease: 'easeInOut' }}
    >
      {'\u25be'}
    </motion.span>
  );

  const renderMenuDropdownBody = () => (
    <>
      <div
        style={{
          padding: 8,
          borderBottom: '1px solid #e5e7eb',
          backgroundColor: '#f9fafb',
        }}
      >
        <input
          autoFocus
          type="text"
          placeholder={searchPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{
            width: '100%',
            borderRadius: 999,
            border: '1px solid #e5e7eb',
            paddingInline: 10,
            paddingBlock: 6,
            fontSize: 12,
            outline: 'none',
          }}
        />
        {allowCreate && (
          <p
            style={{
              fontSize: 10,
              color: '#6b7280',
              margin: '8px 2px 0',
              lineHeight: 1.4,
            }}
          >
            Escribe un nombre nuevo; si no existe en la lista, aparecerá la
            acción <strong style={{ color: '#374151' }}>Crear</strong> abajo.
          </p>
        )}
        {!allowCreate && !footerHint && (
          <p
            style={{
              fontSize: 10,
              color: '#6b7280',
              margin: '8px 2px 0',
              lineHeight: 1.4,
            }}
          >
            Solo puedes elegir entre las opciones listadas (no se pueden crear
            nuevas aquí).
          </p>
        )}
      </div>
      <div
        style={{
          maxHeight: 220,
          overflowY: 'auto',
          padding: 4,
        }}
      >
        {filtered.map((opt, idx) => {
          const baseColors = opt.bgColor
            ? { bg: opt.bgColor, fg: opt.textColor ?? '#111827' }
            : colorForIndex(idx);
          return (
            <div
              key={opt.value}
              style={{
                position: 'relative',
                marginBottom: 2,
              }}
            >
              <button
                type="button"
                onClick={() => {
                  if (editingId) return;
                  onChange(opt.value);
                  setOpen(false);
                }}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  paddingInline: 8,
                  paddingBlock: 6,
                  borderRadius: 8,
                  border: 'none',
                  backgroundColor: 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                    '#f3f4f6';
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                    'transparent';
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  {allowEditColors ? (
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.1 }}
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 999,
                        border: '1px solid #d1d5db',
                        backgroundColor: opt.dotColor ?? baseColors.bg,
                        padding: 0,
                        cursor: 'pointer',
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        setOpen(false);
                        const rect =
                          (e.currentTarget as HTMLButtonElement).getBoundingClientRect();
                        setEditingId(opt.value);
                        setEditingLabel(opt.label);
                        setEditingColor(baseColors);
                        setEditingAnchor({
                          x: rect.right,
                          y: rect.top,
                        });
                      }}
                    />
                  ) : (
                    <span
                      aria-hidden
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 999,
                        border: '1px solid #d1d5db',
                        backgroundColor: opt.dotColor ?? baseColors.bg,
                        flexShrink: 0,
                      }}
                    />
                  )}
                  {renderPill(
                    { ...opt, bgColor: baseColors.bg, textColor: baseColors.fg },
                    idx,
                  )}
                </div>
              </button>
            </div>
          );
        })}
        {allowCreate && qTrim && !exactExists && (
          <button
            type="button"
            onClick={() => {
              const label = qTrim;
              const valueNorm = normalizeNewValue(label);
              if (!valueNorm) return;
              const idx = localOptions.length;
              const pal = colorForIndex(idx);
              const newOpt: ColorBadgeOption = {
                value: valueNorm,
                label,
                bgColor: pal.bg,
                textColor: pal.fg,
                dotColor: pal.bg,
              };
              setLocalOptions((prev) => [...prev, newOpt]);
              if (persistKey) savePersistedOption(persistKey, newOpt);
              onCreate?.(newOpt);
              onChange(newOpt.value);
              setOpen(false);
              setQuery('');
            }}
            style={{
              width: '100%',
              textAlign: 'left',
              paddingInline: 8,
              paddingBlock: 10,
              borderRadius: 10,
              border: '1px dashed #c4b5fd',
              backgroundColor: '#f5f3ff',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              cursor: 'pointer',
              fontSize: 12,
              color: '#111827',
              marginTop: 6,
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                '#f3f4f6';
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                'transparent';
            }}
          >
            <span
              style={{
                width: 16,
                height: 16,
                borderRadius: 999,
                border: '1px solid #9ca3af',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 12,
              }}
            >
              +
            </span>
            <span>
              Crear "<strong>{qTrim}</strong>"
            </span>
          </button>
        )}
        {!filtered.length && !qTrim && (
          <div
            style={{
              padding: 8,
              fontSize: 12,
              color: '#6b7280',
            }}
          >
            No hay opciones.
          </div>
        )}
        {footerHint && (
          <p
            style={{
              fontSize: 10,
              color: '#9ca3af',
              margin: '8px 8px 4px',
              lineHeight: 1.35,
              borderTop: '1px solid #f3f4f6',
              paddingTop: 8,
            }}
          >
            {footerHint}
          </p>
        )}
      </div>
    </>
  );

  return (
    <div
      ref={wrapRef}
      className={wrapClassName}
      style={{ position: 'relative', display: 'inline-block' }}
    >
      {allowEditColors && selected ? (
        <div className={className ?? 'btn-ghost'} style={triggerShellStyle}>
          <motion.button
            type="button"
            aria-label="Editar color de la etiqueta"
            disabled={disabled}
            onClick={openColorEditorFromTrigger}
            whileHover={disabled ? undefined : { scale: 1.1 }}
            whileTap={disabled ? undefined : { scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 400, damping: 22 }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 22,
              height: 22,
              padding: 0,
              border: 'none',
              borderRadius: 999,
              background: 'transparent',
              cursor: disabled ? 'not-allowed' : 'pointer',
              flexShrink: 0,
            }}
          >
            <span
              aria-hidden
              title="Editar color y nombre"
              style={{
                width: 10,
                height: 10,
                borderRadius: 999,
                backgroundColor: triggerDot,
                boxShadow: '0 0 0 1px rgba(15,23,42,0.12)',
              }}
            />
          </motion.button>
          <motion.button
            type="button"
            disabled={disabled}
            aria-haspopup="listbox"
            aria-expanded={open}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: 0,
              border: 'none',
              background: 'transparent',
              cursor: disabled ? 'not-allowed' : 'pointer',
              font: 'inherit',
            }}
            onClick={() => {
              if (disabled) return;
              setOpen((prev) => !prev);
              setQuery('');
            }}
            whileHover={disabled ? undefined : { backgroundColor: 'rgba(249,250,251,0.9)' }}
          >
            {renderPill(selected, 0)}
            {chevron}
          </motion.button>
        </div>
      ) : (
        <motion.button
          type="button"
          className={className ?? 'btn-ghost'}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            paddingInline: 10,
            paddingBlock: 4,
            borderRadius: 999,
            border: '1px solid #e5e7eb',
            backgroundColor: '#ffffff',
            minHeight: 32,
            ...style,
          }}
          onClick={() => {
            if (disabled) return;
            setOpen((prev) => !prev);
            setQuery('');
          }}
          whileHover={disabled ? undefined : { backgroundColor: '#f9fafb' }}
        >
          {selected ? (
            <>
              <span
                aria-hidden
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 999,
                  backgroundColor: triggerDot,
                  flexShrink: 0,
                }}
              />
              {renderPill(selected, 0)}
            </>
          ) : (
            <span
              style={{
                fontSize: 12,
                color: '#6b7280',
              }}
            >
              {placeholder ?? 'Seleccionar'}
            </span>
          )}
          {chevron}
        </motion.button>
      )}
      {menuInPortal && typeof document !== 'undefined'
        ? createPortal(
            <AnimatePresence>
              {open && menuPos && (
                <motion.div
                  key="ccb-menu-portal"
                  ref={menuPopoverRef}
                  initial={{ opacity: 0, scale: 0.95, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -4 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  style={{
                    position: 'fixed',
                    top: menuPos.top,
                    left: Math.min(
                      menuPos.left,
                      window.innerWidth - menuPos.minWidth - 12,
                    ),
                    minWidth: menuPos.minWidth,
                    zIndex: 10042,
                    backgroundColor: '#ffffff',
                    borderRadius: 12,
                    border: '1px solid #e5e7eb',
                    boxShadow:
                      '0 20px 45px rgba(15,23,42,0.18), 0 8px 12px rgba(15,23,42,0.12)',
                    overflow: 'hidden',
                  }}
                >
                  {renderMenuDropdownBody()}
                </motion.div>
              )}
            </AnimatePresence>,
            document.body,
          )
        : (
            <AnimatePresence>
              {open && (
                <motion.div
                  key="ccb-menu-inline"
                  ref={menuPopoverRef}
                  initial={{ opacity: 0, scale: 0.95, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -4 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  style={{
                    position: 'absolute',
                    zIndex: 10040,
                    top: '100%',
                    left: 0,
                    marginTop: 4,
                    minWidth: 220,
                    backgroundColor: '#ffffff',
                    borderRadius: 12,
                    border: '1px solid #e5e7eb',
                    boxShadow:
                      '0 20px 45px rgba(15,23,42,0.18), 0 8px 12px rgba(15,23,42,0.12)',
                    overflow: 'hidden',
                  }}
                >
                  {renderMenuDropdownBody()}
                </motion.div>
              )}
            </AnimatePresence>
          )}
      {allowEditColors &&
        editingId &&
        editingAnchor &&
        typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            <div
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 10050,
              }}
              onClick={() => {
                setEditingId(null);
                setEditingAnchor(null);
              }}
            >
              <motion.div
                key="notion-color-popover"
                role="dialog"
                aria-modal="true"
                aria-labelledby="notion-color-editor-title"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2, ease: [0, 0, 0.2, 1] }}
                style={{
                  position: 'fixed',
                  top: Math.min(editingAnchor.y, window.innerHeight - 320),
                  left: Math.min(editingAnchor.x + 8, window.innerWidth - 272),
                  zIndex: 10051,
                  backgroundColor: '#ffffff',
                  borderRadius: 16,
                  border: '1px solid #e5e7eb',
                  boxShadow:
                    '0 24px 55px rgba(15,23,42,0.2), 0 10px 24px rgba(15,23,42,0.12)',
                  padding: 16,
                  width: 256,
                  fontSize: 12,
                  transformOrigin: 'top left',
                }}
                onClick={(e) => {
                  e.stopPropagation();
                }}
              >
                <span id="notion-color-editor-title" className="sr-only">
                  Editar color y etiqueta
                </span>
                <div style={{ marginBottom: 8 }}>
                  <input
                    type="text"
                    value={editingLabel}
                    onChange={(e) => setEditingLabel(e.target.value)}
                    style={{
                      width: '100%',
                      borderRadius: 8,
                      border: '1px solid #e5e7eb',
                      paddingInline: 8,
                      paddingBlock: 4,
                      fontSize: 12,
                      outline: 'none',
                    }}
                  />
                </div>
                <div
                  style={{
                    borderRadius: 8,
                    overflow: 'hidden',
                    marginBottom: 8,
                    border: '1px solid #e5e7eb',
                  }}
                >
                  <div
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const x = Math.max(
                        0,
                        Math.min(e.clientX - rect.left, rect.width),
                      );
                      const y = Math.max(
                        0,
                        Math.min(e.clientY - rect.top, rect.height),
                      );
                      const h = (x / rect.width) * 360;
                      const s = 60 + (y / rect.height) * 20;
                      const l = 50;
                      const hex = hslToHex(h, s, l);
                      setEditingColor({ bg: hex, fg: '#111827' });
                    }}
                    style={{
                      width: '100%',
                      height: 140,
                      cursor: 'crosshair',
                      background:
                        'linear-gradient(90deg,#f97316,#facc15,#22c55e,#22d3ee,#6366f1,#ec4899), linear-gradient(180deg,rgba(255,255,255,0) 0%, #000 120%)',
                      backgroundBlendMode: 'screen',
                    }}
                  />
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 999,
                      border: '1px solid #e5e7eb',
                      backgroundColor: editingColor?.bg ?? '#e0f2fe',
                      transition: 'background-color 150ms ease-out',
                    }}
                  />
                  <div style={{ flex: 1 }}>
                    <span
                      style={{
                        display: 'block',
                        fontSize: 11,
                        color: '#6b7280',
                        marginBottom: 2,
                      }}
                    >
                      Código HEX
                    </span>
                    <input
                      type="text"
                      value={editingColor?.bg ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        const val = raw.startsWith('#') ? raw : `#${raw}`;
                        setEditingColor({ bg: val, fg: '#111827' });
                      }}
                      style={{
                        width: '100%',
                        borderRadius: 8,
                        border: '1px solid #e5e7eb',
                        paddingInline: 8,
                        paddingBlock: 4,
                        fontSize: 12,
                        outline: 'none',
                        transition:
                          'border-color 200ms ease-in-out, box-shadow 200ms ease-in-out',
                      }}
                      onFocus={(e) => {
                        e.currentTarget.style.borderColor = '#22c55e';
                        e.currentTarget.style.boxShadow =
                          '0 0 0 1px rgba(34,197,94,0.5)';
                      }}
                      onBlur={(e) => {
                        e.currentTarget.style.borderColor = '#e5e7eb';
                        e.currentTarget.style.boxShadow = 'none';
                      }}
                    />
                  </div>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                    marginTop: 10,
                    gap: 12,
                  }}
                >
                  {allowDelete && editingId && (
                    <button
                      type="button"
                      disabled={!!protectedValues?.includes(editingId)}
                      title={
                        protectedValues?.includes(editingId)
                          ? 'Este estado es del sistema y no se puede eliminar del catálogo.'
                          : 'Quitar esta opción del catálogo'
                      }
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: protectedValues?.includes(editingId)
                          ? '#9ca3af'
                          : '#dc2626',
                        cursor: protectedValues?.includes(editingId)
                          ? 'not-allowed'
                          : 'pointer',
                        fontSize: 12,
                        fontWeight: 500,
                        padding: '4px 0',
                        marginRight: 'auto',
                      }}
                      onClick={async () => {
                        if (protectedValues?.includes(editingId)) return;
                        if (
                          !window.confirm(
                            `¿Seguro que deseas eliminar "${editingLabel}"?`,
                          )
                        ) {
                          return;
                        }
                        const id = editingId;
                        if (!id) return;
                        try {
                          if (onOptionDelete) {
                            await onOptionDelete(id);
                          }
                          setLocalOptions((prev) =>
                            prev.filter((o) => o.value !== id),
                          );
                          if (persistKey) removePersistedOption(persistKey, id);
                          if (value === id) {
                            onChange('');
                          }
                          setEditingId(null);
                          setEditingAnchor(null);
                        } catch {
                          /* error en servidor */
                        }
                      }}
                    >
                      Eliminar opción
                    </button>
                  )}
                  <button
                    type="button"
                    style={{
                      border: 'none',
                      backgroundColor: '#059669',
                      color: 'white',
                      borderRadius: 999,
                      paddingInline: 16,
                      paddingBlock: 8,
                      cursor: 'pointer',
                      fontWeight: 600,
                      fontSize: 12,
                      boxShadow: '0 1px 2px rgba(15,23,42,0.08)',
                    }}
                    onClick={async () => {
                      if (!editingId) return;
                      const updated: ColorBadgeOption | null = (() => {
                        const base = effectiveOptions.find(
                          (o) => o.value === editingId,
                        );
                        if (!base) return null;
                        return {
                          ...base,
                          label: editingLabel || base.label,
                          bgColor: editingColor?.bg ?? base.bgColor,
                          textColor: editingColor?.fg ?? base.textColor,
                          dotColor: editingColor?.bg ?? base.dotColor,
                        };
                      })();
                      if (!updated) {
                        setEditingId(null);
                        setEditingAnchor(null);
                        return;
                      }
                      try {
                        if (onOptionUpdate) {
                          await onOptionUpdate(updated);
                        }
                        setLocalOptions((prev) =>
                          prev.map((o) =>
                            o.value === editingId ? updated : o,
                          ),
                        );
                        if (persistKey) savePersistedOption(persistKey, updated);
                        setEditingId(null);
                        setEditingAnchor(null);
                      } catch {
                        /* error en servidor */
                      }
                    }}
                  >
                    Guardar
                  </button>
                </div>
              </motion.div>
            </div>
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
