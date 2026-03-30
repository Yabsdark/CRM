import { motion } from 'motion/react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import {
  apiFetch,
  type Actividad,
  type ActividadPersona,
  type Company,
  type Project,
  type PublicUser,
} from '../../lib/api';
import { formatCurrencyAmount } from '../../lib/currency';
import {
  canSeeCosts,
  isSuperadmin,
  roleDisplayName,
} from '../../lib/roles';
import type { UserRole } from '../../lib/roles';

const estadosBase: string[] = [
  'PENDIENTE',
  'EN_PROGRESO',
  'LISTO_REVISAR_A',
  'LISTO_REVISAR_B',
  'COMPLETADA',
  'DADA_BAJA',
];

function opcionesEstado(rol: UserRole | undefined) {
  if (rol === 'RESPONSABLE') {
    return estadosBase.filter((e) => e !== 'DADA_BAJA');
  }
  return estadosBase;
}

function personLabel(
  p?: { nombre: string; apellido: string } | null,
): string {
  if (!p) {
    return '—';
  }
  return `${p.nombre} ${p.apellido}`.trim();
}

function RoleChip({ rol }: { rol: UserRole }) {
  return (
    <span className="pill tiny role-chip" title={roleDisplayName(rol)}>
      {roleDisplayName(rol)}
    </span>
  );
}

function SupervisionLine({
  label,
  person,
}: {
  label: string;
  person?: ActividadPersona | null;
}) {
  return (
    <div className="sup-line">
      <span className="sup-k">{label}</span>
      {person ? (
        <>
          <span className="sup-name">{personLabel(person)}</span>
          <RoleChip rol={person.rol} />
        </>
      ) : (
        <span className="muted">—</span>
      )}
    </div>
  );
}

function fmtH(n: string | number | undefined) {
  if (n === undefined || n === null || n === '') {
    return '0';
  }
  const x = typeof n === 'string' ? parseFloat(n) : Number(n);
  if (!Number.isFinite(x)) {
    return '0';
  }
  return x.toLocaleString('es-MX', { maximumFractionDigits: 2 });
}

export function ActividadesPage() {
  const { user } = useAuth();
  const rol = user?.rol as UserRole | undefined;
  const qc = useQueryClient();
  const uid = user?.id;
  const qkActivities = ['activities', uid] as const;

  const { data: acts = [], isLoading } = useQuery({
    queryKey: qkActivities,
    queryFn: () => apiFetch<Actividad[]>('/activities'),
    enabled: !!uid,
    staleTime: 60_000,
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies', uid],
    queryFn: () => apiFetch<Company[]>('/companies'),
    enabled: !!uid,
    staleTime: 120_000,
  });

  const [modal, setModal] = useState(false);
  const [companyId, setCompanyId] = useState('');
  const [titulo, setTitulo] = useState('');
  const [durEst, setDurEst] = useState(8);
  const [inicio, setInicio] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [revDesde, setRevDesde] = useState('');
  const [revHasta, setRevHasta] = useState('');
  const [idResponsable, setIdResponsable] = useState('');
  const [idSupervisorAsignador, setIdSupervisorAsignador] = useState('');
  const [costo, setCosto] = useState<number | ''>('');
  const [empresaOtras, setEmpresaOtras] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [empresaFilter, setEmpresaFilter] = useState('');
  const [venceFilter, setVenceFilter] = useState<'' | 'pronto'>('');
  const [scopeFilter, setScopeFilter] = useState<'todas' | 'mias' | 'equipo'>(
    'todas',
  );
  const [idProyecto, setIdProyecto] = useState('');
  const [timeModal, setTimeModal] = useState<string | null>(null);
  const [diaTrabajo, setDiaTrabajo] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [horasManual, setHorasManual] = useState(1);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search), 2000);
    return () => window.clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setIdProyecto('');
  }, [companyId]);

  const { data: publicUsers = [] } = useQuery({
    queryKey: ['users', uid],
    queryFn: () => apiFetch<PublicUser[]>('/users'),
    enabled:
      !!uid &&
      (rol === 'SUPERVISOR' || rol === 'DIRECCION' || rol === 'SUPERADMIN'),
    staleTime: 120_000,
  });

  const { data: teamIds } = useQuery({
    queryKey: ['team-mis-responsables', uid],
    queryFn: () => apiFetch<{ ids: string[] }>('/team/mis-responsables'),
    enabled: !!uid && rol === 'SUPERVISOR' && modal,
    staleTime: 60_000,
  });

  const { data: projectsForCompany = [] } = useQuery({
    queryKey: ['projects', companyId],
    queryFn: () =>
      apiFetch<Project[]>(
        `/projects?companyId=${encodeURIComponent(companyId)}`,
      ),
    enabled: !!companyId && modal,
    staleTime: 60_000,
  });

  const { data: misSupervisores = [] } = useQuery({
    queryKey: ['team-mis-supervisores', uid],
    queryFn: () =>
      apiFetch<{ id: string; nombre: string; apellido: string }[]>(
        '/team/mis-supervisores',
      ),
    enabled: !!uid && rol === 'RESPONSABLE' && modal,
    staleTime: 60_000,
  });

  const responsableSelectOptions = useMemo(() => {
    if (!user?.id) {
      return [] as PublicUser[];
    }
    const responsables = publicUsers.filter((u) => u.rol === 'RESPONSABLE');
    const selfRow: PublicUser = {
      id: user.id,
      emailLogin: '',
      nombre: 'Yo',
      apellido: '(ejecuto la actividad)',
      rol: user.rol as PublicUser['rol'],
      activo: true,
    };
    if (rol === 'SUPERVISOR') {
      const ids = new Set(teamIds?.ids ?? []);
      const team = responsables.filter((u) => ids.has(u.id));
      return [selfRow, ...team];
    }
    if (rol === 'DIRECCION' || rol === 'SUPERADMIN') {
      const others = responsables.filter((u) => u.id !== user.id);
      return [selfRow, ...others];
    }
    return [];
  }, [user, publicUsers, rol, teamIds]);

  const filteredActs = useMemo(() => {
    let list = acts;
    const q = debouncedSearch.trim().toLowerCase();
    if (q) {
      list = list.filter((a) => {
        const tit = a.titulo.toLowerCase();
        const emp = a.empresa?.razonSocial?.toLowerCase() ?? '';
        const sector = (a.empresa?.sectorIndustrial ?? '').toLowerCase();
        const socio = personLabel(a.empresa?.socioResponsable ?? null).toLowerCase();
        const r = personLabel(a.responsable).toLowerCase();
        const s1 = personLabel(a.supervisorVista ?? null).toLowerCase();
        const s2 = personLabel(a.supervisorBVista ?? null).toLowerCase();
        return (
          tit.includes(q) ||
          emp.includes(q) ||
          sector.includes(q) ||
          socio.includes(q) ||
          r.includes(q) ||
          s1.includes(q) ||
          s2.includes(q)
        );
      });
    }
    if (empresaFilter) {
      list = list.filter((a) => a.idEmpresa === empresaFilter);
    }
    if (venceFilter === 'pronto') {
      const limit = new Date();
      limit.setDate(limit.getDate() + 14);
      const limitT = limit.getTime();
      list = list.filter((a) => {
        if (!a.revisionHasta) {
          return false;
        }
        const d = new Date(`${a.revisionHasta}T12:00:00`).getTime();
        return d <= limitT;
      });
      list = [...list].sort((a, b) => {
        const da = a.revisionHasta
          ? new Date(`${a.revisionHasta}T12:00:00`).getTime()
          : Number.POSITIVE_INFINITY;
        const db = b.revisionHasta
          ? new Date(`${b.revisionHasta}T12:00:00`).getTime()
          : Number.POSITIVE_INFINITY;
        return da - db;
      });
    }
    if (
      scopeFilter === 'mias' &&
      uid &&
      (rol === 'SUPERVISOR' || rol === 'DIRECCION' || rol === 'SUPERADMIN')
    ) {
      list = list.filter((a) => a.idResponsable === uid);
    }
    if (
      scopeFilter === 'equipo' &&
      uid &&
      (rol === 'SUPERVISOR' || rol === 'DIRECCION' || rol === 'SUPERADMIN')
    ) {
      list = list.filter((a) => a.idResponsable !== uid);
    }
    return list;
  }, [acts, debouncedSearch, empresaFilter, venceFilter, scopeFilter, uid, rol]);

  const create = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = {
        idEmpresa: companyId,
        titulo,
        duracionEstimadaHoras: durEst,
        inicioPlaneado: inicio,
        revisionDesde: revDesde || undefined,
        revisionHasta: revHasta || undefined,
      };
      if (rol === 'SUPERVISOR' || rol === 'DIRECCION' || rol === 'SUPERADMIN') {
        body.idResponsable = idResponsable;
      }
      if (rol === 'RESPONSABLE' && idSupervisorAsignador) {
        body.idSupervisorAsignador = idSupervisorAsignador;
      }
      if (
        (rol === 'DIRECCION' || rol === 'SUPERADMIN') &&
        costo !== '' &&
        costo !== undefined
      ) {
        body.costoEstimado = costo;
      }
      return apiFetch<Actividad>('/activities', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qkActivities });
      setModal(false);
      setTitulo('');
      setIdSupervisorAsignador('');
    },
  });

  const baja = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/activities/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qkActivities }),
  });

  const hardDelete = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/activities/${id}?hard=1`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qkActivities }),
  });

  const startT = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/activities/${id}/timer/start`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qkActivities }),
  });

  const stopT = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/activities/${id}/timer/stop`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qkActivities }),
  });

  const addManualTime = useMutation({
    mutationFn: () =>
      apiFetch(`/activities/${timeModal}/tiempo-manual`, {
        method: 'POST',
        body: JSON.stringify({
          fecha: diaTrabajo,
          horas: horasManual,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qkActivities });
      setTimeModal(null);
    },
  });

  const patchEstado = useMutation({
    mutationFn: ({ id, estado }: { id: string; estado: string }) =>
      apiFetch(`/activities/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ estado }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qkActivities }),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!companyId) {
      return;
    }
    if (
      (rol === 'SUPERVISOR' || rol === 'DIRECCION' || rol === 'SUPERADMIN') &&
      !idResponsable
    ) {
      return;
    }
    create.mutate();
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Actividades</h1>
          <p className="muted">
            Estados, revisiones A/B, temporizador y bajas lógicas.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setModal(true);
            setIdSupervisorAsignador('');
            setIdProyecto('');
          }}
        >
          + Registrar actividad
        </button>
      </header>

      {(rol === 'SUPERVISOR' ||
        rol === 'DIRECCION' ||
        rol === 'SUPERADMIN') && (
        <div className="scope-tabs" role="tablist" aria-label="Ámbito">
          <button
            type="button"
            role="tab"
            aria-selected={scopeFilter === 'todas'}
            className={scopeFilter === 'todas' ? 'active' : ''}
            onClick={() => setScopeFilter('todas')}
          >
            Todas
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scopeFilter === 'mias'}
            className={scopeFilter === 'mias' ? 'active' : ''}
            onClick={() => setScopeFilter('mias')}
          >
            Mis actividades
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scopeFilter === 'equipo'}
            className={scopeFilter === 'equipo' ? 'active' : ''}
            onClick={() => setScopeFilter('equipo')}
          >
            Equipo
          </button>
        </div>
      )}

      <div className="filters-row" role="search">
        <input
          type="search"
          className="input-inline input-grow"
          placeholder="Buscar por título o empresa…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Buscar actividades"
        />
        <select
          className="input-inline"
          value={empresaFilter}
          onChange={(e) => setEmpresaFilter(e.target.value)}
          aria-label="Filtrar por empresa"
        >
          <option value="">Todas las empresas</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.razonSocial}
            </option>
          ))}
        </select>
        <label className="filter-check">
          <input
            type="checkbox"
            checked={venceFilter === 'pronto'}
            onChange={(e) =>
              setVenceFilter(e.target.checked ? 'pronto' : '')
            }
          />
          Vence en 14 días
        </label>
        <span className="muted small filters-count">
          {filteredActs.length === acts.length
            ? `${acts.length}`
            : `${filteredActs.length}/${acts.length}`}
        </span>
      </div>

      {timeModal && (
        <div className="modal-backdrop" role="dialog">
          <motion.div
            className="modal modal-sm"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <h2>Registrar horas</h2>
            <p className="muted small">
              Indica el día y las horas dedicadas a esta actividad.
            </p>
            <form
              className="stack-tight"
              onSubmit={(e) => {
                e.preventDefault();
                addManualTime.mutate();
              }}
            >
              <label>
                Día
                <input
                  type="date"
                  value={diaTrabajo}
                  onChange={(e) => setDiaTrabajo(e.target.value)}
                  required
                />
              </label>
              <label>
                Horas
                <input
                  type="number"
                  min={0.05}
                  max={24}
                  step={0.25}
                  value={horasManual}
                  onChange={(e) => setHorasManual(Number(e.target.value))}
                  required
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setTimeModal(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={addManualTime.isPending}
                >
                  Guardar
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {modal && (
        <div className="modal-backdrop" role="dialog">
          <motion.div
            className="modal"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <h2>Nueva actividad</h2>
            <form onSubmit={onSubmit}>
              <label>
                Empresa
                <select
                  value={companyId}
                  onChange={(e) => setCompanyId(e.target.value)}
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
                Servicio (opcional)
                <select
                  value={idProyecto}
                  onChange={(e) => setIdProyecto(e.target.value)}
                  disabled={!companyId}
                >
                  <option value="">Sin servicio</option>
                  {projectsForCompany.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombreProyecto}
                    </option>
                  ))}
                </select>
              </label>
              {(rol === 'SUPERVISOR' ||
                rol === 'DIRECCION' ||
                rol === 'SUPERADMIN') && (
                <label>
                  Responsable (puedes elegirte a ti si ejecutas la tarea)
                  <select
                    value={idResponsable}
                    onChange={(e) => setIdResponsable(e.target.value)}
                    required
                  >
                    <option value="">Selecciona…</option>
                    {responsableSelectOptions.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nombre} {u.apellido}
                        {u.emailLogin ? ` (${u.emailLogin})` : ''}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {rol === 'RESPONSABLE' && (
                <label>
                  Supervisor que revisará (opcional)
                  <select
                    value={idSupervisorAsignador}
                    onChange={(e) => setIdSupervisorAsignador(e.target.value)}
                  >
                    <option value="">Sin asignar</option>
                    {misSupervisores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nombre} {s.apellido}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Título
                <input
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  required
                />
              </label>
              <label>
                Duración estimada (h)
                <input
                  type="number"
                  min={0}
                  step={0.25}
                  value={durEst}
                  onChange={(e) => setDurEst(Number(e.target.value))}
                />
              </label>
              <label>
                Inicio planeado
                <input
                  type="date"
                  value={inicio}
                  onChange={(e) => setInicio(e.target.value)}
                />
              </label>
              <div className="row">
                <label>
                  Revisión desde
                  <input
                    type="date"
                    value={revDesde}
                    onChange={(e) => setRevDesde(e.target.value)}
                  />
                </label>
                <label>
                  Revisión hasta
                  <input
                    type="date"
                    value={revHasta}
                    onChange={(e) => setRevHasta(e.target.value)}
                  />
                </label>
              </div>
              {(rol === 'DIRECCION' || rol === 'SUPERADMIN') && (
                <label>
                  Costo estimado (opcional)
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    value={costo}
                    onChange={(e) =>
                      setCosto(e.target.value === '' ? '' : Number(e.target.value))
                    }
                  />
                </label>
              )}
              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={create.isPending}>
                  Guardar
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {isLoading ? (
        <p className="muted">Cargando…</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Actividad</th>
                <th>Empresa / cliente</th>
                <th>Servicio</th>
                <th>Equipo y supervisión</th>
                <th>Estado</th>
                <th>Inicio plan.</th>
                <th>Rev.</th>
                <th>
                  <span className="th-stack">
                    Horas
                    <span className="muted small th-sub">plan / reg.</span>
                  </span>
                </th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredActs.map((a) => (
                <tr key={a.id}>
                  <td>
                    <strong>{a.titulo}</strong>
                    {a.autoAsignada && (
                      <span className="pill tiny">auto</span>
                    )}
                  </td>
                  <td className="empresa-cell">
                    <div className="empresa-nombre">
                      {a.empresa?.razonSocial ?? '—'}
                    </div>
                    {(a.empresa?.sectorIndustrial ||
                      a.empresa?.socioResponsable) && (
                      <div className="empresa-meta muted small">
                        {a.empresa?.sectorIndustrial && (
                          <span>
                            Sector: {a.empresa.sectorIndustrial}
                          </span>
                        )}
                        {a.empresa?.socioResponsable && (
                          <span className="empresa-socio">
                            {a.empresa.sectorIndustrial ? (
                              <span className="meta-sep"> · </span>
                            ) : null}
                            Resp. cliente:{' '}
                            <strong>
                              {personLabel(a.empresa.socioResponsable)}
                            </strong>{' '}
                            <RoleChip rol={a.empresa.socioResponsable.rol} />
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="project-cell">
                    {a.proyecto ? (
                      <>
                        <span className="cell-block">
                          {a.proyecto.nombreProyecto}
                        </span>
                        {canSeeCosts(rol) &&
                          a.proyecto.presupuestoVenta != null && (
                            <span className="muted small cell-block">
                              Presup.{' '}
                              {formatCurrencyAmount(
                                a.proyecto.presupuestoVenta,
                                a.proyecto.monedaPresupuesto,
                              )}{' '}
                              ·
                              base {fmtH(a.proyecto.horasPlaneadasBase)}h
                            </span>
                          )}
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="supervision-cell">
                    <SupervisionLine
                      label="Ejecuta"
                      person={a.responsable ?? null}
                    />
                    <SupervisionLine
                      label="Supervisor 1.º"
                      person={a.supervisorVista ?? null}
                    />
                    {a.supervisorBVista ? (
                      <SupervisionLine
                        label="Supervisor 2.º"
                        person={a.supervisorBVista}
                      />
                    ) : null}
                  </td>
                  <td>
                    <StatusBadge estado={a.estado} />
                  </td>
                  <td>{a.inicioPlaneado}</td>
                  <td className="muted small">
                    {a.revisionDesde ?? '—'} → {a.revisionHasta ?? '—'}
                  </td>
                  <td className="hours-cell">
                    <span className="hours-plan">{fmtH(a.duracionEstimadaHoras)}h</span>
                    <span className="hours-sep"> / </span>
                    <span className="hours-reg">{fmtH(a.horasRegistradas)}h</span>
                  </td>
                  <td className="actions-cell">
                    {rol === 'RESPONSABLE' && a.idResponsable === user?.id && (
                      <div className="actions-inline">
                        <button
                          type="button"
                          className="btn-compact"
                          title="Iniciar temporizador"
                          onClick={() => startT.mutate(a.id)}
                        >
                          ▶
                        </button>
                        <button
                          type="button"
                          className="btn-compact"
                          title="Detener temporizador"
                          onClick={() => stopT.mutate(a.id)}
                        >
                          ■
                        </button>
                        <button
                          type="button"
                          className="btn-compact accent"
                          title="Registrar horas manualmente"
                          onClick={() => {
                            setTimeModal(a.id);
                            setDiaTrabajo(new Date().toISOString().slice(0, 10));
                            setHorasManual(1);
                          }}
                        >
                          Horas
                        </button>
                      </div>
                    )}
                    {((rol === 'RESPONSABLE' && a.idResponsable === user?.id) ||
                      rol === 'SUPERVISOR' ||
                      rol === 'DIRECCION' ||
                      rol === 'SUPERADMIN') && (
                      <select
                        className="select-inline"
                        value={a.estado}
                        onChange={(e) =>
                          patchEstado.mutate({ id: a.id, estado: e.target.value })
                        }
                      >
                        {opcionesEstado(rol).map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    )}
                    <div className="actions-inline danger-row">
                      <button
                        type="button"
                        className="btn-text-danger"
                        onClick={() => {
                          if (
                            confirm(
                              '¿Dar de baja esta actividad? (no se elimina del sistema)',
                            )
                          ) {
                            baja.mutate(a.id);
                          }
                        }}
                      >
                        Baja
                      </button>
                      {isSuperadmin(rol) && (
                        <button
                          type="button"
                          className="btn-text-danger strong"
                          onClick={() => {
                            if (
                              confirm(
                                '¿Eliminar permanentemente? Solo la cuenta de administración global puede hacerlo.',
                              )
                            ) {
                              hardDelete.mutate(a.id);
                            }
                          }}
                        >
                          Eliminar
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {rol === 'RESPONSABLE' && (
        <section className="sub-block">
          <h3>Plantillas / actividades de otros (copiar a tu lista)</h3>
          <label className="inline">
            Empresa
            <select
              value={empresaOtras}
              onChange={(e) => setEmpresaOtras(e.target.value)}
            >
              <option value="">Selecciona empresa…</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.razonSocial}
                </option>
              ))}
            </select>
          </label>
          {empresaOtras && uid && (
            <OtrasActividades companyId={empresaOtras} userId={uid} />
          )}
        </section>
      )}
    </div>
  );
}

function OtrasActividades({
  companyId,
  userId,
}: {
  companyId: string;
  userId: string;
}) {
  const { data = [] } = useQuery({
    queryKey: ['activities-otras', companyId, userId],
    queryFn: () =>
      apiFetch<Actividad[]>(`/activities/empresa/${companyId}/otras`),
    enabled: !!companyId,
    staleTime: 60_000,
  });
  const qc = useQueryClient();
  const clone = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/activities/${id}/clonar`, { method: 'POST' }),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ['activities', userId] }),
  });
  if (!data.length) {
    return <p className="muted">No hay otras actividades o elige empresa arriba.</p>;
  }
  return (
    <ul className="mini-list">
      {data.map((a) => (
        <li key={a.id}>
          {a.titulo}{' '}
          <button type="button" className="btn-link" onClick={() => clone.mutate(a.id)}>
            Copiar
          </button>
        </li>
      ))}
    </ul>
  );
}
