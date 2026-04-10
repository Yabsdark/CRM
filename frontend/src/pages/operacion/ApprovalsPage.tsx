import { AnimatePresence, motion } from 'motion/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, type ApprovalRequestDto } from '../../lib/api';
import { crmCapabilities } from '../../lib/crmCapabilities';
import { Navigate } from 'react-router-dom';

const QK = ['approvals', 'pending'] as const;

export function ApprovalsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const rol = user?.rol;
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [decision, setDecision] = useState<'APROBADA' | 'RECHAZADA' | null>(
    null,
  );
  const [comentario, setComentario] = useState('');

  const { data = [], isLoading } = useQuery({
    queryKey: QK,
    queryFn: () => apiFetch<ApprovalRequestDto[]>('/approvals/pending'),
    enabled: crmCapabilities.approvals.reviewQueue(rol),
  });

  const resolveMut = useMutation({
    mutationFn: (p: {
      id: string;
      decision: 'APROBADA' | 'RECHAZADA';
      comentario?: string;
    }) =>
      apiFetch<ApprovalRequestDto>(
        `/approvals/${encodeURIComponent(p.id)}/resolver`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            decision: p.decision,
            comentarioResolucion: p.comentario,
          }),
        },
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QK });
      setConfirmId(null);
      setDecision(null);
      setComentario('');
    },
  });

  if (!crmCapabilities.approvals.reviewQueue(rol)) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="page crm-approvals-page">
      <header className="crm-approvals-hero">
        <h1>Aprobaciones pendientes</h1>
        <p className="muted">
          Cambios sensibles que requieren validación según nivel (supervisión o
          dirección). Al aprobar o rechazar queda registro de quién decidió.
        </p>
      </header>

      {isLoading && <p className="muted">Cargando solicitudes…</p>}

      {!isLoading && data.length === 0 && (
        <motion.div
          className="crm-empty-card"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <p>No hay solicitudes pendientes en tu bandeja.</p>
        </motion.div>
      )}

      <ul className="crm-approval-list">
        <AnimatePresence mode="popLayout">
          {data.map((row) => (
            <motion.li
              key={row.id}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              className="crm-approval-card"
            >
              <div className="crm-approval-card__head">
                <span className="crm-approval-card__tipo">{row.tipo}</span>
                <span className="crm-approval-card__nivel muted small">
                  Nivel: {row.nivelRequerido}
                </span>
              </div>
              <p className="muted small">
                Solicitante:{' '}
                {row.solicitante
                  ? `${row.solicitante.nombre} ${row.solicitante.apellido}`
                  : '—'}
              </p>
              {row.comentarioSolicitud && (
                <p className="crm-approval-card__sol">{row.comentarioSolicitud}</p>
              )}
              <pre className="crm-approval-card__payload">
                {JSON.stringify(row.payload, null, 2)}
              </pre>
              <div className="crm-approval-card__actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setConfirmId(row.id);
                    setDecision('APROBADA');
                  }}
                >
                  Aprobar
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    setConfirmId(row.id);
                    setDecision('RECHAZADA');
                  }}
                >
                  Rechazar
                </button>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <AnimatePresence>
        {confirmId && decision && (
          <motion.div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="modal modal-sm crm-approval-confirm"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.2 }}
            >
              <h2>
                {decision === 'APROBADA'
                  ? 'Confirmar aprobación'
                  : 'Confirmar rechazo'}
              </h2>
              <p className="muted small">
                Esta acción quedará registrada con tu usuario.
              </p>
              <label className="stack-tight">
                Comentario (opcional)
                <textarea
                  rows={3}
                  value={comentario}
                  onChange={(e) => setComentario(e.target.value)}
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    setConfirmId(null);
                    setDecision(null);
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={resolveMut.isPending}
                  onClick={() =>
                    resolveMut.mutate({
                      id: confirmId,
                      decision,
                      comentario: comentario.trim() || undefined,
                    })
                  }
                >
                  {resolveMut.isPending ? 'Guardando…' : 'Confirmar'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
