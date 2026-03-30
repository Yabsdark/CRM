import { motion } from 'motion/react';
import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, type Company } from '../../lib/api';
import { MONEDAS_COTIZACION } from '../../lib/currency';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../lib/roles';

export function CompaniesPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const uid = user?.id;
  const rol = user?.rol as UserRole | undefined;
  const esResponsable = rol === 'RESPONSABLE';
  const puedeAltaCliente = rol === 'DIRECCION' || rol === 'SUPERADMIN';

  const { data: companies = [], isLoading } = useQuery({
    queryKey: ['companies', uid],
    queryFn: () => apiFetch<Company[]>('/companies'),
    enabled: !!uid,
    staleTime: 60_000,
  });

  const [razonSocial, setRazon] = useState('');
  const [rfc, setRfc] = useState('');
  const [servicioInicialNombre, setServicioInicialNombre] = useState('');
  const [servicioInicialInicio, setServicioInicialInicio] = useState('');
  const [servicioInicialEntrega, setServicioInicialEntrega] = useState('');
  const [servicioInicialCotizacion, setServicioInicialCotizacion] = useState<
    number | ''
  >('');
  const [servicioInicialMoneda, setServicioInicialMoneda] = useState('MXN');

  const createCompany = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = {
        razonSocial: razonSocial.trim(),
        rfcIdentificacionFiscal: rfc.trim() || undefined,
      };
      const sn = servicioInicialNombre.trim();
      if (sn) {
        body.proyectoNombre = sn;
        body.proyectoFechaInicio = servicioInicialInicio;
        body.proyectoFechaEntrega = servicioInicialEntrega;
        if (
          servicioInicialCotizacion !== '' &&
          servicioInicialCotizacion !== undefined
        ) {
          body.proyectoCotizacion = Number(servicioInicialCotizacion);
        }
        body.proyectoMonedaPresupuesto = servicioInicialMoneda;
      }
      return apiFetch<Company>('/companies', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['companies', uid] });
      qc.invalidateQueries({ queryKey: ['projects'] });
      setRazon('');
      setRfc('');
      setServicioInicialNombre('');
      setServicioInicialInicio('');
      setServicioInicialEntrega('');
      setServicioInicialCotizacion('');
      setServicioInicialMoneda('MXN');
    },
  });

  function onSubmitAlta(e: FormEvent) {
    e.preventDefault();
    const sn = servicioInicialNombre.trim();
    if (sn) {
      if (!servicioInicialInicio || !servicioInicialEntrega) {
        return;
      }
    }
    createCompany.mutate();
  }

  return (
    <div className="page">
      <h1>Empresas (CRM)</h1>
      <p className="muted">
        Maestro de clientes corporativos.
        {esResponsable && (
          <>
            {' '}
            Solo ves los clientes en los que figuras como responsable asignado.
          </>
        )}
      </p>

      {puedeAltaCliente && (
        <motion.form
          className="company-create-form"
          onSubmit={onSubmitAlta}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <fieldset className="form-fieldset">
            <legend>Alta de cliente</legend>
            <div className="form-row">
              <label>
                Razón social
                <input
                  value={razonSocial}
                  onChange={(e) => setRazon(e.target.value)}
                  required
                  placeholder="Nombre legal del cliente"
                />
              </label>
              <label>
                RFC (opcional)
                <input
                  value={rfc}
                  onChange={(e) => setRfc(e.target.value)}
                  placeholder="RFC"
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="form-fieldset">
            <legend>Servicio inicial (opcional)</legend>
            <p className="muted small form-hint">
              Si indicas un servicio al crear el cliente, completa también las
              fechas. La cotización es el importe presupuestado (MXN).
            </p>
            <div className="form-row">
              <label className="span-2">
                Nombre del servicio
                <input
                  value={servicioInicialNombre}
                  onChange={(e) => setServicioInicialNombre(e.target.value)}
                  placeholder="Ej. Auditoría EF 2025"
                />
              </label>
            </div>
            <div className="form-row form-row-3">
              <label>
                Inicio
                <input
                  type="date"
                  value={servicioInicialInicio}
                  onChange={(e) => setServicioInicialInicio(e.target.value)}
                  required={!!servicioInicialNombre.trim()}
                />
              </label>
              <label>
                Entrega prevista
                <input
                  type="date"
                  value={servicioInicialEntrega}
                  onChange={(e) => setServicioInicialEntrega(e.target.value)}
                  required={!!servicioInicialNombre.trim()}
                />
              </label>
              <label>
                Importe cotizado
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={servicioInicialCotizacion}
                  onChange={(e) =>
                    setServicioInicialCotizacion(
                      e.target.value === '' ? '' : Number(e.target.value),
                    )
                  }
                  placeholder="0"
                />
              </label>
            </div>
            <div className="form-row">
              <label>
                Moneda de la cotización
                <select
                  value={servicioInicialMoneda}
                  onChange={(e) => setServicioInicialMoneda(e.target.value)}
                >
                  {MONEDAS_COTIZACION.map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </fieldset>

          <div className="form-actions">
            <button
              type="submit"
              className="btn-primary"
              disabled={createCompany.isPending}
            >
              {createCompany.isPending ? 'Guardando…' : 'Alta cliente'}
            </button>
          </div>
        </motion.form>
      )}

      {puedeAltaCliente && createCompany.isError && (
        <p className="error">{(createCompany.error as Error).message}</p>
      )}

      {isLoading ? (
        <p className="muted">Cargando…</p>
      ) : (
        <ul className="list">
          {companies.length === 0 && (
            <li className="muted">
              {esResponsable
                ? 'No tienes clientes asignados.'
                : 'No hay empresas registradas.'}
            </li>
          )}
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
