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
      <h1>Equipo supervisor → responsables</h1>
      <p className="muted">
        Vincula qué supervisores revisan a qué responsables (para asignación de
        actividades). Puedes quitar un vínculo cuando ya no aplique.
      </p>
      <form className="stack-form team-form" onSubmit={onSubmit}>
        <label>
          Supervisor
          <select
            value={supervisorId}
            onChange={(e) => setSupervisorId(e.target.value)}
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
        <label>
          Responsable
          <select
            value={responsableId}
            onChange={(e) => setResponsableId(e.target.value)}
            required
          >
            <option value="">—</option>
            {responsables.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nombre} {r.apellido}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn-primary" disabled={link.isPending}>
          Vincular
        </button>
      </form>

      <h2>Enlaces actuales</h2>
      {links && links.length === 0 && (
        <p className="muted">No hay vínculos todavía.</p>
      )}
      <ul className="team-links-list">
        {links?.map((l) => {
          const sid = l.supervisor?.id ?? l.idSupervisor;
          const rid = l.responsable?.id ?? l.idResponsable;
          return (
            <li key={l.id} className="team-link-row">
              <span>
                <strong>{l.supervisor.nombre}</strong> {l.supervisor.apellido} →{' '}
                <strong>{l.responsable.nombre}</strong> {l.responsable.apellido}
              </span>
              <span className="team-link-actions">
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
                      confirm(
                        '¿Quitar este vínculo supervisor–responsable?',
                      )
                    ) {
                      unlink.mutate({ supervisorId: sid, responsableId: rid });
                    }
                  }}
                >
                  Quitar
                </button>
              </span>
            </li>
          );
        })}
      </ul>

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
