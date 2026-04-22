import { AnimatePresence, motion } from 'motion/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { UserActivitiesDrawer } from '../../components/UserActivitiesDrawer';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, type Actividad, type PublicUser } from '../../lib/api';
import type { UserRole } from '../../lib/roles';
import { canSeeCosts, roleDisplayName } from '../../lib/roles';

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

type TeamLink = {
  id: string;
  idSupervisor: string;
  idResponsable: string;
  supervisor?: { id: string; nombre: string; apellido: string };
  responsable?: { id: string; nombre: string; apellido: string };
};

/** Colores FED sobre fondo blanco (coherentes con SaaS claro) */
const FED = {
  focus: '#2563eb',
  discipline: '#d97706',
  engagement: '#059669',
  trendUp: '#059669',
  trendDown: '#dc2626',
};

type Kpi = {
  total: number;
  focus: number;
  engagement: number;
  discipline: number;
  trendUp: boolean;
};

function computeKpiSelf(
  rol: UserRole | undefined,
  statsResp: RespStats | undefined,
  statsSup: SupStats | undefined,
  statsDir: DirStats | undefined,
): Kpi {
  if (rol === 'RESPONSABLE' && statsResp) {
    const a = statsResp.actividades;
    const n = a.length;
    const avgPct = n ? a.reduce((s, x) => s + x.pct, 0) / n : 0;
    return {
      total: n,
      focus: Math.round(avgPct),
      engagement: Math.min(100, Math.round(avgPct * 1.02)),
      discipline: Math.min(100, Math.round(avgPct * 0.97)),
      trendUp: avgPct >= 50,
    };
  }
  if (rol === 'SUPERVISOR' && statsSup) {
    const emp = statsSup.porEmpresa;
    const totalH = emp.reduce((s, e) => s + e.horas, 0);
    const maxH = Math.max(...emp.map((e) => e.horas), 1);
    const avgScore = emp.length
      ? emp.reduce((s, e) => s + (e.horas / maxH) * 100, 0) / emp.length
      : 0;
    return {
      total: emp.length,
      focus: Math.round(avgScore),
      engagement: Math.min(100, Math.round(avgScore * 1.03)),
      discipline: Math.min(100, Math.round(avgScore * 0.96)),
      trendUp: totalH > 0,
    };
  }
  if (canSeeCosts(rol) && statsDir) {
    const acts = statsDir.actividades;
    const n = acts.length;
    const avgH = n
      ? acts.reduce((s, x) => s + x.horasRegistradas, 0) / n
      : 0;
    const focus = Math.min(100, Math.round(avgH * 4));
    return {
      total: n,
      focus,
      engagement: Math.min(100, Math.round(focus * 1.01)),
      discipline: Math.min(100, Math.round(focus * 0.94)),
      trendUp: focus >= 40,
    };
  }
  return {
    total: 0,
    focus: 0,
    engagement: 0,
    discipline: 0,
    trendUp: true,
  };
}

function pctFromAct(a: Actividad): number {
  const est = parseFloat(a.duracionEstimadaHoras) || 0;
  const h = a.horasRegistradas ?? 0;
  return est > 0 ? Math.min(100, Math.round((h / est) * 100)) : 0;
}

function computeKpiFromActivities(profile: PublicUser, acts: Actividad[]): Kpi {
  const active = acts.filter((a) => a.activo);
  if (profile.rol === 'RESPONSABLE') {
    const mine = active.filter((a) => a.idResponsable === profile.id);
    const n = mine.length;
    const avgPct = n
      ? mine.reduce((s, x) => s + pctFromAct(x), 0) / n
      : 0;
    return {
      total: n,
      focus: Math.round(avgPct),
      engagement: Math.min(100, Math.round(avgPct * 1.02)),
      discipline: Math.min(100, Math.round(avgPct * 0.97)),
      trendUp: avgPct >= 50,
    };
  }
  if (profile.rol === 'SUPERVISOR') {
    const byEmp: Record<string, { nombre: string; horas: number }> = {};
    for (const a of active) {
      const supIds = [
        a.supervisorAsignador?.id,
        a.supervisorVista?.id,
        a.supervisorBVista?.id,
      ].filter(Boolean) as string[];
      if (!supIds.includes(profile.id)) continue;
      const key = a.idEmpresa;
      const nombre = a.empresa?.razonSocial ?? key;
      if (!byEmp[key]) {
        byEmp[key] = { nombre, horas: 0 };
      }
      byEmp[key].horas += a.horasRegistradas ?? 0;
    }
    const emp = Object.values(byEmp);
    const totalH = emp.reduce((s, e) => s + e.horas, 0);
    const maxH = Math.max(...emp.map((e) => e.horas), 1);
    const avgScore = emp.length
      ? emp.reduce((s, e) => s + (e.horas / maxH) * 100, 0) / emp.length
      : 0;
    return {
      total: emp.length,
      focus: Math.round(avgScore),
      engagement: Math.min(100, Math.round(avgScore * 1.03)),
      discipline: Math.min(100, Math.round(avgScore * 0.96)),
      trendUp: totalH > 0,
    };
  }
  if (profile.rol === 'DIRECCION' || profile.rol === 'SUPERADMIN') {
    const n = active.length;
    const avgH = n
      ? active.reduce((s, x) => s + (x.horasRegistradas ?? 0), 0) / n
      : 0;
    const focus = Math.min(100, Math.round(avgH * 4));
    return {
      total: n,
      focus,
      engagement: Math.min(100, Math.round(focus * 1.01)),
      discipline: Math.min(100, Math.round(focus * 0.94)),
      trendUp: focus >= 40,
    };
  }
  return {
    total: 0,
    focus: 0,
    engagement: 0,
    discipline: 0,
    trendUp: true,
  };
}

function isOverdueAct(a: Actividad): boolean {
  if (!a.activo || a.estado === 'COMPLETADA' || a.estado === 'DADA_BAJA') {
    return false;
  }
  const iso = a.revisionHasta ?? a.revisionDesde;
  if (!iso) return false;
  const d = new Date(`${iso}T12:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return d.getTime() < today.getTime();
}

function isUpcomingAct(a: Actividad): boolean {
  if (!a.activo || a.estado === 'COMPLETADA' || a.estado === 'DADA_BAJA') {
    return false;
  }
  const iso = a.revisionHasta ?? a.revisionDesde;
  if (!iso) return false;
  const d = new Date(`${iso}T12:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  const diff = (d.getTime() - today.getTime()) / 86400000;
  return diff >= 0 && diff <= 14;
}

function initials(nombre: string, apellido: string) {
  const a = (nombre[0] ?? '').toUpperCase();
  const b = (apellido[0] ?? '').toUpperCase();
  return `${a}${b}` || '?';
}

const ENTRANCE = {
  duration: 0.25,
  ease: [0.4, 0, 0.2, 1] as const,
};

function KpiRingCard({
  label,
  value,
  sub,
  hint,
  insight,
  color,
  trendUp,
  delay,
}: {
  label: string;
  value: number;
  sub: string;
  hint: string;
  insight: string;
  color: string;
  trendUp: boolean;
  delay: number;
}) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - Math.min(100, Math.max(0, value)) / 100);
  return (
    <motion.div
      className="flex flex-col rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white to-slate-50/90 p-4 shadow-[0_1px_0_rgba(15,23,42,0.05)]"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: ENTRANCE.ease }}
      whileHover={{
        y: -4,
        boxShadow: '0 20px 50px -18px rgba(15,23,42,0.18)',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-slate-500">
            {label}
          </p>
          <motion.p
            key={value}
            className="mt-1 font-mono text-3xl font-bold tabular-nums"
            style={{ color }}
            initial={{ opacity: 0.6, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35, ease: ENTRANCE.ease }}
          >
            {value}%
          </motion.p>
          <p className="mt-1 text-xs font-semibold text-slate-700">{sub}</p>
          <p className="mt-2 text-[0.72rem] leading-relaxed text-slate-500">
            {hint}
          </p>
        </div>
        <div className="relative h-[5.25rem] w-[5.25rem] flex-shrink-0">
          <svg
            width="84"
            height="84"
            className="-rotate-90"
            viewBox="0 0 84 84"
            aria-hidden
          >
            <circle
              cx="42"
              cy="42"
              r={r}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="7"
            />
            <motion.circle
              cx="42"
              cy="42"
              r={r}
              fill="none"
              stroke={color}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={c}
              initial={{ strokeDashoffset: c }}
              animate={{ strokeDashoffset: offset }}
              transition={{ duration: 0.9, delay: delay + 0.1, ease: ENTRANCE.ease }}
            />
          </svg>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <span
          className={`text-xs font-semibold ${trendUp ? 'text-emerald-600' : 'text-amber-600'}`}
        >
          {trendUp ? '↑ Tendencia favorable' : '↓ Requiere seguimiento'}
        </span>
        <span className="max-w-[12rem] text-right text-[0.65rem] leading-snug text-slate-400">
          {insight}
        </span>
      </div>
    </motion.div>
  );
}

export function UserProfilePage() {
  const { userId } = useParams<{ userId: string }>();
  const { user: authUser } = useAuth();
  const authRol = authUser?.rol as UserRole | undefined;
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ['users', authUser?.id],
    queryFn: () => apiFetch<PublicUser[]>('/users'),
  });

  const profile =
    userId && users ? users.find((u) => u.id === userId) : undefined;

  const isSelf = profile?.id === authUser?.id;
  const profileRol = profile?.rol as UserRole | undefined;

  const statsResp = useQuery({
    queryKey: ['stats', 'resp'],
    queryFn: () => apiFetch<RespStats>('/activities/stats/mios'),
    enabled: isSelf && profileRol === 'RESPONSABLE',
  });
  const statsSup = useQuery({
    queryKey: ['stats', 'sup'],
    queryFn: () => apiFetch<SupStats>('/activities/stats/equipo'),
    enabled: isSelf && profileRol === 'SUPERVISOR',
  });
  const statsDir = useQuery({
    queryKey: ['stats', 'dir'],
    queryFn: () => apiFetch<DirStats>('/activities/stats/direccion'),
    enabled: isSelf && canSeeCosts(profileRol),
  });

  const activitiesAll = useQuery({
    queryKey: ['activities', 'profile'],
    queryFn: () => apiFetch<Actividad[]>('/activities'),
    enabled:
      !!profile &&
      !isSelf &&
      (authRol === 'DIRECCION' || authRol === 'SUPERADMIN'),
  });

  const kpi = useMemo((): Kpi => {
    if (!profile) {
      return {
        total: 0,
        focus: 0,
        engagement: 0,
        discipline: 0,
        trendUp: true,
      };
    }
    if (isSelf) {
      return computeKpiSelf(
        profileRol,
        statsResp.data,
        statsSup.data,
        statsDir.data,
      );
    }
    if (activitiesAll.data) {
      return computeKpiFromActivities(profile, activitiesAll.data);
    }
    return {
      total: 0,
      focus: 0,
      engagement: 0,
      discipline: 0,
      trendUp: true,
    };
  }, [
    profile,
    isSelf,
    profileRol,
    statsResp.data,
    statsSup.data,
    statsDir.data,
    activitiesAll.data,
  ]);

  const loading =
    usersLoading ||
    (profile &&
      isSelf &&
      ((profileRol === 'RESPONSABLE' && statsResp.isLoading) ||
        (profileRol === 'SUPERVISOR' && statsSup.isLoading) ||
        (canSeeCosts(profileRol) && statsDir.isLoading))) ||
    (!isSelf && profile && activitiesAll.isLoading);

  const [openOperativo, setOpenOperativo] = useState(true);
  const [openDetalle, setOpenDetalle] = useState(false);
  const [drawerUser, setDrawerUser] = useState<PublicUser | null>(null);
  const [accessBusy, setAccessBusy] = useState(false);

  const { data: teamLinks = [] } = useQuery({
    queryKey: ['team-links', authUser?.id],
    queryFn: () => apiFetch<TeamLink[]>('/team/links'),
    enabled:
      !!authUser?.id &&
      !!profile &&
      (authRol === 'DIRECCION' || authRol === 'SUPERADMIN'),
  });

  const toggleActivo = useMutation({
    mutationFn: async () => {
      if (!profile) return;
      await apiFetch(`/users/${profile.id}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({ activo: !profile.activo }),
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['users', authUser?.id] });
    },
  });

  const canAdminProfile =
    authRol === 'DIRECCION' || authRol === 'SUPERADMIN';

  const supervisorDisplay = useMemo(() => {
    if (!profile || profile.rol !== 'RESPONSABLE') return null;
    const link = teamLinks.find(
      (l) => (l.responsable?.id ?? l.idResponsable) === profile.id,
    );
    if (!link?.supervisor) return null;
    return `${link.supervisor.nombre} ${link.supervisor.apellido}`.trim();
  }, [profile, teamLinks]);

  const activitySnapshot = useMemo(() => {
    if (!profile || !activitiesAll.data) {
      return { overdue: 0, upcoming: 0, totalScoped: 0 };
    }
    let list = activitiesAll.data.filter((a) => a.activo);
    if (profile.rol === 'RESPONSABLE') {
      list = list.filter((a) => a.idResponsable === profile.id);
    } else if (profile.rol === 'SUPERVISOR') {
      list = list.filter((a) => {
        const ids = [
          a.supervisorAsignador?.id,
          a.supervisorVista?.id,
          a.supervisorBVista?.id,
        ].filter(Boolean) as string[];
        return ids.includes(profile.id);
      });
    }
    let overdue = 0;
    let upcoming = 0;
    for (const a of list) {
      if (isOverdueAct(a)) overdue += 1;
      else if (isUpcomingAct(a)) upcoming += 1;
    }
    return { overdue, upcoming, totalScoped: list.length };
  }, [profile, activitiesAll.data]);

  if (!userId) {
    return <Navigate to="/admin/usuarios" replace />;
  }

  if (!usersLoading && users && !profile) {
    return <Navigate to="/admin/usuarios" replace />;
  }

  const displayName = profile
    ? `${profile.nombre} ${profile.apellido}`.trim()
    : '';

  return (
    <motion.div
      className="page page-user-profile mx-auto max-w-[1200px] px-4 pb-16"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, ease: ENTRANCE.ease }}
    >
      <motion.nav
        className="mb-6 flex flex-wrap items-center gap-2 text-sm text-slate-500"
        aria-label="Migas de pan"
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05, duration: 0.3 }}
      >
        <Link
          to="/admin/usuarios"
          className="font-medium text-teal-700 hover:text-teal-800"
        >
          Usuarios
        </Link>
        <span className="text-slate-300">/</span>
        <span className="font-semibold text-slate-800">
          Perfil · {displayName || '…'}
        </span>
      </motion.nav>

      <motion.header
        className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white via-slate-50/70 to-teal-50/50 p-6 shadow-[0_1px_0_rgba(15,23,42,0.06),0_12px_40px_-16px_rgba(15,23,42,0.12)] sm:p-8"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.08, ease: ENTRANCE.ease }}
      >
        <div
          className="pointer-events-none absolute -right-16 -top-24 h-48 w-48 rounded-full bg-teal-400/10 blur-3xl"
          aria-hidden
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-100 to-slate-100 text-lg font-bold text-slate-800 shadow-inner ring-1 ring-white/80">
              {initials(profile?.nombre ?? '', profile?.apellido ?? '')}
            </div>
            <div>
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-teal-800/80">
                Perfil operativo
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {displayName || '…'}
              </h1>
              <p className="mt-1 text-sm text-slate-500">{profile?.emailLogin}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {profile && (
                  <>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm">
                      {roleDisplayName(profile.rol)}
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold shadow-sm"
                      style={{
                        backgroundColor: profile.activo ? '#ecfdf3' : '#fee2e2',
                        color: profile.activo ? '#166534' : '#991b1b',
                        borderColor: profile.activo ? '#bbf7d0' : '#fecaca',
                      }}
                    >
                      <span
                        className={
                          profile.activo
                            ? 'status-dot status-dot-green'
                            : 'status-dot status-dot-gray'
                        }
                      />
                      {profile.activo ? 'Activo' : 'Baja'}
                    </span>
                    {(profile.area ?? '').trim() ? (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
                        {(profile.area ?? '').trim()}
                      </span>
                    ) : (
                      <span className="rounded-full border border-dashed border-slate-200 px-2.5 py-1 text-xs text-slate-400">
                        Sin área
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
          {canAdminProfile && profile && (
            <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap lg:w-auto lg:justify-end">
              <motion.button
                type="button"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={() =>
                  navigate('/admin/usuarios', {
                    state: { scrollToUser: profile.id },
                  })
                }
              >
                ✎ Editar en tabla
              </motion.button>
              <motion.button
                type="button"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setDrawerUser(profile)}
              >
                Ver actividades
              </motion.button>
              <motion.button
                type="button"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={() =>
                  navigate('/admin/usuarios', {
                    state: { scrollToUser: profile.id },
                  })
                }
              >
                Reasignar supervisor
              </motion.button>
              <motion.button
                type="button"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
                disabled={accessBusy}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={async () => {
                  if (!profile) return;
                  setAccessBusy(true);
                  try {
                    const res = await apiFetch<{ url: string }>(
                      `/users/${profile.id}/access-link`,
                      { method: 'POST' },
                    );
                    await navigator.clipboard.writeText(res.url);
                  } finally {
                    setAccessBusy(false);
                  }
                }}
              >
                {accessBusy ? '…' : '🔗 Copiar acceso'}
              </motion.button>
              <motion.button
                type="button"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                disabled={toggleActivo.isPending}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => toggleActivo.mutate()}
              >
                {profile.activo ? 'Desactivar usuario' : 'Activar usuario'}
              </motion.button>
            </div>
          )}
        </div>
      </motion.header>

      {loading ? (
        <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-8 text-center text-slate-500">
          <motion.div
            className="mx-auto h-8 w-8 rounded-full border-2 border-teal-200 border-t-teal-600"
            animate={{ rotate: 360 }}
            transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
          />
          <p className="text-sm font-medium">Cargando contexto operativo…</p>
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              <motion.section
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05, duration: 0.35, ease: ENTRANCE.ease }}
              >
                <h2 className="text-sm font-bold uppercase tracking-[0.1em] text-slate-500">
                  Resumen operativo
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Vista consolidada del rol, área y carga operativa. Los
                  indicadores de desempeño se calculan a partir de actividades
                  activas y seguimiento de fechas.
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-3">
                    <p className="text-[0.65rem] font-semibold uppercase tracking-wide text-slate-500">
                      Elementos en foco
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-slate-900">
                      {kpi.total}
                    </p>
                    <p className="mt-1 text-[0.7rem] text-slate-500">
                      Actividades / clientes en seguimiento
                    </p>
                  </div>
                  {!isSelf && activitiesAll.data && (
                    <>
                      <div className="rounded-xl border border-rose-100 bg-rose-50/60 px-3 py-3">
                        <p className="text-[0.65rem] font-semibold uppercase tracking-wide text-rose-700">
                          Vencidas / atraso
                        </p>
                        <p className="mt-1 font-mono text-2xl font-bold text-rose-800">
                          {activitySnapshot.overdue}
                        </p>
                        <p className="mt-1 text-[0.7rem] text-rose-600/90">
                          Revisión anterior a hoy (activas)
                        </p>
                      </div>
                      <div className="rounded-xl border border-teal-100 bg-teal-50/50 px-3 py-3">
                        <p className="text-[0.65rem] font-semibold uppercase tracking-wide text-teal-800">
                          Próx. 14 días
                        </p>
                        <p className="mt-1 font-mono text-2xl font-bold text-teal-900">
                          {activitySnapshot.upcoming}
                        </p>
                        <p className="mt-1 text-[0.7rem] text-teal-700/90">
                          Con fecha en ventana corta
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </motion.section>

              <motion.section
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1, duration: 0.35, ease: ENTRANCE.ease }}
              >
                <h2 className="text-sm font-bold uppercase tracking-[0.1em] text-slate-500">
                  Estructura y permisos
                </h2>
                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-3">
                    <dt className="text-[0.65rem] font-semibold uppercase tracking-wide text-slate-500">
                      Supervisor
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-800">
                      {supervisorDisplay ?? '—'}
                    </dd>
                    <dd className="mt-1 text-[0.7rem] text-slate-500">
                      Enlace de equipo cuando aplica
                    </dd>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-3">
                    <dt className="text-[0.65rem] font-semibold uppercase tracking-wide text-slate-500">
                      Acceso
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-800">
                      {profileRol ? roleDisplayName(profileRol) : '—'}
                    </dd>
                    <dd className="mt-1 text-[0.7rem] text-slate-500">
                      Rol operativo en el CRM
                    </dd>
                  </div>
                </dl>
              </motion.section>

              <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-slate-50/80"
                  onClick={() => setOpenOperativo((o) => !o)}
                  aria-expanded={openOperativo}
                >
                  <span className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                      ◇
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-slate-900">
                        Contexto operativo
                      </span>
                      <span className="text-xs text-slate-500">
                        Rol, área, carga y tendencia
                      </span>
                    </span>
                  </span>
                  <motion.span
                    animate={{ rotate: openOperativo ? 180 : 0 }}
                    className="text-slate-400"
                    transition={{ duration: 0.25, ease: ENTRANCE.ease }}
                  >
                    ▾
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {openOperativo && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: ENTRANCE.ease }}
                      className="overflow-hidden border-t border-slate-100"
                    >
                      <ul className="divide-y divide-slate-100 px-5 py-3">
                        <li className="flex justify-between gap-4 py-3 text-sm">
                          <span className="text-slate-500">Puesto</span>
                          <span className="font-semibold text-slate-900">
                            {profileRol ? roleDisplayName(profileRol) : '—'}
                          </span>
                        </li>
                        <li className="flex justify-between gap-4 py-3 text-sm">
                          <span className="text-slate-500">Área</span>
                          <span className="font-semibold text-slate-900">
                            {profile?.area?.trim()
                              ? profile.area.trim()
                              : 'Sin área'}
                          </span>
                        </li>
                        <li className="flex justify-between gap-4 py-3 text-sm">
                          <span className="text-slate-500">En seguimiento</span>
                          <span className="font-mono font-semibold text-slate-900">
                            {kpi.total}
                          </span>
                        </li>
                        <li className="flex justify-between gap-4 py-3 text-sm">
                          <span className="text-slate-500">Tendencia</span>
                          <span
                            className="font-semibold"
                            style={{
                              color: kpi.trendUp ? FED.trendUp : FED.trendDown,
                            }}
                          >
                            {kpi.trendUp ? 'Al alza' : 'A vigilar'}
                          </span>
                        </li>
                      </ul>
                    </motion.div>
                  )}
                </AnimatePresence>

                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 text-left transition hover:bg-slate-50/80"
                  onClick={() => setOpenDetalle((o) => !o)}
                  aria-expanded={openDetalle}
                >
                  <span className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                      ≡
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-slate-900">
                        Detalle de actividad
                      </span>
                      <span className="text-xs text-slate-500">
                        Listas según rol y acceso
                      </span>
                    </span>
                  </span>
                  <motion.span
                    animate={{ rotate: openDetalle ? 180 : 0 }}
                    className="text-slate-400"
                    transition={{ duration: 0.25, ease: ENTRANCE.ease }}
                  >
                    ▾
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {openDetalle && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: ENTRANCE.ease }}
                      className="overflow-hidden border-t border-slate-100"
                    >
                      <div className="bg-slate-50/50 px-5 py-4 text-sm text-slate-700">
                        <ProfileActivityDetail
                          profile={profile}
                          profileRol={profileRol}
                          isSelf={isSelf}
                          statsResp={statsResp.data}
                          statsSup={statsSup.data}
                          statsDir={statsDir.data}
                          activities={activitiesAll.data}
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <aside className="space-y-4 lg:col-span-4">
              <KpiRingCard
                label="Focus"
                value={kpi.focus}
                sub="Calificación compuesta"
                hint="Sintetiza avance de horas y cumplimiento de plazos."
                insight={
                  profileRol === 'RESPONSABLE'
                    ? 'Basado en avance vs estimación'
                    : 'Basado en cobertura operativa'
                }
                color={FED.focus}
                trendUp={kpi.trendUp}
                delay={0.05}
              />
              <KpiRingCard
                label="Discipline"
                value={kpi.discipline}
                sub="Consistencia operativa"
                hint="Penaliza desviaciones y refuerza ritmo de ejecución."
                insight="Coherente con el ritmo de entregas"
                color={FED.discipline}
                trendUp={kpi.trendUp}
                delay={0.12}
              />
              <KpiRingCard
                label="Engagement"
                value={kpi.engagement}
                sub="Participación efectiva"
                hint="Refleja volumen de trabajo y coordinación con el equipo."
                insight="Ajustado al contexto operativo"
                color={FED.engagement}
                trendUp={kpi.trendUp}
                delay={0.19}
              />
            </aside>
          </div>
        </>
      )}

      <UserActivitiesDrawer
        user={drawerUser}
        open={!!drawerUser}
        onClose={() => setDrawerUser(null)}
      />
    </motion.div>
  );
}

function ProfileActivityDetail({
  profile,
  profileRol,
  isSelf,
  statsResp,
  statsSup,
  statsDir,
  activities,
}: {
  profile: PublicUser | undefined;
  profileRol: UserRole | undefined;
  isSelf: boolean;
  statsResp: RespStats | undefined;
  statsSup: SupStats | undefined;
  statsDir: DirStats | undefined;
  activities: Actividad[] | undefined;
}) {
  if (!profile) return null;

  if (isSelf && profileRol === 'RESPONSABLE') {
    if (!statsResp?.actividades.length) {
      return (
        <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
          Sin actividades asignadas en este periodo.
        </p>
      );
    }
    return (
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100 bg-white">
        {statsResp.actividades.map((a) => (
          <li
            key={a.titulo}
            className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="font-medium text-slate-900">{a.titulo}</span>
            <span className="text-xs font-medium text-slate-500">
              {a.estado} · avance {Math.round(a.pct)}%
            </span>
          </li>
        ))}
      </ul>
    );
  }
  if (isSelf && profileRol === 'SUPERVISOR' && statsSup?.porEmpresa.length) {
    return (
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100 bg-white">
        {statsSup.porEmpresa.map((e) => (
          <li
            key={e.empresaId}
            className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="font-medium text-slate-900">{e.nombre}</span>
            <span className="text-xs font-medium text-slate-500">
              {Math.round(e.horas * 10) / 10} h coordinadas
            </span>
          </li>
        ))}
      </ul>
    );
  }
  if (isSelf && canSeeCosts(profileRol) && statsDir?.actividades.length) {
    return (
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100 bg-white">
        {statsDir.actividades.map((a) => (
          <li
            key={a.titulo}
            className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="font-medium text-slate-900">{a.titulo}</span>
            <span className="text-xs font-medium text-slate-500">
              {a.horasRegistradas.toFixed(1)} h registradas
            </span>
          </li>
        ))}
      </ul>
    );
  }
  if (!isSelf && activities && profile.rol === 'RESPONSABLE') {
    const mine = activities.filter(
      (a) => a.idResponsable === profile.id && a.activo,
    );
    if (mine.length === 0) {
      return (
        <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
          Sin actividades asignadas activas.
        </p>
      );
    }
    return (
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100 bg-white">
        {mine.map((a) => (
          <li
            key={a.id}
            className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="font-medium text-slate-900">{a.titulo}</span>
            <span className="text-xs font-medium text-slate-500">
              {a.estado} · avance {pctFromAct(a)}%
            </span>
          </li>
        ))}
      </ul>
    );
  }
  if (profileRol === 'SUPERADMIN') {
    return (
      <p className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-4 text-sm text-slate-600">
        Vista de administración: el detalle granular se gestiona desde operaciones
        y auditoría.
      </p>
    );
  }
  return (
    <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
      Sin datos de actividad para mostrar.
    </p>
  );
}
