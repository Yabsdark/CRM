import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  CreatableColorBadge,
  type ColorBadgeOption,
} from '../../components/CreatableColorBadge';
import { SaveCheckIcon } from '../../components/SaveCheckIcon';
import { UserActivitiesDrawer } from '../../components/UserActivitiesDrawer';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, type PublicUser } from '../../lib/api';
import { roleDisplayName, type UserRole } from '../../lib/roles';

/** Roles operativos asignables (el acceso global no se asigna desde aquí). */
const assignableRoles: UserRole[] = ['RESPONSABLE', 'SUPERVISOR', 'DIRECCION'];

type TeamLink = {
  id: string;
  idSupervisor: string;
  idResponsable: string;
  supervisor?: { id: string; nombre: string; apellido: string };
  responsable?: { id: string; nombre: string; apellido: string };
};

type DropdownOption = { value: string; label: string; accentColor?: string };

type CustomDropdownProps = {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  style?: CSSProperties;
};

function CustomDropdown(props: CustomDropdownProps) {
  const { value, options, onChange, placeholder, className, style } = props;
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const selected = options.find((o) => o.value === value);

  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <motion.button
        type="button"
        className={className ?? 'btn-ghost'}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          paddingInline: 10,
          paddingBlock: 4,
          borderRadius: 999,
          border: '1px solid transparent',
          backgroundColor: open ? '#f3f4f6' : '#ffffff',
          transition: 'background-color 150ms ease, border-color 150ms ease',
          ...style,
        }}
        onClick={() => setOpen((prev) => !prev)}
        whileHover={{ backgroundColor: '#f3f4f6' }}
      >
        <span>
          {selected?.label ?? placeholder ?? 'Seleccionar'}
        </span>
        <motion.span
          aria-hidden="true"
          style={{ fontSize: 10, display: 'inline-block' }}
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2, ease: 'easeInOut' }}
        >
          ▾
        </motion.span>
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              top: '100%',
              left: 0,
              marginTop: 4,
              minWidth: '100%',
              backgroundColor: '#ffffff',
              borderRadius: 12,
              boxShadow:
                '0 10px 30px rgba(15, 23, 42, 0.12), 0 4px 6px rgba(15, 23, 42, 0.08)',
              paddingBlock: 4,
              zIndex: 30,
            }}
          >
            {options.map((opt) => {
              const active = opt.value === value;
              const isHovered = hovered === opt.value;
              const bgColor = isHovered
                ? opt.accentColor ?? '#f3f4f6'
                : active
                  ? '#e5e7eb'
                  : 'transparent';
              return (
                <button
                  key={opt.value}
                  type="button"
                  className="btn-ghost sm"
                  style={{
                    width: '100%',
                    justifyContent: 'flex-start',
                    backgroundColor: bgColor,
                    transition: 'background-color 150ms ease',
                    borderRadius: 999,
                  }}
                  onMouseEnter={() => setHovered(opt.value)}
                  onMouseLeave={() => setHovered((prev) =>
                    prev === opt.value ? null : prev,
                  )}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

type AnimatedSelectProps = Omit<CustomDropdownProps, 'onChange'> & {
  onChange: (value: string) => void;
};

function AnimatedSelect(props: AnimatedSelectProps) {
  const { onChange, style, ...rest } = props;
  const [state, setState] = useState<'idle' | 'saving' | 'success'>('idle');

  return (
    <motion.div
      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
      animate={{
        backgroundColor:
          state === 'success' ? '#ecfdf3' : state === 'saving' ? '#f0fdf4' : 'transparent',
      }}
      transition={{ duration: 0.3 }}
    >
      <CustomDropdown
        {...rest}
        style={style}
        onChange={(v) => {
          setState('saving');
          onChange(v);
          setState('success');
          setTimeout(() => setState('idle'), 1500);
        }}
      />
      <AnimatePresence mode="wait">
        {state === 'success' && <SaveCheckIcon key="check" />}
      </AnimatePresence>
    </motion.div>
  );
}

type AnimatedInputProps = {
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  step?: number;
  'aria-label'?: string;
};

function AnimatedInput(props: AnimatedInputProps) {
  const { value, onChange, min = 0, step = 0.01, 'aria-label': ariaLabel } = props;
  const [local, setLocal] = useState(value ?? null);
  const [state, setState] = useState<'idle' | 'saving' | 'success'>('idle');

  return (
    <motion.div
      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
      animate={{
        backgroundColor:
          state === 'success' ? '#ecfdf3' : state === 'saving' ? '#f0fdf4' : 'transparent',
      }}
      transition={{ duration: 0.3 }}
    >
      <input
        type="number"
        className="input-inline input-sm"
        min={min}
        step={step}
        value={local ?? ''}
        onChange={(e) => {
          const raw = e.target.value.trim();
          const v = raw === '' ? null : Number(raw);
          setLocal(v);
        }}
        onBlur={() => {
          const v = local;
          if (v !== null && (Number.isNaN(v) || v < 0)) {
            return;
          }
          setState('saving');
          onChange(v);
          setState('success');
          setTimeout(() => setState('idle'), 1500);
        }}
        aria-label={ariaLabel}
      />
      <AnimatePresence mode="wait">
        {state === 'success' && <SaveCheckIcon key="check-input" />}
      </AnimatePresence>
    </motion.div>
  );
}
export function UsersPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const canRoles = user?.rol === 'SUPERADMIN' || user?.rol === 'DIRECCION';
  const canTarifa =
    user?.rol === 'SUPERADMIN' || user?.rol === 'DIRECCION';

  const { data = [] } = useQuery({
    queryKey: ['users', user?.id],
    queryFn: () => apiFetch<PublicUser[]>('/users'),
    enabled: canTarifa || canRoles,
  });

  const { data: teamLinks = [] } = useQuery({
    queryKey: ['team-links', user?.id],
    queryFn: () => apiFetch<TeamLink[]>('/team/links'),
    enabled: canRoles,
    staleTime: 60_000,
  });

  const patch = useMutation({
    mutationFn: ({ id, rol }: { id: string; rol: UserRole }) =>
      apiFetch(`/users/${id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ rol }),
      }),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ['users', user?.id] }),
  });

  const patchTarifa = useMutation({
    mutationFn: ({ id, tarifa }: { id: string; tarifa: number | null }) =>
      apiFetch(`/users/${id}/tarifa`, {
        method: 'PATCH',
        body: JSON.stringify({ tarifaHonorariosHora: tarifa }),
      }),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['users', user?.id] });
      if (variables?.id) {
        setJustSavedTarifaId(variables.id);
        setTimeout(() => {
          setJustSavedTarifaId((prev) =>
            prev === variables.id ? null : prev,
          );
        }, 1600);
      }
    },
  });

  const patchArea = useMutation({
    mutationFn: ({ id, area }: { id: string; area: string | null }) =>
      apiFetch(`/users/${id}/area`, {
        method: 'PATCH',
        body: JSON.stringify({ area }),
      }),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ['users', user?.id] }),
  });

  const upsertSupervisor = useMutation({
    mutationFn: async (p: {
      responsableId: string;
      oldSupervisorId?: string | null;
      newSupervisorId?: string | null;
    }) => {
      const { responsableId, oldSupervisorId, newSupervisorId } = p;
      if (oldSupervisorId && oldSupervisorId !== newSupervisorId) {
        await apiFetch('/team/link', {
          method: 'DELETE',
          body: JSON.stringify({
            supervisorId: oldSupervisorId,
            responsableId,
          }),
        });
      }
      if (newSupervisorId && newSupervisorId !== oldSupervisorId) {
        await apiFetch('/team/link', {
          method: 'POST',
          body: JSON.stringify({
            supervisorId: newSupervisorId,
            responsableId,
          }),
        });
      }
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ['team-links', user?.id] }),
  });

  const supervisors = data.filter((u) => u.rol === 'SUPERVISOR');
  const areasDisponibles = Array.from(
    new Set(
      data
        .map((u) => (u.area ?? '').trim())
        .filter((a) => a !== ''),
    ),
  );
  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [estadoFilter, setEstadoFilter] = useState<'todos' | 'activo' | 'inactivo'>('todos');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [accessLinkCopying, setAccessLinkCopying] = useState<string | null>(
    null,
  );
  const [actionsMenuFor, setActionsMenuFor] = useState<string | null>(null);
  const [actionsMenuPos, setActionsMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [, setJustSavedTarifaId] = useState<string | null>(null);
  const [newUserOpen, setNewUserOpen] = useState(false);
  const [newNombre, setNewNombre] = useState('');
  const [newApellido, setNewApellido] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [activitiesDrawerUser, setActivitiesDrawerUser] =
    useState<PublicUser | null>(null);

  const filteredUsers = data.filter((u) => {
    const q = search.trim().toLowerCase();
    if (q) {
      const name = `${u.nombre} ${u.apellido}`.toLowerCase();
      const email = u.emailLogin.toLowerCase();
      if (!name.includes(q) && !email.includes(q)) {
        return false;
      }
    }
    if (areaFilter && (u.area ?? '').trim() !== areaFilter) {
      return false;
    }
    if (roleFilter && u.rol !== roleFilter) {
      return false;
    }
    if (estadoFilter === 'activo' && !u.activo) {
      return false;
    }
    if (estadoFilter === 'inactivo' && u.activo) {
      return false;
    }
    return true;
  });

  const totalUsers = filteredUsers.length;
  const totalPages = Math.max(1, Math.ceil(totalUsers / pageSize));
  const safePage = Math.min(page, totalPages);
  if (safePage !== page) {
    setPage(safePage);
  }
  const start = (safePage - 1) * pageSize;
  const visibleUsers = filteredUsers.slice(start, start + pageSize);

  const userKpis = useMemo(() => {
    const total = data.length;
    const activos = data.filter((u) => u.activo).length;
    const sinArea = data.filter((u) => !(u.area ?? '').trim()).length;
    const sinSupervisor = data.filter((u) => {
      if (u.rol !== 'RESPONSABLE') return false;
      const link = teamLinks.find(
        (l) => (l.responsable?.id ?? l.idResponsable) === u.id,
      );
      const sid = link?.supervisor?.id ?? link?.idSupervisor;
      return !sid;
    }).length;
    const tarifaPendiente = data.filter((u) => {
      if (u.rol !== 'RESPONSABLE' && u.rol !== 'SUPERVISOR') return false;
      const t = u.tarifaHonorariosHora;
      return t == null || String(t).trim() === '' || Number(t) === 0;
    }).length;
    return { total, activos, sinArea, sinSupervisor, tarifaPendiente };
  }, [data, teamLinks]);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (search.trim()) n += 1;
    if (areaFilter) n += 1;
    if (roleFilter) n += 1;
    if (estadoFilter !== 'todos') n += 1;
    return n;
  }, [search, areaFilter, roleFilter, estadoFilter]);

  const location = useLocation();
  useEffect(() => {
    const id = (location.state as { scrollToUser?: string } | null)
      ?.scrollToUser;
    if (!id) return;
    requestAnimationFrame(() => {
      document.getElementById(`user-row-${id}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
    navigate(location.pathname, { replace: true, state: {} });
  }, [location.state, location.pathname, navigate]);

  if (!canTarifa && !canRoles) {
    return (
      <p className="muted">No tienes permiso para ver esta sección.</p>
    );
  }

  return (
    <motion.div
      className="page admin-users-page"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, ease: [0.4, 0, 0.2, 1] }}
    >
      <header className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white via-slate-50/80 to-teal-50/40 px-5 py-6 shadow-[0_1px_0_rgba(15,23,42,0.06),0_12px_40px_-12px_rgba(15,23,42,0.12)] sm:px-8 sm:py-7">
        <div
          className="pointer-events-none absolute -right-16 -top-24 h-48 w-48 rounded-full bg-teal-400/10 blur-3xl"
          aria-hidden
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-teal-700/80">
              Administración
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.75rem]">
              Gestión de usuarios
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
              Asigna responsables, supervisores o dirección operativa. La cuenta
              de administración global no se muestra ni se transfiere desde esta
              pantalla.
            </p>
          </div>
          <div className="flex flex-shrink-0 flex-wrap items-center gap-2">
            <motion.button
              type="button"
              className="inline-flex min-h-[2.25rem] items-center justify-center rounded-xl border border-slate-200/90 bg-white/90 px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => {
              const headers = [
                'Nombre',
                'Apellido',
                'Correo',
                'Rol',
                'Área',
                'TarifaH',
                'Activo',
              ];
              const rows = data.map((u) => [
                u.nombre,
                u.apellido,
                u.emailLogin,
                roleDisplayName(u.rol),
                u.area ?? '',
                u.tarifaHonorariosHora ?? '',
                u.activo ? '1' : '0',
              ]);
              const csv = [
                headers.join(','),
                ...rows.map((r) =>
                  r
                    .map((v) => {
                      const s = String(v ?? '');
                      return `"${s.replace(/"/g, '""')}"`;
                    })
                    .join(','),
                ),
              ].join('\r\n');
              const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'usuarios.csv';
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              URL.revokeObjectURL(url);
            }}
          >
            Exportar CSV
          </motion.button>
            <motion.button
              type="button"
              className="inline-flex min-h-[2.25rem] items-center justify-center rounded-xl bg-gradient-to-r from-teal-600 to-teal-500 px-4 text-sm font-semibold text-white shadow-md shadow-teal-600/20 transition hover:from-teal-500 hover:to-teal-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                setNewNombre('');
                setNewApellido('');
                setNewEmail('');
                setNewUserOpen(true);
              }}
            >
              Nuevo usuario
            </motion.button>
          </div>
        </div>

        <motion.div
          className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
          initial="hidden"
          animate="show"
          variants={{
            hidden: {},
            show: {
              transition: { staggerChildren: 0.05, delayChildren: 0.08 },
            },
          }}
        >
          {(
            [
              {
                k: 'total',
                label: 'Total',
                value: userKpis.total,
                hint: 'Cuentas operativas',
                tone: 'slate' as const,
              },
              {
                k: 'activos',
                label: 'Activos',
                value: userKpis.activos,
                hint: 'Con acceso',
                tone: 'emerald' as const,
              },
              {
                k: 'sinArea',
                label: 'Sin área',
                value: userKpis.sinArea,
                hint: 'Requieren asignación',
                tone: 'amber' as const,
              },
              {
                k: 'sinSup',
                label: 'Sin supervisor',
                value: userKpis.sinSupervisor,
                hint: 'Solo responsables',
                tone: 'violet' as const,
              },
              {
                k: 'tarifa',
                label: 'Tarifa pendiente',
                value: userKpis.tarifaPendiente,
                hint: 'Resp. / sup. sin tarifa',
                tone: 'rose' as const,
              },
            ] as const
          ).map((item) => (
            <motion.div
              key={item.k}
              variants={{
                hidden: { opacity: 0, y: 10 },
                show: { opacity: 1, y: 0 },
              }}
              transition={{ duration: 0.32, ease: [0.4, 0, 0.2, 1] }}
              className={`rounded-xl border px-3 py-3 shadow-sm ${
                item.tone === 'emerald'
                  ? 'border-emerald-200/80 bg-emerald-50/50'
                  : item.tone === 'amber'
                    ? 'border-amber-200/80 bg-amber-50/40'
                    : item.tone === 'violet'
                      ? 'border-violet-200/70 bg-violet-50/40'
                      : item.tone === 'rose'
                        ? 'border-rose-200/80 bg-rose-50/40'
                        : 'border-slate-200/80 bg-white/80'
              }`}
            >
              <p className="text-[0.62rem] font-semibold uppercase tracking-wider text-slate-500">
                {item.label}
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                {item.value}
              </p>
              <p className="mt-0.5 text-[0.68rem] leading-snug text-slate-500">
                {item.hint}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </header>

      <div
        className="mt-6 rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] sm:p-5"
        role="search"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-slate-500">
              Filtros
            </span>
            {activeFilterCount > 0 && (
              <motion.span
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="inline-flex items-center rounded-full bg-teal-600 px-2 py-0.5 text-[0.65rem] font-bold text-white shadow-sm"
              >
                {activeFilterCount} activo
                {activeFilterCount > 1 ? 's' : ''}
              </motion.span>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
          <div className="relative min-w-0 flex-1 lg:min-w-[220px]">
            <span
              className="pointer-events-none absolute left-3 top-1/2 z-[1] -translate-y-1/2 text-base opacity-50"
              aria-hidden
            >
              🔍
            </span>
            <input
              type="search"
              className="h-11 w-full rounded-xl border border-slate-200/90 bg-slate-50/80 pl-10 pr-3 text-sm text-slate-900 shadow-inner shadow-slate-900/5 outline-none ring-teal-600/0 transition placeholder:text-slate-400 focus:border-teal-300 focus:bg-white focus:ring-2 focus:ring-teal-600/20"
              placeholder="Buscar por nombre o correo…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              aria-label="Buscar usuarios"
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-wrap gap-2 sm:flex-[2]">
            <div className="min-w-[140px] flex-1">
              <CustomDropdown
                value={areaFilter}
                onChange={(v) => {
                  setAreaFilter(v);
                  setPage(1);
                }}
                options={[
                  { value: '', label: 'Todas las áreas' },
                  ...areasDisponibles.map((a) => ({ value: a, label: a })),
                ]}
                className="input-inline w-full"
                placeholder="Área"
              />
            </div>
            <div className="min-w-[140px] flex-1">
              <CustomDropdown
                value={roleFilter || ''}
                onChange={(v) => {
                  setRoleFilter(v as UserRole | '');
                  setPage(1);
                }}
                options={[
                  { value: '', label: 'Todos los roles' },
                  ...assignableRoles.map((r) => ({
                    value: r,
                    label: roleDisplayName(r),
                  })),
                ]}
                className="input-inline w-full"
                placeholder="Rol"
              />
            </div>
            <div className="min-w-[140px] flex-1">
              <CustomDropdown
                value={estadoFilter}
                onChange={(v) => {
                  setEstadoFilter(v as 'todos' | 'activo' | 'inactivo');
                  setPage(1);
                }}
                options={[
                  { value: 'todos', label: 'Estado: todos' },
                  { value: 'activo', label: 'Activo' },
                  { value: 'inactivo', label: 'Inactivo' },
                ]}
                className="input-inline w-full"
                placeholder="Estado"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="table-wrap admin-users-table-wrap mt-5 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_18px_50px_-24px_rgba(15,23,42,0.25)]">
        <div className="overflow-x-auto">
          <table className="data-table admin-users-data-table min-w-[920px] w-full border-collapse">
          <thead className="sticky top-0 z-[2] bg-slate-50/95 shadow-[0_1px_0_rgba(15,23,42,0.06)] backdrop-blur-sm">
            <tr className="text-left text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-slate-500">
              <th className="border-b border-slate-200/90 px-3 py-3.5">
                <input
                  type="checkbox"
                  aria-label="Seleccionar todos"
                  checked={
                    visibleUsers.length > 0 &&
                    visibleUsers.every((u) => selectedIds.includes(u.id))
                  }
                  onChange={(e) => {
                    if (e.target.checked) {
                      const ids = new Set(selectedIds);
                      visibleUsers.forEach((u) => ids.add(u.id));
                      setSelectedIds(Array.from(ids));
                    } else {
                      setSelectedIds((prev) =>
                        prev.filter(
                          (id) => !visibleUsers.some((u) => u.id === id),
                        ),
                      );
                    }
                  }}
                />
              </th>
              <th className="border-b border-slate-200/90 px-3 py-3.5">
                Usuario
              </th>
              <th className="border-b border-slate-200/90 px-3 py-3.5">Rol</th>
              <th className="border-b border-slate-200/90 px-3 py-3.5">
                Supervisor
              </th>
              <th className="border-b border-slate-200/90 px-3 py-3.5">Área</th>
              {canTarifa && (
                <th className="border-b border-slate-200/90 px-3 py-3.5 text-right">
                  Tarifa/h (MXN)
                </th>
              )}
              <th className="border-b border-slate-200/90 px-3 py-3.5">
                Estado
              </th>
              <th className="border-b border-slate-200/90 px-3 py-3.5 text-right">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody>
            {visibleUsers.map((u) => {
              const link = teamLinks.find(
                (l) => (l.responsable?.id ?? l.idResponsable) === u.id,
              );
              const currentSupervisorId =
                link?.supervisor?.id ?? link?.idSupervisor ?? null;
              const supervisorName = link
                ? `${link.supervisor?.nombre ?? ''} ${
                    link.supervisor?.apellido ?? ''
                  }`.trim()
                : '';
              const supervisorOptions =
                u.area != null && u.area.trim() !== ''
                  ? supervisors.filter(
                      (s) => (s.area ?? '').trim() === u.area?.trim(),
                    )
                  : [];

              const rowSelected = selectedIds.includes(u.id);
              return (
                <motion.tr
                  key={u.id}
                  id={`user-row-${u.id}`}
                  layout={false}
                  initial={false}
                  animate={{
                    backgroundColor: rowSelected
                      ? 'rgba(14, 116, 144, 0.06)'
                      : 'rgba(255,255,255,0)',
                  }}
                  whileHover={{
                    backgroundColor: rowSelected
                      ? 'rgba(14, 116, 144, 0.09)'
                      : 'rgba(248, 250, 252, 1)',
                  }}
                  transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
                  className="group border-b border-slate-100/90 text-sm"
                >
                  <td className="px-3 py-3 align-middle">
                    <input
                      type="checkbox"
                      checked={rowSelected}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setSelectedIds((prev) =>
                          checked
                            ? [...prev, u.id]
                            : prev.filter((id) => id !== u.id),
                        );
                      }}
                      aria-label={`Seleccionar ${u.nombre} ${u.apellido}`}
                      className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600/30"
                    />
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <div className="user-cell flex min-w-0 items-start gap-3">
                      <div
                        className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-slate-100 to-slate-200/90 text-[0.7rem] font-bold text-slate-700 shadow-inner ring-1 ring-white/80"
                        aria-hidden
                      >
                        {(u.nombre[0] ?? '').toUpperCase()}
                        {(u.apellido[0] ?? '').toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-900">
                          {u.nombre} {u.apellido}
                        </div>
                        <div className="truncate text-xs text-slate-500">
                          {u.emailLogin}
                        </div>
                        <div className="mt-0.5 text-[0.65rem] font-medium uppercase tracking-wide text-slate-400">
                          {roleDisplayName(u.rol)}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <AnimatedSelect
                      value={u.rol}
                      onChange={(v) =>
                        patch.mutate({
                          id: u.id,
                          rol: v as UserRole,
                        })
                      }
                      options={assignableRoles.map((r) => ({
                        value: r,
                        label: roleDisplayName(r),
                        accentColor:
                          r === 'SUPERVISOR'
                            ? '#f3e8ff'
                            : r === 'RESPONSABLE'
                              ? '#e0f2fe'
                              : '#dcfce7',
                      }))}
                      className="select-sm role-pill"
                      style={{
                        backgroundColor:
                          u.rol === 'SUPERVISOR'
                            ? '#f3e8ff'
                            : u.rol === 'RESPONSABLE'
                              ? '#e0f2fe'
                              : '#dcfce7',
                        color:
                          u.rol === 'SUPERVISOR'
                            ? '#7c3aed'
                            : u.rol === 'RESPONSABLE'
                              ? '#2563eb'
                              : '#16a34a',
                        borderColor: 'transparent',
                      }}
                    />
                  </td>
                  <td className="px-3 py-3 align-middle">
                    {u.rol === 'RESPONSABLE' && canRoles ? (
                      <AnimatedSelect
                        value={currentSupervisorId ?? ''}
                        onChange={(v) => {
                          const newId = v || null;
                          upsertSupervisor.mutate({
                            responsableId: u.id,
                            oldSupervisorId: currentSupervisorId,
                            newSupervisorId: newId,
                          });
                        }}
                        options={[
                          {
                            value: '',
                            label: u.area
                              ? 'Sin supervisor en el área'
                              : 'Sin supervisor asignado',
                          },
                          ...supervisorOptions.map((s) => ({
                            value: s.id,
                            label: `${s.nombre} ${s.apellido}`,
                          })),
                        ]}
                        className="select-sm"
                      />
                    ) : (
                      <span className="inline-flex max-w-[11rem] items-center truncate rounded-lg border border-slate-100 bg-slate-50/80 px-2 py-1 text-xs font-medium text-slate-600">
                        {supervisorName || '—'}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <CreatableColorBadge
                      value={u.area ?? ''}
                      onChange={(v) =>
                        patchArea.mutate({ id: u.id, area: v || null })
                      }
                      options={(
                        [
                          {
                            value: '',
                            label: 'Sin área',
                            bgColor: '#ede9fe',
                            textColor: '#6d28d9',
                            dotColor: '#7c3aed',
                          },
                        ] as ColorBadgeOption[]
                      ).concat(
                        areasDisponibles.map((a, idx) => {
                          const palette = [
                            {
                              bgColor: '#e0f2fe',
                              textColor: '#0369a1',
                              dotColor: '#0284c7',
                            },
                            {
                              bgColor: '#dcfce7',
                              textColor: '#15803d',
                              dotColor: '#16a34a',
                            },
                            {
                              bgColor: '#fef9c3',
                              textColor: '#854d0e',
                              dotColor: '#ca8a04',
                            },
                            {
                              bgColor: '#ede9fe',
                              textColor: '#6d28d9',
                              dotColor: '#9333ea',
                            },
                          ];
                          const c = palette[idx % palette.length];
                          return {
                            value: a,
                            label: a,
                            bgColor: c.bgColor,
                            textColor: c.textColor,
                            dotColor: c.dotColor,
                          } as ColorBadgeOption;
                        }),
                      )}
                      className="badge badge-pill"
                      style={{
                        backgroundColor: '#f9fafb',
                        color: '#111827',
                        border: '1px solid #e5e7eb',
                      }}
                    />
                  </td>
                  {canTarifa && (
                    <td className="px-3 py-3 align-middle">
                      <div
                        className="flex items-center justify-end gap-1"
                      >
                        {u.rol === 'RESPONSABLE' || u.rol === 'SUPERVISOR' ? (
                          <AnimatedInput
                            value={
                              u.tarifaHonorariosHora != null
                                ? Number(u.tarifaHonorariosHora)
                                : null
                            }
                            onChange={(v) => {
                              const prev =
                                u.tarifaHonorariosHora != null
                                  ? parseFloat(u.tarifaHonorariosHora)
                                  : null;
                              if (v === prev) return;
                              const bothNull = v === null && prev === null;
                              if (bothNull) return;
                              patchTarifa.mutate({ id: u.id, tarifa: v });
                            }}
                            min={0}
                            step={0.01}
                            aria-label={`Tarifa por hora ${u.nombre}`}
                          />
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </div>
                    </td>
                  )}
                  <td className="px-3 py-3 align-middle">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.7rem] font-semibold shadow-sm"
                      style={{
                        backgroundColor: u.activo ? '#ecfdf3' : '#fee2e2',
                        color: u.activo ? '#166534' : '#991b1b',
                        borderColor: u.activo ? '#bbf7d0' : '#fecaca',
                      }}
                    >
                      <span
                        className={
                          u.activo
                            ? 'status-dot status-dot-green'
                            : 'status-dot status-dot-gray'
                        }
                      />
                      {u.activo ? 'Activo' : 'Baja'}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right align-middle">
                    <motion.button
                      type="button"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-slate-500 transition hover:border-slate-200 hover:bg-slate-50 hover:text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                      title="Más acciones"
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setActionsMenuFor((prev) => {
                          const next = prev === u.id ? null : u.id;
                          if (next) {
                            setActionsMenuPos({
                              x: rect.right,
                              y: rect.bottom,
                            });
                          } else {
                            setActionsMenuPos(null);
                          }
                          return next;
                        });
                      }}
                      animate={{
                        backgroundColor:
                          actionsMenuFor === u.id ? '#e5e7eb' : 'transparent',
                        rotate: actionsMenuFor === u.id ? 90 : 0,
                      }}
                      transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                    >
                      ⋯
                    </motion.button>
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </div>

      <AnimatePresence>
        {actionsMenuFor && actionsMenuPos && (
          <motion.button
            type="button"
            aria-label="Cerrar menú"
            className="fixed inset-0 z-[35] cursor-default bg-slate-900/10 backdrop-blur-[1px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setActionsMenuFor(null);
              setActionsMenuPos(null);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {actionsMenuFor && actionsMenuPos && (
          <motion.div
            className="fixed z-[40] w-[min(100vw-1.5rem,17.5rem)] overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_24px_60px_-12px_rgba(15,23,42,0.35)]"
            style={{
              top: actionsMenuPos.y + 6,
              left: Math.max(12, actionsMenuPos.x - 260),
            }}
            initial={{ opacity: 0, scale: 0.96, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -4 }}
            transition={{
              type: 'spring',
              stiffness: 520,
              damping: 34,
              mass: 0.45,
            }}
          >
            {(() => {
              const target = data.find((u) => u.id === actionsMenuFor);
              if (!target) return null;
              const ini =
                `${(target.nombre[0] ?? '').toUpperCase()}${(target.apellido[0] ?? '').toUpperCase()}` ||
                '?';
              return (
                <>
                  <div className="border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-100 to-slate-100 text-xs font-bold text-slate-700 ring-2 ring-white shadow-sm">
                        {ini}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {target.nombre} {target.apellido}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {target.emailLogin}
                        </p>
                        <p className="mt-0.5 text-[0.65rem] font-medium uppercase tracking-wide text-slate-400">
                          {roleDisplayName(target.rol)}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="py-1.5">
                    <button
                      type="button"
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                      disabled={accessLinkCopying === target.id}
                      onClick={async () => {
                        try {
                          setAccessLinkCopying(target.id);
                          const res = await apiFetch<{ url: string }>(
                            `/users/${target.id}/access-link`,
                            { method: 'POST' },
                          );
                          await navigator.clipboard.writeText(res.url);
                        } finally {
                          setAccessLinkCopying(null);
                          setActionsMenuFor(null);
                          setActionsMenuPos(null);
                        }
                      }}
                    >
                      <span className="text-base" aria-hidden>
                        🔗
                      </span>
                      Copiar link de acceso
                    </button>
                    <button
                      type="button"
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                      onClick={() => {
                        navigate(`/admin/usuarios/${target.id}`);
                        setActionsMenuFor(null);
                        setActionsMenuPos(null);
                      }}
                    >
                      <span className="text-base opacity-80" aria-hidden>
                        ◎
                      </span>
                      Ver perfil
                    </button>
                    <button
                      type="button"
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                      onClick={() => {
                        setActivitiesDrawerUser(target);
                        setActionsMenuFor(null);
                        setActionsMenuPos(null);
                      }}
                    >
                      <span
                        aria-hidden
                        className="inline-flex text-slate-500"
                      >
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <rect
                            x="3"
                            y="4"
                            width="18"
                            height="18"
                            rx="2"
                            ry="2"
                          />
                          <line x1="16" y1="2" x2="16" y2="6" />
                          <line x1="8" y1="2" x2="8" y2="6" />
                          <line x1="3" y1="10" x2="21" y2="10" />
                        </svg>
                      </span>
                      Ver actividades
                    </button>
                  </div>
                  {canRoles && (
                    <>
                      <div className="h-px bg-slate-100" />
                      <div className="py-1.5">
                        <button
                          type="button"
                          className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
                          onClick={async () => {
                            await apiFetch(`/users/${target.id}/estado`, {
                              method: 'PATCH',
                              body: JSON.stringify({ activo: !target.activo }),
                            });
                            qc.invalidateQueries({
                              queryKey: ['users', user?.id],
                            });
                            setActionsMenuFor(null);
                            setActionsMenuPos(null);
                          }}
                        >
                          <span aria-hidden>⏻</span>
                          {target.activo
                            ? 'Desactivar usuario'
                            : 'Activar usuario'}
                        </button>
                      </div>
                    </>
                  )}
                </>
              );
            })()}
          </motion.div>
        )}
      </AnimatePresence>

      <UserActivitiesDrawer
        user={activitiesDrawerUser}
        open={!!activitiesDrawerUser}
        onClose={() => setActivitiesDrawerUser(null)}
      />

      <footer className="mt-6 flex flex-col gap-4 border-t border-slate-200/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-slate-500">
          Mostrando{' '}
          <span className="font-semibold text-slate-800">
            {totalUsers === 0 ? 0 : start + 1}
          </span>{' '}
          a{' '}
          <span className="font-semibold text-slate-800">
            {Math.min(start + pageSize, totalUsers)}
          </span>{' '}
          de <span className="font-semibold text-slate-800">{totalUsers}</span>{' '}
          usuarios
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <motion.button
            type="button"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-40"
            disabled={safePage === 1}
            whileTap={{ scale: 0.97 }}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ‹ Anterior
          </motion.button>
          {[...Array(totalPages)].map((_, i) => {
            const n = i + 1;
            return (
              <motion.button
                key={n}
                type="button"
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  n === safePage
                    ? 'bg-teal-600 text-white shadow-md shadow-teal-600/25'
                    : 'border border-transparent text-slate-600 hover:bg-slate-100'
                }`}
                whileTap={{ scale: 0.96 }}
                onClick={() => setPage(n)}
              >
                {n}
              </motion.button>
            );
          })}
          <motion.button
            type="button"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-40"
            disabled={safePage === totalPages}
            whileTap={{ scale: 0.97 }}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Siguiente ›
          </motion.button>
        </div>
      </footer>

      {newUserOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          style={{ backdropFilter: 'blur(6px)' }}
        >
          <motion.div
            className="modal modal-md"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
          >
            <h2>Nuevo usuario</h2>
            <p className="muted small">
              Crea un nuevo usuario operativo. Podrá establecer su propia
              contraseña cuando reciba el link de acceso.
            </p>
            <form
              className="stack-tight"
              onSubmit={async (e) => {
                e.preventDefault();
                const pwd =
                  Math.random().toString(36).slice(2) +
                  Date.now().toString(36);
                await apiFetch('/auth/register', {
                  method: 'POST',
                  body: JSON.stringify({
                    nombre: newNombre,
                    apellido: newApellido,
                    email: newEmail,
                    password: pwd,
                  }),
                });
                setNewUserOpen(false);
                qc.invalidateQueries({ queryKey: ['users', user?.id] });
              }}
            >
              <div className="modal-grid">
                <div className="modal-section">
                  <h3 className="section-title">Datos personales</h3>
                  <label>
                    Nombre
                    <input
                      value={newNombre}
                      onChange={(e) => setNewNombre(e.target.value)}
                      required
                    />
                  </label>
                  <label>
                    Apellido
                    <input
                      value={newApellido}
                      onChange={(e) => setNewApellido(e.target.value)}
                      required
                    />
                  </label>
                  <label>
                    Correo
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      required
                    />
                  </label>
                </div>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setNewUserOpen(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary">
                  Crear usuario
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
