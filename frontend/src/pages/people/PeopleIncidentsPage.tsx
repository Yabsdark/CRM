import { AnimatePresence, motion } from 'motion/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, type HrIncidentDto, type PublicUser } from '../../lib/api';

const QK = ['people', 'incidents'] as const;

export function PeopleIncidentsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canAssign =
    user?.rol === 'SUPERVISOR' ||
    user?.rol === 'DIRECCION' ||
    user?.rol === 'SUPERADMIN';
  const canEditIncident = (row: HrIncidentDto) =>
    canAssign || row.idAutor === user?.id;
  const [filterEstado, setFilterEstado] = useState('');
  const [filterTipo, setFilterTipo] = useState('');
  const [incidentTipo, setIncidentTipo] = useState('OTRO');
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [showForm, setShowForm] = useState(false);

  const queryKey = useMemo(
    () => [...QK, filterEstado, filterTipo] as const,
    [filterEstado, filterTipo],
  );

  const { data = [], isLoading } = useQuery({
    queryKey: queryKey,
    queryFn: () => {
      const q = new URLSearchParams();
      if (filterEstado) q.set('estado', filterEstado);
      if (filterTipo) q.set('tipo', filterTipo);
      const s = q.toString();
      return apiFetch<HrIncidentDto[]>(
        `/people/incidents${s ? `?${s}` : ''}`,
      );
    },
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users', 'picker'],
    queryFn: () => apiFetch<PublicUser[]>('/users'),
    enabled: canAssign,
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiFetch<HrIncidentDto>('/people/incidents', {
        method: 'POST',
        body: JSON.stringify({
          tipo: incidentTipo,
          titulo,
          descripcion,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QK });
      setTitulo('');
      setDescripcion('');
      setShowForm(false);
    },
  });

  const patchMut = useMutation({
    mutationFn: (p: { id: string; body: Record<string, unknown> }) =>
      apiFetch<HrIncidentDto>(`/people/incidents/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify(p.body),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: QK }),
  });

  return (
    <div className="page crm-approvals-page">
      <motion.header
        className="crm-approvals-hero"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1>Incidencias</h1>
        <p className="muted">
          Registro operativo o de talento. Asigna a un responsable para dar
          seguimiento; recibirá notificación en el centro de avisos.
        </p>
      </motion.header>

      <div className="crm-layout-tools" style={{ marginBottom: 16 }}>
        <button
          type="button"
          className="btn-primary"
          onClick={() => setShowForm((v) => !v)}
        >
          {showForm ? 'Cerrar formulario' : 'Nueva incidencia'}
        </button>
        <select
          className="input"
          value={filterEstado}
          onChange={(e) => setFilterEstado(e.target.value)}
          aria-label="Filtrar por estado"
        >
          <option value="">Estado (todos)</option>
          <option value="ABIERTO">Abierto</option>
          <option value="EN_CURSO">En curso</option>
          <option value="CERRADO">Cerrado</option>
        </select>
        <select
          className="input"
          value={filterTipo}
          onChange={(e) => setFilterTipo(e.target.value)}
          aria-label="Filtrar por tipo"
        >
          <option value="">Tipo (todos)</option>
          <option value="RRHH">RRHH</option>
          <option value="OPERACION">Operación</option>
          <option value="OTRO">Otro</option>
        </select>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.div
            className="crm-empty-card"
            style={{ marginBottom: 20 }}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <h3 className="h3">Alta rápida</h3>
            <div className="form-grid">
              <label>
                Tipo
                <select
                  className="input"
                  value={incidentTipo}
                  onChange={(e) => setIncidentTipo(e.target.value)}
                >
                  <option value="RRHH">RRHH</option>
                  <option value="OPERACION">Operación</option>
                  <option value="OTRO">Otro</option>
                </select>
              </label>
              <label className="span-2">
                Título
                <input
                  className="input"
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                />
              </label>
              <label className="span-2">
                Descripción
                <textarea
                  className="input"
                  rows={3}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                />
              </label>
            </div>
            <button
              type="button"
              className="btn-primary"
              disabled={createMut.isPending || titulo.length < 3}
              onClick={() => createMut.mutate()}
            >
              Guardar
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {isLoading && <p className="muted">Cargando…</p>}

      <ul className="crm-approval-list">
        <AnimatePresence mode="popLayout">
          {data.map((row) => (
            <motion.li
              key={row.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              className="crm-approval-card"
            >
              <div className="crm-approval-card__head">
                <span>{row.titulo}</span>
                <span className="muted small">
                  {row.estado} · {row.tipo}
                </span>
              </div>
              <p className="small">{row.descripcion}</p>
              <p className="muted small">
                Autor:{' '}
                {row.autor
                  ? `${row.autor.nombre} ${row.autor.apellido}`
                  : row.idAutor}
              </p>
              {canAssign && (
                <label className="small">
                  Asignado
                  <select
                    className="input"
                    value={row.idAsignado ?? ''}
                    onChange={(e) =>
                      patchMut.mutate({
                        id: row.id,
                        body: {
                          idAsignado: e.target.value || null,
                        },
                      })
                    }
                  >
                    <option value="">—</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nombre} {u.apellido} ({u.rol})
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {(['ABIERTO', 'EN_CURSO', 'CERRADO'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className="btn-ghost"
                    disabled={!canEditIncident(row)}
                    title={
                      !canEditIncident(row)
                        ? 'No puedes cambiar el estado de esta incidencia'
                        : undefined
                    }
                    onClick={() =>
                      patchMut.mutate({ id: row.id, body: { estado: st } })
                    }
                  >
                    {st}
                  </button>
                ))}
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
