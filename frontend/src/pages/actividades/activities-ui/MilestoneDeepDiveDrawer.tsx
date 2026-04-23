import { AnimatePresence, motion } from 'motion/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import {
  apiFetch,
  type Actividad,
  type CollaborationEntryDto,
  type CollaborationTipo,
} from '../../../lib/api';
import { crmCapabilities } from '../../../lib/crmCapabilities';
import type { UserRole } from '../../../lib/roles';

export type MilestoneStepKey = 'inicio' | 'rev' | 'vence' | 'riesgo';

const TIPO_LABEL: Record<CollaborationTipo, string> = {
  COMMENT: 'Comentario',
  INTERNAL_NOTE: 'Nota interna',
  EVIDENCE_META: 'Evidencia / adjunto',
};

function hitoPrefix(key: MilestoneStepKey): string {
  return `[Hito:${key}]`;
}

function stripHitoPrefix(cuerpo: string): string {
  return cuerpo.replace(/^\[Hito:[^\]]+\]\s*/i, '').trim() || cuerpo;
}

function fmtWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString('es-MX', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

function milestoneTitle(key: MilestoneStepKey, label: string): string {
  const m: Record<MilestoneStepKey, string> = {
    inicio: 'Milestone / inicio',
    rev: 'Revisión (fecha planificada)',
    vence: 'Vence (fecha tope)',
    riesgo: 'Estado y riesgo',
  };
  return m[key] ?? label;
}

export function MilestoneDeepDiveDrawer({
  open,
  activity,
  stepKey,
  stepLabel,
  rol,
  onClose,
}: {
  open: boolean;
  activity: Actividad | null;
  stepKey: MilestoneStepKey | null;
  stepLabel: string;
  rol: UserRole | undefined;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const qk = ['collaboration', 'activity', activity?.id] as const;
  const enabled = open && !!activity?.id && !!user?.id;

  const { data = [], isLoading, isError, error } = useQuery({
    queryKey: qk,
    queryFn: () =>
      apiFetch<CollaborationEntryDto[]>(
        `/collaboration/actividad/${encodeURIComponent(activity!.id)}`,
      ),
    enabled,
  });

  const filtered = useMemo(() => {
    if (!stepKey) return [];
    const p = hitoPrefix(stepKey);
    return data.filter(
      (row) =>
        row.cuerpo.includes(p) ||
        row.cuerpo.toLowerCase().startsWith(p.toLowerCase()),
    );
  }, [data, stepKey]);

  const evidencias = useMemo(
    () => filtered.filter((r) => r.tipo === 'EVIDENCE_META'),
    [filtered],
  );

  const historial = useMemo(
    () => filtered.filter((r) => r.tipo !== 'EVIDENCE_META'),
    [filtered],
  );

  const [tipo, setTipo] = useState<CollaborationTipo>('COMMENT');
  const [cuerpo, setCuerpo] = useState('');

  const tiposPermitidos = useMemo(() => {
    const t: CollaborationTipo[] = ['COMMENT'];
    if (crmCapabilities.collaboration.internalNote(rol)) t.push('INTERNAL_NOTE');
    if (crmCapabilities.collaboration.evidenceMeta(rol)) t.push('EVIDENCE_META');
    return t;
  }, [rol]);

  const createMut = useMutation({
    mutationFn: () => {
      if (!activity || !stepKey) throw new Error('Sin actividad');
      const body = `${hitoPrefix(stepKey)} ${cuerpo.trim()}`;
      return apiFetch<CollaborationEntryDto>(
        `/collaboration/actividad/${encodeURIComponent(activity.id)}`,
        {
          method: 'POST',
          body: JSON.stringify({
            tipo,
            cuerpo: body,
            ...(tipo === 'EVIDENCE_META'
              ? {
                  adjuntos: [
                    {
                      name: `evidencia-${stepKey}`,
                      estado: 'pendiente_almacenamiento',
                    },
                  ],
                }
              : {}),
          }),
        },
      );
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk });
      setCuerpo('');
    },
  });

  const title =
    activity && stepKey
      ? milestoneTitle(stepKey, stepLabel)
      : 'Detalle del hito';

  return (
    <AnimatePresence>
      {open && activity && stepKey && (
        <>
          <motion.div
            key="backdrop"
            className="crm-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            aria-hidden
          />
          <motion.aside
            key="panel"
            className="crm-drawer-panel act-milestone-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="act-milestone-drawer-title"
            initial={{ x: '100%', opacity: 0.92 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.92 }}
            transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
          >
            <div className="crm-collab">
              <div className="crm-collab__head">
                <div>
                  <h3
                    id="act-milestone-drawer-title"
                    className="crm-collab__title"
                  >
                    {title}
                  </h3>
                  <p className="crm-collab__sub muted small">
                    {activity.titulo} · {activity.empresa?.razonSocial ?? '—'}
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-slate-500">
                    Historial y comentarios filtrados por este hito. Lo que
                    envíes desde aquí queda etiquetado automáticamente para este
                    paso.
                  </p>
                </div>
                <button
                  type="button"
                  className="crm-collab__close"
                  onClick={onClose}
                  aria-label="Cerrar"
                >
                  ×
                </button>
              </div>

              <div className="crm-collab__composer">
                <label className="crm-collab__label">
                  Tipo
                  <select
                    className="crm-collab__select"
                    value={tipo}
                    onChange={(e) =>
                      setTipo(e.target.value as CollaborationTipo)
                    }
                  >
                    {tiposPermitidos.map((t) => (
                      <option key={t} value={t}>
                        {TIPO_LABEL[t]}
                      </option>
                    ))}
                  </select>
                </label>
                <textarea
                  className="crm-collab__textarea"
                  rows={3}
                  placeholder="Comentario del equipo, nota interna o referencia a evidencia…"
                  value={cuerpo}
                  onChange={(e) => setCuerpo(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-primary crm-collab__send"
                  disabled={!cuerpo.trim() || createMut.isPending}
                  onClick={() => createMut.mutate()}
                >
                  {createMut.isPending ? 'Enviando…' : 'Registrar en este hito'}
                </button>
                {createMut.isError && (
                  <p className="crm-collab__err small">
                    {(createMut.error as Error).message}
                  </p>
                )}
              </div>

              <section className="mt-4 border-t border-slate-800/80 pt-4">
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Evidencias ({evidencias.length})
                </h4>
                {evidencias.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Sin evidencias registradas para este hito.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {evidencias.map((row) => (
                      <li
                        key={row.id}
                        className="rounded-lg border border-slate-800/80 bg-slate-900/40 px-3 py-2 text-xs text-slate-300"
                      >
                        <p className="font-medium text-slate-200">
                          {stripHitoPrefix(row.cuerpo)}
                        </p>
                        <p className="mt-1 text-[10px] text-slate-500">
                          {fmtWhen(row.createdAt)} ·{' '}
                          {row.autor
                            ? `${row.autor.nombre} ${row.autor.apellido}`
                            : 'Autor'}
                          {row.adjuntos?.length
                            ? ` · ${row.adjuntos.length} adjunto(s)`
                            : ''}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <div className="crm-collab__feed mt-4" role="log">
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Historial del paso
                </h4>
                {isLoading && (
                  <div className="crm-collab__skeleton" aria-hidden>
                    <span />
                    <span />
                  </div>
                )}
                {isError && (
                  <p className="muted small">
                    {(error as Error).message}
                  </p>
                )}
                {!isLoading && historial.length === 0 && (
                  <p className="text-xs text-slate-500">
                    Aún no hay entradas etiquetadas para este hito.
                  </p>
                )}
                <AnimatePresence initial={false}>
                  {historial.map((row) => (
                    <motion.article
                      key={row.id}
                      layout
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="crm-collab__entry"
                    >
                      <header className="crm-collab__entry-head">
                        <span className="crm-collab__entry-type">
                          {TIPO_LABEL[row.tipo]}
                        </span>
                        <time dateTime={row.createdAt}>
                          {fmtWhen(row.createdAt)}
                        </time>
                      </header>
                      <p className="crm-collab__entry-body">
                        {stripHitoPrefix(row.cuerpo)}
                      </p>
                      <footer className="crm-collab__entry-foot muted small">
                        {row.autor
                          ? `${row.autor.nombre} ${row.autor.apellido}`
                          : 'Autor'}
                      </footer>
                    </motion.article>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
