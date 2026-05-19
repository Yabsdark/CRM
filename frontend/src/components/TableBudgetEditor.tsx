import { motion } from 'motion/react';
import { createPortal } from 'react-dom';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { formatCurrencyAmount } from '../lib/currency';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function formatCurrencyCompact(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return formatCurrencyAmount(value, currency);
  }
}

/** Editor inline para presupuesto/límite monetario (actividad o proyecto). */
export function TableBudgetEditor({
  amount,
  currency,
  canEdit,
  isPatching,
  onSave,
  className,
}: {
  amount: number;
  currency: string;
  canEdit: boolean;
  isPatching: boolean;
  onSave: (n: number) => void;
  /** Clases extra en el botón editable (p. ej. tema claro en CRM). */
  className?: string;
}) {
  const hintId = useId();
  const anchorRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open || !anchorRef.current) {
      setPos(null);
      return;
    }
    const r = anchorRef.current.getBoundingClientRect();
    const popW = 300;
    const left = Math.min(
      Math.max(8, r.right - popW),
      window.innerWidth - popW - 8,
    );
    const top = r.bottom + 8;
    setPos({ top: Math.max(8, top), left });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const id = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (anchorRef.current?.contains(t)) return;
      if (popRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const commit = () => {
    const raw = draft.trim().replace(',', '.');
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) {
      setDraft(String(round2(amount)));
      setOpen(false);
      return;
    }
    if (round2(n) !== round2(amount)) onSave(n);
    setOpen(false);
  };

  if (!canEdit) {
    return (
      <span className={`tabular-nums ${className ?? ''}`}>
        {formatCurrencyCompact(amount, currency)}
      </span>
    );
  }

  const portal =
    open && pos
      ? createPortal(
          <motion.div
            style={{ position: 'fixed', top: pos.top, left: pos.left, zIndex: 10060 }}
            initial={{ opacity: 0, scale: 0.97, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              ref={popRef}
              className="w-[300px] rounded-xl border border-slate-600/60 bg-slate-950/96 p-4 shadow-2xl shadow-black/50 ring-1 ring-teal-500/25 backdrop-blur-md"
              role="dialog"
              aria-label="Límite de presupuesto"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-teal-200/95">
                Límite de presupuesto
              </p>
              <p id={hintId} className="mt-1.5 text-[11px] leading-snug text-slate-400">
                Escribe el monto máximo para esta fila ({currency}).
              </p>
              <input
                ref={inputRef}
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commit();
                  }
                  if (e.key === 'Escape') setOpen(false);
                }}
                aria-describedby={hintId}
                className="mt-3 w-full rounded-lg border border-slate-600/70 bg-slate-900/90 px-3 py-2 text-[13px] tabular-nums text-slate-100 outline-none ring-teal-500/0 transition focus:border-teal-500/60 focus:ring-2 focus:ring-teal-500/25"
              />
              <motion.div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  className="rounded-lg border border-slate-600/60 bg-transparent px-3 py-1.5 text-[12px] font-medium text-slate-300 transition hover:bg-slate-800/80"
                  onClick={() => setOpen(false)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isPatching}
                  className="rounded-lg border border-teal-500/40 bg-teal-600/25 px-3 py-1.5 text-[12px] font-semibold text-teal-50 shadow-sm transition hover:bg-teal-500/35 disabled:opacity-50"
                  onClick={commit}
                >
                  Guardar
                </button>
              </motion.div>
            </div>
          </motion.div>,
          document.body,
        )
      : null;

  const btnClass =
    className ??
    'group inline-flex max-w-full shrink-0 items-center gap-1 rounded-md border border-transparent px-1 py-0.5 tabular-nums text-slate-100 transition hover:border-cyan-500/40 hover:bg-cyan-950/35 hover:text-cyan-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cyan-400/60 disabled:opacity-45';

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        disabled={isPatching}
        onClick={(e) => {
          e.stopPropagation();
          if (isPatching) return;
          if (open) {
            setOpen(false);
            return;
          }
          setDraft(String(round2(amount)));
          setOpen(true);
        }}
        title="Editar límite de presupuesto"
        className={btnClass}
      >
        <span>{formatCurrencyCompact(amount, currency)}</span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="size-3 shrink-0 text-slate-500 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"
          aria-hidden
        >
          <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM12.172 7H11V6.172L9.828 5l-2.5 2.5a1 1 0 001.414 1.414L9.828 9H11v1.828L12.172 12h1.414L16 10.586 12.172 7z" />
        </svg>
      </button>
      {portal}
    </>
  );
}
