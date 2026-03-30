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
  const puedeRegistrarServicio =
    rol === 'DIRECCION' || rol === 'SUPERADMIN' || rol === 'SUPERVISOR';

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

  const [servicioEmpresaId, setServicioEmpresaId] = useState('');
  const [servNombre, setServNombre] = useState('');
  const [servTipo, setServTipo] = useState('POR_HORA');
  const [servInicio, setServInicio] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [servFin, setServFin] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [servPresupuesto, setServPresupuesto] = useState<number | ''>('');
  const [servMoneda, setServMoneda] = useState('MXN');
  const [servHoras, setServHoras] = useState<number | ''>('');
  const [showServicioForm, setShowServicioForm] = useState(false);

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

  const createServicio = useMutation({
    mutationFn: () =>
      apiFetch('/projects', {
        method: 'POST',
        body: JSON.stringify({
          idEmpresa: servicioEmpresaId,
          nombreProyecto: servNombre.trim(),
          tipoFacturacion: servTipo,
          presupuestoVenta:
            servPresupuesto === '' || servPresupuesto === undefined
              ? 0
              : Number(servPresupuesto),
          horasPlaneadasBase:
            servHoras === '' || servHoras === undefined ? 0 : Number(servHoras),
          fechaInicio: servInicio,
          fechaFinPlan: servFin,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['companies', uid] });
      qc.invalidateQueries({ queryKey: ['activities', uid] });
      setServNombre('');
      setServTipo('POR_HORA');
      setServInicio(new Date().toISOString().slice(0, 10));
      setServFin(new Date().toISOString().slice(0, 10));
      setServPresupuesto('');
      setServMoneda('MXN');
      setServHoras('');
      setShowServicioForm(false);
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

  function onSubmitServicio(e: FormEvent) {
    e.preventDefault();
    if (!servicioEmpresaId || !servNombre.trim()) {
      return;
    }
    createServicio.mutate();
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

      {puedeRegistrarServicio && companies.length > 0 && (
        <div className="company-service-block">
          <div className="service-block-head">
            <h2 className="h2-inline">Registrar servicio para cliente existente</h2>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setShowServicioForm((v) => !v)}
            >
              {showServicioForm ? 'Ocultar formulario' : 'Mostrar formulario'}
            </button>
          </div>
          <p className="muted small">
            El servicio queda vinculado al cliente seleccionado (presupuesto,
            fechas y horas planeadas).
          </p>
          {showServicioForm && (
            <form className="project-inline-form" onSubmit={onSubmitServicio}>
              <div className="form-row">
                <label className="span-2">
                  Cliente
                  <select
                    value={servicioEmpresaId}
                    onChange={(e) => setServicioEmpresaId(e.target.value)}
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
              </div>
              <p className="muted small form-hint">
                Este servicio queda asociado al cliente elegido.
              </p>
              <div className="form-row">
                <label className="span-2">
                  Nombre del servicio
                  <input
                    value={servNombre}
                    onChange={(e) => setServNombre(e.target.value)}
                    required
                    placeholder="Ej. AUD EF 2025"
                  />
                </label>
              </div>
              <div className="form-row">
                <label>
                  Tipo de facturación
                  <select
                    value={servTipo}
                    onChange={(e) => setServTipo(e.target.value)}
                  >
                    <option value="PRECIO_FIJO">Precio fijo</option>
                    <option value="POR_HORA">Tiempo y materiales</option>
                    <option value="IGUALA">Iguala / retainer</option>
                    <option value="HONORARIOS">Honorarios</option>
                  </select>
                </label>
                <label>
                  Importe cotizado
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    value={servPresupuesto}
                    onChange={(e) =>
                      setServPresupuesto(
                        e.target.value === '' ? '' : Number(e.target.value),
                      )
                    }
                    placeholder="0"
                  />
                </label>
                <label>
                  Moneda
                  <select
                    value={servMoneda}
                    onChange={(e) => setServMoneda(e.target.value)}
                  >
                    {MONEDAS_COTIZACION.map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="form-row form-row-3">
                <label>
                  Inicio
                  <input
                    type="date"
                    value={servInicio}
                    onChange={(e) => setServInicio(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Entrega prevista
                  <input
                    type="date"
                    value={servFin}
                    onChange={(e) => setServFin(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Horas planeadas (opcional)
                  <input
                    type="number"
                    min={0}
                    step={0.25}
                    value={servHoras}
                    onChange={(e) =>
                      setServHoras(
                        e.target.value === '' ? '' : Number(e.target.value),
                      )
                    }
                    placeholder="0"
                  />
                </label>
              </div>
              <div className="form-actions">
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={createServicio.isPending}
                >
                  {createServicio.isPending ? 'Guardando…' : 'Registrar servicio'}
                </button>
              </div>
              {createServicio.isError && (
                <p className="error">{(createServicio.error as Error).message}</p>
              )}
            </form>
          )}
        </div>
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
