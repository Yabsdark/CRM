import { type FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, type PublicUser } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

type TeamLink = {
  id: string;
  idSupervisor: string;
  idResponsable: string;
  supervisor: { id: string; nombre: string; apellido: string };
  responsable: { id: string; nombre: string; apellido: string };
};

export function TeamPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const uid = user?.id;

  const { data: users = [] } = useQuery({
    queryKey: ['users', uid],
    queryFn: () => apiFetch<PublicUser[]>('/users'),
    enabled: !!uid,
    staleTime: 60_000,
  });

  const [supervisorId, setSupervisorId] = useState('');
  const [responsableId, setResponsableId] = useState('');
  const [editingLink, setEditingLink] = useState<{
    supervisorId: string;
    responsableId: string;
  } | null>(null);
  const [newSupervisorId, setNewSupervisorId] = useState('');

  const supervisors = users.filter((u) => u.rol === 'SUPERVISOR');
  const responsables = users.filter((u) => u.rol === 'RESPONSABLE');

  const link = useMutation({
    mutationFn: () =>
      apiFetch('/team/link', {
        method: 'POST',
        body: JSON.stringify({ supervisorId, responsableId }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team-links'] });
      setResponsableId('');
    },
  });

  const unlink = useMutation({
    mutationFn: (body: { supervisorId: string; responsableId: string }) =>
      apiFetch('/team/link', {
        method: 'DELETE',
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['team-links'] }),
  });

  const reassign = useMutation({
    mutationFn: async (p: {
      oldSupervisorId: string;
      responsableId: string;
      newSupervisorId: string;
    }) => {
      await apiFetch('/team/link', {
        method: 'DELETE',
        body: JSON.stringify({
          supervisorId: p.oldSupervisorId,
          responsableId: p.responsableId,
        }),
      });
      await apiFetch('/team/link', {
        method: 'POST',
        body: JSON.stringify({
          supervisorId: p.newSupervisorId,
          responsableId: p.responsableId,
        }),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team-links'] });
      setEditingLink(null);
      setNewSupervisorId('');
    },
  });

  const { data: links } = useQuery({
    queryKey: ['team-links', uid],
    queryFn: () => apiFetch<TeamLink[]>('/team/links'),
    enabled: !!uid,
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supervisorId || !responsableId) {
      return;
    }
    link.mutate();
  }

  return (
    <div className="page">
      <h1>Equipo</h1>
      <p className="muted">
        Define qué supervisores revisan a qué responsables para la asignación y
        seguimiento de actividades. Mantén la tabla limpia quitando vínculos que ya
        no apliquen.
      </p>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: '35%' }}>Supervisor</th>
              <th style={{ width: '35%' }}>Responsable</th>
              <th style={{ width: '30%' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr className="team-row-new">
              <td>
                <label className="inline small-label">
                  <span className="muted small">Nuevo vínculo · Supervisor</span>
                  <select
                    value={supervisorId}
                    onChange={(e) => setSupervisorId(e.target.value)}
                  >
                    <option value="">Selecciona supervisor…</option>
                    {supervisors.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nombre} {s.apellido}
                      </option>
                    ))}
                  </select>
                </label>
              </td>
              <td>
                <label className="inline small-label">
                  <span className="muted small">Nuevo vínculo · Responsable</span>
                  <select
                    value={responsableId}
                    onChange={(e) => setResponsableId(e.target.value)}
                  >
                    <option value="">Selecciona responsable…</option>
                    {responsables.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.nombre} {r.apellido}
                      </option>
                    ))}
                  </select>
                </label>
              </td>
              <td>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={link.isPending || !supervisorId || !responsableId}
                  onClick={onSubmit}
                >
                  Vincular
                </button>
              </td>
            </tr>
            {links && links.length === 0 && (
              <tr>
                <td colSpan={3}>
                  <p className="muted small">
                    No hay vínculos todavía. Usa la fila superior para crear el
                    primero.
                  </p>
                </td>
              </tr>
            )}
            {links?.map((l) => {
              const sid = l.supervisor?.id ?? l.idSupervisor;
              const rid = l.responsable?.id ?? l.idResponsable;
              return (
                <tr key={l.id}>
                  <td>
                    <strong>{l.supervisor.nombre}</strong> {l.supervisor.apellido}
                  </td>
                  <td>
                    <strong>{l.responsable.nombre}</strong> {l.responsable.apellido}
                  </td>
                  <td>
                    <div className="actions-inline">
                      <button
                        type="button"
                        className="btn-ghost sm"
                        disabled={unlink.isPending || reassign.isPending}
                        onClick={() => {
                          setEditingLink({ supervisorId: sid, responsableId: rid });
                          setNewSupervisorId(sid);
                        }}
                      >
                        Cambiar supervisor
                      </button>
                      <button
                        type="button"
                        className="btn-ghost sm"
                        disabled={unlink.isPending}
                        onClick={() => {
                          if (
                            confirm('¿Quitar este vínculo supervisor–responsable?')
                          ) {
                            unlink.mutate({ supervisorId: sid, responsableId: rid });
                          }
                        }}
                      >
                        Quitar
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editingLink && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal modal-sm">
            <h2>Cambiar supervisor</h2>
            <p className="muted small">
              El responsable se mantiene; solo cambia qué supervisor lo revisa.
            </p>
            <form
              className="stack-tight"
              onSubmit={(e) => {
                e.preventDefault();
                if (
                  !newSupervisorId ||
                  newSupervisorId === editingLink.supervisorId
                ) {
                  setEditingLink(null);
                  return;
                }
                reassign.mutate({
                  oldSupervisorId: editingLink.supervisorId,
                  responsableId: editingLink.responsableId,
                  newSupervisorId,
                });
              }}
            >
              <label>
                Nuevo supervisor
                <select
                  value={newSupervisorId}
                  onChange={(e) => setNewSupervisorId(e.target.value)}
                  required
                >
                  <option value="">—</option>
                  {supervisors.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombre} {s.apellido}
                    </option>
                  ))}
                </select>
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    setEditingLink(null);
                    setNewSupervisorId('');
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={reassign.isPending}
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
