import { AnimatePresence, motion } from 'motion/react';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import {
  apiFetch,
  type Actividad,
  type AnalyticsSummaryDto,
  type Company,
} from '../../lib/api';
import { crmCapabilities } from '../../lib/crmCapabilities';
import { formatCurrencyAmount } from '../../lib/currency';
import { canSeeCosts } from '../../lib/roles';
import {
  activityReferenceCosto,
  parseHours,
} from '../actividades/activitiesDashboardSelectors';

type Tab = 'resumen' | 'empresa' | 'proyecto';

type DatePreset = 'all' | 'month' | 'quarter' | 'year' | 'custom';
type DateBasis = 'updated' | 'created' | 'due';

const CHART_COL = '#6366f1';
const CHART_COST = '#f59e0b';

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function toYmd(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

function startOfQuarter(d: Date): Date {
  const q = Math.floor(d.getMonth() / 3) * 3;
  return startOfDay(new Date(d.getFullYear(), q, 1));
}

function getPresetRange(preset: DatePreset): { from: Date | null; to: Date | null } {
  const now = new Date();
  if (preset === 'all') return { from: null, to: null };
  if (preset === 'month') {
    return {
      from: startOfDay(new Date(now.getFullYear(), now.getMonth(), 1)),
      to: endOfDay(now),
    };
  }
  if (preset === 'quarter') {
    return { from: startOfQuarter(now), to: endOfDay(now) };
  }
  if (preset === 'year') {
    return {
      from: startOfDay(new Date(now.getFullYear(), 0, 1)),
      to: endOfDay(now),
    };
  }
  return { from: null, to: null };
}

function parseYmd(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const dt = new Date(y, mo, d);
  if (
    dt.getFullYear() !== y ||
    dt.getMonth() !== mo ||
    dt.getDate() !== d
  ) {
    return null;
  }
  return dt;
}

function activityRefMs(a: Actividad, basis: DateBasis): number | null {
  if (basis === 'updated') {
    const s = a.updatedAt ?? a.createdAt ?? a.inicioPlaneado;
    if (!s) return null;
    const t = new Date(s).getTime();
    return Number.isNaN(t) ? null : t;
  }
  if (basis === 'created') {
    const s = a.createdAt ?? a.inicioPlaneado;
    if (!s) return null;
    const t = new Date(s).getTime();
    return Number.isNaN(t) ? null : t;
  }
  const due = a.revisionHasta ?? a.revisionDesde;
  if (!due) return null;
  const t = new Date(`${due}T12:00:00`).getTime();
  return Number.isNaN(t) ? null : t;
}

function activityInRange(
  a: Actividad,
  from: Date | null,
  to: Date | null,
  basis: DateBasis,
): boolean {
  if (!from && !to) return true;
  const ms = activityRefMs(a, basis);
  if (ms === null) return false;
  if (from && ms < from.getTime()) return false;
  if (to && ms > to.getTime()) return false;
  return true;
}

function empresaLabel(a: Actividad, companies: Company[]): string {
  const fromAct = a.empresa?.razonSocial?.trim();
  if (fromAct) return fromAct;
  const c = companies.find((x) => x.id === a.idEmpresa);
  return c?.razonSocial?.trim() || 'Cliente';
}

export function AnalyticsHubPage() {
  const { user } = useAuth();
  const rol = user?.rol;
  const showEmpresaTab = crmCapabilities.analytics.executive(rol);
  const showProyectoTab = crmCapabilities.analytics.team(rol);
  const [tab, setTab] = useState<Tab>('resumen');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [dateBasis, setDateBasis] = useState<DateBasis>('updated');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [filterEmpresaId, setFilterEmpresaId] = useState('');
  const [filterProyectoId, setFilterProyectoId] = useState('');

  const needsActivityRows = tab === 'empresa' || tab === 'proyecto';

  const { data: acts = [] } = useQuery({
    queryKey: ['activities', user?.id],
    queryFn: () => apiFetch<Actividad[]>('/activities'),
    enabled: !!user?.id && needsActivityRows,
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies', user?.id],
    queryFn: () => apiFetch<Company[]>('/companies'),
    enabled: !!user?.id && crmCapabilities.analytics.executive(rol),
  });

  const range = useMemo(() => {
    if (datePreset === 'custom') {
      const df = customFrom ? parseYmd(customFrom) : null;
      const dt = customTo ? parseYmd(customTo) : null;
      if (!df && !dt) return { from: null as Date | null, to: null as Date | null };
      return {
        from: df ? startOfDay(df) : null,
        to: dt ? endOfDay(dt) : null,
      };
    }
    return getPresetRange(datePreset);
  }, [datePreset, customFrom, customTo]);

  const summaryQueryString = useMemo(() => {
    const p = new URLSearchParams();
    if (filterEmpresaId) p.set('idEmpresa', filterEmpresaId);
    if (filterProyectoId) p.set('idProyecto', filterProyectoId);
    if (range.from) p.set('dateFrom', toYmd(range.from));
    if (range.to) p.set('dateTo', toYmd(range.to));
    p.set('dateBasis', dateBasis);
    return p.toString();
  }, [
    filterEmpresaId,
    filterProyectoId,
    range.from,
    range.to,
    dateBasis,
  ]);

  const { data: summary } = useQuery({
    queryKey: ['analytics', 'summary', user?.id, summaryQueryString],
    queryFn: () =>
      apiFetch<AnalyticsSummaryDto>(
        `/analytics/summary?${summaryQueryString}`,
      ),
    enabled: !!user?.id,
  });

  const filteredActs = useMemo(() => {
    if (!needsActivityRows) return [];
    let list = acts;
    if (filterEmpresaId) {
      list = list.filter((a) => a.idEmpresa === filterEmpresaId);
    }
    if (filterProyectoId) {
      list = list.filter((a) => a.proyecto?.id === filterProyectoId);
    }
    if (range.from || range.to) {
      list = list.filter((a) => activityInRange(a, range.from, range.to, dateBasis));
    }
    return list;
  }, [
    acts,
    filterEmpresaId,
    filterProyectoId,
    range.from,
    range.to,
    dateBasis,
    needsActivityRows,
  ]);

  const canEcon = canSeeCosts(rol);
  const kpis = summary?.kpis ?? {
    total: 0,
    pendientes: 0,
    porVencer: 0,
    atrasadas: 0,
    activasCount: 0,
    hReg: 0,
    hPlan: 0,
    cotSum: 0,
    dispApprox: 0,
  };

  const empresaOptions = useMemo(() => {
    const fromApi = summary?.filterOptions.empresas ?? [];
    if (fromApi.length > 0) return fromApi;
    const m = new Map<string, string>();
    for (const a of acts) {
      const id = a.idEmpresa;
      if (!m.has(id)) m.set(id, empresaLabel(a, companies));
    }
    return [...m.entries()]
      .map(([id, label]) => ({ id, label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es'));
  }, [summary?.filterOptions.empresas, acts, companies]);

  const proyectoOptions = useMemo(() => {
    const fromApi = summary?.filterOptions.proyectos ?? [];
    const list =
      fromApi.length > 0
        ? fromApi
        : (() => {
            const m = new Map<string, { label: string; idEmpresa: string }>();
            for (const a of acts) {
              const id = a.proyecto?.id;
              if (!id) continue;
              m.set(id, {
                label: a.proyecto?.nombreProyecto ?? id,
                idEmpresa: a.idEmpresa,
              });
            }
            return [...m.entries()].map(([id, v]) => ({
              id,
              label: v.label,
              idEmpresa: v.idEmpresa,
            }));
          })();
    return list
      .filter((p) => !filterEmpresaId || p.idEmpresa === filterEmpresaId)
      .map((p) => ({ id: p.id, nombre: p.label }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [summary?.filterOptions.proyectos, acts, filterEmpresaId]);

  const byEstado = useMemo(() => {
    const rows = summary?.byEstado ?? [];
    return rows.map((r) => ({
      name: r.estado.replace(/_/g, ' '),
      count: r.count,
    }));
  }, [summary?.byEstado]);

  const byEmpresa = useMemo(() => {
    const m = new Map<
      string,
      { name: string; count: number; hPlan: number; hReg: number; cost: number }
    >();
    for (const a of filteredActs) {
      const id = a.idEmpresa;
      const name = empresaLabel(a, companies).slice(0, 22);
      const r = m.get(id);
      const hP = parseHours(a.duracionEstimadaHoras);
      const hR = a.horasRegistradas ?? 0;
      const cot = canEcon ? activityReferenceCosto(a, acts) ?? 0 : 0;
      if (r) {
        r.count += 1;
        r.hPlan += hP;
        r.hReg += hR;
        r.cost += cot;
      } else {
        m.set(id, { name, count: 1, hPlan: hP, hReg: hR, cost: cot });
      }
    }
    if (companies.length > 0) {
      return companies
        .map((c) => {
          const row = m.get(c.id);
          return row
            ? {
                id: c.id,
                name: row.name,
                count: row.count,
                hPlan: row.hPlan,
                hReg: row.hReg,
                cost: row.cost,
              }
            : null;
        })
        .filter((x): x is NonNullable<typeof x> => !!x && x.count > 0)
        .sort((a, b) => b.count - a.count)
        .slice(0, 14);
    }
    return [...m.entries()]
      .map(([id, row]) => ({ id, ...row }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 14);
  }, [filteredActs, companies, canEcon, acts]);

  const byProyecto = useMemo(() => {
    const m = new Map<
      string,
      { name: string; count: number; hPlan: number; hReg: number; cost: number }
    >();
    for (const a of filteredActs) {
      const id = a.proyecto?.id;
      if (!id) continue;
      const name = (a.proyecto?.nombreProyecto ?? id).slice(0, 22);
      const r = m.get(id);
      const hP = parseHours(a.duracionEstimadaHoras);
      const hR = a.horasRegistradas ?? 0;
      const cot = canEcon ? activityReferenceCosto(a, acts) ?? 0 : 0;
      if (r) {
        r.count += 1;
        r.hPlan += hP;
        r.hReg += hR;
        r.cost += cot;
      } else {
        m.set(id, { name, count: 1, hPlan: hP, hReg: hR, cost: cot });
      }
    }
    return [...m.entries()]
      .map(([id, v]) => ({ id, ...v }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 14);
  }, [filteredActs, canEcon, acts]);

  const hoursCompare = useMemo(() => {
    const hc = summary?.hoursCompare;
    if (!hc) {
      return [
        { name: 'Plan (h)', v: 0 },
        { name: 'Reg. (h)', v: 0 },
      ];
    }
    return [
      { name: 'Plan (h)', v: hc.plan },
      { name: 'Reg. (h)', v: hc.reg },
    ];
  }, [summary?.hoursCompare]);

  const monthlyTrend = useMemo(() => {
    const rows = summary?.monthlyTrend ?? [];
    return rows.map((row) => {
      const [y, mo] = row.key.split('-').map(Number);
      const label = new Date(y, (mo ?? 1) - 1, 1).toLocaleDateString('es-MX', {
        month: 'short',
        year: '2-digit',
      });
      return { ...row, label };
    });
  }, [summary?.monthlyTrend]);

  const costPerEmpresaTop = useMemo(() => {
    if (!canEcon) return [];
    return (summary?.costByEmpresa ?? []).map((x) => ({
      name: x.name,
      costo: x.cost,
    }));
  }, [canEcon, summary?.costByEmpresa]);

  const activityCount = summary?.activityCount ?? kpis.total;

  const utilPct =
    kpis.hPlan > 0 ? Math.min(999, Math.round((kpis.hReg / kpis.hPlan) * 1000) / 10) : null;
  const costoPorHoraReg =
    canEcon && kpis.hReg > 0 && kpis.cotSum > 0
      ? kpis.cotSum / kpis.hReg
      : null;

  if (!crmCapabilities.analytics.self(rol)) {
    return <Navigate to="/" replace />;
  }

  const basisLabel =
    dateBasis === 'updated'
      ? 'última actualización'
      : dateBasis === 'created'
        ? 'alta en sistema'
        : 'fecha de revisión planeada';

  const presetLabel =
    datePreset === 'all'
      ? 'Todo el historial'
      : datePreset === 'month'
        ? 'Mes en curso'
        : datePreset === 'quarter'
          ? 'Trimestre en curso'
          : datePreset === 'year'
            ? 'Año en curso'
            : 'Personalizado';

  return (
    <div className="page crm-analytics-page">
      <header className="crm-analytics-hero">
        <h1>Analítica operativa</h1>
        <p className="muted">
          Métricas y gráficos sobre el mismo universo de actividades que ves en tu
          rol. Usa filtros de fechas y cliente/proyecto para revisar desempeño,
          carga y —si aplica— costos estimados.
        </p>
      </header>

      <div className="crm-analytics-toolbar" role="region" aria-label="Filtros">
        <label>
          Periodo
          <select
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value as DatePreset)}
          >
            <option value="all">Todo</option>
            <option value="month">Mes actual</option>
            <option value="quarter">Trimestre actual</option>
            <option value="year">Año actual</option>
            <option value="custom">Personalizado…</option>
          </select>
        </label>
        {datePreset === 'custom' && (
          <>
            <label>
              Desde
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
              />
            </label>
            <label>
              Hasta
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
              />
            </label>
          </>
        )}
        <label>
          Fecha según
          <select
            value={dateBasis}
            onChange={(e) => setDateBasis(e.target.value as DateBasis)}
            title="Define qué campo de fecha se compara con el periodo"
          >
            <option value="updated">Última actualización</option>
            <option value="created">Creación / inicio planeado</option>
            <option value="due">Vencimiento (revisión)</option>
          </select>
        </label>
        <label>
          Empresa
          <select
            value={filterEmpresaId}
            onChange={(e) => setFilterEmpresaId(e.target.value)}
          >
            <option value="">Todas</option>
            {empresaOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Proyecto
          <select
            value={filterProyectoId}
            onChange={(e) => setFilterProyectoId(e.target.value)}
          >
            <option value="">Todos</option>
            {proyectoOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nombre}
              </option>
            ))}
          </select>
        </label>
        {(filterEmpresaId || filterProyectoId) && (
          <div className="crm-analytics-toolbar__actions">
            {filterEmpresaId ? (
              <Link
                className="crm-analytics-linkout"
                to={`/actividades?empresa=${encodeURIComponent(filterEmpresaId)}`}
              >
                Ver en Actividades
              </Link>
            ) : null}
            <button
              type="button"
              className="crm-analytics-reset"
              onClick={() => {
                setFilterEmpresaId('');
                setFilterProyectoId('');
              }}
            >
              Limpiar cliente/proyecto
            </button>
          </div>
        )}
      </div>

      <p className="muted small crm-analytics-scope">
        Mostrando {activityCount} actividades
        {datePreset !== 'all' || range.from || range.to
          ? ` · Periodo: ${presetLabel} (${basisLabel})`
          : ` · Sin filtro de fechas (${basisLabel})`}
        {range.from && range.to
          ? ` · ${toYmd(range.from)} → ${toYmd(range.to)}`
          : ''}
      </p>

      <div className="crm-analytics-kpis" role="list">
        <div className="crm-analytics-kpi" role="listitem">
          <span className="crm-analytics-kpi__k">Total filtrado</span>
          <span className="crm-analytics-kpi__v">{kpis.total}</span>
        </div>
        <div className="crm-analytics-kpi" role="listitem">
          <span className="crm-analytics-kpi__k">Activas</span>
          <span className="crm-analytics-kpi__v">{kpis.activasCount}</span>
        </div>
        <div className="crm-analytics-kpi" role="listitem">
          <span className="crm-analytics-kpi__k">Pendientes / en progreso</span>
          <span className="crm-analytics-kpi__v">{kpis.pendientes}</span>
        </div>
        <div className="crm-analytics-kpi" role="listitem">
          <span className="crm-analytics-kpi__k">Atrasadas</span>
          <span className="crm-analytics-kpi__v">{kpis.atrasadas}</span>
        </div>
        <div className="crm-analytics-kpi" role="listitem">
          <span className="crm-analytics-kpi__k">Por vencer (14 días)</span>
          <span className="crm-analytics-kpi__v">{kpis.porVencer}</span>
        </div>
        <div className="crm-analytics-kpi" role="listitem">
          <span className="crm-analytics-kpi__k">Horas reg. / plan</span>
          <span className="crm-analytics-kpi__v">
            {Math.round(kpis.hReg * 10) / 10} / {Math.round(kpis.hPlan * 10) / 10}
          </span>
        </div>
        {utilPct !== null && (
          <div className="crm-analytics-kpi" role="listitem">
            <span className="crm-analytics-kpi__k">Utilización (reg/plan)</span>
            <span className="crm-analytics-kpi__v">{utilPct}%</span>
          </div>
        )}
        {canEcon && (
          <>
            <div className="crm-analytics-kpi" role="listitem">
              <span className="crm-analytics-kpi__k">Costo estimado (suma)</span>
              <span className="crm-analytics-kpi__v">
                {formatCurrencyAmount(kpis.cotSum, 'MXN')}
              </span>
            </div>
            <div className="crm-analytics-kpi" role="listitem">
              <span className="crm-analytics-kpi__k">Disponible aprox.</span>
              <span className="crm-analytics-kpi__v">
                {formatCurrencyAmount(Math.max(0, kpis.dispApprox), 'MXN')}
              </span>
            </div>
            {costoPorHoraReg !== null && (
              <div className="crm-analytics-kpi" role="listitem">
                <span className="crm-analytics-kpi__k">Costo / h registrada</span>
                <span className="crm-analytics-kpi__v">
                  {formatCurrencyAmount(costoPorHoraReg, 'MXN')}
                </span>
              </div>
            )}
          </>
        )}
      </div>

      <div className="company-tabs crm-analytics-tabs" role="tablist">
        {(
          [
            ['resumen', 'Resumen'],
            ...(showEmpresaTab ? [['empresa', 'Por empresa']] as const : []),
            ...(showProyectoTab ? [['proyecto', 'Por proyecto']] as const : []),
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`tab${tab === id ? ' active' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          className="crm-analytics-panel"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
        >
          {tab === 'resumen' && (
            <div className="crm-analytics-stack">
              <div className="crm-analytics-grid">
                <section className="crm-analytics-card">
                  <h3>Distribución por estado</h3>
                  <div className="crm-analytics-chart">
                    {byEstado.length === 0 ? (
                      <p className="muted small">Sin datos en este filtro.</p>
                    ) : (
                      <ResponsiveContainer width="100%" height={260}>
                        <BarChart data={byEstado}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar
                            dataKey="count"
                            fill={CHART_COL}
                            name="Actividades"
                            radius={[4, 4, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </section>
                <section className="crm-analytics-card">
                  <h3>Horas planificadas vs registradas</h3>
                  <div className="crm-analytics-chart crm-analytics-chart--short">
                    {activityCount === 0 ? (
                      <p className="muted small">Sin datos en este filtro.</p>
                    ) : (
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={hoursCompare}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis dataKey="name" />
                          <YAxis />
                          <Tooltip />
                          <Bar
                            dataKey="v"
                            fill="#10b981"
                            name="Horas"
                            radius={[4, 4, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </section>
              </div>

              <section className="crm-analytics-card">
                <h3>Tendencia en el periodo (actividades y horas)</h3>
                <p className="muted small crm-analytics-card__sub">
                  Agrupado por mes según «{basisLabel}». Las actividades sin fecha en
                  ese criterio no entran en la serie.
                </p>
                <div className="crm-analytics-chart crm-analytics-chart--wide">
                  {monthlyTrend.length === 0 ? (
                    <p className="muted small">Sin puntos temporales en este filtro.</p>
                  ) : (
                    <ResponsiveContainer width="100%" height={280}>
                      <AreaChart data={monthlyTrend}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis
                          yAxisId="left"
                          allowDecimals={false}
                          tick={{ fontSize: 11 }}
                        />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          tick={{ fontSize: 11 }}
                        />
                        <Tooltip />
                        <Legend />
                        <Area
                          yAxisId="left"
                          type="monotone"
                          dataKey="actividades"
                          name="Actividades"
                          stroke={CHART_COL}
                          fill="#818cf8"
                          fillOpacity={0.35}
                        />
                        <Area
                          yAxisId="right"
                          type="monotone"
                          dataKey="horasReg"
                          name="Horas registradas"
                          stroke="#10b981"
                          fill="#34d399"
                          fillOpacity={0.25}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </section>

              {canEcon && (
                <div className="crm-analytics-grid">
                  <section className="crm-analytics-card">
                    <h3>Costo estimado por cliente (top 10)</h3>
                    <p className="muted small crm-analytics-card__sub">
                      Suma de <code>costoEstimado</code> explícito en actividades del
                      filtro (misma regla que en Actividades).
                    </p>
                    <div className="crm-analytics-chart">
                      {costPerEmpresaTop.length === 0 ? (
                        <p className="muted small">
                          No hay costos capturados en este subconjunto.
                        </p>
                      ) : (
                        <ResponsiveContainer width="100%" height={300}>
                          <BarChart data={costPerEmpresaTop} layout="vertical">
                            <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                            <XAxis
                              type="number"
                              tickFormatter={(v) =>
                                formatCurrencyAmount(v, 'MXN').replace(/\s/g, ' ')
                              }
                            />
                            <YAxis
                              type="category"
                              dataKey="name"
                              width={130}
                              tick={{ fontSize: 11 }}
                            />
                            <Tooltip
                              formatter={(v) =>
                                formatCurrencyAmount(
                                  typeof v === 'number' ? v : Number(v ?? 0),
                                  'MXN',
                                )
                              }
                            />
                            <Bar
                              dataKey="costo"
                              name="Costo"
                              fill={CHART_COST}
                              radius={[0, 4, 4, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                  </section>
                  <section className="crm-analytics-card">
                    <h3>Costo estimado en el tiempo</h3>
                    <p className="muted small crm-analytics-card__sub">
                      Suma mensual de costos en actividades con importe; eje
                      compartido con volumen de arriba.
                    </p>
                    <div className="crm-analytics-chart">
                      {monthlyTrend.every((r) => r.costo <= 0) ? (
                        <p className="muted small">
                          Sin costos por mes en este filtro.
                        </p>
                      ) : (
                        <ResponsiveContainer width="100%" height={300}>
                          <BarChart data={monthlyTrend}>
                            <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                            <YAxis
                              tickFormatter={(v) =>
                                v >= 1e6
                                  ? `${(v / 1e6).toFixed(1)}M`
                                  : v >= 1e3
                                    ? `${(v / 1e3).toFixed(0)}k`
                                    : String(v)
                              }
                            />
                            <Tooltip
                              formatter={(v) =>
                                formatCurrencyAmount(
                                  typeof v === 'number' ? v : Number(v ?? 0),
                                  'MXN',
                                )
                              }
                            />
                            <Bar
                              dataKey="costo"
                              name="Costo estimado"
                              fill={CHART_COST}
                              radius={[4, 4, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                  </section>
                </div>
              )}
            </div>
          )}
          {tab === 'empresa' && showEmpresaTab && (
            <section className="crm-analytics-card">
              <h3>Actividades y horas por empresa</h3>
              <p className="muted small crm-analytics-card__sub">
                Barras: cantidad de actividades. Línea punteada en tooltip: horas
                registradas vs planificadas por cliente.
              </p>
              <div className="crm-analytics-chart crm-analytics-chart--tall">
                {byEmpresa.length === 0 ? (
                  <p className="muted small">Sin datos en este filtro.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={360}>
                    <BarChart data={byEmpresa} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis type="number" allowDecimals={false} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={120}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip
                        content={({ payload }) => {
                          if (!payload?.length) return null;
                          const p = payload[0].payload as (typeof byEmpresa)[0];
                          return (
                            <div className="recharts-default-tooltip">
                              <p className="label">{p.name}</p>
                              <p>Actividades: {p.count}</p>
                              <p>
                                Horas reg. / plan: {Math.round(p.hReg * 10) / 10} /{' '}
                                {Math.round(p.hPlan * 10) / 10}
                              </p>
                              {canEcon && p.cost > 0 ? (
                                <p>Costo est.: {formatCurrencyAmount(p.cost, 'MXN')}</p>
                              ) : null}
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="count"
                        fill={CHART_COL}
                        name="Actividades"
                        radius={[0, 4, 4, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>
          )}
          {tab === 'proyecto' && showProyectoTab && (
            <section className="crm-analytics-card">
              <h3>Actividades y horas por proyecto</h3>
              <div className="crm-analytics-chart crm-analytics-chart--tall">
                {byProyecto.length === 0 ? (
                  <p className="muted small">Sin datos en este filtro.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={380}>
                    <BarChart data={byProyecto} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis type="number" allowDecimals={false} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={130}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip
                        content={({ payload }) => {
                          if (!payload?.length) return null;
                          const p = payload[0].payload as (typeof byProyecto)[0];
                          return (
                            <div className="recharts-default-tooltip">
                              <p className="label">{p.name}</p>
                              <p>Actividades: {p.count}</p>
                              <p>
                                Horas reg. / plan: {Math.round(p.hReg * 10) / 10} /{' '}
                                {Math.round(p.hPlan * 10) / 10}
                              </p>
                              {canEcon && p.cost > 0 ? (
                                <p>Costo est.: {formatCurrencyAmount(p.cost, 'MXN')}</p>
                              ) : null}
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="count"
                        fill="#a78bfa"
                        name="Actividades"
                        radius={[0, 4, 4, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>
          )}
        </motion.div>
      </AnimatePresence>

      <p className="muted small crm-analytics-foot">
        PDF ejecutivo y series históricas largas pueden apoyarse en un endpoint de
        agregados; la exportación CSV detallada sigue en Actividades con el mismo
        criterio de columnas económicas según rol.
      </p>
    </div>
  );
}
