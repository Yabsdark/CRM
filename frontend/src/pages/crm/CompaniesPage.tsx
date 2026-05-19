import { motion } from 'motion/react';
import { type FormEvent, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, type Company, type ProjectListSummary } from '../../lib/api';
import { MONEDAS_COTIZACION, formatCurrencyAmount } from '../../lib/currency';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import type { UserRole } from '../../lib/roles';
import { canSeeCosts } from '../../lib/roles';

const EASE = [0.4, 0, 0.2, 1] as const;

type SortKey = 'nombre' | 'proyectos';

export function CompaniesPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { resolvedTheme } = useTheme();
  const themeLight = resolvedTheme === 'light';
  const LIVE_REFRESH_MS = 30_000;
  const uid = user?.id;
  const rol = user?.rol as UserRole | undefined;
  const esResponsable = rol === 'RESPONSABLE';
  const puedeAltaCliente = rol === 'DIRECCION' || rol === 'SUPERADMIN';
  const verMontos = canSeeCosts(rol);

  const { data: companies = [], isLoading } = useQuery({
    queryKey: ['companies', uid],
    queryFn: () => apiFetch<Company[]>('/companies'),
    enabled: !!uid,
    staleTime: 60_000,
    refetchInterval: LIVE_REFRESH_MS,
    refetchIntervalInBackground: false,
  });

  const { data: allProjects = [] } = useQuery({
    queryKey: ['projects', 'all-for-crm-list', uid],
    queryFn: () => apiFetch<ProjectListSummary[]>('/projects/summary'),
    enabled: !!uid && companies.length > 0,
    staleTime: 60_000,
    refetchInterval: LIVE_REFRESH_MS,
    refetchIntervalInBackground: false,
  });

  const { data: contactCountMap = {} } = useQuery({
    queryKey: ['contact-counts', companies.map((c) => c.id).join('|')],
    queryFn: async () => {
      const entries = await Promise.all(
        companies.map(async (c) => {
          const list = await apiFetch<unknown[]>(
            `/companies/${c.id}/contacts`,
          );
          return [c.id, list.length] as const;
        }),
      );
      return Object.fromEntries(entries) as Record<string, number>;
    },
    enabled: !!uid && companies.length > 0 && companies.length <= 80,
    staleTime: 45_000,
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

  const [q, setQ] = useState('');
  const [estadoF, setEstadoF] = useState<'todos' | 'activo' | 'inactivo'>(
    'todos',
  );
  const [proyectosF, setProyectosF] = useState<'todos' | 'con' | 'sin'>('todos');
  const [contactosF, setContactosF] = useState<'todos' | 'con' | 'sin'>('todos');
  const [sort, setSort] = useState<SortKey>('nombre');

  const byCompanyProjects = useMemo(() => {
    const m = new Map<string, ProjectListSummary[]>();
    for (const p of allProjects) {
      const arr = m.get(p.idEmpresa) ?? [];
      arr.push(p);
      m.set(p.idEmpresa, arr);
    }
    return m;
  }, [allProjects]);

  const kpis = useMemo(() => {
    const total = companies.length;
    const activas = companies.filter((c) => c.estatusCliente === 'ACTIVO').length;
    const conProyectos = companies.filter(
      (c) => (byCompanyProjects.get(c.id)?.length ?? 0) > 0,
    ).length;
    let sinContactos = 0;
    if (Object.keys(contactCountMap).length > 0) {
      for (const c of companies) {
        if ((contactCountMap[c.id] ?? 0) === 0) sinContactos += 1;
      }
    }
    const ids = new Set(companies.map((c) => c.id));
    let pipeline = 0;
    for (const p of allProjects) {
      if (ids.has(p.idEmpresa)) {
        pipeline += parseFloat(p.presupuestoVenta) || 0;
      }
    }
    return { total, activas, conProyectos, sinContactos, pipeline };
  }, [companies, byCompanyProjects, contactCountMap, allProjects]);

  const filtered = useMemo(() => {
    const ql = q.trim().toLowerCase();
    let rows = companies.filter((c) => {
      if (estadoF === 'activo' && c.estatusCliente !== 'ACTIVO') return false;
      if (estadoF === 'inactivo' && c.estatusCliente !== 'INACTIVO') {
        return false;
      }
      const nProj = byCompanyProjects.get(c.id)?.length ?? 0;
      if (proyectosF === 'con' && nProj === 0) return false;
      if (proyectosF === 'sin' && nProj > 0) return false;
      const nCont = contactCountMap[c.id];
      if (contactosF === 'con' && (nCont === undefined || nCont === 0)) {
        return false;
      }
      if (contactosF === 'sin') {
        if (nCont === undefined) return false;
        if (nCont > 0) return false;
      }
      if (!ql) return true;
      const razon = (c.razonSocial ?? '').toLowerCase();
      const rfcV = (c.rfcIdentificacionFiscal ?? '').toLowerCase();
      const nom = (c.nombreComercial ?? '').toLowerCase();
      return (
        razon.includes(ql) || rfcV.includes(ql) || nom.includes(ql)
      );
    });
    if (sort === 'nombre') {
      rows = [...rows].sort((a, b) =>
        a.razonSocial.localeCompare(b.razonSocial, 'es', {
          sensitivity: 'base',
        }),
      );
    } else {
      rows = [...rows].sort(
        (a, b) =>
          (byCompanyProjects.get(b.id)?.length ?? 0) -
          (byCompanyProjects.get(a.id)?.length ?? 0),
      );
    }
    return rows;
  }, [
    companies,
    q,
    estadoF,
    proyectosF,
    contactosF,
    sort,
    byCompanyProjects,
    contactCountMap,
  ]);

  const activeFilters =
    (q.trim() ? 1 : 0) +
    (estadoF !== 'todos' ? 1 : 0) +
    (proyectosF !== 'todos' ? 1 : 0) +
    (contactosF !== 'todos' ? 1 : 0);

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

  const inputClass = themeLight
    ? 'mt-1.5 w-full rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-teal-400 focus:ring-2 focus:ring-teal-500/20'
    : 'mt-1.5 w-full rounded-xl border border-slate-600/70 bg-slate-800/90 px-3 py-2.5 text-sm text-slate-100 shadow-sm outline-none transition placeholder:text-slate-500 focus:border-teal-500/55 focus:ring-2 focus:ring-teal-500/25';

  const kpiCardClass = (tone: 'slate' | 'emerald' | 'violet' | 'amber' | 'teal') => {
    if (themeLight) {
      switch (tone) {
        case 'emerald':
          return 'border-emerald-200/80 bg-emerald-50/50';
        case 'violet':
          return 'border-violet-200/70 bg-violet-50/40';
        case 'amber':
          return 'border-amber-200/80 bg-amber-50/40';
        case 'teal':
          return 'border-teal-200/80 bg-teal-50/35';
        default:
          return 'border-slate-200/80 bg-white';
      }
    }
    switch (tone) {
      case 'emerald':
        return 'border-emerald-500/28 bg-emerald-950/40';
      case 'violet':
        return 'border-violet-500/28 bg-violet-950/35';
      case 'amber':
        return 'border-amber-500/28 bg-amber-950/35';
      case 'teal':
        return 'border-teal-500/28 bg-teal-950/35';
      default:
        return 'border-slate-600/70 bg-slate-900/85';
    }
  };

  const selectFilterClass = themeLight
    ? 'h-11 rounded-xl border border-slate-200/90 bg-white px-3 text-sm font-medium text-slate-800'
    : 'h-11 rounded-xl border border-slate-600/70 bg-slate-800/90 px-3 text-sm font-medium text-slate-100';

  return (
    <motion.div
      className="page mx-auto max-w-[1200px] px-4 pb-16"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE }}
    >
      <header
        className={
          themeLight
            ? 'relative overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white via-slate-50/80 to-teal-50/40 px-5 py-7 shadow-[0_1px_0_rgba(15,23,42,0.06),0_16px_48px_-20px_rgba(15,23,42,0.15)] sm:px-8'
            : 'relative overflow-hidden rounded-2xl border border-slate-700/80 bg-gradient-to-br from-slate-900 via-slate-900/95 to-slate-900/80 px-5 py-7 shadow-[0_16px_48px_-20px_rgba(0,0,0,0.45)] sm:px-8'
        }
      >
        <div
          className="pointer-events-none absolute -right-20 -top-28 h-56 w-56 rounded-full bg-teal-400/10 blur-3xl"
          aria-hidden
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p
              className={`text-[0.65rem] font-semibold uppercase tracking-[0.14em] ${
                themeLight ? 'text-teal-800/85' : 'text-teal-300/90'
              }`}
            >
              CRM · Cartera
            </p>
            <h1
              className={`mt-1 text-2xl font-bold tracking-tight sm:text-[1.75rem] ${
                themeLight ? 'text-slate-900' : 'text-slate-50'
              }`}
            >
              Empresas (CRM)
            </h1>
            <p
              className={`mt-2 max-w-xl text-sm leading-relaxed ${
                themeLight ? 'text-slate-600' : 'text-slate-400'
              }`}
            >
              Maestro de clientes corporativos.
              {esResponsable && (
                <span
                  className={`block pt-1 ${themeLight ? 'text-slate-500' : 'text-slate-500'}`}
                >
                  Solo ves los clientes en los que figuras como responsable
                  asignado.
                </span>
              )}
            </p>
          </div>
        </div>

        <motion.div
          className="relative mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
          initial="hidden"
          animate="show"
          variants={{
            hidden: {},
            show: {
              transition: { staggerChildren: 0.05, delayChildren: 0.06 },
            },
          }}
        >
          {(
            [
              {
                k: 't',
                label: 'Total',
                value: kpis.total,
                hint: 'Registros visibles',
                tone: 'slate' as const,
              },
              {
                k: 'a',
                label: 'Activas',
                value: kpis.activas,
                hint: 'Estado operativo',
                tone: 'emerald' as const,
              },
              {
                k: 'p',
                label: 'Con proyectos',
                value: kpis.conProyectos,
                hint: 'Al menos un proyecto',
                tone: 'violet' as const,
              },
              {
                k: 's',
                label: 'Sin contactos',
                value:
                  Object.keys(contactCountMap).length > 0
                    ? kpis.sinContactos
                    : '—',
                hint:
                  Object.keys(contactCountMap).length > 0
                    ? 'Sin personas de contacto'
                    : 'Cargando o muchas empresas',
                tone: 'amber' as const,
              },
              {
                k: 'pipe',
                label: verMontos ? 'Pipeline cotizado' : 'Pipeline',
                value: verMontos
                  ? formatCurrencyAmount(String(kpis.pipeline), 'MXN')
                  : '—',
                hint: verMontos
                  ? 'Σ presupuestos de proyectos'
                  : 'Visible para dirección',
                tone: 'teal' as const,
              },
            ] as const
          ).map((item) => (
            <motion.div
              key={item.k}
              variants={{
                hidden: { opacity: 0, y: 12 },
                show: { opacity: 1, y: 0 },
              }}
              transition={{ duration: 0.32, ease: EASE }}
              className={`rounded-xl border px-3 py-3 shadow-sm ${kpiCardClass(item.tone)}`}
            >
              <p
                className={`text-[0.62rem] font-semibold uppercase tracking-wider ${
                  themeLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {item.label}
              </p>
              <p
                className={`mt-1 font-mono text-xl font-bold tabular-nums sm:text-2xl ${
                  themeLight ? 'text-slate-900' : 'text-slate-50'
                }`}
              >
                {item.value}
              </p>
              <p
                className={`mt-0.5 text-[0.68rem] leading-snug ${
                  themeLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {item.hint}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </header>

      {puedeAltaCliente && (
        <motion.form
          onSubmit={onSubmitAlta}
          className={
            themeLight
              ? 'mt-8 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_18px_50px_-28px_rgba(15,23,42,0.2)] sm:p-7'
              : 'mt-8 rounded-2xl border border-slate-700/85 bg-slate-900/92 p-5 shadow-[0_18px_50px_-28px_rgba(0,0,0,0.35)] sm:p-7'
          }
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08, duration: 0.35, ease: EASE }}
        >
          <motion.div
            className={`flex flex-wrap items-start justify-between gap-4 border-b pb-5 ${
              themeLight ? 'border-slate-100' : 'border-slate-700/80'
            }`}
          >
            <div>
              <h2
                className={`text-lg font-bold ${
                  themeLight ? 'text-slate-900' : 'text-slate-50'
                }`}
              >
                Alta de cliente
              </h2>
              <p
                className={`mt-1 max-w-2xl text-sm ${
                  themeLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                Datos fiscales y comerciales mínimos. Opcionalmente genera un
                primer proyecto al crear la ficha.
              </p>
            </div>
            <motion.button
              type="submit"
              className={
                themeLight
                  ? 'inline-flex min-h-[2.5rem] items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 px-5 text-sm font-semibold text-white shadow-md shadow-blue-600/25 disabled:opacity-60'
                  : 'inline-flex min-h-[2.5rem] items-center justify-center rounded-xl bg-gradient-to-r from-teal-600 to-teal-500 px-5 text-sm font-semibold text-white shadow-md shadow-teal-600/25 disabled:opacity-60'
              }
              disabled={createCompany.isPending}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
            >
              {createCompany.isPending ? 'Guardando…' : 'Crear empresa'}
            </motion.button>
          </motion.div>

          <div className="mt-6 grid gap-8 lg:grid-cols-2">
            <div
              className={
                themeLight
                  ? 'rounded-xl border border-slate-100 bg-slate-50/40 p-4 sm:p-5'
                  : 'rounded-xl border border-slate-700/70 bg-slate-800/45 p-4 sm:p-5'
              }
            >
              <h3
                className={`text-xs font-bold uppercase tracking-[0.12em] ${
                  themeLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                Datos de la empresa
              </h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="sm:col-span-2">
                  <span
                    className={`text-xs font-semibold ${
                      themeLight ? 'text-slate-700' : 'text-slate-300'
                    }`}
                  >
                    Razón social{' '}
                    <span className={themeLight ? 'text-rose-600' : 'text-rose-400'}>
                      *
                    </span>
                  </span>
                  <input
                    className={inputClass}
                    value={razonSocial}
                    onChange={(e) => setRazon(e.target.value)}
                    required
                    placeholder="Nombre legal del cliente"
                  />
                </label>
                <label className="sm:col-span-2">
                  <span
                    className={`text-xs font-semibold ${
                      themeLight ? 'text-slate-700' : 'text-slate-300'
                    }`}
                  >
                    RFC (opcional)
                  </span>
                  <input
                    className={inputClass}
                    value={rfc}
                    onChange={(e) => setRfc(e.target.value)}
                    placeholder="Ej. ABC123456XYZ"
                  />
                  <span className="mt-1 block text-[0.7rem] text-slate-400">
                    Usado en facturación y reportes.
                  </span>
                </label>
              </div>
            </div>

            <div
              className={
                themeLight
                  ? 'rounded-xl border border-dashed border-teal-200/80 bg-gradient-to-b from-teal-50/30 to-white p-4 sm:p-5'
                  : 'rounded-xl border border-dashed border-teal-500/35 bg-gradient-to-b from-teal-950/25 to-slate-900/60 p-4 sm:p-5'
              }
            >
              <h3
                className={`text-xs font-bold uppercase tracking-[0.12em] ${
                  themeLight ? 'text-teal-900/80' : 'text-teal-300/90'
                }`}
              >
                Servicio inicial (opcional)
              </h3>
              <p
                className={`mt-2 text-sm leading-relaxed ${
                  themeLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                Si defines un servicio, se crea un proyecto vinculado con fechas
                y cotización. Completa fechas e importe para mantener coherencia
                comercial.
              </p>
              <div className="mt-4 space-y-4">
                <label>
                  <span
                    className={`text-xs font-semibold ${
                      themeLight ? 'text-slate-700' : 'text-slate-300'
                    }`}
                  >
                    Nombre del servicio / proyecto
                  </span>
                  <input
                    className={inputClass}
                    value={servicioInicialNombre}
                    onChange={(e) => setServicioInicialNombre(e.target.value)}
                    placeholder="Ej. Auditoría EF 2025"
                  />
                </label>
                <div className="grid gap-4 sm:grid-cols-3">
                  <label>
                    <span
                      className={`text-xs font-semibold ${
                        themeLight ? 'text-slate-700' : 'text-slate-300'
                      }`}
                    >
                      Inicio
                    </span>
                    <input
                      type="date"
                      className={inputClass}
                      value={servicioInicialInicio}
                      onChange={(e) =>
                        setServicioInicialInicio(e.target.value)
                      }
                      required={!!servicioInicialNombre.trim()}
                    />
                  </label>
                  <label>
                    <span
                      className={`text-xs font-semibold ${
                        themeLight ? 'text-slate-700' : 'text-slate-300'
                      }`}
                    >
                      Entrega prevista
                    </span>
                    <input
                      type="date"
                      className={inputClass}
                      value={servicioInicialEntrega}
                      onChange={(e) =>
                        setServicioInicialEntrega(e.target.value)
                      }
                      required={!!servicioInicialNombre.trim()}
                    />
                  </label>
                  <label>
                    <span
                      className={`text-xs font-semibold ${
                        themeLight ? 'text-slate-700' : 'text-slate-300'
                      }`}
                    >
                      Importe cotizado
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={0.01}
                      className={inputClass}
                      value={servicioInicialCotizacion}
                      onChange={(e) =>
                        setServicioInicialCotizacion(
                          e.target.value === '' ? '' : Number(e.target.value),
                        )
                      }
                      placeholder="0.00"
                    />
                  </label>
                </div>
                <label className="block w-full sm:max-w-sm">
                  <span
                    className={`text-xs font-semibold ${
                      themeLight ? 'text-slate-700' : 'text-slate-300'
                    }`}
                  >
                    Moneda de la cotización
                  </span>
                  <div className="relative mt-1.5">
                    <select
                      className={`${inputClass} mt-0 cursor-pointer truncate pr-10 [background-image:none] [-webkit-appearance:none] [-moz-appearance:none]`}
                      value={servicioInicialMoneda}
                      onChange={(e) => setServicioInicialMoneda(e.target.value)}
                    >
                      {MONEDAS_COTIZACION.map((m) => (
                        <option key={m.code} value={m.code}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <span
                      className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-slate-500"
                      aria-hidden
                    >
                      <svg
                        viewBox="0 0 20 20"
                        className="h-4 w-4"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path
                          d="M5 7.5L10 12.5L15 7.5"
                          stroke="currentColor"
                          strokeWidth="1.7"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </div>
        </motion.form>
      )}

      {puedeAltaCliente && createCompany.isError && (
        <p className="mt-4 text-sm text-rose-600">
          {(createCompany.error as Error).message}
        </p>
      )}

      <div
        className={
          themeLight
            ? 'mt-8 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-inner shadow-slate-900/5 sm:p-5'
            : 'mt-8 rounded-2xl border border-slate-700/85 bg-slate-900/92 p-4 shadow-inner shadow-black/20 sm:p-5'
        }
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-slate-500">
            Búsqueda y filtros
          </span>
          {activeFilters > 0 && (
            <motion.span
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="rounded-full bg-teal-600 px-2.5 py-0.5 text-[0.65rem] font-bold text-white"
            >
              {activeFilters} activo{activeFilters > 1 ? 's' : ''}
            </motion.span>
          )}
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
          <div className="min-w-0 flex-1">
            <label className="sr-only" htmlFor="crm-co-search">
              Buscar
            </label>
            <div className="relative">
              <span
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base opacity-45"
                aria-hidden
              >
                🔍
              </span>
              <input
                id="crm-co-search"
                className={
                  themeLight
                    ? 'h-11 w-full rounded-xl border border-slate-200/90 bg-slate-50/80 pl-10 pr-3 text-sm text-slate-900 outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-500/20'
                    : 'h-11 w-full rounded-xl border border-slate-600/70 bg-slate-800/90 pl-10 pr-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-teal-500/55 focus:ring-2 focus:ring-teal-500/25'
                }
                placeholder="Razón social, RFC o nombre comercial…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </div>
          <select
            className={`${selectFilterClass} min-w-[9rem]`}
            value={estadoF}
            onChange={(e) =>
              setEstadoF(e.target.value as typeof estadoF)
            }
          >
            <option value="todos">Estado: todos</option>
            <option value="activo">Solo activas</option>
            <option value="inactivo">Solo inactivas</option>
          </select>
          <select
            className={`${selectFilterClass} min-w-[10rem]`}
            value={proyectosF}
            onChange={(e) =>
              setProyectosF(e.target.value as typeof proyectosF)
            }
          >
            <option value="todos">Proyectos: todos</option>
            <option value="con">Con proyectos</option>
            <option value="sin">Sin proyectos</option>
          </select>
          <select
            className={`${selectFilterClass} min-w-[10rem] disabled:opacity-50`}
            value={contactosF}
            onChange={(e) =>
              setContactosF(e.target.value as typeof contactosF)
            }
            disabled={Object.keys(contactCountMap).length === 0}
            title={
              Object.keys(contactCountMap).length === 0
                ? 'Conteos de contactos no disponibles (lista grande o cargando)'
                : undefined
            }
          >
            <option value="todos">Contactos: todos</option>
            <option value="con">Con contactos</option>
            <option value="sin">Sin contactos</option>
          </select>
          <select
            className={`${selectFilterClass} min-w-[11rem]`}
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
          >
            <option value="nombre">Orden: A → Z</option>
            <option value="proyectos">Orden: más proyectos</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="mt-8 space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-16 animate-pulse rounded-xl bg-slate-100"
            />
          ))}
        </div>
      ) : (
        <div
          className={
            themeLight
              ? 'mt-8 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_18px_50px_-24px_rgba(15,23,42,0.2)]'
              : 'mt-8 overflow-hidden rounded-2xl border border-slate-700/85 bg-slate-900/90 shadow-[0_18px_50px_-24px_rgba(0,0,0,0.35)]'
          }
        >
          {filtered.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-sm font-medium text-slate-600">
                {companies.length === 0
                  ? esResponsable
                    ? 'No tienes clientes asignados.'
                    : 'No hay empresas registradas.'
                  : 'Ningún resultado con los filtros actuales.'}
              </p>
              <p className="mt-2 text-xs text-slate-400">
                Ajusta la búsqueda o limpia filtros para ver más filas.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] border-collapse text-left text-sm">
                <thead
                  className={
                    themeLight
                      ? 'sticky top-0 z-[1] bg-slate-50/95 text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-slate-500 shadow-[0_1px_0_rgba(15,23,42,0.06)] backdrop-blur-sm'
                      : 'sticky top-0 z-[1] bg-slate-800/95 text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-slate-400 shadow-[0_1px_0_rgba(0,0,0,0.25)] backdrop-blur-sm'
                  }
                >
                  <tr>
                    <th className="px-4 py-3.5">Empresa</th>
                    <th className="px-4 py-3.5">RFC</th>
                    <th className="px-4 py-3.5">Estado</th>
                    <th className="px-4 py-3.5">Moneda</th>
                    <th className="px-4 py-3.5">Pago</th>
                    <th className="px-4 py-3.5 text-center">Contactos</th>
                    <th className="px-4 py-3.5 text-center">Proyectos</th>
                    <th className="px-4 py-3.5 text-right"> </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c, i) => {
                    const nP = byCompanyProjects.get(c.id)?.length ?? 0;
                    const nC = contactCountMap[c.id];
                    const activa = c.estatusCliente === 'ACTIVO';
                    return (
                      <motion.tr
                        key={c.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.02, duration: 0.25, ease: EASE }}
                        whileHover={{
                          backgroundColor: themeLight
                            ? 'rgb(248 250 252)'
                            : 'rgba(30, 41, 59, 0.55)',
                        }}
                        className={
                          themeLight
                            ? 'border-b border-slate-100/90'
                            : 'border-b border-slate-700/60'
                        }
                      >
                        <td className="px-4 py-3.5 align-top">
                          <div
                            className={`font-semibold ${
                              themeLight ? 'text-slate-900' : 'text-slate-50'
                            }`}
                          >
                            {c.razonSocial}
                          </div>
                          {c.nombreComercial && (
                            <div
                              className={`mt-0.5 text-xs ${
                                themeLight ? 'text-slate-500' : 'text-slate-400'
                              }`}
                            >
                              {c.nombreComercial}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-top font-mono text-xs text-slate-600">
                          {c.rfcIdentificacionFiscal ?? '—'}
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[0.7rem] font-semibold ${
                              activa
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {activa ? 'Activo' : 'Inactivo'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 align-top text-slate-700">
                          {c.monedaBase}
                        </td>
                        <td className="px-4 py-3.5 align-top text-slate-600">
                          {c.condicionesPagoDias} días
                        </td>
                        <td className="px-4 py-3.5 text-center align-top font-mono text-xs">
                          {nC !== undefined ? nC : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-center align-top">
                          <span className="inline-flex min-w-[1.75rem] justify-center rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                            {nP}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right align-top">
                          <Link
                            to={`/crm/empresas/${c.id}`}
                            className="inline-flex rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-700 shadow-sm transition hover:border-teal-300 hover:bg-teal-50 dark:border-slate-600 dark:bg-slate-900/90 dark:text-teal-300 dark:hover:border-teal-600 dark:hover:bg-slate-800/80"
                          >
                            Ver ficha
                          </Link>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}
