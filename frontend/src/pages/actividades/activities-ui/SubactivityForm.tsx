import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PublicUser } from '../../../lib/api';
import {
  DEFAULT_ACTIVITY_PRIORIDAD,
  type ActivityPrioridad,
} from '../activityPrioridad';
import { PrioridadSelect } from '../PrioridadSelect';

export type SubactivityFormSubmit = {
  titulo: string;
  idResponsable: string;
  prioridad: ActivityPrioridad;
};

type ResponsableOption = PublicUser & { rol: 'RESPONSABLE' };

function fullName(person: { nombre?: string | null; apellido?: string | null }): string {
  return `${person.nombre ?? ''} ${person.apellido ?? ''}`.trim();
}

function initials(name: string): string {
  const chunks = name.split(/\s+/).filter(Boolean);
  if (!chunks.length) return '?';
  return chunks
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function TitleInput({
  value,
  onChange,
  surfaceLight,
}: {
  value: string;
  onChange: (value: string) => void;
  surfaceLight: boolean;
}) {
  return (
    <motion.input
      layout
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Anadir nueva subactividad..."
      className={
        surfaceLight
          ? 'h-11 w-full appearance-none rounded-xl border border-slate-200 bg-white px-3.5 text-[13px] text-slate-900 shadow-sm placeholder:text-slate-400 transition focus:border-cyan-500/50 focus:outline-none focus:ring-2 focus:ring-cyan-400/20'
          : 'subactivity-dark-input h-11 w-full appearance-none rounded-xl border border-slate-700/65 !bg-slate-900/95 px-3.5 text-[13px] !text-slate-100 shadow-[inset_0_1px_0_rgba(148,163,184,0.08)] placeholder:text-slate-500/85 transition focus:border-cyan-400/50 focus:outline-none focus:ring-2 focus:ring-cyan-400/20'
      }
    />
  );
}

function PrimaryActionButton({
  disabled,
  onClick,
  loading,
}: {
  disabled: boolean;
  onClick: () => void;
  loading: boolean;
}) {
  return (
    <motion.button
      whileHover={disabled ? undefined : { y: -1, boxShadow: '0 8px 22px rgba(20,184,166,0.26)' }}
      whileTap={disabled ? undefined : { scale: 0.985 }}
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="h-10 w-full whitespace-nowrap rounded-xl border border-teal-300/40 bg-gradient-to-r from-teal-500/90 to-emerald-400/90 px-4 text-[12px] font-semibold text-white shadow-[0_8px_20px_rgba(16,185,129,0.25)] transition disabled:cursor-not-allowed disabled:border-slate-700/70 disabled:bg-slate-800/70 disabled:text-slate-400 disabled:shadow-none"
    >
      {loading ? 'Guardando...' : 'Agregar subactividad'}
    </motion.button>
  );
}

function AssigneeSelect({
  options,
  value,
  onChange,
  surfaceLight,
}: {
  options: ResponsableOption[];
  value: string;
  onChange: (value: string) => void;
  surfaceLight: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const selected = useMemo(
    () => options.find((option) => option.id === value) ?? null,
    [options, value],
  );

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, []);

  return (
    <div ref={rootRef} className="relative min-w-0 w-full">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={
          surfaceLight
            ? 'flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 text-left text-[12px] text-slate-800 shadow-sm transition hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/25'
            : 'flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-slate-700/65 bg-slate-900/85 px-3 text-left text-[12px] text-slate-200 transition hover:border-slate-600/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/30'
        }
      >
        <span className="flex min-w-0 items-center gap-2">
          {selected ? (
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-500/20 text-[10px] font-semibold text-violet-100 ring-1 ring-violet-400/30">
              {initials(fullName(selected))}
            </span>
          ) : (
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-700/60 text-[10px] font-semibold text-slate-300 ring-1 ring-slate-600/70">
              ?
            </span>
          )}
          <span className="truncate">
            {selected ? fullName(selected) : 'Asignar responsable'}
          </span>
        </span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.16 }}
          className="text-slate-500"
          aria-hidden
        >
          ▾
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.985 }}
            transition={{ duration: 0.16 }}
            className={
              surfaceLight
                ? 'absolute left-0 top-[calc(100%+0.35rem)] z-50 max-h-52 w-full min-w-[12rem] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg ring-1 ring-slate-200/90'
                : 'absolute left-0 top-[calc(100%+0.35rem)] z-50 max-h-52 w-full min-w-[12rem] overflow-y-auto rounded-xl border border-slate-700/70 bg-slate-950/95 p-1.5 shadow-[0_16px_36px_rgba(2,6,23,0.62)] ring-1 ring-slate-700/50 backdrop-blur'
            }
          >
            {options.map((option) => {
              const optionLabel = fullName(option);
              const active = option.id === value;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    onChange(option.id);
                    setOpen(false);
                  }}
                  className={`mb-1 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12px] transition last:mb-0 ${
                    active
                      ? surfaceLight
                        ? 'bg-cyan-50 text-cyan-900 ring-1 ring-cyan-300/70'
                        : 'bg-cyan-500/17 text-cyan-100 ring-1 ring-cyan-500/35'
                      : surfaceLight
                        ? 'text-slate-700 hover:bg-slate-50'
                        : 'text-slate-200 hover:bg-slate-800/70'
                  }`}
                >
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ring-1 ${
                      active
                        ? 'bg-cyan-500/22 text-cyan-50 ring-cyan-400/35'
                        : 'bg-violet-500/20 text-violet-100 ring-violet-400/28'
                    }`}
                  >
                    {initials(optionLabel)}
                  </span>
                  <span className="truncate">{optionLabel}</span>
                  {active && (
                    <span className="ml-auto text-[10px] font-semibold text-cyan-200">
                      Seleccionado
                    </span>
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function SubactivityForm({
  responsableOptions,
  defaultResponsableId,
  isSubmitting,
  onSubmit,
  forceResponsableId,
  surfaceLight = false,
}: {
  responsableOptions: PublicUser[];
  defaultResponsableId: string;
  isSubmitting: boolean;
  onSubmit: (payload: SubactivityFormSubmit) => Promise<void>;
  /** Si se define, no se elige otro responsable (flujo responsable → solo yo). */
  forceResponsableId?: string;
  surfaceLight?: boolean;
}) {
  const [titulo, setTitulo] = useState('');
  const [idResponsable, setIdResponsable] = useState(
    forceResponsableId ?? defaultResponsableId,
  );
  const [prioridad, setPrioridad] = useState<ActivityPrioridad>(
    DEFAULT_ACTIVITY_PRIORIDAD,
  );
  const [error, setError] = useState('');

  const responsableRows = useMemo(
    () =>
      responsableOptions.filter(
        (u): u is ResponsableOption => u.rol === 'RESPONSABLE',
      ),
    [responsableOptions],
  );

  async function submit() {
    const cleanTitle = titulo.trim();
    if (!cleanTitle) {
      setError('Escribe un titulo para la subactividad.');
      return;
    }
    const rid = forceResponsableId ?? idResponsable;
    if (!rid) {
      setError('Selecciona un responsable.');
      return;
    }
    setError('');
    try {
      await onSubmit({ titulo: cleanTitle, idResponsable: rid, prioridad });
      setTitulo('');
      setPrioridad(DEFAULT_ACTIVITY_PRIORIDAD);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo crear la subactividad. Intenta de nuevo.',
      );
    }
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={
        surfaceLight
          ? 'rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm ring-1 ring-slate-200/80'
          : 'rounded-2xl border border-slate-800/75 bg-gradient-to-br from-[#0a142f]/75 to-[#060f24]/80 p-3.5 ring-1 ring-slate-800/40'
      }
    >
      <label className="mb-2 block">
        <span
          className={`mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] ${
            surfaceLight ? 'text-slate-500' : 'text-slate-500'
          }`}
        >
          Nueva subactividad
        </span>
        <TitleInput value={titulo} onChange={setTitulo} surfaceLight={surfaceLight} />
      </label>

      <div className="grid grid-cols-1 gap-2.5">
        {forceResponsableId ? (
          <p
            className={
              surfaceLight
                ? 'rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[12px] text-slate-600'
                : 'rounded-xl border border-slate-700/60 bg-slate-900/70 px-3 py-2 text-[12px] text-slate-300'
            }
          >
            Responsable:{' '}
            <span className={surfaceLight ? 'font-semibold text-slate-900' : 'font-semibold text-slate-100'}>
              tú
            </span>
          </p>
        ) : (
          <AssigneeSelect
            options={responsableRows}
            value={idResponsable}
            onChange={setIdResponsable}
            surfaceLight={surfaceLight}
          />
        )}
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Prioridad
          </span>
          <PrioridadSelect
            value={prioridad}
            onChange={setPrioridad}
            disabled={isSubmitting}
            surfaceLight={surfaceLight}
            className="w-full"
          />
        </label>
        <PrimaryActionButton
          onClick={submit}
          loading={isSubmitting}
          disabled={isSubmitting || !titulo.trim()}
        />
      </div>

      {error ? (
        <p className={`mt-2 text-[11px] ${surfaceLight ? 'text-rose-600' : 'text-rose-300'}`}>
          {error}
        </p>
      ) : (
        <p className={`mt-2 text-[10px] ${surfaceLight ? 'text-slate-500' : 'text-slate-500/90'}`}>
          Se crea como hija de esta actividad, no en la lista principal.
        </p>
      )}
    </motion.div>
  );
}
