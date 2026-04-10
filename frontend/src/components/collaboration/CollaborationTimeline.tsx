import { AnimatePresence, motion } from 'motion/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  apiFetch,
  type Actividad,
  type CollaborationEntryDto,
  type CollaborationTipo,
} from '../../lib/api';
import { crmCapabilities } from '../../lib/crmCapabilities';
import type { UserRole } from '../../lib/roles';
import { useAuth } from '../../context/AuthContext';

const TIPO_LABEL: Record<CollaborationTipo, string> = {
  COMMENT: 'Comentario',
  INTERNAL_NOTE: 'Nota interna',
  EVIDENCE_META: 'Evidencia / adjunto',
};

function fmtWhen(iso: string) {
  try {
    const d = new Date(iso);
    return d.toLocaleString('es-MX', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

export function CollaborationTimeline({
  activity,
  rol,
  onClose,
}: {
  activity: Actividad;
  rol: UserRole | undefined;
  onClose?: () => void;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const qk = ['collaboration', 'activity', activity.id] as const;
  const { data = [], isLoading, isError, error } = useQuery({
    queryKey: qk,
    queryFn: () =>
      apiFetch<CollaborationEntryDto[]>(
        `/collaboration/actividad/${encodeURIComponent(activity.id)}`,
      ),
    enabled: !!user?.id,
  });

  const [tipo, setTipo] = useState<CollaborationTipo>('COMMENT');
  const [cuerpo, setCuerpo] = useState('');

  const tiposPermitidos = useMemo(() => {
    const t: CollaborationTipo[] = ['COMMENT'];
    if (crmCapabilities.collaboration.internalNote(rol)) t.push('INTERNAL_NOTE');
    if (crmCapabilities.collaboration.evidenceMeta(rol)) t.push('EVIDENCE_META');
    return t;
  }, [rol]);

  const createMut = useMutation({
    mutationFn: () =>
      apiFetch<CollaborationEntryDto>(
        `/collaboration/actividad/${encodeURIComponent(activity.id)}`,
        {
          method: 'POST',
          body: JSON.stringify({
            tipo,
            cuerpo: cuerpo.trim(),
            ...(tipo === 'EVIDENCE_META'
              ? {
                  adjuntos: [
                    {
                      name: 'evidencia-pendiente',
                      estado: 'pendiente_almacenamiento',
                    },
                  ],
                }
              : {}),
          }),
        },
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk });
      setCuerpo('');
    },
  });

  return (
    <div className="crm-collab">
      <div className="crm-collab__head">
        <div>
          <h3 className="crm-collab__title">Colaboración</h3>
          <p className="crm-collab__sub muted small">
            {activity.titulo} · {activity.empresa?.razonSocial ?? '—'}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            className="crm-collab__close"
            onClick={onClose}
            aria-label="Cerrar"
          >
            ×
          </button>
        )}
      </div>

      <div className="crm-collab__composer">
        <label className="crm-collab__label">
          Tipo
          <select
            className="crm-collab__select"
            value={tipo}
            onChange={(e) => setTipo(e.target.value as CollaborationTipo)}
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
          placeholder="Escribe un comentario, nota o referencia a evidencia…"
          value={cuerpo}
          onChange={(e) => setCuerpo(e.target.value)}
        />
        <p className="muted small">
          Los archivos reales se enlazarán cuando el almacenamiento esté
          conectado; por ahora se registra la referencia en el historial.
        </p>
        <button
          type="button"
          className="btn-primary crm-collab__send"
          disabled={!cuerpo.trim() || createMut.isPending}
          onClick={() => createMut.mutate()}
        >
          {createMut.isPending ? 'Enviando…' : 'Registrar'}
        </button>
        {createMut.isError && (
          <p className="crm-collab__err small">
            {(createMut.error as Error).message}
          </p>
        )}
      </div>

      <div className="crm-collab__feed" role="log" aria-live="polite">
        {isLoading && (
          <div className="crm-collab__skeleton" aria-hidden>
            <span />
            <span />
            <span />
          </div>
        )}
        {isError && (
          <p className="muted small">
            No se pudo cargar el historial: {(error as Error).message}
          </p>
        )}
        {!isLoading && !data.length && (
          <motion.p
            className="crm-collab__empty"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
          >
            Aún no hay comentarios. Sé el primero en dejar trazabilidad aquí.
          </motion.p>
        )}
        <AnimatePresence initial={false}>
          {data.map((row) => (
            <motion.article
              key={row.id}
              layout
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.18 }}
              className="crm-collab__entry"
            >
              <header className="crm-collab__entry-head">
                <span className="crm-collab__entry-type">
                  {TIPO_LABEL[row.tipo]}
                </span>
                <time dateTime={row.createdAt}>{fmtWhen(row.createdAt)}</time>
              </header>
              <p className="crm-collab__entry-body">{row.cuerpo}</p>
              <footer className="crm-collab__entry-foot muted small">
                {row.autor
                  ? `${row.autor.nombre} ${row.autor.apellido}`
                  : 'Autor'}
                {row.adjuntos?.length ? ` · ${row.adjuntos.length} adjunto(s)` : ''}
              </footer>
            </motion.article>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
