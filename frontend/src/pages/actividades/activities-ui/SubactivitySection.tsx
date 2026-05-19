import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { ColorBadgeOption } from '../../../components/CreatableColorBadge';
import {
  canEditActividadOperativa,
  userIsActivityResponsable,
} from '../../../lib/actividadPermissions';
import type { Actividad, ActividadPersona, PublicUser } from '../../../lib/api';
import type { UserRole } from '../../../lib/roles';
import { isAtrasadaAct } from '../activitiesDashboardSelectors';
import { SubactivityForm, type SubactivityFormSubmit } from './SubactivityForm';
import { SubactivityItem } from './SubactivityItem';

function subactivityRollup(subactivities: Actividad[]) {
  let completadas = 0;
  let atrasadas = 0;
  for (const s of subactivities) {
    if (s.estado === 'COMPLETADA') completadas += 1;
    else if (isAtrasadaAct(s)) atrasadas += 1;
  }
  return {
    total: subactivities.length,
    completadas,
    pendientes: subactivities.length - completadas,
    atrasadas,
  };
}

function SubactivityStats({
  total,
  completadas,
  pendientes,
  atrasadas,
  surfaceLight = false,
}: {
  total: number;
  completadas: number;
  pendientes: number;
  atrasadas: number;
  surfaceLight?: boolean;
}) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
      <span
        className={
          surfaceLight
            ? 'rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 font-medium text-slate-800'
            : 'rounded-full border border-slate-700/70 bg-slate-900/80 px-2 py-0.5 font-medium text-slate-200'
        }
      >
        {total} total
      </span>
      <span
        className={
          surfaceLight
            ? 'rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-900'
            : 'rounded-full border border-emerald-700/45 bg-emerald-900/35 px-2 py-0.5 font-medium text-emerald-100'
        }
      >
        {completadas} completadas
      </span>
      <span
        className={
          surfaceLight
            ? 'rounded-full border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700'
            : 'rounded-full border border-slate-700/65 bg-slate-800/75 px-2 py-0.5 font-medium text-slate-300'
        }
      >
        {pendientes} pendientes
      </span>
      {atrasadas > 0 && (
        <span
          className={
            surfaceLight
              ? 'rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-medium text-rose-900'
              : 'rounded-full border border-rose-700/45 bg-rose-900/35 px-2 py-0.5 font-medium text-rose-200'
          }
        >
          {atrasadas} atrasadas
        </span>
      )}
    </div>
  );
}

function SubactivityEmptyState({ surfaceLight = false }: { surfaceLight?: boolean }) {
  return (
    <motion.div
      key="subactivities-empty"
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className={
        surfaceLight
          ? 'rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center'
          : 'rounded-2xl border border-dashed border-slate-700/70 bg-slate-950/45 px-4 py-5 text-center'
      }
    >
      <p
        className={
          surfaceLight
            ? 'text-[13px] font-medium text-slate-800'
            : 'text-[13px] font-medium text-slate-200'
        }
      >
        No hay subactividades
      </p>
      <p
        className={
          surfaceLight ? 'mt-1 text-[11px] text-slate-600' : 'mt-1 text-[11px] text-slate-500'
        }
      >
        Comienza creando una para iniciar el seguimiento operativo.
      </p>
    </motion.div>
  );
}

export function SubactivitySection({
  parentActivity,
  subactivities,
  canManage,
  rol,
  userId,
  opcionesEstado,
  estadoCatalog,
  onEstadoCatalogCreate,
  onEstadoCatalogUpdate,
  onEstadoCatalogDelete,
  patchSubactivityFields,
  responsableOptions,
  misSupervisoresLocal,
  isCreating,
  onCreate,
  patchDatesPending = false,
  onUpdateSubactivityDates,
  onOpenRegisterHours,
  forceCreateSubResponsableId,
  /** Acordeón controlado (p. ej. botón «Añadir subactividad» en el pie de la tarjeta Kanban). */
  expanded,
  onExpandedChange,
  surfaceLight = false,
}: {
  parentActivity: Actividad;
  subactivities: Actividad[];
  canManage: boolean;
  rol: UserRole | undefined;
  userId: string | undefined;
  /** Si viene, la nueva subactividad solo puede asignarse a este usuario (API lo exige). */
  forceCreateSubResponsableId?: string;
  expanded?: boolean;
  onExpandedChange?: (open: boolean) => void;
  opcionesEstado: (r: UserRole | undefined) => string[];
  estadoCatalog: ColorBadgeOption[];
  onEstadoCatalogCreate: (opt: ColorBadgeOption) => Promise<void>;
  onEstadoCatalogUpdate: (opt: ColorBadgeOption) => Promise<void>;
  onEstadoCatalogDelete: (codigo: string) => Promise<void>;
  patchSubactivityFields: {
    mutate: (p: { id: string; body: Record<string, unknown> }) => void;
    isPending: boolean;
  };
  responsableOptions: PublicUser[];
  misSupervisoresLocal: ActividadPersona[];
  isCreating: boolean;
  onCreate: (payload: SubactivityFormSubmit) => Promise<void>;
  patchDatesPending?: boolean;
  onUpdateSubactivityDates?: (payload: {
    id: string;
    inicioPlaneado?: string;
    revisionDesde?: string | null;
    revisionHasta?: string | null;
  }) => void;
  onOpenRegisterHours?: (activityId: string) => void;
  /** Tarjeta en modo claro (Kanban / dashboard). */
  surfaceLight?: boolean;
}) {
  const controlled = typeof onExpandedChange === 'function';
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlled ? Boolean(expanded) : internalOpen;
  const setOpen = (next: boolean) => {
    if (controlled) onExpandedChange!(next);
    else setInternalOpen(next);
  };
  const rollup = useMemo(() => subactivityRollup(subactivities), [subactivities]);

  return (
    <section
      className={
        surfaceLight ? 'border-t border-slate-200 pt-3' : 'border-t border-slate-800/55 pt-3'
      }
    >
      <button
        type="button"
        className={
          surfaceLight
            ? 'flex w-full items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-left shadow-sm ring-1 ring-slate-200/80 transition hover:border-slate-300 hover:bg-slate-50'
            : 'flex w-full items-center justify-between gap-2 rounded-2xl border border-slate-800/80 bg-gradient-to-r from-[#0a1430]/70 to-[#071125]/70 px-3.5 py-2.5 text-left ring-1 ring-slate-800/35 transition hover:border-slate-700/80 hover:bg-slate-900/55'
        }
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="min-w-0 flex-1">
          <span
            className={
              surfaceLight
                ? 'text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500'
                : 'text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500'
            }
          >
            Subactividades
          </span>
          <SubactivityStats {...rollup} surfaceLight={surfaceLight} />
        </span>
        <motion.span
          aria-hidden
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.18 }}
          className={
            surfaceLight
              ? 'inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600'
              : 'inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-700/70 bg-slate-900/65 text-slate-400'
          }
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4 fill-current" focusable="false">
            <path d="M5.2 7.8a.75.75 0 0 1 1.06 0L10 11.54l3.74-3.74a.75.75 0 1 1 1.06 1.06l-4.27 4.27a.75.75 0 0 1-1.06 0L5.2 8.86a.75.75 0 0 1 0-1.06Z" />
          </svg>
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key={`subactivity-section-${parentActivity.id}`}
            initial={{ height: 0, opacity: 0, y: -2 }}
            animate={{ height: 'auto', opacity: 1, y: 0 }}
            exit={{ height: 0, opacity: 0, y: -2 }}
            transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
            className="overflow-hidden"
          >
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              className={
                surfaceLight
                  ? 'relative mt-2.5 space-y-3 overflow-visible rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 shadow-sm ring-1 ring-slate-200/70'
                  : 'relative mt-2.5 space-y-3 overflow-visible rounded-2xl border border-slate-800/75 bg-gradient-to-br from-[#08142f]/50 to-[#060d1e]/65 p-3.5 ring-1 ring-slate-800/30'
              }
            >
              {canManage && (
                <SubactivityForm
                  responsableOptions={responsableOptions}
                  defaultResponsableId={parentActivity.idResponsable}
                  isSubmitting={isCreating}
                  onSubmit={onCreate}
                  forceResponsableId={forceCreateSubResponsableId}
                  surfaceLight={surfaceLight}
                />
              )}
              <AnimatePresence mode="popLayout" initial={false}>
                {subactivities.length === 0 ? (
                  <SubactivityEmptyState surfaceLight={surfaceLight} />
                ) : (
                  <motion.div key="subactivities-list" layout className="space-y-2">
                    {subactivities.map((sub, index) => {
                      const canEditThis = canEditActividadOperativa(
                        rol,
                        sub,
                        userId,
                      );
                      return (
                        <SubactivityItem
                          key={sub.id}
                          activity={sub}
                          index={index}
                          rol={rol}
                          userId={userId}
                          opcionesEstado={opcionesEstado}
                          estadoCatalog={estadoCatalog}
                          onEstadoCatalogCreate={onEstadoCatalogCreate}
                          onEstadoCatalogUpdate={onEstadoCatalogUpdate}
                          onEstadoCatalogDelete={onEstadoCatalogDelete}
                          onPatchFields={patchSubactivityFields.mutate}
                          patchFieldsPending={patchSubactivityFields.isPending}
                          responsableOptions={responsableOptions}
                          misSupervisoresLocal={misSupervisoresLocal}
                          canEditFields={canEditThis}
                          canEditDates={canEditThis}
                          patchDatesPending={patchDatesPending}
                          onUpdateDates={onUpdateSubactivityDates}
                          onOpenRegisterHours={
                            onOpenRegisterHours &&
                            rol === 'RESPONSABLE' &&
                            userIsActivityResponsable(sub, userId)
                              ? onOpenRegisterHours
                              : undefined
                          }
                          surfaceLight={surfaceLight}
                        />
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
