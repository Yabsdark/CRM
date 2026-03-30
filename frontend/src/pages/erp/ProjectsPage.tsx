import { motion } from 'motion/react';
import { type FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, type Company, type Project } from '../../lib/api';

export function ProjectsPage() {
  const qc = useQueryClient();

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => apiFetch<Company[]>('/companies'),
  });

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => apiFetch<Project[]>('/projects'),
  });

  const [idEmpresa, setIdEmpresa] = useState('');
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState('POR_HORA');
  const [inicio, setInicio] = useState(() => new Date().toISOString().slice(0, 10));
  const [fin, setFin] = useState(() => new Date().toISOString().slice(0, 10));

  const create = useMutation({
    mutationFn: () =>
      apiFetch<Project>('/projects', {
        method: 'POST',
        body: JSON.stringify({
          idEmpresa,
          nombreProyecto: nombre,
          tipoFacturacion: tipo,
          presupuestoVenta: 0,
          horasPlaneadasBase: 0,
          fechaInicio: inicio,
          fechaFinPlan: fin,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects'] });
      setNombre('');
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!idEmpresa) {
      return;
    }
    create.mutate();
  }

  return (
    <div className="page">
      <h1>Proyectos / encargos (ERP)</h1>
      <p className="muted">Operación ligada a la empresa cliente.</p>

      <motion.form
        className="stack-form"
        onSubmit={onSubmit}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        <label>
          Empresa
          <select
            value={idEmpresa}
            onChange={(e) => setIdEmpresa(e.target.value)}
            required
          >
            <option value="">Selecciona…</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.razonSocial}
              </option>
            ))}
          </select>
        </label>
        <label>
          Nombre del proyecto
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            required
          />
        </label>
        <label>
          Tipo de facturación
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="PRECIO_FIJO">Precio fijo</option>
            <option value="POR_HORA">Tiempo y materiales</option>
            <option value="IGUALA">Iguala / retainer</option>
          </select>
        </label>
        <div className="row">
          <label>
            Inicio
            <input
              type="date"
              value={inicio}
              onChange={(e) => setInicio(e.target.value)}
            />
          </label>
          <label>
            Fin plan
            <input type="date" value={fin} onChange={(e) => setFin(e.target.value)} />
          </label>
        </div>
        <button type="submit" disabled={create.isPending || !idEmpresa}>
          {create.isPending ? 'Creando…' : 'Crear proyecto'}
        </button>
      </motion.form>

      {create.isError && <p className="error">{(create.error as Error).message}</p>}

      <h2>Listado</h2>
      {isLoading ? (
        <p className="muted">Cargando…</p>
      ) : (
        <ul className="list">
          {projects.map((p, i) => (
            <motion.li
              key={p.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
            >
              <strong>{p.nombreProyecto}</strong>
              <span className="muted">
                {p.estado} · {p.tipoFacturacion} · {p.empresa?.razonSocial ?? '—'}
              </span>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}
