import { motion } from 'motion/react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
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

  return (
    <div className="page-dashboard">
      <motion.header
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1>Panel</h1>
        <p className="muted">
          {rol === 'RESPONSABLE' &&
            'Tu avance y horas sin datos de costos.'}
          {rol === 'SUPERVISOR' &&
            'Seguimiento de tiempos de tu equipo por empresa.'}
          {canSeeCosts(rol) &&
            'Costos estimados vs. horas registradas (equipo).'}
        </p>
      </motion.header>

      {rol === 'RESPONSABLE' && (
        <section className="chart-card">
          <h2>Progreso por actividad</h2>
          {statsResp.isLoading ? (
            <p className="muted">Cargando…</p>
          ) : (
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={statsResp.data?.actividades ?? []}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="titulo" tick={{ fontSize: 11 }} width={80} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(v) => [`${v ?? 0}%`, 'Avance']}
                    labelFormatter={(_, p) => p?.[0]?.payload?.titulo ?? ''}
                  />
                  <Bar
                    dataKey="pct"
                    fill="url(#barGrad)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  />
                  <defs>
                    <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2dd4bf" />
                      <stop offset="100%" stopColor="#0d9488" />
                    </linearGradient>
                  </defs>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      )}

      {rol === 'SUPERVISOR' && (
        <section className="chart-card">
          <h2>Horas por empresa (tu equipo)</h2>
          {statsSup.isLoading ? (
            <p className="muted">Cargando…</p>
          ) : (
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={statsSup.data?.porEmpresa ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="nombre" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => [`${v ?? 0} h`, 'Horas']} />
                  <Bar
                    dataKey="horas"
                    fill="#6366f1"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      )}

      {canSeeCosts(rol) && (
        <section className="chart-card">
          <h2>Costo vs horas (Dirección)</h2>
          {statsDir.isLoading ? (
            <p className="muted">Cargando…</p>
          ) : (
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={statsDir.data?.actividades ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="titulo" tick={{ fontSize: 10 }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip />
                  <Bar
                    yAxisId="left"
                    dataKey="horasRegistradas"
                    name="Horas"
                    fill="#14b8a6"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    yAxisId="right"
                    dataKey="costoEstimado"
                    name="Costo est."
                    fill="#f97316"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      )}

      {rol === 'SUPERADMIN' && (
        <motion.div
          className="kpi-row"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <div className="kpi">
            <span className="kpi-label">Acceso</span>
            <strong>Administración completa</strong>
            <p className="muted small">Incluye auditoría y operaciones sensibles.</p>
          </div>
        </motion.div>
      )}
    </div>
  );
}
