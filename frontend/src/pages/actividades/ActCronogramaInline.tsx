import { useRef, useState, type RefObject } from 'react';
import type { Actividad } from '../../lib/api';
import { ActDatePopover } from './ActDatePopover';

function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

function parseIsoToDate(iso: string | null | undefined): Date | undefined {
  if (!iso) return undefined;
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function slaSummary(a: Actividad): { text: string; tone: 'ok' | 'warn' | 'crit' } {
  const done = a.estado === 'COMPLETADA' || a.estado === 'DADA_BAJA';
  const due = a.revisionHasta ?? a.revisionDesde;
  if (done) return { text: '—', tone: 'ok' };
  if (!due) return { text: 'Sin límite', tone: 'ok' };
  const d = new Date(`${due}T12:00:00`);
  if (Number.isNaN(d.getTime())) return { text: '—', tone: 'ok' };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  const days = Math.round((d.getTime() - today.getTime()) / 86400000);
  if (days < 0) return { text: `Atraso ${Math.abs(days)}d`, tone: 'crit' };
  if (days === 0) return { text: 'Vence hoy', tone: 'warn' };
  return { text: `En ${days}d`, tone: 'ok' };
}

type OpenField = 'inicio' | 'revision' | 'vence';

export type ActCronogramaColumnProps = {
  a: Actividad;
  canEdit: boolean;
  patchDates: {
    mutate: (p: {
      id: string;
      inicioPlaneado?: string;
      revisionDesde?: string | null;
      revisionHasta?: string | null;
    }) => void;
    isPending: boolean;
  };
  /** Vista compacta con icono (tabla actividades estilo SaaS). */
  layout?: 'default' | 'iconMilestones';
};

function FlagMilestoneIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4 22V4a1 1 0 0 1 1-1h8l3 5 3-5h2v16h-6" />
      <path d="M6 14h12" />
    </svg>
  );
}

export function ActCronogramaColumn({
  a,
  canEdit,
  patchDates,
  layout = 'default',
}: ActCronogramaColumnProps) {
  const [open, setOpen] = useState<OpenField | null>(null);
  const inicioRef = useRef<HTMLButtonElement>(null);
  const revisionRef = useRef<HTMLButtonElement>(null);
  const venceRef = useRef<HTMLButtonElement>(null);

  const sla = slaSummary(a);
  const disabled = !canEdit || patchDates.isPending;

  let anchorRef: RefObject<HTMLElement | null> = inicioRef;
  let selected: Date | undefined;
  if (open === 'inicio') {
    anchorRef = inicioRef;
    selected = parseIsoToDate(a.inicioPlaneado);
  } else if (open === 'revision') {
    anchorRef = revisionRef;
    selected = parseIsoToDate(a.revisionDesde ?? a.revisionHasta);
  } else if (open === 'vence') {
    anchorRef = venceRef;
    selected = parseIsoToDate(a.revisionHasta ?? a.revisionDesde);
  }

  const onPick = (d: Date) => {
    const iso = toIsoDate(d);
    if (open === 'inicio') {
      patchDates.mutate({ id: a.id, inicioPlaneado: iso });
    } else if (open === 'revision') {
      patchDates.mutate({ id: a.id, revisionDesde: iso });
    } else if (open === 'vence') {
      patchDates.mutate({ id: a.id, revisionHasta: iso });
    }
    setOpen(null);
  };

  if (layout === 'iconMilestones') {
    return (
      <div className="act-crono-col act-crono-col--milestones">
        <div className="flex min-w-0 gap-2.5">
          <span
            className="mt-0.5 shrink-0 text-emerald-400/90"
            aria-hidden
          >
            <FlagMilestoneIcon />
          </span>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Milestones
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-2">
              <div className="flex min-w-0 flex-col items-center gap-0.5">
                <span className="text-[8px] font-bold uppercase leading-none tracking-[0.12em] text-slate-500">
                  Inicio
                </span>
                <button
                  ref={inicioRef}
                  type="button"
                  disabled={disabled}
                  className="rounded-md border border-slate-600/50 bg-slate-900/60 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-100 shadow-sm transition hover:border-emerald-500/40 disabled:opacity-50"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (disabled) return;
                    setOpen((p) => (p === 'inicio' ? null : 'inicio'));
                  }}
                >
                  {formatDateShort(a.inicioPlaneado)}
                </button>
              </div>
              <div className="flex min-w-0 flex-col items-center gap-0.5">
                <span className="text-[8px] font-bold uppercase leading-none tracking-[0.12em] text-slate-500">
                  Revisión
                </span>
                <button
                  ref={revisionRef}
                  type="button"
                  disabled={disabled}
                  className="rounded-md border border-slate-600/50 bg-slate-900/60 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-100 shadow-sm transition hover:border-emerald-500/40 disabled:opacity-50"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (disabled) return;
                    setOpen((p) => (p === 'revision' ? null : 'revision'));
                  }}
                >
                  {formatDateShort(a.revisionDesde ?? a.revisionHasta)}
                </button>
              </div>
              <div className="flex min-w-0 flex-col items-center gap-0.5">
                <span className="text-[8px] font-bold uppercase leading-none tracking-[0.12em] text-slate-500">
                  Vence
                </span>
                <button
                  ref={venceRef}
                  type="button"
                  disabled={disabled}
                  className="rounded-md border border-slate-600/50 bg-slate-900/60 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-100 shadow-sm transition hover:border-emerald-500/40 disabled:opacity-50"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (disabled) return;
                    setOpen((p) => (p === 'vence' ? null : 'vence'));
                  }}
                >
                  {formatDateShort(a.revisionHasta ?? a.revisionDesde)}
                </button>
              </div>
            </div>
            {sla.text !== '—' ? (
              <div
                className={`act-sla-pill act-sla-pill--${sla.tone} w-fit`}
                title="Días hasta vencimiento o atraso"
              >
                {sla.text}
              </div>
            ) : null}
          </div>
        </div>
        <ActDatePopover
          open={open !== null}
          anchorRef={anchorRef}
          selected={selected}
          onSelect={onPick}
          onClose={() => setOpen(null)}
        />
      </div>
    );
  }

  return (
    <div className="act-crono-col">
      <div className="act-crono-line act-crono-line--editable">
        <span className="act-crono-k">Inicio</span>
        <button
          ref={inicioRef}
          type="button"
          disabled={disabled}
          className={`act-date-trigger${disabled ? ' act-date-trigger--disabled' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            if (disabled) return;
            setOpen((p) => (p === 'inicio' ? null : 'inicio'));
          }}
        >
          {formatDateShort(a.inicioPlaneado)}
        </button>
      </div>
      <div className="act-crono-line act-crono-line--editable">
        <span className="act-crono-k">Revisión</span>
        <button
          ref={revisionRef}
          type="button"
          disabled={disabled}
          className={`act-date-trigger${disabled ? ' act-date-trigger--disabled' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            if (disabled) return;
            setOpen((p) => (p === 'revision' ? null : 'revision'));
          }}
        >
          {formatDateShort(a.revisionDesde ?? a.revisionHasta)}
        </button>
      </div>
      <div className="act-crono-line act-crono-line--editable">
        <span className="act-crono-k">Vence</span>
        <button
          ref={venceRef}
          type="button"
          disabled={disabled}
          className={`act-date-trigger${disabled ? ' act-date-trigger--disabled' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            if (disabled) return;
            setOpen((p) => (p === 'vence' ? null : 'vence'));
          }}
        >
          {formatDateShort(a.revisionHasta ?? a.revisionDesde)}
        </button>
      </div>
      {sla.text !== '—' && (
        <div
          className={`act-sla-pill act-sla-pill--${sla.tone}`}
          title="Días hasta vencimiento o atraso"
        >
          {sla.text}
        </div>
      )}
      <ActDatePopover
        open={open !== null}
        anchorRef={anchorRef}
        selected={selected}
        onSelect={onPick}
        onClose={() => setOpen(null)}
      />
    </div>
  );
}
