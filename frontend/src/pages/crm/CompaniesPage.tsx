import { motion } from 'motion/react';
import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, type Company } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../lib/roles';

export function CompaniesPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const rol = user?.rol as UserRole | undefined;
  const puedeAlta = rol === 'DIRECCION' || rol === 'SUPERADMIN';
  const { data: companies = [], isLoading } = useQuery({
    queryKey: ['companies'],
    queryFn: () => apiFetch<Company[]>('/companies'),
    staleTime: 60_000,
  });

  const [razonSocial, setRazon] = useState('');
  const [rfc, setRfc] = useState('');

  const create = useMutation({
    mutationFn: () =>
      apiFetch<Company>('/companies', {
        method: 'POST',
        body: JSON.stringify({
          razonSocial: razonSocial,
          rfcIdentificacionFiscal: rfc || undefined,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['companies'] });
      setRazon('');
      setRfc('');
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    create.mutate();
  }

  return (
    <div className="page">
      <h1>Empresas (CRM)</h1>
      <p className="muted">Maestro de clientes corporativos.</p>

      {puedeAlta && (
        <motion.form
          className="inline-form"
          onSubmit={onSubmit}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <input
            placeholder="Razón social"
            value={razonSocial}
            onChange={(e) => setRazon(e.target.value)}
            required
          />
          <input
            placeholder="RFC (opcional)"
            value={rfc}
            onChange={(e) => setRfc(e.target.value)}
          />
          <button type="submit" className="btn-primary" disabled={create.isPending}>
            {create.isPending ? 'Guardando…' : 'Alta empresa'}
          </button>
        </motion.form>
      )}

      {puedeAlta && create.isError && (
        <p className="error">{(create.error as Error).message}</p>
      )}

      {isLoading ? (
        <p className="muted">Cargando…</p>
      ) : (
        <ul className="list">
          {companies.map((c, i) => (
            <motion.li
              key={c.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
            >
              <Link to={`/crm/empresas/${c.id}`}>
                <strong>{c.razonSocial}</strong>
                <span className="muted">
                  {c.rfcIdentificacionFiscal ?? '—'} · {c.estatusCliente}
                </span>
              </Link>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}
