import { AnimatePresence, motion } from 'motion/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  apiFetch,
  type CollaborationEntryDto,
  type CollaborationTipo,
  type Project,
} from '../../lib/api';
import type { UserRole } from '../../lib/roles';
import { crmCapabilities } from '../../lib/crmCapabilities';

const TIPO_LABEL: Record<CollaborationTipo, string> = {
  COMMENT: 'Comentario',
  INTERNAL_NOTE: 'Nota interna',
  EVIDENCE_META: 'Evidencia',
};

export function ProjectCollaborationPanel({
  project,
  rol,
  open,
  onClose,
}: {
  project: Project | null;
  rol: UserRole | undefined;
  open: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [tipo, setTipo] = useState<CollaborationTipo>('COMMENT');
  const [cuerpo, setCuerpo] = useState('');
  const pid = project?.id ?? '';
  const qk = ['collaboration', 'project', pid] as const;
  const { data = [] } = useQuery({
    queryKey: qk,
    queryFn: () => apiFetch<CollaborationEntryDto[]>(`/collaboration/proyecto/${pid}`),
    enabled: open && !!pid,
  });
  const createMut = useMutation({
    mutationFn: () =>
      apiFetch<CollaborationEntryDto>(`/collaboration/proyecto/${pid}`, {
        method: 'POST',
        body: JSON.stringify({
          tipo,
          cuerpo: cuerpo.trim(),
          ...(tipo === 'EVIDENCE_META'
            ? { adjuntos: [{ name: 'evidencia-pendiente', estado: 'placeholder' }] }
            : {}),
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk });
      setCuerpo('');
    },
  });

  if (!project) return null;
  const allowInternal = crmCapabilities.collaboration.internalNote(rol);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="crm-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            className="crm-drawer-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.24, ease: [0.4, 0, 0.2, 1] }}
          >
            <div className="crm-collab">
              <div className="crm-collab__head">
                <div>
                  <h3 className="crm-collab__title">Colaboración de proyecto</h3>
                  <p className="muted small">{project.nombreProyecto}</p>
                </div>
                <button type="button" className="crm-collab__close" onClick={onClose}>
                  ×
                </button>
              </div>
              <div className="crm-collab__composer">
                <select
                  className="crm-collab__select"
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value as CollaborationTipo)}
                >
                  <option value="COMMENT">{TIPO_LABEL.COMMENT}</option>
                  {allowInternal && (
                    <option value="INTERNAL_NOTE">{TIPO_LABEL.INTERNAL_NOTE}</option>
                  )}
                  <option value="EVIDENCE_META">{TIPO_LABEL.EVIDENCE_META}</option>
                </select>
                <textarea
                  className="crm-collab__textarea"
                  rows={3}
                  value={cuerpo}
                  onChange={(e) => setCuerpo(e.target.value)}
                  placeholder="Comentario, acuerdo o evidencia..."
                />
                <button
                  type="button"
                  className="btn-primary"
                  disabled={!cuerpo.trim() || createMut.isPending}
                  onClick={() => createMut.mutate()}
                >
                  Registrar
                </button>
              </div>
              <div className="crm-collab__feed">
                {!data.length && (
                  <p className="crm-collab__empty">Sin registros aún para este proyecto.</p>
                )}
                {data.map((row) => (
                  <article key={row.id} className="crm-collab__entry">
                    <header className="crm-collab__entry-head">
                      <span className="crm-collab__entry-type">{TIPO_LABEL[row.tipo]}</span>
                      <time>{new Date(row.createdAt).toLocaleString('es-MX')}</time>
                    </header>
                    <p className="crm-collab__entry-body">{row.cuerpo}</p>
                  </article>
                ))}
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
