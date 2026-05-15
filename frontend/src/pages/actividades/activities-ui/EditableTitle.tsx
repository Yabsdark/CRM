import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';

const VARIANT = {
  /** Subactividad / filas compactas */
  inline: {
    box: 'text-[13px] font-semibold leading-5',
    viewText: 'text-slate-200',
    inputText: 'text-slate-100',
    viewHover: 'hover:text-slate-50',
    minH: 'min-h-[1.75rem]',
  },
  /** Título principal en tarjeta de actividad */
  card: {
    box: 'text-lg font-bold leading-snug tracking-tight',
    viewText: 'text-slate-50',
    inputText: 'text-slate-50',
    viewHover: 'hover:text-slate-100',
    minH: 'min-h-[1.75rem]',
  },
} as const;

/** Opacidad sola (sin scale) para evitar “rastro”/doble capa con overflow en tarjetas. */
const TITLE_CROSSFADE = {
  duration: 0.14,
  ease: [0.4, 0, 0.2, 1] as const,
};

export type EditableTitleVariant = keyof typeof VARIANT;

/** Misma caja tipográfica en vista y edición para evitar saltos de layout. */
function titleShell(variant: EditableTitleVariant): string {
  const v = VARIANT[variant];
  return `w-full max-w-full rounded-md px-1.5 py-0.5 text-left ${v.box}`;
}

export type EditableTitleProps = {
  value: string;
  /** Se llama solo si el texto recortado cambió respecto a `value`. */
  onCommit: (next: string) => void;
  editable?: boolean;
  disabled?: boolean;
  /** Identificador estable por fila (p. ej. id de actividad) para keys de animación. */
  instanceId: string;
  className?: string;
  /** `inline`: subactividades; `card`: titular de tarjeta de actividad. */
  variant?: EditableTitleVariant;
  /** Permite varias líneas (subactividades con título largo). */
  allowWrap?: boolean;
  /** Texto y campo de edición para tarjetas en modo claro (fondo blanco). */
  lightSurface?: boolean;
};

function PencilIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

export function EditableTitle({
  value,
  onCommit,
  editable = true,
  disabled = false,
  instanceId,
  className = '',
  variant = 'inline',
  allowWrap = false,
  lightSurface = false,
}: EditableTitleProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const base = VARIANT[variant];
  const v = lightSurface
    ? variant === 'card'
      ? {
          ...base,
          viewText: 'text-slate-900',
          inputText: 'text-slate-900',
          viewHover: 'hover:text-slate-950',
        }
      : {
          ...base,
          viewText: 'text-slate-800',
          inputText: 'text-slate-900',
          viewHover: 'hover:text-slate-950',
        }
    : base;
  const shell = titleShell(variant);
  const wrapView = allowWrap ? 'whitespace-normal break-words' : 'truncate';
  const wrapStatic = allowWrap ? 'whitespace-normal break-words' : 'truncate';

  const startEdit = () => {
    if (!editable || disabled) return;
    setDraft(value);
    setEditing(true);
  };

  const cancel = () => {
    setDraft(value);
    setEditing(false);
  };

  const commit = () => {
    const next = draft.trim();
    if (!next) {
      cancel();
      return;
    }
    if (next !== value) onCommit(next);
    setEditing(false);
  };

  if (!editable) {
    return (
      <span
        className={`${shell} block ${wrapStatic} ${v.viewText} ${className}`}
        title={value}
      >
        {value}
      </span>
    );
  }

  if (disabled && !editing) {
    return (
      <span
        className={`${shell} block ${wrapStatic} ${v.viewText} ${className}`}
        title={value}
      >
        {value}
      </span>
    );
  }

  const editFieldClass = lightSurface
    ? `${shell} border border-slate-200 bg-white ${v.inputText} shadow-sm outline-none ring-0 transition-[background-color,box-shadow] placeholder:text-slate-400 focus:border-blue-400/60 focus:bg-slate-50 focus:ring-2 focus:ring-blue-500/25`
    : `${shell} border-0 bg-slate-800/45 ${v.inputText} shadow-none outline-none ring-0 transition-[background-color,box-shadow] placeholder:text-slate-500 focus:bg-slate-800/65 focus:ring-2 focus:ring-emerald-500/45`;

  return (
    <div className={`relative min-w-0 isolation-isolate ${className}`}>
      <AnimatePresence mode="wait" initial={false}>
        {editing ? (
          allowWrap ? (
            <motion.textarea
              key={`${instanceId}-edit-area`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={TITLE_CROSSFADE}
              value={draft}
              rows={2}
              autoFocus
              autoComplete="off"
              spellCheck={false}
              aria-label="Editar título"
              title="Clic fuera o Ctrl+Enter para guardar · Esc cancelar"
              disabled={disabled}
              onChange={(e) => setDraft(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  commit();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  cancel();
                }
              }}
              className={`${editFieldClass} min-h-[2.75rem] resize-y`}
            />
          ) : (
            <motion.input
              key={`${instanceId}-edit`}
              type="text"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={TITLE_CROSSFADE}
              value={draft}
              autoFocus
              autoComplete="off"
              spellCheck={false}
              aria-label="Editar título"
              disabled={disabled}
              onChange={(e) => setDraft(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commit();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  cancel();
                }
              }}
              className={editFieldClass}
            />
          )
        ) : (
          <motion.button
            key={`${instanceId}-view`}
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={TITLE_CROSSFADE}
            disabled={disabled}
            title={value}
            onClick={(e) => {
              e.stopPropagation();
              startEdit();
            }}
            className={`${shell} group relative flex ${v.minH} cursor-text gap-1 ${allowWrap ? 'items-start' : 'items-center'} ${allowWrap ? '' : 'truncate'} ${v.viewText} text-left transition-colors ${lightSurface ? 'hover:bg-slate-100/90' : 'hover:bg-slate-800/40'} ${v.viewHover} disabled:cursor-not-allowed disabled:opacity-60`}
          >
            <span className={`min-w-0 flex-1 text-left ${wrapView}`}>{value}</span>
            <span
              className={`pointer-events-none shrink-0 opacity-0 transition-opacity group-hover:opacity-80 ${lightSurface ? 'text-slate-400' : 'text-slate-500'} ${allowWrap ? 'mt-0.5 self-start' : ''}`}
              aria-hidden
            >
              <PencilIcon />
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
