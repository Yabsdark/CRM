import { type FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, type PublicUser } from '../../lib/api';

export function TeamPage() {
  const qc = useQueryClient();
  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => apiFetch<PublicUser[]>('/users'),
  });

  const [supervisorId, setSupervisorId] = useState('');
  const [responsableId, setResponsableId] = useState('');

  const supervisors = users.filter((u) => u.rol === 'SUPERVISOR');
  const responsables = users.filter((u) => u.rol === 'RESPONSABLE');

  const link = useMutation({
    mutationFn: () =>
      apiFetch('/team/link', {
        method: 'POST',
        body: JSON.stringify({ supervisorId, responsableId }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team'] });
      setResponsableId('');
    },
  });

  const { data: links } = useQuery({
    queryKey: ['team-links'],
    queryFn: () =>
      apiFetch<
        {
          id: string;
          supervisor: { nombre: string; apellido: string };
          responsable: { nombre: string; apellido: string };
        }[]
      >('/team/links'),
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
        actividades).
      </p>
      <form className="stack-form" onSubmit={onSubmit}>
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
      <ul className="mini-list">
        {links?.map((l) => (
          <li key={l.id}>
            <strong>{l.supervisor.nombre}</strong> →{' '}
            <strong>{l.responsable.nombre}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
