import { motion } from 'motion/react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { UserRole } from '../lib/roles';
import { canSeeCosts } from '../lib/roles';

type RespStats = {
  actividades: {
    titulo: string;
    horasRegistradas: number;
    horasEstimadas: number;
    pct: number;
    estado: string;
  }[];
};

type SupStats = {
  porEmpresa: { empresaId: string; nombre: string; horas: number }[];
};

type DirStats = {
  actividades: {
    titulo: string;
    horasRegistradas: number;
    costoEstimado: number;
    diferenciaCosto: number | null;
  }[];
};

const DASH = {
  bg: '#0a0e17',
  card: '#161c2a',
  border: 'rgba(148, 163, 184, 0.12)',
  text: '#e2e8f0',
  muted: '#94a3b8',
  emerald: '#10b981',
  focus: '#3b82f6',
  engagement: '#10b981',
  discipline: '#f59e0b',
};

const PIE_COLORS = [
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#84cc16',
  '#f97316',
];

function TrendArrow({ up }: { up: boolean }) {
  return (
    <span
      style={{
        fontSize: 11,
        color: up ? DASH.emerald : '#f87171',
        marginLeft: 6,
      }}
      aria-hidden
    >
      {up ? '▲' : '▼'}
    </span>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const rol = user?.rol as UserRole | undefined;

  const statsResp = useQuery({
    queryKey: ['stats', 'resp'],
    queryFn: () => apiFetch<RespStats>('/activities/stats/mios'),
    enabled: rol === 'RESPONSABLE',
  });

  const statsSup = useQuery({
    queryKey: ['stats', 'sup'],
    queryFn: () => apiFetch<SupStats>('/activities/stats/equipo'),
    enabled: rol === 'SUPERVISOR',
  });

  const statsDir = useQuery({
    queryKey: ['stats', 'dir'],
    queryFn: () => apiFetch<DirStats>('/activities/stats/direccion'),
    enabled: canSeeCosts(rol),
  });

  type Kpi = {
    total: number;
    focus: number;
    engagement: number;
    discipline: number;
    trendUp: boolean;
  };

  let kpi: Kpi = {
    total: 0,
    focus: 0,
    engagement: 0,
    discipline: 0,
    trendUp: true,
  };
  let pieData: { name: string; value: number }[] = [];
  let tableRows: { titulo: string; estado: string; avance: string }[] = [];
  let barTriple: { name: string; focus: number; engagement: number; discipline: number }[] =
    [];

  if (rol === 'RESPONSABLE' && statsResp.data) {
    const a = statsResp.data.actividades;
    const n = a.length;
    const avgPct = n ? a.reduce((s, x) => s + x.pct, 0) / n : 0;
    kpi = {
      total: n,
      focus: Math.round(avgPct),
      engagement: Math.min(100, Math.round(avgPct * 1.02)),
      discipline: Math.min(100, Math.round(avgPct * 0.97)),
      trendUp: avgPct >= 50,
    };
    const byEst: Record<string, number> = {};
    a.forEach((x) => {
      byEst[x.estado] = (byEst[x.estado] || 0) + 1;
    });
    pieData = Object.entries(byEst).map(([name, value]) => ({ name, value }));
    tableRows = a.slice(0, 8).map((x) => ({
      titulo: x.titulo,
      estado: x.estado,
      avance: `${Math.round(x.pct)}%`,
    }));
    barTriple = [
      {
        name: 'Resumen',
        focus: kpi.focus,
        engagement: kpi.engagement,
        discipline: kpi.discipline,
      },
    ];
  } else if (rol === 'SUPERVISOR' && statsSup.data) {
    const emp = statsSup.data.porEmpresa;
    const totalH = emp.reduce((s, e) => s + e.horas, 0);
    const maxH = Math.max(...emp.map((e) => e.horas), 1);
    const avgScore = emp.length
      ? emp.reduce((s, e) => s + (e.horas / maxH) * 100, 0) / emp.length
      : 0;
    kpi = {
      total: emp.length,
      focus: Math.round(avgScore),
      engagement: Math.min(100, Math.round(avgScore * 1.03)),
      discipline: Math.min(100, Math.round(avgScore * 0.96)),
      trendUp: totalH > 0,
    };
    pieData = emp.map((e) => ({
      name: e.nombre.length > 14 ? `${e.nombre.slice(0, 12)}…` : e.nombre,
      value: Math.round(e.horas * 10) / 10,
    }));
    tableRows = emp.slice(0, 8).map((e) => ({
      titulo: e.nombre,
      estado: 'Equipo',
      avance: `${Math.round((e.horas / maxH) * 100)}%`,
    }));
    barTriple = [
      {
        name: 'Equipo',
        focus: kpi.focus,
        engagement: kpi.engagement,
        discipline: kpi.discipline,
      },
    ];
  } else if (canSeeCosts(rol) && statsDir.data) {
    const acts = statsDir.data.actividades;
    const n = acts.length;
    const avgH = n
      ? acts.reduce((s, x) => s + x.horasRegistradas, 0) / n
      : 0;
    const focus = Math.min(100, Math.round(avgH * 4));
    kpi = {
      total: n,
      focus,
      engagement: Math.min(100, Math.round(focus * 1.01)),
      discipline: Math.min(100, Math.round(focus * 0.94)),
      trendUp: focus >= 40,
    };
    pieData =
      n > 0
        ? [
            { name: 'Con horas', value: acts.filter((x) => x.horasRegistradas > 0).length },
            { name: 'Resto', value: acts.filter((x) => x.horasRegistradas <= 0).length },
          ]
        : [];
    tableRows = acts.slice(0, 8).map((x) => ({
      titulo: x.titulo,
      estado: 'Seguimiento',
      avance: `${Math.min(100, Math.round(x.horasRegistradas * 5))}%`,
    }));
    barTriple = [
      {
        name: 'Dirección',
        focus: kpi.focus,
        engagement: kpi.engagement,
        discipline: kpi.discipline,
      },
    ];
  } else if (rol === 'SUPERADMIN') {
    kpi = {
      total: 0,
      focus: 0,
      engagement: 0,
      discipline: 0,
      trendUp: true,
    };
    barTriple = [{ name: '—', focus: 0, engagement: 0, discipline: 0 }];
  }

  const loading =
    (rol === 'RESPONSABLE' && statsResp.isLoading) ||
    (rol === 'SUPERVISOR' && statsSup.isLoading) ||
    (canSeeCosts(rol) && statsDir.isLoading);

  const chartMuted = '#475569';
  const gridStroke = 'rgba(148, 163, 184, 0.15)';

  return (
    <div className="page-dashboard page-dashboard--luxury">
      <motion.header
        className="dash-lux-header"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <div>
          <h1 className="dash-lux-title">Panel ejecutivo</h1>
          <p className="dash-lux-sub">
            {rol === 'RESPONSABLE' &&
              'Vista resumida de avance, concentración y disciplina operativa.'}
            {rol === 'SUPERVISOR' &&
              'Distribución del equipo y señales de desempeño agregadas.'}
            {canSeeCosts(rol) &&
              'Inteligencia operativa: horas, costos y salud del portafolio.'}
            {rol === 'SUPERADMIN' &&
              'Administración global: métricas consolidadas cuando existan datos.'}
          </p>
        </div>
      </motion.header>

      {loading ? (
        <p className="dash-lux-loading">Cargando inteligencia de datos…</p>
      ) : (
        <>
          <motion.section
            className="dash-kpi-grid"
            initial="hidden"
            animate="show"
            variants={{
              hidden: {},
              show: { transition: { staggerChildren: 0.06 } },
            }}
          >
            {[
              {
                label: 'Total actividades',
                value: kpi.total,
                hint: 'Volumen activo',
                trend: kpi.trendUp,
              },
              {
                label: 'Focus',
                value: `${kpi.focus}%`,
                hint: 'Concentración',
                color: DASH.focus,
                trend: kpi.trendUp,
              },
              {
                label: 'Engagement',
                value: `${kpi.engagement}%`,
                hint: 'Participación',
                color: DASH.engagement,
                trend: kpi.trendUp,
              },
              {
                label: 'Discipline',
                value: `${kpi.discipline}%`,
                hint: 'Cumplimiento',
                color: DASH.discipline,
                trend: kpi.trendUp,
              },
            ].map((card) => (
              <motion.div
                key={card.label}
                className="dash-kpi-card"
                variants={{
                  hidden: { opacity: 0, y: 12 },
                  show: { opacity: 1, y: 0 },
                }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              >
                <span className="dash-kpi-label">{card.label}</span>
                <div className="dash-kpi-value-row">
                  <strong
                    className="dash-kpi-value"
                    style={card.color ? { color: card.color } : undefined}
                  >
                    {card.value}
                  </strong>
                  <TrendArrow up={card.trend} />
                </div>
                <span className="dash-kpi-hint">{card.hint}</span>
              </motion.div>
            ))}
          </motion.section>

          <section className="dash-explorer">
            <div className="dash-explorer-chart">
              <h2 className="dash-section-title">Distribución</h2>
              <div className="dash-donut-wrap">
                {pieData.length === 0 ? (
                  <p className="dash-empty">Sin datos para graficar</p>
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={58}
                        outerRadius={88}
                        paddingAngle={2}
                        dataKey="value"
                        stroke="none"
                      >
                        {pieData.map((_, index) => (
                          <Cell
                            key={index}
                            fill={PIE_COLORS[index % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          background: DASH.card,
                          border: `1px solid ${DASH.border}`,
                          borderRadius: 10,
                          color: DASH.text,
                          fontSize: 12,
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
            <div className="dash-explorer-table-wrap">
              <div className="dash-table-toolbar">
                <h2 className="dash-section-title">Actividades</h2>
                <span className="dash-table-badge">Vista resumida</span>
              </div>
              <div className="dash-table-scroll">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Actividad</th>
                      <th>Estado</th>
                      <th>Avance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tableRows.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="dash-empty-cell">
                          Sin filas
                        </td>
                      </tr>
                    ) : (
                      tableRows.map((row, idx) => (
                        <tr key={`${row.titulo}-${idx}`}>
                          <td>{row.titulo}</td>
                          <td>
                            <span className="dash-pill">{row.estado}</span>
                          </td>
                          <td className="dash-num">{row.avance}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className="dash-fed-row">
            <h2 className="dash-section-title dash-fed-heading">
              Desempeño F · E · D
            </h2>
            <div className="dash-fed-charts">
              {[
                { key: 'focus', label: 'Focus', fill: DASH.focus, dataKey: 'focus' as const },
                {
                  key: 'engagement',
                  label: 'Engagement',
                  fill: DASH.engagement,
                  dataKey: 'engagement' as const,
                },
                {
                  key: 'discipline',
                  label: 'Discipline',
                  fill: DASH.discipline,
                  dataKey: 'discipline' as const,
                },
              ].map((c) => (
                <motion.div
                  key={c.key}
                  className="dash-fed-card"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                >
                  <span className="dash-fed-label">{c.label}</span>
                  <div className="dash-fed-chart">
                    <ResponsiveContainer width="100%" height={160}>
                      <BarChart data={barTriple} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                        <XAxis dataKey="name" tick={{ fill: chartMuted, fontSize: 11 }} />
                        <YAxis
                          domain={[0, 100]}
                          tick={{ fill: chartMuted, fontSize: 11 }}
                          tickFormatter={(v) => `${v}%`}
                        />
                        <Tooltip
                          formatter={(value) => [
                            `${Number(value ?? 0)}%`,
                            c.label,
                          ]}
                          contentStyle={{
                            background: DASH.card,
                            border: `1px solid ${DASH.border}`,
                            borderRadius: 10,
                            color: DASH.text,
                            fontSize: 12,
                          }}
                        />
                        <Bar
                          dataKey={c.dataKey}
                          fill={c.fill}
                          radius={[8, 8, 0, 0]}
                          maxBarSize={56}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </motion.div>
              ))}
            </div>
          </section>

          {rol === 'RESPONSABLE' && statsResp.data && statsResp.data.actividades.length > 0 && (
            <section className="dash-legacy-card">
              <h2 className="dash-section-title">Detalle por actividad</h2>
              <div className="chart-wrap dash-chart-inner">
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart
                    data={statsResp.data.actividades}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="titulo" tick={{ fontSize: 10, fill: chartMuted }} width={90} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: chartMuted }} />
                    <Tooltip
                      formatter={(v) => [`${v ?? 0}%`, 'Avance']}
                      labelFormatter={(_, p) => p?.[0]?.payload?.titulo ?? ''}
                      contentStyle={{
                        background: DASH.card,
                        border: `1px solid ${DASH.border}`,
                        borderRadius: 10,
                        color: DASH.text,
                      }}
                    />
                    <Bar
                      dataKey="pct"
                      fill="url(#barGradLux)"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={44}
                    />
                    <defs>
                      <linearGradient id="barGradLux" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#34d399" />
                        <stop offset="100%" stopColor="#10b981" />
                      </linearGradient>
                    </defs>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {rol === 'SUPERVISOR' && statsSup.data && statsSup.data.porEmpresa.length > 0 && (
            <section className="dash-legacy-card">
              <h2 className="dash-section-title">Horas por empresa</h2>
              <div className="chart-wrap dash-chart-inner">
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={statsSup.data.porEmpresa}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="nombre" tick={{ fontSize: 11, fill: chartMuted }} />
                    <YAxis tick={{ fontSize: 11, fill: chartMuted }} />
                    <Tooltip
                      formatter={(v) => [`${v ?? 0} h`, 'Horas']}
                      contentStyle={{
                        background: DASH.card,
                        border: `1px solid ${DASH.border}`,
                        borderRadius: 10,
                        color: DASH.text,
                      }}
                    />
                    <Bar dataKey="horas" fill={DASH.focus} radius={[6, 6, 0, 0]} maxBarSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {canSeeCosts(rol) && statsDir.data && statsDir.data.actividades.length > 0 && (
            <section className="dash-legacy-card">
              <h2 className="dash-section-title">Costo vs horas</h2>
              <div className="chart-wrap dash-chart-inner">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={statsDir.data.actividades}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="titulo" tick={{ fontSize: 10, fill: chartMuted }} />
                    <YAxis yAxisId="left" tick={{ fontSize: 11, fill: chartMuted }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: chartMuted }} />
                    <Tooltip
                      contentStyle={{
                        background: DASH.card,
                        border: `1px solid ${DASH.border}`,
                        borderRadius: 10,
                        color: DASH.text,
                      }}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="horasRegistradas"
                      name="Horas"
                      fill={DASH.emerald}
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      yAxisId="right"
                      dataKey="costoEstimado"
                      name="Costo est."
                      fill={DASH.discipline}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {rol === 'SUPERADMIN' && (
            <motion.div
              className="dash-legacy-card dash-admin-note"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              <span className="dash-kpi-label">Administración global</span>
              <p className="dash-lux-sub" style={{ marginTop: 8 }}>
                Acceso completo a auditoría y operaciones sensibles. Las métricas numéricas
                dependen de datos de actividades en el sistema.
              </p>
            </motion.div>
          )}
        </>
      )}
    </div>
  );
}
