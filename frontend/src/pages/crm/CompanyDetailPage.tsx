import { motion } from 'motion/react';
import { type FormEvent, useMemo, useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  apiFetch,
  type Actividad,
  type Company,
  type Contact,
  type Project,
} from '../../lib/api';
import { MONEDAS_COTIZACION, formatCurrencyAmount } from '../../lib/currency';
import { useAuth } from '../../context/AuthContext';
import { canSeeCosts, isSuperadmin, type UserRole } from '../../lib/roles';

type TabKey = 'contactos' | 'proyectos' | 'graficas';

function isTab(s: string | null): s is TabKey {
  return s === 'contactos' || s === 'proyectos' || s === 'graficas';
}

function parsePct(s: string | undefined) {
  const n = parseFloat(s ?? '0');
  return Number.isFinite(n) ? n : 0;
}

function fmtHoras(n: number) {
  return `${(Math.round(n * 100) / 100).toLocaleString('es-MX', {
    maximumFractionDigits: 2,
  })} h`;
}

function projectHoursProgress(projectId: string, acts: Actividad[]) {
  const related = acts.filter(
    (a) => a.idProyecto === projectId && a.activo !== false,
  );
  if (related.length === 0) {
    return null;
  }
  let est = 0;
  let reg = 0;
  for (const a of related) {
    est += parsePct(a.duracionEstimadaHoras);
    reg += a.horasRegistradas ?? 0;
  }
  if (est <= 0) {
    return { pct: 0, est, reg };
  }
  return { pct: Math.min(100, Math.round((reg / est) * 100)), est, reg };
}

function timelineProgress(fechaInicio: string, fechaFin: string) {
  const start = new Date(`${fechaInicio}T12:00:00`).getTime();
  const end = new Date(`${fechaFin}T12:00:00`).getTime();
  const now = Date.now();
  if (now <= start) {
    return 0;
  }
  if (now >= end) {
    return 100;
  }
  return Math.round(((now - start) / (end - start)) * 100);
}

const COLORS = ['#0d9488', '#6366f1', '#f59e0b', '#ec4899', '#64748b', '#22c55e'];

export function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab: TabKey =
    tabParam === 'resumen'
      ? 'proyectos'
      : isTab(tabParam)
        ? tabParam
        : 'contactos';

  const qc = useQueryClient();
  const { user } = useAuth();
  const uid = user?.id;
  const rol = user?.rol as UserRole | undefined;
  const puedeGestionAlta = rol === 'DIRECCION' || rol === 'SUPERADMIN';
  const puedeBajaEmpresa = puedeGestionAlta;
  const puedeBorrarEmpresa = isSuperadmin(rol);
  const puedeEditarContactos = puedeGestionAlta;

  const setTab = (t: TabKey) => {
    setSearchParams(t === 'contactos' ? {} : { tab: t }, { replace: true });
  };

  const {
    data: company,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['company', id],
    queryFn: () =>
      apiFetch<Company & { contactos?: Contact[] }>(`/companies/${id}`),
    enabled: !!id,
    staleTime: 60_000,
  });

  const { data: contacts = [] } = useQuery({
    queryKey: ['contacts', id],
    queryFn: () => apiFetch<Contact[]>(`/companies/${id}/contacts`),
    enabled: !!id && !isError,
    staleTime: 60_000,
  });

  const { data: projects = [] } = useQuery({
    queryKey: ['projects', 'company', id],
    queryFn: () =>
      apiFetch<Project[]>(`/projects?companyId=${encodeURIComponent(id!)}`),
    enabled: !!id && !isError,
    staleTime: 60_000,
  });

  const { data: allActs = [] } = useQuery({
    queryKey: ['activities', uid],
    queryFn: () => apiFetch<Actividad[]>('/activities'),
    enabled: !!uid && !!id && !isError,
    staleTime: 60_000,
  });

  const companyActs = useMemo(
    () => allActs.filter((a) => a.idEmpresa === id),
    [allActs, id],
  );

  const chartEstados = useMemo(() => {
    const m: Record<string, number> = {};
    for (const a of companyActs) {
      if (!a.activo) {
        continue;
      }
      const e = a.estado || 'SIN_ESTADO';
      m[e] = (m[e] ?? 0) + 1;
    }
    return Object.entries(m).map(([name, value]) => ({ name, value }));
  }, [companyActs]);

  const chartHorasProyecto = useMemo(() => {
    const byProj = new Map<
      string,
      { nombre: string; est: number; reg: number }
    >();
    for (const p of projects) {
      byProj.set(p.id, {
        nombre: p.nombreProyecto,
        est: 0,
        reg: 0,
      });
    }
    for (const a of companyActs) {
      if (!a.activo || !a.idProyecto) {
        continue;
      }
      const slot = byProj.get(a.idProyecto);
      if (!slot) {
        continue;
      }
      slot.est += parsePct(a.duracionEstimadaHoras);
      slot.reg += a.horasRegistradas ?? 0;
    }
    return [...byProj.values()].map((row) => ({
      nombre:
        row.nombre.length > 28 ? `${row.nombre.slice(0, 26)}…` : row.nombre,
      estimadas: Math.round(row.est * 10) / 10,
      registradas: Math.round(row.reg * 10) / 10,
    }));
  }, [companyActs, projects]);

  const resumenPorProyecto = useMemo(() => {
    type Row = {
      id: string;
      nombre: string;
      presupuesto: number;
      monedaCodigo: string;
      horasBaseProyecto: number;
      estActividades: number;
      regActividades: number;
      esSinProyecto: boolean;
    };
    const rows: Row[] = [];

    for (const p of projects) {
      let est = 0;
      let reg = 0;
      for (const a of companyActs) {
        if (!a.activo || a.idProyecto !== p.id) {
          continue;
        }
        est += parsePct(a.duracionEstimadaHoras);
        reg += a.horasRegistradas ?? 0;
      }
      rows.push({
        id: p.id,
        nombre: p.nombreProyecto,
        presupuesto: parsePct(p.presupuestoVenta),
        monedaCodigo: p.monedaPresupuesto ?? 'MXN',
        horasBaseProyecto: parsePct(p.horasPlaneadasBase),
        estActividades: est,
        regActividades: reg,
        esSinProyecto: false,
      });
    }

    const actsSinProyecto = companyActs.filter(
      (a) => a.activo && !a.idProyecto,
    );
    if (actsSinProyecto.length > 0) {
      let est = 0;
      let reg = 0;
      for (const a of actsSinProyecto) {
        est += parsePct(a.duracionEstimadaHoras);
        reg += a.horasRegistradas ?? 0;
      }
      rows.push({
        id: '_sin_proyecto',
        nombre: 'Sin proyecto',
        presupuesto: 0,
        monedaCodigo: 'MXN',
        horasBaseProyecto: 0,
        estActividades: est,
        regActividades: reg,
        esSinProyecto: true,
      });
    }

    return rows;
  }, [projects, companyActs]);

  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [npNombre, setNpNombre] = useState('');
  const [npTipo, setNpTipo] = useState('POR_HORA');
  const [npInicio, setNpInicio] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [npFin, setNpFin] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [npPresupuesto, setNpPresupuesto] = useState<number | ''>('');
  const [npMoneda, setNpMoneda] = useState('MXN');
  const [npHoras, setNpHoras] = useState<number | ''>('');

  const addContact = useMutation({
    mutationFn: () =>
      apiFetch<Contact>(`/companies/${id}/contacts`, {
        method: 'POST',
        body: JSON.stringify({ nombre, correo: correo || undefined }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contacts', id] });
      qc.invalidateQueries({ queryKey: ['company', id] });
      setNombre('');
      setCorreo('');
    },
  });

  const bajaEmpresa = useMutation({
    mutationFn: () =>
      apiFetch(`/companies/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ estatusCliente: 'INACTIVO' }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['company', id] });
      qc.invalidateQueries({ queryKey: ['companies'] });
    },
  });

  const deleteEmpresa = useMutation({
    mutationFn: () => apiFetch(`/companies/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['companies'] });
      navigate('/crm/empresas');
    },
  });

  const removeContact = useMutation({
    mutationFn: ({ contactId, hard }: { contactId: string; hard: boolean }) =>
      apiFetch(
        `/companies/${id}/contacts/${contactId}${hard ? '?hard=1' : ''}`,
        { method: 'DELETE' },
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contacts', id] });
      qc.invalidateQueries({ queryKey: ['company', id] });
    },
  });

  const createProject = useMutation({
    mutationFn: () =>
      apiFetch<Project>('/projects', {
        method: 'POST',
        body: JSON.stringify({
          idEmpresa: id,
          nombreProyecto: npNombre.trim(),
          tipoFacturacion: npTipo,
          presupuestoVenta:
            npPresupuesto === '' || npPresupuesto === undefined
              ? 0
              : Number(npPresupuesto),
          horasPlaneadasBase:
            npHoras === '' || npHoras === undefined ? 0 : Number(npHoras),
          fechaInicio: npInicio,
          fechaFinPlan: npFin,
          monedaPresupuesto: npMoneda,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects', 'company', id] });
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['activities', uid] });
      setNpNombre('');
      setNpTipo('POR_HORA');
      setNpInicio(new Date().toISOString().slice(0, 10));
      setNpFin(new Date().toISOString().slice(0, 10));
      setNpPresupuesto('');
      setNpMoneda('MXN');
      setNpHoras('');
      setShowProjectForm(false);
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    addContact.mutate();
  }

  function onSubmitProject(e: FormEvent) {
    e.preventDefault();
    if (!npNombre.trim() || !id) {
      return;
    }
    createProject.mutate();
  }

  if (!id) {
    return null;
  }

  if (isError) {
    return (
      <div className="page">
        <p className="breadcrumb">
          <Link to="/crm/empresas">← Empresas</Link>
        </p>
        <p className="error">{(error as Error).message}</p>
      </div>
    );
  }

  if (isLoading || !company) {
    return <p className="muted">Cargando empresa…</p>;
  }

  const inactiva = company.estatusCliente === 'INACTIVO';

  return (
    <div className="page">
      <p className="breadcrumb">
        <Link to="/crm/empresas">← Empresas</Link>
      </p>
      <motion.header initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <div className="company-detail-head">
          <div>
            <h1>{company.razonSocial}</h1>
            <p className="muted">
              {company.nombreComercial ?? '—'} · RFC{' '}
              {company.rfcIdentificacionFiscal ?? '—'} · {company.monedaBase} ·
              Pago {company.condicionesPagoDias} días
              {inactiva && <span className="pill warn">Inactiva</span>}
            </p>
          </div>
          {puedeBajaEmpresa && !inactiva && (
            <div className="company-actions">
              <button
                type="button"
                className="btn-warning-outline"
                disabled={bajaEmpresa.isPending}
                onClick={() => {
                  if (
                    confirm(
                      '¿Dar de baja esta empresa? Podrás seguir viendo el historial.',
                    )
                  ) {
                    bajaEmpresa.mutate();
                  }
                }}
              >
                Dar de baja empresa
              </button>
              {puedeBorrarEmpresa && (
                <button
                  type="button"
                  className="btn-danger"
                  disabled={deleteEmpresa.isPending}
                  onClick={() => {
                    if (
                      confirm(
                        '¿Eliminar la empresa del sistema? Se borrarán datos vinculados. Esta acción no se puede deshacer.',
                      )
                    ) {
                      deleteEmpresa.mutate();
                    }
                  }}
                >
                  Eliminar definitivamente
                </button>
              )}
            </div>
          )}
        </div>
      </motion.header>

      <nav className="company-tabs" aria-label="Secciones de la empresa">
        <button
          type="button"
          className={tab === 'contactos' ? 'tab active' : 'tab'}
          onClick={() => setTab('contactos')}
        >
          Contactos
        </button>
        <button
          type="button"
          className={tab === 'proyectos' ? 'tab active' : 'tab'}
          onClick={() => setTab('proyectos')}
        >
          Proyectos
        </button>
        <button
          type="button"
          className={tab === 'graficas' ? 'tab active' : 'tab'}
          onClick={() => setTab('graficas')}
        >
          Gráficas
        </button>
      </nav>

      {tab === 'contactos' && (
        <section className="detail-section">
          <h2 className="sr-only">Contactos</h2>
          {puedeEditarContactos && (
            <form className="inline-form contact-add-form" onSubmit={onSubmit}>
              <input
                placeholder="Nombre contacto"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
              />
              <input
                type="email"
                placeholder="Correo"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
              />
              <button type="submit" className="btn-primary" disabled={addContact.isPending}>
                Añadir
              </button>
            </form>
          )}
          {addContact.isError && (
            <p className="error">{(addContact.error as Error).message}</p>
          )}
          <ul className="list tight contact-list">
            {contacts.map((c) => (
              <li key={c.id} className="contact-row">
                <div>
                  <strong>{c.nombre}</strong>{' '}
                  <span className="muted">{c.correo ?? c.telefono ?? '—'}</span>
                </div>
                {puedeEditarContactos && (
                  <div className="contact-row-actions">
                    <button
                      type="button"
                      className="btn-danger-outline sm"
                      disabled={removeContact.isPending}
                      onClick={() => {
                        if (confirm('¿Quitar este contacto?')) {
                          removeContact.mutate({ contactId: c.id, hard: false });
                        }
                      }}
                    >
                      Quitar
                    </button>
                    {puedeBorrarEmpresa && (
                      <button
                        type="button"
                        className="btn-danger sm"
                        disabled={removeContact.isPending}
                        onClick={() => {
                          if (
                            confirm(
                              '¿Eliminar este contacto permanentemente del sistema?',
                            )
                          ) {
                            removeContact.mutate({ contactId: c.id, hard: true });
                          }
                        }}
                      >
                        Borrar
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === 'proyectos' && (
        <section className="detail-section">
          <h2 className="sr-only">Proyectos</h2>
          <div className="project-add-bar">
            <button
              type="button"
              className="btn-primary"
              onClick={() => setShowProjectForm((v) => !v)}
            >
              {showProjectForm ? 'Ocultar formulario' : '+ Nuevo proyecto'}
            </button>
          </div>
          {showProjectForm && (
            <form className="project-inline-form" onSubmit={onSubmitProject}>
              <p className="muted small form-hint">
                El proyecto queda asociado a <strong>{company.razonSocial}</strong>.
              </p>
              <div className="form-row">
                <label className="span-2">
                  Nombre del proyecto
                  <input
                    value={npNombre}
                    onChange={(e) => setNpNombre(e.target.value)}
                    required
                    placeholder="Ej. AUD EF 2025"
                  />
                </label>
              </div>
              <div className="form-row">
                <label>
                  Tipo de facturación
                  <select
                    value={npTipo}
                    onChange={(e) => setNpTipo(e.target.value)}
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
                    value={npPresupuesto}
                    onChange={(e) =>
                      setNpPresupuesto(
                        e.target.value === '' ? '' : Number(e.target.value),
                      )
                    }
                    placeholder="0"
                  />
                </label>
                <label>
                  Moneda
                  <select
                    value={npMoneda}
                    onChange={(e) => setNpMoneda(e.target.value)}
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
                    value={npInicio}
                    onChange={(e) => setNpInicio(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Entrega prevista
                  <input
                    type="date"
                    value={npFin}
                    onChange={(e) => setNpFin(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Horas planeadas (opcional)
                  <input
                    type="number"
                    min={0}
                    step={0.25}
                    value={npHoras}
                    onChange={(e) =>
                      setNpHoras(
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
                  disabled={createProject.isPending}
                >
                  {createProject.isPending ? 'Guardando…' : 'Crear proyecto'}
                </button>
              </div>
              {createProject.isError && (
                <p className="error">{(createProject.error as Error).message}</p>
              )}
            </form>
          )}

          <p className="muted small" style={{ margin: '1rem 0' }}>
            Presupuesto y horas base vienen del proyecto; la tabla resume las
            actividades vinculadas (horas planeadas vs registradas en ejecución).
            {canSeeCosts(rol)
              ? ''
              : ' El importe de presupuesto solo lo ven Dirección y administración global.'}
          </p>
          {projects.length === 0 &&
            !companyActs.some((a) => a.activo && !a.idProyecto) && (
              <p className="muted">
                No hay proyectos ni actividades sin proyecto para esta empresa.
              </p>
            )}
          {(projects.length > 0 ||
            companyActs.some((a) => a.activo && !a.idProyecto)) && (
            <div className="table-wrap project-summary-wrap">
              <table className="data-table project-summary-table">
                <thead>
                  <tr>
                    <th>Proyecto</th>
                    {canSeeCosts(rol) && <th>Presupuesto venta</th>}
                    <th>Horas base (proyecto)</th>
                    <th>Σ h estimadas (actividades)</th>
                    <th>Σ h registradas</th>
                    <th>Ejecución</th>
                  </tr>
                </thead>
                <tbody>
                  {resumenPorProyecto.map((row) => {
                    const ratio =
                      row.estActividades > 0
                        ? Math.min(
                            100,
                            Math.round(
                              (row.regActividades / row.estActividades) * 100,
                            ),
                          )
                        : row.regActividades > 0
                          ? 100
                          : 0;
                    return (
                      <tr
                        key={row.id}
                        className={
                          row.esSinProyecto ? 'row-muted-summary' : undefined
                        }
                      >
                        <td>
                          <strong>{row.nombre}</strong>
                          {row.esSinProyecto && (
                            <div className="muted small" style={{ marginTop: '0.25rem' }}>
                              Actividades no ligadas a un proyecto
                            </div>
                          )}
                        </td>
                        {canSeeCosts(rol) && (
                          <td className="num">
                            {row.esSinProyecto
                              ? '—'
                              : formatCurrencyAmount(
                                  row.presupuesto,
                                  row.monedaCodigo,
                                )}
                          </td>
                        )}
                        <td className="num">
                          {row.esSinProyecto
                            ? '—'
                            : fmtHoras(row.horasBaseProyecto)}
                        </td>
                        <td className="num">{fmtHoras(row.estActividades)}</td>
                        <td className="num">{fmtHoras(row.regActividades)}</td>
                        <td>
                          <div className="summary-exec">
                            <div className="progress-bar-wrap slim">
                              <div
                                className="progress-bar fill-hours"
                                style={{ width: `${ratio}%` }}
                              />
                            </div>
                            <span className="muted small">
                              {row.estActividades > 0
                                ? `${ratio}% reg. vs est.`
                                : row.regActividades > 0
                                  ? 'Solo registro (sin estimado)'
                                  : '—'}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {projects.length === 0 && showProjectForm && (
            <p className="muted small" style={{ marginTop: '0.75rem' }}>
              Aún no hay proyectos; usa el formulario de arriba para crear el primero.
            </p>
          )}
        </section>
      )}

      {tab === 'graficas' && (
        <section className="detail-section charts-section">
          <h2 className="sr-only">Gráficas</h2>
          {companyActs.length === 0 && projects.length === 0 ? (
            <p className="muted">
              No hay actividades ni proyectos para este cliente con tu usuario.
            </p>
          ) : (
            <>
              {companyActs.length > 0 && (
                <div className="charts-grid">
                  <div className="chart-card">
                    <h3>Actividades por estado</h3>
                    <div className="chart-wrap">
                      {chartEstados.length === 0 ? (
                        <p className="muted small">Sin actividades activas para agrupar.</p>
                      ) : (
                        <ResponsiveContainer width="100%" height={260}>
                          <PieChart>
                            <Pie
                              data={chartEstados}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="50%"
                              outerRadius={88}
                              label
                            >
                              {chartEstados.map((_, i) => (
                                <Cell
                                  key={String(i)}
                                  fill={COLORS[i % COLORS.length]}
                                />
                              ))}
                            </Pie>
                            <Tooltip />
                            <Legend />
                          </PieChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                  </div>

                  {chartHorasProyecto.length > 0 && (
                    <div className="chart-card">
                      <h3>Horas por proyecto (estimadas vs registradas)</h3>
                      <div className="chart-wrap">
                        <ResponsiveContainer width="100%" height={280}>
                          <BarChart
                            data={chartHorasProyecto}
                            margin={{ top: 8, right: 8, left: 0, bottom: 32 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                            <XAxis dataKey="nombre" tick={{ fontSize: 11 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip />
                            <Legend />
                            <Bar dataKey="estimadas" fill="#94a3b8" name="Estimadas (h)" />
                            <Bar dataKey="registradas" fill="#0d9488" name="Registradas (h)" />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {companyActs.length === 0 && projects.length > 0 && (
                <p className="muted small" style={{ marginBottom: '1rem' }}>
                  Las gráficas de actividades aparecerán cuando existan actividades
                  visibles para este cliente.
                </p>
              )}

              {projects.length > 0 && (
                <>
                  <h3 className="project-subheading charts-detail-heading">
                    Detalle por proyecto
                  </h3>
                  <ul className="project-cards">
                    {projects.map((p) => {
                      const hp = projectHoursProgress(p.id, companyActs);
                      const tp = timelineProgress(p.fechaInicio, p.fechaFinPlan);
                      return (
                        <li key={p.id} className="project-card">
                          <div className="project-card-head">
                            <strong>{p.nombreProyecto}</strong>
                            <span className="pill tiny estado">{p.estado}</span>
                          </div>
                          <p className="muted small">
                            {p.fechaInicio} → {p.fechaFinPlan} · {p.tipoFacturacion} ·{' '}
                            {formatCurrencyAmount(
                              p.presupuestoVenta,
                              p.monedaPresupuesto,
                            )}
                          </p>
                          <div className="progress-block">
                            <span className="progress-label">Tiempo del plan</span>
                            <div className="progress-bar-wrap">
                              <div
                                className="progress-bar fill-time"
                                style={{ width: `${tp}%` }}
                              />
                            </div>
                            <span className="muted small">{tp}% transcurrido</span>
                          </div>
                          {hp && (
                            <div className="progress-block">
                              <span className="progress-label">
                                Horas actividades ({hp.reg.toFixed(1)}h /{' '}
                                {hp.est.toFixed(1)}h est.)
                              </span>
                              <div className="progress-bar-wrap">
                                <div
                                  className="progress-bar fill-hours"
                                  style={{ width: `${hp.pct}%` }}
                                />
                              </div>
                              <span className="muted small">{hp.pct}% registrado</span>
                            </div>
                          )}
                          {!hp && (
                            <p className="muted small">
                              Sin actividades vinculadas a este proyecto.
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
