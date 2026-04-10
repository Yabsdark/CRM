import { AnimatePresence, motion } from 'motion/react';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, type Actividad, type Company } from '../../lib/api';
import { crmCapabilities } from '../../lib/crmCapabilities';
import { getStatusDistribution } from '../../pages/actividades/activitiesDashboardSelectors';
import { Navigate } from 'react-router-dom';

type Tab = 'resumen' | 'empresa' | 'proyecto';

const CHART_COL = '#6366f1';

export function AnalyticsHubPage() {
  const { user } = useAuth();
  const rol = user?.rol;
  const [tab, setTab] = useState<Tab>('resumen');

  const { data: acts = [] } = useQuery({
    queryKey: ['activities', user?.id],
    queryFn: () => apiFetch<Actividad[]>('/activities'),
    enabled: !!user?.id,
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies', user?.id],
    queryFn: () => apiFetch<Company[]>('/companies'),
    enabled: !!user?.id && crmCapabilities.analytics.executive(rol),
  });

  if (!crmCapabilities.analytics.self(rol)) {
    return <Navigate to="/" replace />;
  }

  const byEstado = useMemo(() => {
    const rows = getStatusDistribution(acts);
    return rows.map((r) => ({
      name: r.estado.replace(/_/g, ' '),
      count: r.count,
    }));
  }, [acts]);

  const byEmpresa = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of acts) {
      const id = a.idEmpresa;
      m.set(id, (m.get(id) ?? 0) + 1);
    }
    return companies
      .map((c) => ({
        name: c.razonSocial.slice(0, 18),
        count: m.get(c.id) ?? 0,
      }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  }, [acts, companies]);

  const byProyecto = useMemo(() => {
    const m = new Map<string, { name: string; count: number }>();
    for (const a of acts) {
      const id = a.proyecto?.id;
      if (!id) continue;
      const name = a.proyecto?.nombreProyecto ?? id;
      const r = m.get(id);
      if (r) r.count += 1;
      else m.set(id, { name, count: 1 });
    }
    return [...m.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 12)
      .map((x) => ({ name: x.name.slice(0, 20), count: x.count }));
  }, [acts]);

  const hoursCompare = useMemo(() => {
    let plan = 0;
    let reg = 0;
    for (const a of acts) {
      plan += parseFloat(String(a.duracionEstimadaHoras ?? 0)) || 0;
      reg += a.horasRegistradas ?? 0;
    }
    return [
      { name: 'Plan (h)', v: Math.round(plan * 10) / 10 },
      { name: 'Reg. (h)', v: Math.round(reg * 10) / 10 },
    ];
  }, [acts]);

  const showEmpresaTab = crmCapabilities.analytics.executive(rol);
  const showProyectoTab = crmCapabilities.analytics.team(rol);

  return (
    <div className="page crm-analytics-page">
      <header className="crm-analytics-hero">
        <h1>Analítica operativa</h1>
        <p className="muted">
          Métricas derivadas del listado de actividades visible para tu rol (sin
          duplicar fuentes). Las pestañas avanzadas dependen de tu nivel de
          acceso.
        </p>
      </header>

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
            <div className="crm-analytics-grid">
              <section className="crm-analytics-card">
                <h3>Distribución por estado</h3>
                <div className="crm-analytics-chart">
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={byEstado}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill={CHART_COL} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
              <section className="crm-analytics-card">
                <h3>Horas planificadas vs registradas</h3>
                <div className="crm-analytics-chart">
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={hoursCompare}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="v" fill="#10b981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </div>
          )}
          {tab === 'empresa' && showEmpresaTab && (
            <section className="crm-analytics-card">
              <h3>Actividades por empresa</h3>
              <div className="crm-analytics-chart">
                <ResponsiveContainer width="100%" height={320}>
                  <BarChart data={byEmpresa} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis type="number" allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill={CHART_COL} radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}
          {tab === 'proyecto' && showProyectoTab && (
            <section className="crm-analytics-card">
              <h3>Actividades por proyecto</h3>
              <div className="crm-analytics-chart">
                <ResponsiveContainer width="100%" height={320}>
                  <BarChart data={byProyecto} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis type="number" allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#a78bfa" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}
        </motion.div>
      </AnimatePresence>

      <p className="muted small crm-analytics-foot">
        PDF ejecutivo y series históricas largas: preparar en siguiente iteración
        con endpoint de agregados; exportación CSV disponible desde Actividades.
      </p>
    </div>
  );
}
