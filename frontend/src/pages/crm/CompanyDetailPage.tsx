import { AnimatePresence, motion } from 'motion/react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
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
  type ActivityCatalogItem,
  type Actividad,
  type Company,
  type Contact,
  type Project,
  type ProjectActivityTemplate,
  type ProjectBaseActivity,
  type PublicUser,
} from '../../lib/api';
import { ActProyectoBadge } from '../../components/ActProyectoBadge';
import { ProjectCollaborationPanel } from '../../components/collaboration/ProjectCollaborationPanel';
import { TableBudgetEditor } from '../../components/TableBudgetEditor';
import { TablePlanHoursEditor } from '../../components/TablePlanHoursEditor';
import { canEditActividadPadreComoGestor } from '../../lib/actividadPermissions';
import { MONEDAS_COTIZACION, formatCurrencyAmount } from '../../lib/currency';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { canSeeCosts, isSuperadmin, type UserRole } from '../../lib/roles';

type TabKey = 'contactos' | 'proyectos' | 'graficas';

const EASE = [0.4, 0, 0.2, 1] as const;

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

function estadoProyectoLabel(estado: string): string {
  const m: Record<string, string> = {
    PLANIFICADO: 'Planificado',
    EN_CURSO: 'En curso',
    CERRADO: 'Cerrado',
    CANCELADO: 'Cancelado',
    INACTIVO: 'Inactivo',
    BAJA: 'Baja',
  };
  return m[estado] ?? estado.replace(/_/g, ' ');
}

/** Etiqueta legible del modo de cobro (no es el nombre del proyecto). */
function tipoFacturacionLabel(tipo: string | null | undefined): string {
  const key = (tipo ?? '').trim().toUpperCase();
  const m: Record<string, string> = {
    HORA_HOMBRE: 'Por hora',
    POR_HORA: 'Tiempo y materiales',
    PRECIO_FIJO: 'Precio fijo',
    IGUALA: 'Iguala / retainer',
    HONORARIOS: 'Honorarios',
  };
  return m[key] ?? tipo?.replace(/_/g, ' ') ?? '—';
}

function isProjectGivenDeBaja(estado?: string | null): boolean {
  const e = (estado ?? '').toUpperCase();
  return e === 'CANCELADO' || e === 'INACTIVO' || e === 'BAJA';
}

function saludProyecto(
  p: Project,
  hp: { pct: number; est: number; reg: number } | null,
  regFallback = 0,
): { label: string; tone: 'ok' | 'warn' | 'muted' } {
  if (p.estado === 'CERRADO' || p.estado === 'CANCELADO') {
    return { label: 'Cerrado', tone: 'muted' };
  }
  const reg = hp?.reg ?? regFallback;
  const est = hp?.est ?? 0;
  if ((!hp && reg <= 0) || (hp && est <= 0 && reg <= 0)) {
    return { label: 'Sin actividad', tone: 'muted' };
  }
  if (est <= 0 && reg > 0) {
    return { label: 'Con registro', tone: 'ok' };
  }
  if (!hp) {
    return { label: 'Con registro', tone: 'ok' };
  }
  if (hp.pct >= 90) return { label: 'En ejecución', tone: 'ok' };
  if (hp.pct >= 40) return { label: 'Avanzando', tone: 'ok' };
  return { label: 'Baja ejecución', tone: 'warn' };
}

const COLORS = ['#0d9488', '#6366f1', '#f59e0b', '#ec4899', '#64748b', '#22c55e'];

const TAB_ORDER: TabKey[] = ['contactos', 'proyectos', 'graficas'];

export function CompanyDetailPage() {
  const LIVE_REFRESH_MS = 30_000;
  const { resolvedTheme } = useTheme();
  const themeLight = resolvedTheme === 'light';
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
  const verMontos = canSeeCosts(rol);
  const puedeEditarPresupuesto = canEditActividadPadreComoGestor(rol);
  const puedeVerActividadesBase =
    rol === 'SUPERVISOR' || rol === 'DIRECCION' || rol === 'SUPERADMIN';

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
    refetchInterval: LIVE_REFRESH_MS,
    refetchIntervalInBackground: false,
  });

  const { data: contacts = [] } = useQuery({
    queryKey: ['contacts', id],
    queryFn: () => apiFetch<Contact[]>(`/companies/${id}/contacts`),
    enabled: !!id && !isError,
    staleTime: 60_000,
    refetchInterval: LIVE_REFRESH_MS,
    refetchIntervalInBackground: false,
  });

  const { data: projects = [] } = useQuery({
    queryKey: ['projects', 'company', id],
    queryFn: () =>
      apiFetch<Project[]>(`/projects?companyId=${encodeURIComponent(id!)}`),
    enabled: !!id && !isError,
    staleTime: 60_000,
    refetchInterval: LIVE_REFRESH_MS,
    refetchIntervalInBackground: false,
  });

  const { data: baseActivitiesByProject = {} } = useQuery({
    queryKey: [
      'projects',
      'base-activities-by-project',
      id,
      user?.id,
      rol,
      projects.map((p) => p.id).join(','),
    ],
    queryFn: async () => {
      const entries = await Promise.all(
        projects.map(async (p) => {
          if (
            rol === 'SUPERVISOR' &&
            p.idSupervisorAsignado &&
            p.idSupervisorAsignado !== user?.id
          ) {
            return [p.id, [] as ProjectBaseActivity[]] as const;
          }
          try {
            const rows = await apiFetch<ProjectBaseActivity[]>(
              `/projects/${encodeURIComponent(p.id)}/base-activities`,
            );
            return [p.id, rows] as const;
          } catch {
            return [p.id, [] as ProjectBaseActivity[]] as const;
          }
        }),
      );
      return Object.fromEntries(entries) as Record<string, ProjectBaseActivity[]>;
    },
    enabled: !!id && !isError && !!projects.length && puedeVerActividadesBase,
    staleTime: 20_000,
  });

  const { data: activityCatalog = [] } = useQuery({
    queryKey: ['projects', 'activity-catalog'],
    queryFn: () =>
      apiFetch<ActivityCatalogItem[]>('/projects/catalog/activities'),
    enabled: !!uid,
    staleTime: 120_000,
  });

  const { data: activityTemplates = [] } = useQuery({
    queryKey: ['projects', 'activity-templates'],
    queryFn: () =>
      apiFetch<ProjectActivityTemplate[]>('/projects/templates/activity-sets'),
    enabled: !!uid,
    staleTime: 120_000,
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users', uid, 'for-project-create'],
    queryFn: () => apiFetch<PublicUser[]>('/users'),
    enabled: !!uid && puedeGestionAlta,
    staleTime: 120_000,
  });

  const { data: allActs = [] } = useQuery({
    queryKey: ['activities', uid],
    queryFn: () => apiFetch<Actividad[]>('/activities'),
    enabled: !!uid && !!id && !isError,
    staleTime: 60_000,
    refetchInterval: LIVE_REFRESH_MS,
    refetchIntervalInBackground: false,
  });

  const companyActs = useMemo(
    () => allActs.filter((a) => a.idEmpresa === id),
    [allActs, id],
  );
  const activeProjects = useMemo(
    () => projects.filter((p) => !isProjectGivenDeBaja(p.estado)),
    [projects],
  );
  const activeProjectIds = useMemo(
    () => new Set(activeProjects.map((p) => p.id)),
    [activeProjects],
  );
  const activeCompanyActs = useMemo(
    () =>
      companyActs.filter(
        (a) => a.activo && (!a.idProyecto || activeProjectIds.has(a.idProyecto)),
      ),
    [companyActs, activeProjectIds],
  );

  const headerMetrics = useMemo(() => {
    const activas = activeCompanyActs.length;
    let hEst = 0;
    let hReg = 0;
    for (const a of activeCompanyActs) {
      hEst += parsePct(a.duracionEstimadaHoras);
      hReg += a.horasRegistradas ?? 0;
    }
    const pend = activeCompanyActs.filter(
      (a) => !['COMPLETADA', 'DADA_BAJA'].includes(a.estado),
    ).length;
    let presup = 0;
    for (const p of activeProjects) {
      presup += parsePct(p.presupuestoVenta);
    }
    const avancePct =
      hEst > 0 ? Math.min(100, Math.round((hReg / hEst) * 100)) : 0;
    return {
      contactos: contacts.length,
      proyectos: activeProjects.length,
      actividadesActivas: activas,
      pendientes: pend,
      hEst,
      hReg,
      presupuesto: presup,
      avancePct,
    };
  }, [activeCompanyActs, contacts.length, activeProjects]);

  const chartEstados = useMemo(() => {
    const m: Record<string, number> = {};
    for (const a of activeCompanyActs) {
      const e = a.estado || 'SIN_ESTADO';
      m[e] = (m[e] ?? 0) + 1;
    }
    return Object.entries(m).map(([name, value]) => ({ name, value }));
  }, [activeCompanyActs]);

  const totalActividadesChart = useMemo(
    () => chartEstados.reduce((s, x) => s + x.value, 0),
    [chartEstados],
  );

  const chartHorasProyecto = useMemo(() => {
    const byProj = new Map<
      string,
      { nombre: string; est: number; reg: number }
    >();
    for (const p of activeProjects) {
      byProj.set(p.id, {
        nombre: p.nombreProyecto,
        est: 0,
        reg: 0,
      });
    }
    for (const a of activeCompanyActs) {
      if (!a.idProyecto) {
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
  }, [activeCompanyActs, activeProjects]);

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
      baseActivitiesCount: number;
      baseActivitiesNames: string[];
    };
    const rows: Row[] = [];

    for (const p of projects) {
      const countable = !isProjectGivenDeBaja(p.estado);
      let est = 0;
      let reg = 0;
      for (const a of companyActs) {
        if (!a.activo || !countable || a.idProyecto !== p.id) {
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
        baseActivitiesCount: (baseActivitiesByProject[p.id] ?? []).length,
        baseActivitiesNames: (baseActivitiesByProject[p.id] ?? [])
          .slice(0, 3)
          .map((x) => x.nombre),
      });
    }

    const actsSinProyecto = activeCompanyActs.filter((a) => !a.idProyecto);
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
        baseActivitiesCount: 0,
        baseActivitiesNames: [],
      });
    }

    return rows;
  }, [projects, companyActs, activeCompanyActs, baseActivitiesByProject]);

  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [cargo, setCargo] = useState('');
  const [marcarPrincipal, setMarcarPrincipal] = useState(false);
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
  const [npSupervisorId, setNpSupervisorId] = useState('');
  const [npSelectedCatalogIds, setNpSelectedCatalogIds] = useState<string[]>([]);
  const [npTemplateId, setNpTemplateId] = useState('');
  const [npSaveTemplateName, setNpSaveTemplateName] = useState('');
  const [showCatalogEditor, setShowCatalogEditor] = useState(false);
  const [newCatalogName, setNewCatalogName] = useState('');
  const [newCatalogDescription, setNewCatalogDescription] = useState('');
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(
    null,
  );
  const [collabProjectId, setCollabProjectId] = useState<string | null>(null);

  const kpisProyectosTab = useMemo(() => {
    let pres = 0;
    let hBase = 0;
    for (const p of activeProjects) {
      pres += parsePct(p.presupuestoVenta);
      hBase += parsePct(p.horasPlaneadasBase);
    }
    let hEst = 0;
    let hReg = 0;
    for (const a of activeCompanyActs) {
      if (!a.idProyecto) continue;
      hEst += parsePct(a.duracionEstimadaHoras);
      hReg += a.horasRegistradas ?? 0;
    }
    const desv =
      hEst > 0 ? Math.round(((hReg - hEst) / hEst) * 100) : 0;
    return {
      n: activeProjects.length,
      pres,
      hBase,
      hEst,
      hReg,
      desv,
    };
  }, [activeProjects, activeCompanyActs]);

  const supervisorOptions = useMemo(
    () => users.filter((u) => u.activo && u.rol === 'SUPERVISOR'),
    [users],
  );
  useEffect(() => {
    if (!npTemplateId) return;
    const tpl = activityTemplates.find((t) => t.id === npTemplateId);
    if (!tpl) return;
    setNpSelectedCatalogIds(tpl.catalogItemIds);
  }, [npTemplateId, activityTemplates]);

  const addContact = useMutation({
    mutationFn: () =>
      apiFetch<Contact>(`/companies/${id}/contacts`, {
        method: 'POST',
        body: JSON.stringify({
          nombre,
          correo: correo || undefined,
          cargo: cargo.trim() || undefined,
          esPrincipal: marcarPrincipal,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contacts', id] });
      qc.invalidateQueries({ queryKey: ['company', id] });
      setNombre('');
      setCorreo('');
      setCargo('');
      setMarcarPrincipal(false);
    },
  });

  const setPrincipalContact = useMutation({
    mutationFn: async ({
      contactId,
      esPrincipal,
    }: {
      contactId: string;
      esPrincipal: boolean;
    }) => {
      await apiFetch(`/companies/${id}/contacts/${contactId}`, {
        method: 'PATCH',
        body: JSON.stringify({ esPrincipal }),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contacts', id] });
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
          idSupervisorAsignado: npSupervisorId || undefined,
          activityTemplateId: npTemplateId || undefined,
          selectedActivityCatalogIds: npSelectedCatalogIds,
          saveActivityTemplateName: npSaveTemplateName.trim() || undefined,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects', 'company', id] });
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['projects-summary', uid] });
      qc.invalidateQueries({ queryKey: ['projects-base-activities-filter'] });
      qc.invalidateQueries({ queryKey: ['project-base-board'] });
      qc.invalidateQueries({ queryKey: ['activities', uid] });
      setNpNombre('');
      setNpTipo('POR_HORA');
      setNpInicio(new Date().toISOString().slice(0, 10));
      setNpFin(new Date().toISOString().slice(0, 10));
      setNpPresupuesto('');
      setNpMoneda('MXN');
      setNpHoras('');
      setNpSupervisorId('');
      setNpTemplateId('');
      setNpSelectedCatalogIds([]);
      setNpSaveTemplateName('');
      setShowProjectForm(false);
    },
  });

  const bajaProyecto = useMutation({
    mutationFn: (projectId: string) =>
      apiFetch(`/projects/${projectId}`, {
        method: 'PATCH',
        body: JSON.stringify({ estado: 'CANCELADO' }),
      }),
    onSuccess: (_data, projectId) => {
      if (expandedProjectId === projectId) {
        setExpandedProjectId(null);
      }
      qc.invalidateQueries({ queryKey: ['projects', 'company', id] });
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['activities', uid] });
    },
  });

  const patchProject = useMutation({
    mutationFn: ({
      projectId,
      presupuestoVenta,
      horasPlaneadasBase,
    }: {
      projectId: string;
      presupuestoVenta?: number;
      horasPlaneadasBase?: number;
    }) => {
      const body: Record<string, number> = {};
      if (presupuestoVenta !== undefined) {
        body.presupuestoVenta = presupuestoVenta;
      }
      if (horasPlaneadasBase !== undefined) {
        body.horasPlaneadasBase = horasPlaneadasBase;
      }
      return apiFetch(`/projects/${projectId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects', 'company', id] });
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['projects-summary', uid] });
      qc.invalidateQueries({ queryKey: ['activities', uid] });
    },
    onError: (err: Error) => {
      window.alert(err.message || 'No se pudo actualizar el proyecto');
    },
  });

  const createCatalogActivity = useMutation({
    mutationFn: () =>
      apiFetch<ActivityCatalogItem>('/projects/catalog/activities', {
        method: 'POST',
        body: JSON.stringify({
          nombre: newCatalogName.trim(),
          descripcion: newCatalogDescription.trim() || undefined,
        }),
      }),
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['projects', 'activity-catalog'] });
      setNpSelectedCatalogIds((prev) =>
        prev.includes(created.id) ? prev : [...prev, created.id],
      );
      setNewCatalogName('');
      setNewCatalogDescription('');
    },
  });

  const removeCatalogActivity = useMutation({
    mutationFn: (activityId: string) =>
      apiFetch(`/projects/catalog/activities/${activityId}`, {
        method: 'DELETE',
      }),
    onSuccess: (_data, activityId) => {
      qc.invalidateQueries({ queryKey: ['projects', 'activity-catalog'] });
      setNpSelectedCatalogIds((prev) => prev.filter((x) => x !== activityId));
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
    if (!npTemplateId && npSelectedCatalogIds.length === 0) {
      return;
    }
    createProject.mutate();
  }

  function copyCompanySummary() {
    if (!company) return;
    const text = [
      company.razonSocial,
      company.nombreComercial ?? '',
      company.rfcIdentificacionFiscal ?? '',
      `Moneda: ${company.monedaBase}`,
      `Pago: ${company.condicionesPagoDias} días`,
      `Estado: ${company.estatusCliente}`,
    ].join('\n');
    void navigator.clipboard.writeText(text);
  }

  function exportResumenJson() {
    if (!company) return;
    const blob = new Blob(
      [
        JSON.stringify(
          {
            empresa: company,
            metricas: headerMetrics,
            contactos: contacts.length,
            proyectos: projects.length,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `empresa-${company.id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function initials(n: string) {
    const p = n.trim().split(/\s+/);
    const a = (p[0]?.[0] ?? '').toUpperCase();
    const b = (p[1]?.[0] ?? '').toUpperCase();
    return `${a}${b}` || '?';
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
    return (
      <div className="page flex items-center justify-center px-4 py-24">
        <motion.div
          className="h-10 w-10 rounded-full border-2 border-teal-200 border-t-teal-600"
          animate={{ rotate: 360 }}
          transition={{ duration: 0.85, repeat: Infinity, ease: 'linear' }}
        />
      </div>
    );
  }

  const inactiva = company.estatusCliente === 'INACTIVO';

  const inputClass =
    'mt-1.5 w-full rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-teal-400 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-600 dark:bg-slate-900/90 dark:text-slate-100 dark:placeholder:text-slate-500';

  return (
    <motion.div
      className="page mx-auto max-w-[1180px] px-4 pb-20"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, ease: EASE }}
    >
      <header className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white via-slate-50/80 to-teal-50/35 px-5 py-6 shadow-[0_16px_48px_-22px_rgba(15,23,42,0.18)] dark:border-slate-700/80 dark:from-slate-900 dark:via-slate-900/90 dark:to-slate-900/70 dark:shadow-[0_16px_48px_-22px_rgba(0,0,0,0.45)] sm:px-8 sm:py-8">
        <div
          className="pointer-events-none absolute -right-16 -top-24 h-48 w-48 rounded-full bg-teal-400/10 blur-3xl"
          aria-hidden
        />
        <nav
          className="relative mb-5 flex flex-wrap items-center gap-2 text-sm text-slate-500"
          aria-label="Migas de pan"
        >
          <Link
            to="/crm/empresas"
            className="font-medium text-teal-700 hover:text-teal-800"
          >
            Empresas
          </Link>
          <span className="text-slate-300">/</span>
          <span className="font-semibold text-slate-800">
            {company.razonSocial}
          </span>
        </nav>

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {company.razonSocial}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
              <span className="font-mono text-xs text-slate-500">
                RFC {company.rfcIdentificacionFiscal ?? '—'}
              </span>
              <span className="text-slate-300">·</span>
              <span>{company.monedaBase}</span>
              <span className="text-slate-300">·</span>
              <span>Pago {company.condicionesPagoDias} días</span>
            </p>
            {company.nombreComercial && (
              <p className="mt-1 text-sm text-slate-500">
                {company.nombreComercial}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${
                  inactiva
                    ? 'border-slate-200 bg-slate-100 text-slate-600'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}
              >
                {inactiva ? 'Inactiva' : 'Activa'}
              </span>
              <span className="rounded-full border border-slate-200 bg-white dark:border-slate-600 dark:bg-slate-900/75 px-2.5 py-1 text-xs font-medium text-slate-600">
                {projects.length} proyecto{projects.length !== 1 ? 's' : ''}
              </span>
              <span className="rounded-full border border-slate-200 bg-white dark:border-slate-600 dark:bg-slate-900/75 px-2.5 py-1 text-xs font-medium text-slate-600">
                {contacts.length} contacto{contacts.length !== 1 ? 's' : ''}
              </span>
            </div>
          </div>

          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap lg:max-w-xl lg:justify-end">
            <motion.button
              type="button"
              className="rounded-xl border border-slate-200 bg-white dark:border-slate-600 dark:bg-slate-900/90 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate('/crm/empresas')}
            >
              Editar en listado
            </motion.button>
            <motion.button
              type="button"
              className="rounded-xl border border-slate-200 bg-white dark:border-slate-600 dark:bg-slate-900/90 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={copyCompanySummary}
            >
              Copiar datos
            </motion.button>
            <motion.button
              type="button"
              className="rounded-xl border border-slate-200 bg-white dark:border-slate-600 dark:bg-slate-900/90 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={exportResumenJson}
            >
              Exportar JSON
            </motion.button>
            <Link
              to={`/actividades?empresa=${encodeURIComponent(id)}`}
              className="inline-flex items-center justify-center rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 shadow-sm transition hover:bg-teal-100"
            >
              Ver actividades
            </Link>
            {puedeBajaEmpresa && !inactiva && (
              <>
                <motion.button
                  type="button"
                  className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 disabled:opacity-50"
                  disabled={bajaEmpresa.isPending}
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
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
                  Dar de baja
                </motion.button>
                {puedeBorrarEmpresa && (
                  <motion.button
                    type="button"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 disabled:opacity-50"
                    disabled={deleteEmpresa.isPending}
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.98 }}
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
                  </motion.button>
                )}
              </>
            )}
          </div>
        </div>

        <motion.div
          className="relative mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6"
          initial="hidden"
          animate="show"
          variants={{
            hidden: {},
            show: { transition: { staggerChildren: 0.04 } },
          }}
        >
          {(
            [
              {
                k: 'c',
                label: 'Contactos',
                v: headerMetrics.contactos,
              },
              {
                k: 'p',
                label: 'Proy. activos',
                v: headerMetrics.proyectos,
              },
              {
                k: 'a',
                label: 'Activas',
                v: headerMetrics.actividadesActivas,
              },
              {
                k: 'h',
                label: 'Horas est. / reg.',
                v: `${fmtHoras(headerMetrics.hEst)} / ${fmtHoras(headerMetrics.hReg)}`,
              },
              {
                k: 'pr',
                label: verMontos ? 'Presupuesto Σ' : 'Presupuesto',
                v: verMontos
                  ? formatCurrencyAmount(
                      String(headerMetrics.presupuesto),
                      'MXN',
                    )
                  : '—',
              },
              {
                k: 'av',
                label: 'Avance horas',
                v: `${headerMetrics.avancePct}%`,
              },
            ] as const
          ).map((item, i) => (
            <motion.div
              key={item.k}
              variants={{
                hidden: { opacity: 0, y: 10 },
                show: { opacity: 1, y: 0 },
              }}
              transition={{ duration: 0.3, delay: i * 0.03, ease: EASE }}
              className="rounded-xl border border-slate-200/80 bg-white dark:border-slate-700/75 dark:bg-slate-900/85/80 px-2.5 py-2.5 shadow-sm"
            >
              <p className="text-[0.58rem] font-semibold uppercase tracking-wider text-slate-500">
                {item.label}
              </p>
              <p className="mt-0.5 text-xs font-bold leading-tight text-slate-900 sm:text-sm">
                {item.v}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </header>

      <div className="relative mt-8 border-b border-slate-200/90">
        <nav
          className="flex gap-1 overflow-x-auto pb-px"
          aria-label="Secciones de la empresa"
        >
          {TAB_ORDER.map((t) => {
            const labels: Record<TabKey, string> = {
              contactos: 'Contactos',
              proyectos: 'Proyectos',
              graficas: 'Gráficas',
            };
            const active = tab === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`relative min-w-[7rem] flex-shrink-0 px-4 py-3 text-sm font-semibold transition ${
                  active
                    ? 'text-teal-700 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {labels[t]}
                {active && (
                  <motion.span
                    layoutId="company-tab-line"
                    className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-teal-600 dark:bg-teal-400"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 min-h-[320px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE }}
          >
            {tab === 'contactos' && (
              <section>
                {puedeEditarContactos && (
                  <motion.form
                    onSubmit={onSubmit}
                    className="mb-6 rounded-2xl border border-slate-200/90 bg-white dark:border-slate-700/85 dark:bg-slate-900/90 p-5 shadow-sm sm:p-6"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <h2 className="text-sm font-bold uppercase tracking-[0.1em] text-slate-500">
                      Alta rápida de contacto
                    </h2>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <label className="sm:col-span-2">
                        <span className="text-xs font-semibold text-slate-700">
                          Nombre completo
                        </span>
                        <input
                          className={inputClass}
                          placeholder="Nombre y apellido"
                          value={nombre}
                          onChange={(e) => setNombre(e.target.value)}
                          required
                        />
                      </label>
                      <label>
                        <span className="text-xs font-semibold text-slate-700">
                          Correo
                        </span>
                        <input
                          type="email"
                          className={inputClass}
                          placeholder="correo@empresa.com"
                          value={correo}
                          onChange={(e) => setCorreo(e.target.value)}
                        />
                      </label>
                      <label>
                        <span className="text-xs font-semibold text-slate-700">
                          Cargo / rol
                        </span>
                        <input
                          className={inputClass}
                          placeholder="Ej. Contador general"
                          value={cargo}
                          onChange={(e) => setCargo(e.target.value)}
                        />
                      </label>
                    </div>
                    <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                      <input
                        type="checkbox"
                        checked={marcarPrincipal}
                        onChange={(e) => setMarcarPrincipal(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-teal-600"
                      />
                      Marcar como contacto estrella
                    </label>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <motion.button
                        type="submit"
                        className="inline-flex rounded-xl bg-gradient-to-r from-teal-600 to-teal-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md disabled:opacity-50"
                        disabled={addContact.isPending}
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.98 }}
                      >
                        {addContact.isPending ? 'Guardando…' : 'Añadir contacto'}
                      </motion.button>
                    </div>
                    {addContact.isError && (
                      <p className="mt-2 text-sm text-rose-600">
                        {(addContact.error as Error).message}
                      </p>
                    )}
                  </motion.form>
                )}

                {contacts.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 px-6 py-14 text-center dark:border-slate-600 dark:bg-slate-900/35 dark:text-slate-400">
                    <p className="text-sm font-medium text-slate-600">
                      Aún no hay contactos registrados.
                    </p>
                    <p className="mt-2 text-xs text-slate-400">
                      {puedeEditarContactos
                        ? 'Usa el formulario superior para añadir el primero.'
                        : 'Los contactos los gestiona dirección.'}
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {contacts.map((c) => (
                      <motion.li
                        key={c.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white dark:border-slate-700/85 dark:bg-slate-900/90 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
                        whileHover={{
                          boxShadow: '0 12px 40px -20px rgba(15,23,42,0.2)',
                        }}
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-100 to-slate-200 text-sm font-bold text-slate-700">
                            {initials(c.nombre)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-slate-900">
                                {c.nombre}
                              </span>
                              {c.esPrincipal && (
                                <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-teal-800">
                                  Estrella
                                </span>
                              )}
                            </div>
                            <p className="truncate text-sm text-slate-500">
                              {c.correo ?? c.telefono ?? 'Sin correo'}
                            </p>
                            {c.cargo && (
                              <p className="mt-0.5 text-xs text-slate-400">
                                {c.cargo}
                              </p>
                            )}
                          </div>
                        </div>
                        {puedeEditarContactos && (
                          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 sm:border-0 sm:pt-0">
                            <motion.button
                              type="button"
                              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                              disabled={setPrincipalContact.isPending}
                              whileTap={{ scale: 0.97 }}
                              onClick={() =>
                                setPrincipalContact.mutate({
                                  contactId: c.id,
                                  esPrincipal: !c.esPrincipal,
                                })
                              }
                            >
                              {c.esPrincipal
                                ? 'Quitar estrella'
                                : 'Marcar estrella'}
                            </motion.button>
                            <motion.button
                              type="button"
                              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
                              disabled={removeContact.isPending}
                              whileTap={{ scale: 0.97 }}
                              onClick={() => {
                                if (confirm('¿Quitar este contacto?')) {
                                  removeContact.mutate({
                                    contactId: c.id,
                                    hard: false,
                                  });
                                }
                              }}
                            >
                              Quitar
                            </motion.button>
                            {puedeBorrarEmpresa && (
                              <motion.button
                                type="button"
                                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800"
                                disabled={removeContact.isPending}
                                whileTap={{ scale: 0.97 }}
                                onClick={() => {
                                  if (
                                    confirm(
                                      '¿Eliminar este contacto permanentemente del sistema?',
                                    )
                                  ) {
                                    removeContact.mutate({
                                      contactId: c.id,
                                      hard: true,
                                    });
                                  }
                                }}
                              >
                                Borrar
                              </motion.button>
                            )}
                          </div>
                        )}
                      </motion.li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {tab === 'proyectos' && (
              <section>
                <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  {(
                    [
                      [
                        'Total activos',
                        String(kpisProyectosTab.n),
                        'Proyectos',
                      ],
                      [
                        'Presupuesto',
                        verMontos
                          ? formatCurrencyAmount(
                              String(kpisProyectosTab.pres),
                              'MXN',
                            )
                          : '—',
                        'Σ venta',
                      ],
                      [
                        'Total horas',
                        fmtHoras(kpisProyectosTab.hBase),
                        'Planeadas por proyecto',
                      ],
                      [
                        'Horas est.',
                        fmtHoras(kpisProyectosTab.hEst),
                        'Actividades',
                      ],
                      [
                        'Horas reg.',
                        fmtHoras(kpisProyectosTab.hReg),
                        'Ejecutadas',
                      ],
                      [
                        'Desviación',
                        `${kpisProyectosTab.desv > 0 ? '+' : ''}${kpisProyectosTab.desv}%`,
                        'Reg. vs est.',
                      ],
                    ] as const
                  ).map(([label, val, sub], i) => (
                    <motion.div
                      key={label}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.04, ease: EASE }}
                      className="rounded-xl border border-slate-200/80 bg-white dark:border-slate-700/75 dark:bg-slate-900/85 px-2.5 py-2 shadow-sm"
                    >
                      <p className="text-[0.58rem] font-semibold uppercase tracking-wider text-slate-500">
                        {label}
                      </p>
                      <p
                        className={`mt-0.5 text-sm font-bold ${
                          themeLight ? 'text-slate-900' : 'text-slate-50'
                        }`}
                      >
                        {val}
                      </p>
                      <p className="text-[0.65rem] text-slate-400">{sub}</p>
                    </motion.div>
                  ))}
                </div>

                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2
                      className={`text-lg font-bold ${
                        themeLight ? 'text-slate-900' : 'text-slate-50'
                      }`}
                    >
                      Cartera de proyectos
                    </h2>
                    <p className="text-sm text-slate-500">
                      Presupuesto y horas base del proyecto; la ejecución
                      refleja actividades vinculadas.
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Los proyectos dados de baja no se consideran en KPIs ni
                      gráficas.
                    </p>
                  </div>
                  <motion.button
                    type="button"
                    className="inline-flex items-center rounded-xl bg-gradient-to-r from-teal-600 to-teal-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-teal-600/25"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setShowProjectForm((v) => !v)}
                  >
                    {showProjectForm ? 'Ocultar formulario' : '+ Nuevo proyecto'}
                  </motion.button>
                </div>

                <AnimatePresence>
                  {showProjectForm && (
                    <motion.form
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      onSubmit={onSubmitProject}
                      className="mb-6 overflow-hidden rounded-2xl border border-teal-200/80 bg-gradient-to-b from-teal-50/40 to-white p-5 shadow-inner"
                    >
                      <p className="text-sm text-slate-600">
                        Proyecto asociado a{' '}
                        <strong>{company.razonSocial}</strong>.
                      </p>
                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <label className="sm:col-span-2">
                          <span className="text-xs font-semibold text-slate-700">
                            Nombre
                          </span>
                          <input
                            className={inputClass}
                            value={npNombre}
                            onChange={(e) => setNpNombre(e.target.value)}
                            required
                            placeholder="Ej. AUD EF 2025"
                          />
                        </label>
                        <label>
                          <span className="text-xs font-semibold text-slate-700">
                            Tipo de facturación
                          </span>
                          <select
                            className={inputClass}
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
                          <span className="text-xs font-semibold text-slate-700">
                            Importe cotizado
                          </span>
                          <input
                            type="number"
                            min={0}
                            step={0.01}
                            className={inputClass}
                            value={npPresupuesto}
                            onChange={(e) =>
                              setNpPresupuesto(
                                e.target.value === ''
                                  ? ''
                                  : Number(e.target.value),
                              )
                            }
                            placeholder="0"
                          />
                        </label>
                        <label>
                          <span className="text-xs font-semibold text-slate-700">
                            Moneda
                          </span>
                          <select
                            className={inputClass}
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
                        <label>
                          <span className="text-xs font-semibold text-slate-700">
                            Horas planeadas
                          </span>
                          <input
                            type="number"
                            min={0}
                            step={0.25}
                            className={inputClass}
                            value={npHoras}
                            onChange={(e) =>
                              setNpHoras(
                                e.target.value === ''
                                  ? ''
                                  : Number(e.target.value),
                              )
                            }
                            placeholder="0"
                          />
                        </label>
                        <label>
                          <span className="text-xs font-semibold text-slate-700">
                            Inicio
                          </span>
                          <input
                            type="date"
                            className={inputClass}
                            value={npInicio}
                            onChange={(e) => setNpInicio(e.target.value)}
                            required
                          />
                        </label>
                        <label>
                          <span className="text-xs font-semibold text-slate-700">
                            Entrega prevista
                          </span>
                          <input
                            type="date"
                            className={inputClass}
                            value={npFin}
                            onChange={(e) => setNpFin(e.target.value)}
                            required
                          />
                        </label>
                        <label className="sm:col-span-2">
                          <span className="text-xs font-semibold text-slate-700">
                            Supervisor asignado
                          </span>
                          <select
                            className={inputClass}
                            value={npSupervisorId}
                            onChange={(e) => setNpSupervisorId(e.target.value)}
                          >
                            <option value="">Sin asignar</option>
                            {supervisorOptions.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.nombre} {s.apellido}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <div className="mt-5 rounded-xl border border-slate-200 bg-white dark:border-slate-600 dark:bg-slate-900/75 p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                            Actividades base del proyecto
                          </p>
                          {puedeGestionAlta && (
                            <button
                              type="button"
                              className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700"
                              onClick={() => setShowCatalogEditor((v) => !v)}
                            >
                              {showCatalogEditor ? 'Ocultar editor' : 'Editar catálogo'}
                            </button>
                          )}
                        </div>

                        <label className="mb-3 block">
                          <span className="text-xs font-semibold text-slate-700">
                            Cargar plantilla guardada (opcional)
                          </span>
                          <select
                            className={inputClass}
                            value={npTemplateId}
                            onChange={(e) => setNpTemplateId(e.target.value)}
                          >
                            <option value="">Sin plantilla</option>
                            {activityTemplates.map((tpl) => (
                              <option key={tpl.id} value={tpl.id}>
                                {tpl.nombre}
                              </option>
                            ))}
                          </select>
                        </label>

                        {showCatalogEditor && (
                          <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
                            <p className="mb-2 text-xs font-semibold text-slate-700">
                              Editor rápido del catálogo (Dirección)
                            </p>
                            <div className="grid gap-2 sm:grid-cols-2">
                              <input
                                className={inputClass}
                                placeholder="Nueva actividad base"
                                value={newCatalogName}
                                onChange={(e) => setNewCatalogName(e.target.value)}
                              />
                              <input
                                className={inputClass}
                                placeholder="Descripción corta (opcional)"
                                value={newCatalogDescription}
                                onChange={(e) =>
                                  setNewCatalogDescription(e.target.value)
                                }
                              />
                            </div>
                            <div className="mt-2">
                              <button
                                type="button"
                                className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                                disabled={
                                  createCatalogActivity.isPending ||
                                  !newCatalogName.trim()
                                }
                                onClick={() => createCatalogActivity.mutate()}
                              >
                                Agregar al catálogo
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {activityCatalog.map((item) => {
                            const checked = npSelectedCatalogIds.includes(item.id);
                            return (
                              <label
                                key={item.id}
                                className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white dark:border-slate-600 dark:bg-slate-900/90 px-3 py-2"
                              >
                                <input
                                  type="checkbox"
                                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600"
                                  checked={checked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setNpSelectedCatalogIds((prev) =>
                                        prev.includes(item.id)
                                          ? prev
                                          : [...prev, item.id],
                                      );
                                    } else {
                                      setNpSelectedCatalogIds((prev) =>
                                        prev.filter((x) => x !== item.id),
                                      );
                                    }
                                  }}
                                />
                                <span className="min-w-0">
                                  <span className="block text-xs font-semibold text-slate-800">
                                    {item.nombre}
                                  </span>
                                  {item.descripcion ? (
                                    <span className="block text-[11px] text-slate-500">
                                      {item.descripcion}
                                    </span>
                                  ) : null}
                                  {showCatalogEditor && (
                                    <button
                                      type="button"
                                      className="mt-1 text-[11px] font-semibold text-rose-600"
                                      onClick={() => removeCatalogActivity.mutate(item.id)}
                                    >
                                      Quitar del catálogo
                                    </button>
                                  )}
                                </span>
                              </label>
                            );
                          })}
                        </div>

                        <label className="mt-3 block">
                          <span className="text-xs font-semibold text-slate-700">
                            Guardar selección como plantilla (opcional)
                          </span>
                          <input
                            className={inputClass}
                            value={npSaveTemplateName}
                            onChange={(e) => setNpSaveTemplateName(e.target.value)}
                            placeholder="Ej. Auditoría pyme estándar"
                          />
                        </label>
                      </div>
                      <div className="mt-4">
                        {!npTemplateId && npSelectedCatalogIds.length === 0 && (
                          <p className="mb-2 text-xs text-amber-700">
                            Marca al menos una casilla en la lista de actividades base, o elige una
                            plantilla en «Cargar plantilla guardada». Sin eso el sistema no puede
                            generar las tareas iniciales del proyecto.
                          </p>
                        )}
                        <motion.button
                          type="submit"
                          className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                          disabled={
                            createProject.isPending ||
                            (!npTemplateId && npSelectedCatalogIds.length === 0)
                          }
                          whileTap={{ scale: 0.98 }}
                        >
                          {createProject.isPending
                            ? 'Guardando…'
                            : 'Crear proyecto'}
                        </motion.button>
                      </div>
                      {createProject.isError && (
                        <p className="mt-2 text-sm text-rose-600">
                          {(createProject.error as Error).message}
                        </p>
                      )}
                    </motion.form>
                  )}
                </AnimatePresence>

                {projects.length === 0 &&
                  !companyActs.some((a) => a.activo && !a.idProyecto) && (
                    <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-600 dark:bg-slate-900/35 dark:text-slate-400">
                      No hay proyectos ni actividades sin proyecto para esta
                      empresa.
                    </p>
                  )}

                {(projects.length > 0 ||
                  companyActs.some((a) => a.activo && !a.idProyecto)) && (
                  <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white dark:border-slate-700/85 dark:bg-slate-900/90 shadow-sm">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[880px] border-collapse text-sm">
                        <thead
                          className={`text-[0.65rem] font-semibold uppercase tracking-[0.08em] ${
                            themeLight
                              ? 'bg-slate-50/95 text-slate-500'
                              : 'bg-slate-800/80 text-slate-400'
                          }`}
                        >
                          <tr>
                            <th className="px-4 py-3 text-left">Proyecto</th>
                            <th className="px-4 py-3 text-left">Estado</th>
                            {verMontos && (
                              <th className="px-4 py-3 text-right">
                                Presupuesto
                              </th>
                            )}
                            <th className="px-4 py-3 text-right">
                              Total h.
                            </th>
                            <th className="px-4 py-3 text-right">Σ est.</th>
                            <th className="px-4 py-3 text-right">Σ reg.</th>
                            <th className="px-4 py-3 text-left">Ejecución</th>
                            <th className="w-10 px-2" />
                          </tr>
                        </thead>
                        <tbody>
                          {resumenPorProyecto.map((row) => {
                            const totalHorasPlan =
                              row.horasBaseProyecto > 0
                                ? row.horasBaseProyecto
                                : row.estActividades;
                            const ratio =
                              totalHorasPlan > 0
                                ? Math.min(
                                    100,
                                    Math.round(
                                      (row.regActividades / totalHorasPlan) *
                                        100,
                                    ),
                                  )
                                : row.regActividades > 0
                                  ? 100
                                  : 0;
                            const pRow = projects.find((p) => p.id === row.id);
                            const hp = pRow
                              ? projectHoursProgress(pRow.id, activeCompanyActs)
                              : null;
                            const salud = pRow
                              ? saludProyecto(pRow, hp, row.regActividades)
                              : {
                                  label: '—',
                                  tone: 'muted' as const,
                                };
                            const saludLabel =
                              salud.label === 'Sin actividad' &&
                              row.baseActivitiesCount > 0
                                ? 'Base configurada'
                                : salud.label;
                            const open = expandedProjectId === row.id;
                            return (
                              <motion.tr
                                key={row.id}
                                className="border-b border-slate-100"
                                whileHover={{
                                  backgroundColor:
                                    resolvedTheme === 'dark'
                                      ? 'rgb(30 41 55 / 0.55)'
                                      : 'rgb(248 250 252)',
                                }}
                              >
                                <td className="px-4 py-3 align-top">
                                  {row.esSinProyecto ? (
                                    <div
                                      className={`font-semibold ${
                                        themeLight
                                          ? 'text-slate-900'
                                          : 'text-slate-50'
                                      }`}
                                    >
                                      {row.nombre}
                                    </div>
                                  ) : (
                                    <ActProyectoBadge
                                      nombre={row.nombre}
                                      className="max-w-full text-sm font-semibold"
                                    />
                                  )}
                                  {row.esSinProyecto && (
                                    <p
                                      className={`mt-1 text-xs ${
                                        themeLight
                                          ? 'text-slate-500'
                                          : 'text-slate-400'
                                      }`}
                                    >
                                      Actividades sin proyecto
                                    </p>
                                  )}
                                  {pRow && (
                                    <p
                                      className={`mt-1 text-xs ${
                                        themeLight
                                          ? 'text-slate-500'
                                          : 'text-slate-400'
                                      }`}
                                    >
                                      {pRow.fechaInicio} → {pRow.fechaFinPlan}{' '}
                                      · {tipoFacturacionLabel(pRow.tipoFacturacion)}
                                      {' · '}
                                      Total {fmtHoras(row.horasBaseProyecto)}
                                    </p>
                                  )}
                                  {!row.esSinProyecto && row.baseActivitiesCount > 0 && (
                                    <p
                                      className={`mt-1 text-xs ${
                                        themeLight
                                          ? 'text-teal-700'
                                          : 'text-teal-400'
                                      }`}
                                    >
                                      {row.baseActivitiesCount} actividades base
                                      {row.baseActivitiesNames.length
                                        ? `: ${row.baseActivitiesNames.join(', ')}${row.baseActivitiesCount > row.baseActivitiesNames.length ? '…' : ''}`
                                        : ''}
                                    </p>
                                  )}
                                </td>
                                <td className="px-4 py-3 align-top">
                                  {pRow ? (
                                    <span
                                      className={`inline-flex rounded-full border px-2 py-0.5 text-[0.65rem] font-bold ${
                                        salud.tone === 'ok'
                                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                          : salud.tone === 'warn'
                                            ? 'border-amber-200 bg-amber-50 text-amber-900'
                                            : 'border-slate-200 bg-slate-50 text-slate-600'
                                      }`}
                                    >
                                      {estadoProyectoLabel(pRow.estado)} ·{' '}
                                      {saludLabel}
                                    </span>
                                  ) : (
                                    '—'
                                  )}
                                </td>
                                {verMontos && (
                                  <td className="px-4 py-3 text-right align-top font-mono text-xs">
                                    {row.esSinProyecto || !pRow ? (
                                      '—'
                                    ) : (
                                      <TableBudgetEditor
                                        amount={row.presupuesto}
                                        currency={row.monedaCodigo}
                                        canEdit={puedeEditarPresupuesto}
                                        isPatching={patchProject.isPending}
                                        onSave={(n) =>
                                          patchProject.mutate({
                                            projectId: pRow.id,
                                            presupuestoVenta: n,
                                          })
                                        }
                                        className="group inline-flex max-w-full shrink-0 items-center justify-end gap-1 rounded-md border border-transparent px-1 py-0.5 tabular-nums text-slate-800 transition hover:border-teal-500/40 hover:bg-teal-50 hover:text-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-500/60 disabled:opacity-45 dark:text-slate-100 dark:hover:border-cyan-500/40 dark:hover:bg-cyan-950/35 dark:hover:text-cyan-100 dark:focus-visible:outline-cyan-400/60"
                                      />
                                    )}
                                  </td>
                                )}
                                <td className="px-4 py-3 text-right align-top font-mono text-xs">
                                  {row.esSinProyecto || !pRow ? (
                                    '—'
                                  ) : (
                                    <TablePlanHoursEditor
                                      budgetHours={row.horasBaseProyecto}
                                      canEdit={puedeEditarPresupuesto}
                                      isPatching={patchProject.isPending}
                                      onSave={(n) =>
                                        patchProject.mutate({
                                          projectId: pRow.id,
                                          horasPlaneadasBase: n,
                                        })
                                      }
                                      className="group inline-flex max-w-full shrink-0 items-center justify-end gap-1 rounded-md border border-transparent px-1 py-0.5 tabular-nums text-slate-800 transition hover:border-teal-500/40 hover:bg-teal-50 hover:text-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-500/60 disabled:opacity-45 dark:text-slate-100 dark:hover:border-cyan-500/40 dark:hover:bg-cyan-950/35 dark:hover:text-cyan-100 dark:focus-visible:outline-cyan-400/60"
                                    />
                                  )}
                                </td>
                                <td className="px-4 py-3 text-right align-top font-mono text-xs">
                                  {fmtHoras(row.estActividades)}
                                </td>
                                <td className="px-4 py-3 text-right align-top font-mono text-xs">
                                  {fmtHoras(row.regActividades)}
                                </td>
                                <td className="px-4 py-3 align-top">
                                  <div className="max-w-[200px]">
                                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                      <motion.div
                                        className="h-full rounded-full bg-gradient-to-r from-teal-500 to-teal-400"
                                        initial={false}
                                        animate={{ width: `${ratio}%` }}
                                        transition={{ duration: 0.4, ease: EASE }}
                                      />
                                    </div>
                                    <p
                                      className={`mt-1 text-[0.65rem] font-medium ${
                                        themeLight
                                          ? 'text-slate-500'
                                          : 'text-slate-400'
                                      }`}
                                    >
                                      {totalHorasPlan > 0
                                        ? `${ratio}% reg. vs total`
                                        : row.regActividades > 0
                                          ? 'Solo registro (sin total definido)'
                                          : '—'}
                                    </p>
                                  </div>
                                </td>
                                <td className="px-2 py-3 align-middle">
                                  {pRow && (
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        className="rounded-md border border-slate-200 px-2 py-1 text-[0.65rem] font-semibold text-slate-600 hover:bg-slate-100"
                                        onClick={() => setCollabProjectId(pRow.id)}
                                      >
                                        Coment.
                                      </button>
                                      {puedeGestionAlta &&
                                        !isProjectGivenDeBaja(pRow.estado) && (
                                          <button
                                            type="button"
                                            className="rounded-md border border-rose-200 px-2 py-1 text-[0.65rem] font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
                                            disabled={bajaProyecto.isPending}
                                            onClick={() => {
                                              const ok = window.confirm(
                                                `¿Dar de baja el proyecto "${pRow.nombreProyecto}"? Se excluirá de gráficas y KPIs.`,
                                              );
                                              if (!ok) return;
                                              bajaProyecto.mutate(pRow.id);
                                            }}
                                          >
                                            Dar baja
                                          </button>
                                        )}
                                      <button
                                        type="button"
                                        className="text-slate-400 hover:text-slate-700"
                                        aria-expanded={open}
                                        onClick={() =>
                                          setExpandedProjectId((x) =>
                                            x === row.id ? null : row.id,
                                          )
                                        }
                                      >
                                        {open ? '▴' : '▾'}
                                      </button>
                                    </div>
                                  )}
                                </td>
                              </motion.tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <AnimatePresence>
                      {expandedProjectId &&
                        projects.find((p) => p.id === expandedProjectId) && (
                          <motion.div
                            key={expandedProjectId}
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden border-t border-slate-100 bg-slate-50/80 px-4 py-4"
                          >
                            {(() => {
                              const p = projects.find(
                                (x) => x.id === expandedProjectId,
                              )!;
                              const hp = projectHoursProgress(
                                p.id,
                                activeCompanyActs,
                              );
                              const tp = timelineProgress(
                                p.fechaInicio,
                                p.fechaFinPlan,
                              );
                              return (
                                <div className="grid gap-4 sm:grid-cols-2">
                                  <div>
                                    <p className="text-xs font-semibold uppercase text-slate-500">
                                      Plan temporal
                                    </p>
                                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                                      <div
                                        className="h-full rounded-full bg-indigo-500"
                                        style={{ width: `${tp}%` }}
                                      />
                                    </div>
                                    <p className="mt-1 text-xs text-slate-500">
                                      {tp}% transcurrido del cronograma
                                    </p>
                                  </div>
                                  {hp && (
                                    <div>
                                      <p className="text-xs font-semibold uppercase text-slate-500">
                                        Horas actividades
                                      </p>
                                      <p className="mt-1 font-mono text-sm text-slate-800">
                                        {hp.reg.toFixed(1)} h / {hp.est.toFixed(1)}{' '}
                                        h est. ({hp.pct}%)
                                      </p>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </motion.div>
                        )}
                    </AnimatePresence>
                  </div>
                )}
              </section>
            )}

            {tab === 'graficas' && (
              <section>
                {companyActs.length === 0 && projects.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 py-14 text-center text-sm text-slate-500 dark:border-slate-600 dark:bg-slate-900/35 dark:text-slate-400">
                    No hay actividades ni proyectos para este cliente con tu
                    usuario.
                  </div>
                ) : (
                  <>
                    <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                      {(
                        [
                          ['Total act.', companyActs.filter((a) => a.activo).length],
                          [
                            'Pendientes',
                            companyActs.filter(
                              (a) =>
                                a.activo &&
                                !['COMPLETADA', 'DADA_BAJA'].includes(a.estado),
                            ).length,
                          ],
                          [
                            'H. est.',
                            fmtHoras(headerMetrics.hEst),
                          ],
                          [
                            'H. reg.',
                            fmtHoras(headerMetrics.hReg),
                          ],
                          [
                            'Avance',
                            `${headerMetrics.avancePct}%`,
                          ],
                          [
                            'Presup. Σ',
                            verMontos
                              ? formatCurrencyAmount(
                                  String(headerMetrics.presupuesto),
                                  'MXN',
                                )
                              : '—',
                          ],
                        ] as const
                      ).map(([k, v], i) => (
                        <motion.div
                          key={k}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.04 }}
                          className="rounded-xl border border-slate-200/80 bg-white dark:border-slate-700/75 dark:bg-slate-900/85 px-2.5 py-2 shadow-sm"
                        >
                          <p className="text-[0.58rem] font-semibold uppercase text-slate-500">
                            {k}
                          </p>
                          <p
                            className={`mt-0.5 text-sm font-bold ${
                              themeLight ? 'text-slate-900' : 'text-slate-50'
                            }`}
                          >
                            {v}
                          </p>
                        </motion.div>
                      ))}
                    </div>

                    {companyActs.length > 0 && (
                      <div className="grid gap-6 lg:grid-cols-2">
                        <motion.div
                          className="rounded-2xl border border-slate-200/90 bg-white dark:border-slate-700/85 dark:bg-slate-900/90 p-5 shadow-sm"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                        >
                          <h3
                            className={`text-base font-bold ${
                              themeLight ? 'text-slate-900' : 'text-slate-50'
                            }`}
                          >
                            Actividades por estado
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            Distribución de actividades activas por código de
                            estado operativo.
                          </p>
                          <div className="relative mt-4 h-[280px]">
                            {chartEstados.length === 0 ? (
                              <p className="text-sm text-slate-400">
                                Sin actividades activas para agrupar.
                              </p>
                            ) : (
                              <>
                                <ResponsiveContainer width="100%" height="100%">
                                  <PieChart>
                                    <Pie
                                      data={chartEstados}
                                      dataKey="value"
                                      nameKey="name"
                                      cx="50%"
                                      cy="50%"
                                      innerRadius={72}
                                      outerRadius={100}
                                      paddingAngle={2}
                                    >
                                      {chartEstados.map((_, i) => (
                                        <Cell
                                          key={String(i)}
                                          fill={COLORS[i % COLORS.length]}
                                        />
                                      ))}
                                    </Pie>
                                    <Tooltip
                                      formatter={(v) => [
                                        typeof v === 'number' ? v : Number(v ?? 0),
                                        'Cantidad',
                                      ]}
                                    />
                                    <Legend
                                      wrapperStyle={{ fontSize: 12 }}
                                      formatter={(value) =>
                                        String(value).replace(/_/g, ' ')
                                      }
                                    />
                                  </PieChart>
                                </ResponsiveContainer>
                                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                                  <div className="text-center">
                                    <p
                                      className={`font-mono text-3xl font-bold ${
                                        themeLight
                                          ? 'text-slate-900'
                                          : 'text-slate-50'
                                      }`}
                                    >
                                      {totalActividadesChart}
                                    </p>
                                    <p className="text-[0.65rem] font-semibold uppercase tracking-wide text-slate-500">
                                      activas
                                    </p>
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                        </motion.div>

                        {chartHorasProyecto.length > 0 && (
                          <motion.div
                            className="rounded-2xl border border-slate-200/90 bg-white dark:border-slate-700/85 dark:bg-slate-900/90 p-5 shadow-sm"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.06 }}
                          >
                            <h3
                              className={`text-base font-bold ${
                                themeLight ? 'text-slate-900' : 'text-slate-50'
                              }`}
                            >
                              Horas por proyecto
                            </h3>
                            <p className="mt-1 text-xs text-slate-500">
                              Estimadas vs registradas en actividades vinculadas.
                            </p>
                            <div className="mt-4 h-[280px]">
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                  data={chartHorasProyecto}
                                  margin={{ top: 8, right: 8, left: 4, bottom: 48 }}
                                >
                                  <CartesianGrid
                                    strokeDasharray="3 3"
                                    stroke="#e2e8f0"
                                  />
                                  <XAxis
                                    dataKey="nombre"
                                    tick={{ fontSize: 10, fill: '#64748b' }}
                                    interval={0}
                                    angle={-25}
                                    textAnchor="end"
                                    height={70}
                                  />
                                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                                  <Tooltip
                                    contentStyle={{
                                      borderRadius: 12,
                                      border: '1px solid #e2e8f0',
                                    }}
                                  />
                                  <Legend />
                                  <Bar
                                    dataKey="estimadas"
                                    fill="#94a3b8"
                                    name="Estimadas (h)"
                                    radius={[4, 4, 0, 0]}
                                  />
                                  <Bar
                                    dataKey="registradas"
                                    fill="#0d9488"
                                    name="Registradas (h)"
                                    radius={[4, 4, 0, 0]}
                                  />
                                </BarChart>
                              </ResponsiveContainer>
                            </div>
                          </motion.div>
                        )}
                      </div>
                    )}

                    {companyActs.length === 0 && projects.length > 0 && (
                      <p className="mb-4 text-sm text-slate-500">
                        Las gráficas de actividades aparecerán cuando existan
                        actividades visibles para este cliente.
                      </p>
                    )}

                    {projects.length > 0 && (
                      <div className="mt-8">
                        <h3
                          className={`text-lg font-bold ${
                            themeLight ? 'text-slate-900' : 'text-slate-50'
                          }`}
                        >
                          Detalle por proyecto
                        </h3>
                        <p className="mt-1 text-sm text-slate-500">
                          Fechas, presupuesto, avance temporal y ejecución de
                          horas.
                        </p>
                        <ul className="mt-4 space-y-4">
                          {projects.map((p) => {
                            const hp = projectHoursProgress(p.id, companyActs);
                            const baseCount =
                              (baseActivitiesByProject[p.id] ?? []).length;
                            const tp = timelineProgress(
                              p.fechaInicio,
                              p.fechaFinPlan,
                            );
                            const regProyecto = companyActs
                              .filter(
                                (a) =>
                                  a.activo &&
                                  a.idProyecto === p.id &&
                                  !isProjectGivenDeBaja(p.estado),
                              )
                              .reduce(
                                (sum, a) => sum + (a.horasRegistradas ?? 0),
                                0,
                              );
                            const salud = saludProyecto(p, hp, regProyecto);
                            return (
                              <motion.li
                                key={p.id}
                                layout
                                className="rounded-2xl border border-slate-200/90 bg-white dark:border-slate-700/85 dark:bg-slate-900/90 p-5 shadow-sm"
                                whileHover={{
                                  boxShadow:
                                    '0 16px 40px -20px rgba(15,23,42,0.15)',
                                }}
                              >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <ActProyectoBadge
                                        nombre={p.nombreProyecto}
                                        className="text-base font-bold"
                                      />
                                      <span
                                        className={`rounded-full border px-2 py-0.5 text-[0.65rem] font-bold ${
                                          themeLight
                                            ? 'border-slate-200 bg-slate-50 text-slate-600'
                                            : 'border-slate-600 bg-slate-800 text-slate-300'
                                        }`}
                                      >
                                        {estadoProyectoLabel(p.estado)}
                                      </span>
                                      <span
                                        className={`rounded-full px-2 py-0.5 text-[0.65rem] font-bold ${
                                          salud.tone === 'ok'
                                            ? 'bg-emerald-50 text-emerald-800'
                                            : salud.tone === 'warn'
                                              ? 'bg-amber-50 text-amber-900'
                                              : 'bg-slate-100 text-slate-600'
                                        }`}
                                      >
                                        {salud.label}
                                      </span>
                                    </div>
                                    <p
                                      className={`mt-2 text-sm ${
                                        themeLight
                                          ? 'text-slate-600'
                                          : 'text-slate-400'
                                      }`}
                                    >
                                      {p.fechaInicio} → {p.fechaFinPlan} ·{' '}
                                      {tipoFacturacionLabel(p.tipoFacturacion)} ·
                                      Total {fmtHoras(parsePct(p.horasPlaneadasBase))}
                                    </p>
                                    {verMontos && (
                                      <p className="mt-1 font-mono text-sm text-slate-800 dark:text-slate-200">
                                        <TableBudgetEditor
                                          amount={parsePct(p.presupuestoVenta)}
                                          currency={p.monedaPresupuesto ?? 'MXN'}
                                          canEdit={puedeEditarPresupuesto}
                                          isPatching={patchProject.isPending}
                                          onSave={(n) =>
                                            patchProject.mutate({
                                              projectId: p.id,
                                              presupuestoVenta: n,
                                            })
                                          }
                                          className="group inline-flex max-w-full shrink-0 items-center gap-1 rounded-md border border-transparent px-1 py-0.5 tabular-nums text-slate-800 transition hover:border-teal-500/40 hover:bg-teal-50 hover:text-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-500/60 disabled:opacity-45 dark:text-slate-100 dark:hover:border-cyan-500/40 dark:hover:bg-cyan-950/35 dark:hover:text-cyan-100 dark:focus-visible:outline-cyan-400/60"
                                        />
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                  <div>
                                    <p className="text-xs font-semibold uppercase text-slate-500">
                                      Progreso temporal
                                    </p>
                                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                                      <motion.div
                                        className="h-full rounded-full bg-indigo-500"
                                        initial={{ width: 0 }}
                                        animate={{ width: `${tp}%` }}
                                        transition={{ duration: 0.5, ease: EASE }}
                                      />
                                    </div>
                                    <p className="mt-1 text-xs text-slate-500">
                                      {tp}% del periodo transcurrido
                                    </p>
                                  </div>
                                  {hp ? (
                                    <div>
                                      <p className="text-xs font-semibold uppercase text-slate-500">
                                        Horas (reg / est.)
                                      </p>
                                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                                        <motion.div
                                          className="h-full rounded-full bg-teal-500"
                                          initial={{ width: 0 }}
                                          animate={{ width: `${hp.pct}%` }}
                                          transition={{
                                            duration: 0.5,
                                            ease: EASE,
                                          }}
                                        />
                                      </div>
                                      <p className="mt-1 font-mono text-xs text-slate-600">
                                        {hp.reg.toFixed(1)} h / {hp.est.toFixed(1)}{' '}
                                        h · {hp.pct}%
                                      </p>
                                    </div>
                                  ) : (
                                    <p className="mt-6 text-xs text-slate-400">
                                      {baseCount > 0
                                        ? `Sin ejecución aún. Ya hay ${baseCount} actividades base configuradas en el proyecto.`
                                        : 'Sin actividades vinculadas a este proyecto.'}
                                    </p>
                                  )}
                                </div>
                              </motion.li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </section>
            )}
          </motion.div>
        </AnimatePresence>
        <ProjectCollaborationPanel
          project={projects.find((p) => p.id === collabProjectId) ?? null}
          rol={rol}
          open={!!collabProjectId}
          onClose={() => setCollabProjectId(null)}
        />
      </div>
    </motion.div>
  );
}
