import { useEffect, useRef, useState } from 'react';
import {
  formatDecimalHoursAsHM,
  parseHoursInputToDecimal,
} from '../../lib/hoursFormat';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export type ActHorasInlineProps = {
  reg: number;
  plan: number;
  pct: number | null;
  canEditPlan: boolean;
  canOpenRegisterHours: boolean;
  isPatching: boolean;
  onPatchPlan: (duracionEstimadaHoras: number) => void;
  onOpenRegisterHours: () => void;
};

export function ActHorasInline({
  reg,
  plan,
  pct,
  canEditPlan,
  canOpenRegisterHours,
  isPatching,
  onPatchPlan,
  onOpenRegisterHours,
}: ActHorasInlineProps) {
  const [editingPlan, setEditingPlan] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const disabledPlan = !canEditPlan || isPatching;
  const disabledReg = !canOpenRegisterHours || isPatching;

  useEffect(() => {
    if (editingPlan) inputRef.current?.focus();
  }, [editingPlan]);

  const startEditPlan = () => {
    if (disabledPlan) return;
    setDraft(formatDecimalHoursAsHM(plan));
    setEditingPlan(true);
  };

  const commitPlan = () => {
    const n = parseHoursInputToDecimal(draft);
    if (n === null || n < 0) {
      setEditingPlan(false);
      return;
    }
    if (round2(n) !== round2(plan)) onPatchPlan(n);
    setEditingPlan(false);
  };

  const planTitle = canEditPlan
    ? 'Editar horas planificadas (formato horas:minutos, ej. 2:45)'
    : undefined;
  const regTitle = canOpenRegisterHours
    ? 'Registrar horas (manual o desde el menú ⋯)'
    : undefined;

  return (
    <div className="flex items-baseline justify-between gap-2 text-[12px] text-slate-400">
      <div className="flex min-w-0 flex-wrap items-baseline gap-0.5 tabular-nums text-slate-200">
        {canOpenRegisterHours ? (
          <button
            type="button"
            disabled={disabledReg}
            title={regTitle}
            className={`act-date-trigger max-w-[6rem] shrink-0${disabledReg ? ' act-date-trigger--disabled' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              if (disabledReg) return;
              onOpenRegisterHours();
            }}
          >
            {formatDecimalHoursAsHM(reg)}h
          </button>
        ) : (
          <span className="shrink-0 tabular-nums">
            {formatDecimalHoursAsHM(reg)}h
          </span>
        )}
        <span className="text-slate-500">/</span>
        {editingPlan ? (
          <input
            ref={inputRef}
            type="text"
            inputMode="text"
            autoComplete="off"
            placeholder="0:00"
            disabled={disabledPlan}
            title={planTitle}
            aria-label="Horas planificadas (horas:minutos)"
            className="min-w-[5.25rem] max-w-[7rem] rounded-md border border-cyan-500/35 bg-slate-950/80 px-1.5 py-0.5 text-[12px] tabular-nums text-slate-100 outline-none ring-cyan-400/30 focus-visible:ring-2"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitPlan();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setEditingPlan(false);
              }
            }}
            onBlur={() => commitPlan()}
          />
        ) : (
          <button
            type="button"
            disabled={disabledPlan}
            title={planTitle}
            className={`act-date-trigger max-w-[6rem] shrink-0${disabledPlan ? ' act-date-trigger--disabled' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              startEditPlan();
            }}
          >
            {formatDecimalHoursAsHM(plan)}h
          </button>
        )}
      </div>
      {pct !== null && (
        <span className="shrink-0 text-slate-500">{pct}%</span>
      )}
    </div>
  );
}
