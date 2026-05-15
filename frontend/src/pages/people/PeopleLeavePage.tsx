import { AnimatePresence, motion } from 'motion/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiFetch, type LeaveRequestDto } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

const QK_MINE = ['people', 'leave', 'mine'] as const;
const QK_PEND = ['people', 'leave', 'pending'] as const;

export function PeopleLeavePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canApprove =
    user?.rol === 'SUPERVISOR' ||
    user?.rol === 'DIRECCION' ||
    user?.rol === 'SUPERADMIN';

  const [tab, setTab] = useState<'mine' | 'approve'>(canApprove ? 'mine' : 'mine');
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [tipo, setTipo] = useState('VACACION');
  const [motivo, setMotivo] = useState('');

  const mineQ = useQuery({
    queryKey: QK_MINE,
    queryFn: () => apiFetch<LeaveRequestDto[]>('/people/leave/requests/mine'),
  });

  const pendQ = useQuery({
    queryKey: QK_PEND,
    queryFn: () => apiFetch<LeaveRequestDto[]>('/people/leave/requests/pending'),
    enabled: canApprove && tab === 'approve',
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiFetch<LeaveRequestDto>('/people/leave/requests', {
        method: 'POST',
        body: JSON.stringify({
          fechaInicio,
          fechaFin,
          tipo,
          motivo: motivo || null,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QK_MINE });
      setMotivo('');
    },
  });

  const resolveMut = useMutation({
    mutationFn: (p: { id: string; estado: 'APROBADA' | 'RECHAZADA' }) =>
      apiFetch<LeaveRequestDto>(
        `/people/leave/requests/${encodeURIComponent(p.id)}/resolve`,
        {
          method: 'PATCH',
          body: JSON.stringify({ estado: p.estado }),
        },
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QK_PEND });
      void qc.invalidateQueries({ queryKey: QK_MINE });
    },
  });

  return (
    <div className="page crm-approvals-page">
      <motion.header
        className="crm-approvals-hero"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1>Ausencias</h1>
        <p className="muted">
          Solicitudes con un solo nivel de aprobación (supervisor de equipo,
          dirección o administración según el rol del solicitante).
        </p>
      </motion.header>

      {canApprove && (
        <div className="crm-layout-tools" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className={tab === 'mine' ? 'btn-primary' : 'btn-ghost'}
            onClick={() => setTab('mine')}
          >
            Mis solicitudes
          </button>
          <button
            type="button"
            className={tab === 'approve' ? 'btn-primary' : 'btn-ghost'}
            onClick={() => setTab('approve')}
          >
            Bandeja de aprobación
          </button>
        </div>
      )}

      {tab === 'mine' && (
        <motion.section
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="crm-empty-card"
          style={{ marginBottom: 24 }}
        >
          <h3 className="h3">Nueva solicitud</h3>
          <div className="form-grid">
            <label>
              Desde
              <input
                type="date"
                className="input"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
              />
            </label>
            <label>
              Hasta
              <input
                type="date"
                className="input"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
              />
            </label>
            <label>
              Tipo
              <select
                className="input"
                value={tipo}
                onChange={(e) => setTipo(e.target.value)}
              >
                <option value="VACACION">Vacaciones</option>
                <option value="PERMISO">Permiso</option>
                <option value="INCAPACIDAD">Incapacidad</option>
                <option value="OTRO">Otro</option>
              </select>
            </label>
            <label className="span-2">
              Motivo (opcional)
              <input
                className="input"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              />
            </label>
          </div>
          <button
            type="button"
            className="btn-primary"
            disabled={
              createMut.isPending || !fechaInicio || !fechaFin
            }
            onClick={() => createMut.mutate()}
          >
            Enviar solicitud
          </button>

          <h3 className="h3" style={{ marginTop: 24 }}>
            Historial
          </h3>
          {mineQ.isLoading && <p className="muted">Cargando…</p>}
          <ul className="crm-approval-list">
            <AnimatePresence mode="popLayout">
              {(mineQ.data ?? []).map((row) => (
                <motion.li
                  key={row.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="crm-approval-card"
                >
                  <strong>
                    {row.fechaInicio} → {row.fechaFin}
                  </strong>{' '}
                  <span className="muted">· {row.tipo}</span>
                  <div>Estado: {row.estado}</div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </motion.section>
      )}

      {tab === 'approve' && canApprove && (
        <motion.section
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          {pendQ.isLoading && <p className="muted">Cargando pendientes…</p>}
          <ul className="crm-approval-list">
            <AnimatePresence mode="popLayout">
              {(pendQ.data ?? []).map((row) => (
                <motion.li
                  key={row.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="crm-approval-card"
                >
                  <div>
                    <strong>
                      {row.usuario
                        ? `${row.usuario.nombre} ${row.usuario.apellido}`
                        : row.idUsuario}
                    </strong>
                  </div>
                  <div>
                    {row.fechaInicio} → {row.fechaFin} · {row.tipo}
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() =>
                        resolveMut.mutate({ id: row.id, estado: 'APROBADA' })
                      }
                    >
                      Aprobar
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() =>
                        resolveMut.mutate({ id: row.id, estado: 'RECHAZADA' })
                      }
                    >
                      Rechazar
                    </button>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </motion.section>
      )}
    </div>
  );
}
