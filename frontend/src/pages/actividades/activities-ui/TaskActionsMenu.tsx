import { AnimatePresence, motion } from 'motion/react';
import {
  useEffect,
  useRef,
  type Dispatch,
  type SetStateAction,
} from 'react';
import {
  canEditActividadPadreComoGestor,
  userIsActivityResponsable,
} from '../../../lib/actividadPermissions';
import type { Actividad } from '../../../lib/api';
import { isSuperadmin, type UserRole } from '../../../lib/roles';

export function TaskActionsMenu({
  a,
  rol,
  userId,
  actMenuId,
  setActMenuId,
  startT,
  stopT,
  setTimeModal,
  setDiaTrabajo,
  setHorasManual,
  baja,
  hardDelete,
  canDarDeBaja = canEditActividadPadreComoGestor(rol),
  buttonClassName = 'flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/60 text-slate-300 transition hover:border-teal-500/40 hover:bg-slate-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400/70',
  menuClassName = 'absolute right-0 top-full z-30 mt-1 min-w-[11rem] overflow-hidden rounded-lg border border-slate-700/90 bg-slate-950 py-1 shadow-xl ring-1 ring-black/40',
}: {
  a: Actividad;
  rol: UserRole | undefined;
  userId: string | undefined;
  actMenuId: string | null;
  setActMenuId: Dispatch<SetStateAction<string | null>>;
  startT: { mutate: (id: string) => void };
  stopT: { mutate: (id: string) => void };
  setTimeModal: (id: string | null) => void;
  setDiaTrabajo: (d: string) => void;
  setHorasManual: (n: number) => void;
  baja: { mutate: (id: string) => void };
  hardDelete: { mutate: (id: string) => void };
  /** Dar de baja / operaciones destructivas de actividad padre: solo gestión. */
  canDarDeBaja?: boolean;
  buttonClassName?: string;
  menuClassName?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const showTimer =
    rol === 'RESPONSABLE' && userIsActivityResponsable(a, userId);

  useEffect(() => {
    if (actMenuId !== a.id) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setActMenuId(null);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [actMenuId, a.id, setActMenuId]);

  return (
    <div ref={wrapRef} className="relative flex justify-end">
      <button
        type="button"
        className={buttonClassName}
        aria-label="Más acciones"
        aria-expanded={actMenuId === a.id}
        onClick={(e) => {
          e.stopPropagation();
          setActMenuId((prev) => (prev === a.id ? null : a.id));
        }}
      >
        ⋯
      </button>
      <AnimatePresence>
        {actMenuId === a.id && (
          <motion.div
            className={menuClassName}
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
          >
            {showTimer && (
              <>
                <button
                  type="button"
                  className="block w-full px-3 py-2 text-left text-[13px] text-slate-200 hover:bg-slate-800/90"
                  onClick={() => {
                    startT.mutate(a.id);
                    setActMenuId(null);
                  }}
                >
                  ▶ Iniciar temporizador
                </button>
                <button
                  type="button"
                  className="block w-full px-3 py-2 text-left text-[13px] text-slate-200 hover:bg-slate-800/90"
                  onClick={() => {
                    stopT.mutate(a.id);
                    setActMenuId(null);
                  }}
                >
                  ■ Detener temporizador
                </button>
                <button
                  type="button"
                  className="block w-full px-3 py-2 text-left text-[13px] text-slate-200 hover:bg-slate-800/90"
                  onClick={() => {
                    setTimeModal(a.id);
                    setDiaTrabajo(new Date().toISOString().slice(0, 10));
                    setHorasManual(1);
                    setActMenuId(null);
                  }}
                >
                  Registrar horas…
                </button>
              </>
            )}
            {canDarDeBaja ? (
              <button
                type="button"
                className="block w-full px-3 py-2 text-left text-[13px] text-rose-200 hover:bg-rose-950/40"
                onClick={() => {
                  if (
                    confirm(
                      '¿Dar de baja esta actividad? (no se elimina del sistema)',
                    )
                  ) {
                    baja.mutate(a.id);
                  }
                  setActMenuId(null);
                }}
              >
                Dar de baja
              </button>
            ) : null}
            {isSuperadmin(rol) && (
              <button
                type="button"
                className="block w-full px-3 py-2 text-left text-[13px] text-rose-200 hover:bg-rose-950/40"
                onClick={() => {
                  if (
                    confirm(
                      '¿Eliminar permanentemente? Solo la cuenta de administración global puede hacerlo.',
                    )
                  ) {
                    hardDelete.mutate(a.id);
                  }
                  setActMenuId(null);
                }}
              >
                Eliminar
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
