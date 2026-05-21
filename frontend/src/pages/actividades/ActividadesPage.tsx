import { AnimatePresence, motion } from 'motion/react';
import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ActivityCollaborationDrawer } from '../../components/collaboration/ActivityCollaborationDrawer';
import { OperationalHealthStrip } from '../../components/health/OperationalHealthStrip';
import {
  type ColorBadgeOption,
} from '../../components/CreatableColorBadge';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationsContext';
import { useTheme } from '../../context/ThemeContext';
import type { ActivityPrioridad } from './activityPrioridad';
import {
  apiFetch,
  type Actividad,
  type ActividadPersona,
  type ActivitiesSortField,
  type ActivityEstadoDef,
  type Company,
  type KnowledgeWarning,
  type Project,
  type ProjectListSummary,
  type ProjectBaseActivity,
  type PublicUser,
  type ProjectBaseActivityBoard,
} from '../../lib/api';
import { useActivitiesLive } from '../../hooks/useActivitiesLive';
import { crmCapabilities } from '../../lib/crmCapabilities';
import { buildCsv, downloadCsv } from '../../lib/exportCsv';
import {
  formatDecimalHoursAsHM,
  parseHoursInputToDecimal,
} from '../../lib/hoursFormat';
import { getActividadesPageCssVariables } from '../../config/actividadesTheme';
import { canSeeCosts, type UserRole } from '../../lib/roles';
import { ActividadesDashboard } from './ActividadesDashboard';
import {
  ActivitiesFilters,
  ActivitiesFlowView,
  ActivitiesKPIs,
  ActivityTable,
} from './activities-ui';
import {
  buildFlowProjectSections,
  expandActivitiesForFlowChart,
} from './activitiesFlowChartModel';
import {
  getBaseFilteredActivities,
  getFinalFilteredActivities,
  getUrgencyCounts,
  mergeDashboardKpis,
  type ActivityQueryLike,
} from './activitiesDashboardSelectors';
import { type ActividadGroup } from './ActividadesTableTree';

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

const PAGE_SIZE = 50;
/** Máx. filas de proyecto (agrupación) en la vista tabla. */
const PROJECT_TABLE_GROUPS_PAGE = 5;

/** Valida UUID v4 para el query `?empresa=` */
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function ActividadesPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const LIVE_REFRESH_MS = 30_000;
  const rol = user?.rol as UserRole | undefined;
  const qc = useQueryClient();
  const uid = user?.id;
  const qkActivities = ['activities', uid] as const;
  const [searchParams, setSearchParams] = useSearchParams();
  const { resolvedTheme } = useTheme();

  const { data: actsFull = [], isLoading: loadingFullList } = useQuery({
    queryKey: qkActivities,
    queryFn: () => apiFetch<Actividad[]>('/activities'),
    enabled: !!uid,
    staleTime: 60_000,
    refetchInterval: LIVE_REFRESH_MS,
    refetchIntervalInBackground: false,
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies', uid],
    queryFn: () => apiFetch<Company[]>('/companies'),
    enabled: !!uid,
    staleTime: 120_000,
    refetchInterval: LIVE_REFRESH_MS,
    refetchIntervalInBackground: false,
  });

  const [modal, setModal] = useState(false);
  /** Desde la tabla (fila de proyecto): formulario mínimo; empresa y proyecto fijos. */
  const [compactProjectCreate, setCompactProjectCreate] = useState(false);
  const [companyId, setCompanyId] = useState('');
  const [titulo, setTitulo] = useState('');
  const [durEst, setDurEst] = useState(8);
  const [inicio, setInicio] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  /** Fecha límite (deadline); se envía como revisionHasta en la API. */
  const [deadline, setDeadline] = useState('');
  const [idResponsable, setIdResponsable] = useState('');
  const [idSupervisorAsignador, setIdSupervisorAsignador] = useState('');
  const [costo, setCosto] = useState<number | ''>('');
  const [empresaOtras, setEmpresaOtras] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [empresaFilter, setEmpresaFilter] = useState('');
  const [estadoFilter, setEstadoFilter] = useState('');
  const [venceFilter, setVenceFilter] = useState<'' | 'pronto'>('');
  /** Filtros rápidos de urgencia (además de búsqueda / selects). */
  const [quickUrgency, setQuickUrgency] = useState<
    '' | 'atrasadas' | 'criticas'
  >('');
  /** Filtro de listado (barra superior). */
  const [proyectoFilter, setProyectoFilter] = useState('');
  const [proyectoSearch, setProyectoSearch] = useState('');
  const [actividadBaseFilter, setActividadBaseFilter] = useState('');
  /** Proyecto al crear actividad (modal). */
  const [idProyectoCrear, setIdProyectoCrear] = useState('');
  const [idActividadBaseProyectoCrear, setIdActividadBaseProyectoCrear] = useState('');
  const [agruparPorProyecto, setAgruparPorProyecto] = useState(false);
  const [timeModal, setTimeModal] = useState<string | null>(null);
  const [diaTrabajo, setDiaTrabajo] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [horasManualText, setHorasManualText] = useState('1:00');
  const setHorasManual = useCallback((decimalHours: number) => {
    setHorasManualText(formatDecimalHoursAsHM(decimalHours));
  }, []);
  const horasManualParsed = useMemo(
    () => parseHoursInputToDecimal(horasManualText),
    [horasManualText],
  );
  const [descripcionTrabajo, setDescripcionTrabajo] = useState('');
  const [timeValidationError, setTimeValidationError] = useState('');
  const [viewMode, setViewMode] = useState<'board' | 'table' | 'flow'>('board');
  const [sortBy, setSortBy] = useState<ActivitiesSortField>('vencimiento');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);
  /** Vista tabla: página de grupos «proyecto» (0-based), 5 filas de proyecto por página. */
  const [tableProjectGroupPage, setTableProjectGroupPage] = useState(0);
  const [liveTick, setLiveTick] = useState(0);
  const [treeExpanded, setTreeExpanded] = useState<Record<string, boolean>>(
    {},
  );
  const [actMenuId, setActMenuId] = useState<string | null>(null);
  const [collabActivity, setCollabActivity] = useState<Actividad | null>(null);
  const [lastKnowledgeWarnings, setLastKnowledgeWarnings] = useState<
    KnowledgeWarning[]
  >([]);
  const { setOperationalSource } = useNotifications();

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search), 500);
    return () => window.clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(0);
    setTableProjectGroupPage(0);
  }, [
    debouncedSearch,
    empresaFilter,
    estadoFilter,
    quickUrgency,
    venceFilter,
    proyectoFilter,
    actividadBaseFilter,
  ]);

  useEffect(() => {
    setActividadBaseFilter('');
  }, [proyectoFilter]);

  useEffect(() => {
    if (!timeModal) {
      setDescripcionTrabajo('');
      setTimeValidationError('');
    }
  }, [timeModal]);

  /** Sincroniza `?empresa=<uuid>` con el filtro de empresa (p. ej. enlace desde CRM). */
  useEffect(() => {
    if (!companies.length) return;
    const raw = searchParams.get('empresa')?.trim() ?? '';
    if (!raw) {
      setEmpresaFilter('');
      return;
    }
    if (!UUID_RE.test(raw)) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete('empresa');
          return next;
        },
        { replace: true },
      );
      return;
    }
    if (!companies.some((c) => c.id === raw)) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete('empresa');
          return next;
        },
        { replace: true },
      );
      setEmpresaFilter('');
      return;
    }
    setEmpresaFilter(raw);
  }, [searchParams, companies, setSearchParams]);

  const setEmpresaFilterAndUrl = useCallback(
    (value: string) => {
      setEmpresaFilter(value);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) {
            next.set('empresa', value);
          } else {
            next.delete('empresa');
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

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
    enabled: !!uid && rol === 'SUPERVISOR',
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

  const { data: projectsSummary = [] } = useQuery({
    queryKey: ['projects-summary', uid],
    queryFn: () => apiFetch<ProjectListSummary[]>('/projects/summary'),
    enabled: !!uid,
    staleTime: 120_000,
    refetchInterval: LIVE_REFRESH_MS,
    refetchIntervalInBackground: false,
  });

  const { data: baseActivitiesForFilter = [] } = useQuery({
    queryKey: ['projects-base-activities-filter', proyectoFilter, uid],
    queryFn: () =>
      apiFetch<ProjectBaseActivity[]>(
        `/projects/${encodeURIComponent(proyectoFilter)}/base-activities`,
      ),
    enabled: !!proyectoFilter && !!uid,
    staleTime: 60_000,
  });

  const canUseBaseActivities =
    rol === 'SUPERVISOR' || rol === 'DIRECCION' || rol === 'SUPERADMIN';

  const { data: baseBoardForCreate } = useQuery({
    queryKey: ['project-base-board', idProyectoCrear, uid],
    queryFn: () =>
      apiFetch<ProjectBaseActivityBoard>(
        `/projects/${encodeURIComponent(idProyectoCrear)}/base-activities/board`,
      ),
    enabled: !!idProyectoCrear && !!uid && canUseBaseActivities && modal,
    staleTime: 20_000,
  });

  const projectsForToolbar = useMemo(() => {
    let list: ProjectListSummary[] = projectsSummary;
    if (empresaFilter) {
      list = list.filter((p) => p.idEmpresa === empresaFilter);
    }
    return [...list].sort((a, b) =>
      (a.nombreProyecto ?? '').localeCompare(b.nombreProyecto ?? '', 'es', {
        sensitivity: 'base',
      }),
    );
  }, [projectsSummary, empresaFilter]);

  const projectOptionsFiltered = useMemo(() => {
    const q = proyectoSearch.trim().toLowerCase();
    const base = q
      ? projectsForToolbar.filter((p) =>
          (p.nombreProyecto ?? '').toLowerCase().includes(q),
        )
      : projectsForToolbar;
    if (
      proyectoFilter &&
      !base.some((p) => p.id === proyectoFilter)
    ) {
      const sel = projectsSummary.find((p) => p.id === proyectoFilter);
      if (sel) return [sel, ...base];
    }
    return base;
  }, [
    projectsForToolbar,
    proyectoSearch,
    proyectoFilter,
    projectsSummary,
  ]);

  useEffect(() => {
    if (!proyectoFilter || !empresaFilter) return;
    const p = projectsSummary.find((x) => x.id === proyectoFilter);
    if (p && p.idEmpresa !== empresaFilter) {
      setProyectoFilter('');
    }
  }, [empresaFilter, proyectoFilter, projectsSummary]);

  const { data: misSupervisores = [] } = useQuery({
    queryKey: ['team-mis-supervisores', uid],
    queryFn: () => apiFetch<ActividadPersona[]>('/team/mis-supervisores'),
    enabled: !!uid && rol === 'RESPONSABLE',
    staleTime: 60_000,
  });

  const responsableSelectOptions = useMemo(() => {
    if (!user?.id) {
      return [] as PublicUser[];
    }
    const responsables = publicUsers.filter((u) => u.rol === 'RESPONSABLE');
    if (rol === 'SUPERVISOR') {
      const selfRow: PublicUser = {
        id: user.id,
        emailLogin: '',
        nombre: 'Yo',
        apellido: '(ejecuto la actividad)',
        rol: user.rol as PublicUser['rol'],
        activo: true,
      };
      const ids = new Set(teamIds?.ids ?? []);
      const team = responsables.filter((u) => ids.has(u.id));
      return [selfRow, ...team];
    }
    if (rol === 'DIRECCION' || rol === 'SUPERADMIN') {
      const others = responsables.filter((u) => u.id !== user.id);
      return others;
    }
    return [];
  }, [user, publicUsers, rol, teamIds]);

  const queryPayload = useMemo(
    () => ({
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
      sort: sortBy,
      order: sortDir,
      q: debouncedSearch.trim() || undefined,
      idEmpresa: empresaFilter || undefined,
      estado: estadoFilter || undefined,
      idProyecto: proyectoFilter || undefined,
      idActividadBaseProyecto: actividadBaseFilter || undefined,
      urgencia:
        quickUrgency === 'atrasadas' || quickUrgency === 'criticas'
          ? quickUrgency
          : undefined,
      vence14: venceFilter === 'pronto' ? true : undefined,
    }),
    [
      page,
      sortBy,
      sortDir,
      debouncedSearch,
      empresaFilter,
      proyectoFilter,
      actividadBaseFilter,
      estadoFilter,
      quickUrgency,
      venceFilter,
    ],
  );

  const {
    items: liveItems,
    total: liveTotal,
    loading: liveLoading,
    syncing: liveSyncing,
    transport: liveTransport,
    error: liveError,
    refetch: refetchLive,
  } = useActivitiesLive(!!uid, queryPayload, liveTick);
  const liveRootItems = useMemo(
    () => liveItems.filter((a) => !a.idActividadPadre),
    [liveItems],
  );

  const baseFilteredActivities = useMemo(
    () =>
      getBaseFilteredActivities(actsFull, {
        q: debouncedSearch,
        idEmpresa: empresaFilter || undefined,
        idProyecto: proyectoFilter || undefined,
        idActividadBaseProyecto: actividadBaseFilter || undefined,
        estado: estadoFilter || undefined,
      }),
    [
      actsFull,
      debouncedSearch,
      empresaFilter,
      proyectoFilter,
      actividadBaseFilter,
      estadoFilter,
    ],
  );

  const urgencyCounts = useMemo(
    () => getUrgencyCounts(baseFilteredActivities),
    [baseFilteredActivities],
  );

  const activityFilterQuery: ActivityQueryLike = useMemo(
    () => ({
      q: debouncedSearch,
      idEmpresa: empresaFilter || undefined,
      idProyecto: proyectoFilter || undefined,
      idActividadBaseProyecto: actividadBaseFilter || undefined,
      estado: estadoFilter || undefined,
      urgencia:
        quickUrgency === 'atrasadas' || quickUrgency === 'criticas'
          ? quickUrgency
          : undefined,
      vence14: venceFilter === 'pronto',
    }),
    [
      debouncedSearch,
      empresaFilter,
      proyectoFilter,
      actividadBaseFilter,
      estadoFilter,
      quickUrgency,
      venceFilter,
    ],
  );

  const finalFilteredActivities = useMemo(
    () => getFinalFilteredActivities(actsFull, activityFilterQuery),
    [actsFull, activityFilterQuery],
  );

  const flowExpandedActivities = useMemo(
    () => expandActivitiesForFlowChart(finalFilteredActivities, actsFull),
    [finalFilteredActivities, actsFull],
  );
  const flowSections = useMemo(
    () => buildFlowProjectSections(flowExpandedActivities),
    [flowExpandedActivities],
  );

  const dashboardKpis = useMemo(
    () =>
      mergeDashboardKpis(null, liveItems, canSeeCosts(rol), {
        projectLookupActs: actsFull,
      }),
    [liveItems, rol, actsFull],
  );

  useEffect(() => {
    setOperationalSource(actsFull, {
      q: debouncedSearch,
      idEmpresa: empresaFilter || undefined,
      idProyecto: proyectoFilter || undefined,
      idActividadBaseProyecto: actividadBaseFilter || undefined,
      estado: estadoFilter || undefined,
      urgencia:
        quickUrgency === 'atrasadas' || quickUrgency === 'criticas'
          ? quickUrgency
          : undefined,
      vence14: venceFilter === 'pronto',
    });
  }, [
    actsFull,
    debouncedSearch,
    empresaFilter,
    proyectoFilter,
    actividadBaseFilter,
    estadoFilter,
    quickUrgency,
    venceFilter,
    setOperationalSource,
  ]);

  const exportOperationalCsv = useCallback(() => {
    const econ =
      crmCapabilities.export.executiveCsv(rol) && canSeeCosts(rol);
    const headers = econ
      ? [
          'titulo',
          'empresa',
          'estado',
          'proyecto',
          'horas_plan',
          'horas_reg',
          'vencimiento',
          'costo_estimado_actividad',
        ]
      : [
          'titulo',
          'empresa',
          'estado',
          'proyecto',
          'horas_plan',
          'horas_reg',
          'vencimiento',
        ];
    const rows = finalFilteredActivities.map((a) => {
      const base = [
        a.titulo ?? '',
        a.empresa?.razonSocial ?? '',
        a.estado,
        a.proyecto?.nombreProyecto ?? '',
        String(a.duracionEstimadaHoras ?? ''),
        String(a.horasRegistradas ?? ''),
        a.revisionHasta ?? a.revisionDesde ?? '',
      ];
      if (econ) base.push(a.costoEstimado ?? '');
      return base;
    });
    downloadCsv(
      `actividades-export-${Date.now()}.csv`,
      buildCsv(rows, headers),
    );
  }, [finalFilteredActivities, rol]);

  const grouped = useMemo(() => {
    const byProject = new Map<string, Actividad[]>();
    const orphans: Actividad[] = [];
    for (const a of liveItems.filter((x) => !x.idActividadPadre)) {
      if (a.proyecto?.id) {
        const arr = byProject.get(a.proyecto.id) ?? [];
        arr.push(a);
        byProject.set(a.proyecto.id, arr);
      } else {
        orphans.push(a);
      }
    }
    const out: ActividadGroup[] = [];
    for (const [, tasks] of byProject) {
      const first = tasks[0];
      if (!first.proyecto) continue;
      out.push({
        kind: 'project',
        projectId: first.proyecto.id,
        proyecto: first.proyecto,
        tasks: [...tasks].sort((a, b) =>
          (a.titulo ?? '').localeCompare(b.titulo ?? ''),
        ),
      });
    }
    for (const a of orphans) {
      out.push({ kind: 'orphan', task: a });
    }
    out.sort((a, b) => {
      const na =
        a.kind === 'project'
          ? (a.proyecto.nombreProyecto ?? '')
          : (a.task.titulo ?? '');
      const nb =
        b.kind === 'project'
          ? (b.proyecto.nombreProyecto ?? '')
          : (b.task.titulo ?? '');
      return na.localeCompare(nb);
    });
    return out;
  }, [liveItems]);

  const projectGroupCount = useMemo(
    () => grouped.filter((g) => g.kind === 'project').length,
    [grouped],
  );

  const projectGroupTablePages = Math.max(
    1,
    Math.ceil(projectGroupCount / PROJECT_TABLE_GROUPS_PAGE),
  );

  const groupedForTable = useMemo((): ActividadGroup[] => {
    const projectGroups = grouped.filter(
      (g): g is Extract<ActividadGroup, { kind: 'project' }> =>
        g.kind === 'project',
    );
    const orphanGroups = grouped.filter((g) => g.kind === 'orphan');
    const start = tableProjectGroupPage * PROJECT_TABLE_GROUPS_PAGE;
    const paged = projectGroups.slice(
      start,
      start + PROJECT_TABLE_GROUPS_PAGE,
    );
    if (tableProjectGroupPage === 0) {
      return [...paged, ...orphanGroups];
    }
    return paged;
  }, [grouped, tableProjectGroupPage]);

  function clearFilters() {
    setSearch('');
    setDebouncedSearch('');
    setEmpresaFilter('');
    setEstadoFilter('');
    setQuickUrgency('');
    setVenceFilter('');
    setProyectoFilter('');
    setActividadBaseFilter('');
    setProyectoSearch('');
    setPage(0);
    setTableProjectGroupPage(0);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('empresa');
        return next;
      },
      { replace: true },
    );
  }

  function bumpLive() {
    setLiveTick((x) => x + 1);
  }

  function rememberKnowledgeWarnings(updated: Actividad) {
    if (updated.knowledgeWarnings?.length) {
      setLastKnowledgeWarnings(updated.knowledgeWarnings);
    }
  }

  const closeCreateActivityModal = useCallback(() => {
    setModal(false);
    setCompactProjectCreate(false);
  }, []);

  const create = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = {
        idEmpresa: companyId,
        titulo,
        duracionEstimadaHoras: durEst,
        inicioPlaneado: inicio,
        revisionHasta: deadline || undefined,
      };
      if (idProyectoCrear) {
        body.idProyecto = idProyectoCrear;
      }
      if (idActividadBaseProyectoCrear) {
        body.idActividadBaseProyecto = idActividadBaseProyectoCrear;
      }
      if (rol === 'SUPERVISOR' || rol === 'DIRECCION' || rol === 'SUPERADMIN') {
        body.idResponsable = idResponsable;
      }
      if (rol === 'RESPONSABLE' && idSupervisorAsignador) {
        body.idSupervisorAsignador = idSupervisorAsignador;
      }
      if (
        (rol === 'DIRECCION' || rol === 'SUPERADMIN') &&
        !idProyectoCrear &&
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
    onSuccess: (updated) => {
      rememberKnowledgeWarnings(updated);
      void qc.invalidateQueries({ queryKey: qkActivities });
      bumpLive();
      closeCreateActivityModal();
      setTitulo('');
      setIdSupervisorAsignador('');
      setIdProyectoCrear('');
      setIdActividadBaseProyectoCrear('');
      setDeadline('');
    },
  });

  const baja = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/activities/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qkActivities });
      bumpLive();
    },
  });

  const hardDelete = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/activities/${id}?hard=1`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qkActivities });
      bumpLive();
    },
  });

  const startT = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/activities/${id}/timer/start`, { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qkActivities });
      bumpLive();
    },
  });

  const stopT = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/activities/${id}/timer/stop`, { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qkActivities });
      bumpLive();
    },
  });

  const addManualTime = useMutation({
    mutationFn: (horasDecimal: number) =>
      apiFetch(`/activities/${timeModal}/tiempo-manual`, {
        method: 'POST',
        body: JSON.stringify({
          fecha: diaTrabajo,
          horas: horasDecimal,
          descripcionTrabajo: descripcionTrabajo.trim(),
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qkActivities });
      bumpLive();
      setTimeModal(null);
      setDescripcionTrabajo('');
      setHorasManualText('1:00');
      setTimeValidationError('');
    },
    onError: (err: Error) => {
      setTimeValidationError(
        err.message || 'No se pudo guardar el registro de horas',
      );
    },
  });

  const patchEstado = useMutation({
    mutationFn: ({ id, estado }: { id: string; estado: string }) =>
      apiFetch(`/activities/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ estado }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qkActivities });
      bumpLive();
    },
    onError: (err: Error) => {
      window.alert(
        err.message ||
          'No se pudo cambiar el estado. Si eres responsable, el cambio puede requerir aprobación del supervisor.',
      );
    },
  });

  const patchEquipo = useMutation({
    mutationFn: ({
      id,
      idResponsable,
      idSupervisorAsignador,
      responsablesIds,
      supervisoresIds,
    }: {
      id: string;
      idResponsable?: string;
      idSupervisorAsignador?: string | null;
      responsablesIds?: string[];
      supervisoresIds?: string[];
    }) => {
      const body: Record<string, unknown> = {};
      if (idResponsable !== undefined) body.idResponsable = idResponsable;
      if (idSupervisorAsignador !== undefined) {
        body.idSupervisorAsignador = idSupervisorAsignador;
      }
      if (responsablesIds !== undefined) body.responsablesIds = responsablesIds;
      if (supervisoresIds !== undefined) body.supervisoresIds = supervisoresIds;
      return apiFetch<Actividad>(`/activities/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
    },
    onSuccess: (updated) => {
      rememberKnowledgeWarnings(updated);
      qc.setQueryData<Actividad[]>(qkActivities, (old) =>
        old?.map((x) => (x.id === updated.id ? updated : x)) ?? [],
      );
      bumpLive();
    },
    onError: (err: Error) => {
      window.alert(err.message || 'No se pudo actualizar el equipo');
    },
  });

  const patchActivityFields = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: Record<string, unknown>;
    }) =>
      apiFetch<Actividad>(`/activities/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    onSuccess: (updated) => {
      rememberKnowledgeWarnings(updated);
      qc.setQueryData<Actividad[]>(qkActivities, (old) =>
        old?.map((x) => (x.id === updated.id ? updated : x)) ?? [],
      );
      bumpLive();
    },
    onError: (err: Error) => {
      window.alert(err.message || 'No se pudo guardar el cambio');
    },
  });

  const patchProjectBudget = useMutation({
    mutationFn: ({
      id,
      presupuestoVenta,
      horasPlaneadasBase,
      fechaInicio,
      fechaFinPlan,
    }: {
      id: string;
      presupuestoVenta?: number;
      horasPlaneadasBase?: number;
      /** ISO YYYY-MM-DD */
      fechaInicio?: string;
      fechaFinPlan?: string;
    }) => {
      const body: Record<string, string | number> = {};
      if (presupuestoVenta !== undefined) {
        body.presupuestoVenta = presupuestoVenta;
      }
      if (horasPlaneadasBase !== undefined) {
        body.horasPlaneadasBase = horasPlaneadasBase;
      }
      if (fechaInicio !== undefined) {
        body.fechaInicio = fechaInicio;
      }
      if (fechaFinPlan !== undefined) {
        body.fechaFinPlan = fechaFinPlan;
      }
      return apiFetch(`/projects/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['projects-summary', uid] });
      void qc.invalidateQueries({ queryKey: ['projects'] });
      void qc.invalidateQueries({ queryKey: qkActivities });
      bumpLive();
    },
    onError: (err: Error) => {
      window.alert(
        err.message || 'No se pudo actualizar el proyecto (presupuesto u horas)',
      );
    },
  });

  const createSubactivityFromBase = useMutation({
    mutationFn: ({
      projectId,
      baseActivityId,
      parentActivityId,
      titulo,
      idResponsable,
      prioridad,
    }: {
      projectId: string;
      baseActivityId: string;
      parentActivityId: string;
      titulo: string;
      idResponsable: string;
      prioridad?: ActivityPrioridad;
    }) =>
      apiFetch<{ knowledgeWarnings?: KnowledgeWarning[] }>(
        `/projects/${encodeURIComponent(projectId)}/base-activities/${encodeURIComponent(baseActivityId)}/subactivities`,
        {
          method: 'POST',
          body: JSON.stringify({
            titulo,
            idResponsable,
            idActividadPadre: parentActivityId,
            prioridad,
          }),
        },
      ),
    onSuccess: (created) => {
      if (created.knowledgeWarnings?.length) {
        setLastKnowledgeWarnings(created.knowledgeWarnings);
      }
      void qc.invalidateQueries({ queryKey: qkActivities });
      bumpLive();
    },
  });

  const createSubactivityFallback = useMutation({
    mutationFn: ({
      parentActivityId,
      idEmpresa,
      idProyecto,
      titulo,
      idResponsable,
      prioridad,
      inicioPlaneado,
      revisionDesde,
      revisionHasta,
    }: {
      parentActivityId: string;
      idEmpresa: string;
      idProyecto: string;
      titulo: string;
      idResponsable: string;
      prioridad?: ActivityPrioridad;
      inicioPlaneado?: string;
      revisionDesde?: string | null;
      revisionHasta?: string | null;
    }) =>
      apiFetch('/activities', {
        method: 'POST',
        body: JSON.stringify({
          idEmpresa,
          idProyecto,
          idActividadPadre: parentActivityId,
          titulo,
          idResponsable,
          prioridad,
          duracionEstimadaHoras: 0,
          horasCapacitadasEmpresa: 0,
          horasCapacitadasActividad: 0,
          inicioPlaneado: inicioPlaneado || new Date().toISOString().slice(0, 10),
          revisionDesde: revisionDesde ?? null,
          revisionHasta: revisionHasta ?? null,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qkActivities });
      bumpLive();
    },
  });

  const qkEstadosCatalogo = ['activities', 'estados-catalogo'] as const;
  const { data: estadoCatalogRaw = [] } = useQuery({
    queryKey: qkEstadosCatalogo,
    queryFn: () => apiFetch<ActivityEstadoDef[]>('/activities/estados-catalogo'),
    enabled: !!uid,
    staleTime: 60_000,
  });

  const estadoCatalogOptions = useMemo((): ColorBadgeOption[] => {
    return estadoCatalogRaw.map((r) => ({
      value: r.codigo,
      label: r.label,
      bgColor: r.bgColor ?? undefined,
      textColor: r.textColor ?? undefined,
      dotColor: r.dotColor ?? undefined,
      esSistema: r.esSistema,
    }));
  }, [estadoCatalogRaw]);

  const createEstadoCatalogo = useMutation({
    mutationFn: (opt: ColorBadgeOption) =>
      apiFetch<ActivityEstadoDef>('/activities/estados-catalogo', {
        method: 'POST',
        body: JSON.stringify({
          codigo: opt.value,
          label: opt.label,
          bgColor: opt.bgColor,
          textColor: opt.textColor,
          dotColor: opt.dotColor,
        }),
      }),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: qkEstadosCatalogo }),
  });

  const updateEstadoCatalogo = useMutation({
    mutationFn: (opt: ColorBadgeOption) =>
      apiFetch<ActivityEstadoDef>(
        `/activities/estados-catalogo/${encodeURIComponent(opt.value)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            label: opt.label,
            bgColor: opt.bgColor,
            textColor: opt.textColor,
            dotColor: opt.dotColor,
          }),
        },
      ),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: qkEstadosCatalogo }),
  });

  const deleteEstadoCatalogo = useMutation({
    mutationFn: (codigo: string) =>
      apiFetch<void>(
        `/activities/estados-catalogo/${encodeURIComponent(codigo)}`,
        { method: 'DELETE' },
      ),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: qkEstadosCatalogo }),
  });

  const openCreateActivityModal = (defaults?: {
    idEmpresa?: string;
    idProyecto?: string | null;
    idActividadBaseProyecto?: string | null;
    idResponsable?: string | null;
  }) => {
    setModal(true);
    setTitulo('');
    setIdSupervisorAsignador('');
    setDeadline('');
    if (typeof defaults?.idResponsable === 'string' && defaults.idResponsable) {
      setIdResponsable(defaults.idResponsable);
    } else {
      setIdResponsable('');
    }
    const companyFromRow = defaults?.idEmpresa ?? '';
    let cid = companyFromRow || empresaFilter;
    const pid = defaults?.idProyecto ?? proyectoFilter;
    if (!cid && pid) {
      const proj = projectsSummary.find((p) => p.id === pid);
      if (proj) cid = proj.idEmpresa;
    }
    setCompanyId(cid || '');
    setIdProyectoCrear(
      cid && pid && projectsSummary.some((p) => p.id === pid && p.idEmpresa === cid)
        ? pid
        : '',
    );
    const baseId = defaults?.idActividadBaseProyecto ?? null;
    setIdActividadBaseProyectoCrear(baseId && pid ? baseId : '');
    setCompactProjectCreate(
      Boolean(
        typeof defaults?.idEmpresa === 'string' &&
          defaults.idEmpresa.length > 0 &&
          typeof defaults.idProyecto === 'string' &&
          defaults.idProyecto.length > 0,
      ),
    );
  };

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!companyId) {
      return;
    }
    if (
      (rol === 'SUPERVISOR' || rol === 'DIRECCION' || rol === 'SUPERADMIN') &&
      !idResponsable
    ) {
      if (compactProjectCreate) {
        window.alert(
          'Falta asignar responsable. Elige una actividad base que tenga responsable, o abre el formulario completo.',
        );
      }
      return;
    }
    create.mutate();
  }

  const hasFiltersActive =
    !!debouncedSearch.trim() ||
    !!empresaFilter ||
    !!estadoFilter ||
    !!proyectoFilter ||
    !!actividadBaseFilter ||
    !!quickUrgency ||
    venceFilter === 'pronto';

  const actividadesLight = resolvedTheme === 'light';
  const actividadesThemeMode = actividadesLight ? 'light' : 'dark';

  return (
    <motion.div
      className={`page act-page--dashboard${actividadesLight ? ' act-page--dashboard-light' : ''}`}
      data-act-theme={actividadesThemeMode}
      style={getActividadesPageCssVariables(actividadesThemeMode)}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
    >
      <header className="act-dashboard-header">
        <div>
          <p className="act-dash-kicker text-[11px] font-semibold uppercase tracking-[0.2em]">
            Panel operativo
          </p>
          <h1 className="act-dash-title mt-1 text-3xl font-semibold tracking-tight">
            Actividades
          </h1>
          <p className="act-dash-sub mt-1 text-sm">
            Seguimiento de auditoría y ejecución por estado, equipo y riesgo.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
        <motion.button
          whileHover={{ y: -1.5 }}
          whileTap={{ scale: 0.985 }}
          type="button"
          className="act-dash-primary-cta inline-flex h-11 items-center justify-center rounded-xl border px-4 text-sm font-semibold transition"
          onClick={() => openCreateActivityModal()}
        >
          + Registrar actividad
        </motion.button>
        </div>
      </header>

      <ActivitiesFilters
        surfaceLight={actividadesLight}
        search={search}
        onSearchChange={setSearch}
        empresaFilter={empresaFilter}
        onEmpresaFilterChange={setEmpresaFilterAndUrl}
        companies={companies}
        estadoFilter={estadoFilter}
        onEstadoFilterChange={setEstadoFilter}
        estadoOptions={estadosBase}
        proyectoSearch={proyectoSearch}
        onProyectoSearchChange={setProyectoSearch}
        proyectoFilter={proyectoFilter}
        onProyectoFilterChange={setProyectoFilter}
        projectOptions={projectOptionsFiltered}
        actividadBaseFilter={actividadBaseFilter}
        onActividadBaseFilterChange={setActividadBaseFilter}
        actividadBaseOptions={baseActivitiesForFilter}
        quickUrgency={quickUrgency}
        onQuickUrgencyChange={setQuickUrgency}
        urgencyCounts={urgencyCounts}
        venceFilter={venceFilter}
        onVenceFilterChange={setVenceFilter}
        sortBy={sortBy}
        onSortByChange={setSortBy}
        sortDir={sortDir}
        onSortDirChange={setSortDir}
        agruparPorProyecto={agruparPorProyecto}
        onAgruparPorProyectoToggle={() => setAgruparPorProyecto((v) => !v)}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onClearFilters={clearFilters}
        clearDisabled={!hasFiltersActive}
      />

      <div
        className={
          actividadesLight
            ? 'mb-4 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-sm'
            : 'mb-4 rounded-2xl border border-slate-800/70 bg-slate-950/35 px-4 py-3 shadow-[0_10px_30px_rgba(2,6,23,0.35)] ring-1 ring-slate-800/45'
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={
              actividadesLight
                ? 'text-[12px] font-medium text-slate-700'
                : 'text-[12px] font-medium text-slate-300'
            }
          >
            {viewMode === 'flow' ? (
              <>
                Diagrama: <strong>{flowSections.length}</strong>{' '}
                {flowSections.length === 1 ? 'bloque' : 'bloques'} (por
                proyecto) · <strong>{flowExpandedActivities.length}</strong> nodos
                — filtro actual, árbol completo
              </>
            ) : (
              <>
                Mostrando{' '}
                <strong>{liveRootItems.length}</strong> de{' '}
                <strong>{liveTotal}</strong> actividades
                {liveTotal > PAGE_SIZE
                  ? ` · Lote de ${PAGE_SIZE} · Página ${page + 1} de ${Math.max(1, Math.ceil(liveTotal / PAGE_SIZE))}`
                  : ''}
              </>
            )}
          </span>
          {liveError ? (
            <span
              className={
                actividadesLight ? 'text-[12px] text-rose-700' : 'text-[12px] text-rose-300'
              }
            >
              {liveError}{' '}
              <button
                type="button"
                className={
                  actividadesLight
                    ? 'rounded-md border border-rose-300 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800'
                    : 'rounded-md border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-100'
                }
                onClick={() => refetchLive()}
              >
                Reintentar
              </button>
            </span>
          ) : (
            <span
              className={
                actividadesLight ? 'text-[11px] text-slate-500' : 'text-[11px] text-slate-400'
              }
            >
              {liveSyncing
                ? 'Sincronizando con el servidor…'
                : liveTransport === 'ws'
                  ? 'Actualizado en tiempo real · WebSocket'
                  : 'Sincronizado por API · Resultados actualizados'}
            </span>
          )}
        </div>
      </div>

      {lastKnowledgeWarnings.length > 0 && (
        <div
          className={
            actividadesLight
              ? 'mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 shadow-sm'
              : 'mb-4 rounded-2xl border border-amber-900/60 bg-amber-950/25 px-4 py-3 text-sm text-amber-100'
          }
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold">Advertencia de conocimiento</p>
              {lastKnowledgeWarnings.map((warning) => (
                <p key={`${warning.type}-${warning.idUsuario ?? ''}`} className="mt-1">
                  {warning.message}
                </p>
              ))}
            </div>
            <button
              type="button"
              className={
                actividadesLight
                  ? 'rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs font-semibold text-amber-900'
                  : 'rounded-lg border border-amber-700 bg-slate-950/30 px-2 py-1 text-xs font-semibold text-amber-100'
              }
              onClick={() => setLastKnowledgeWarnings([])}
            >
              Ocultar
            </button>
          </div>
        </div>
      )}

      {!loadingFullList && (
        <div className="mb-4 grid gap-3 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <OperationalHealthStrip
            activities={finalFilteredActivities}
            canEcon={canSeeCosts(rol)}
          />
          {crmCapabilities.export.operationalCsv(rol) && (
            <div
                className={
                  actividadesLight
                    ? 'rounded-2xl border border-slate-200/90 bg-white p-3 shadow-sm'
                    : 'rounded-2xl border border-slate-800/70 bg-slate-950/40 p-3 shadow-[0_10px_30px_rgba(2,6,23,0.35)] ring-1 ring-slate-800/45'
                }
            >
              <button
                type="button"
                className={
                  actividadesLight
                    ? 'h-10 w-full rounded-xl border border-slate-200/90 bg-white px-3 text-sm font-medium text-slate-800 shadow-sm transition hover:bg-slate-50'
                    : 'h-10 w-full rounded-xl border border-slate-300/70 bg-slate-100 px-3 text-sm font-medium text-slate-900 transition hover:bg-white dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                }
                onClick={exportOperationalCsv}
              >
                Exportar CSV (filtro actual)
              </button>
              <p
                className={
                  actividadesLight
                    ? 'mt-2 text-[12px] text-slate-500'
                    : 'mt-2 text-[12px] text-slate-400'
                }
              >
                El archivo refleja el mismo subconjunto que los KPIs y widgets.
                PDF ejecutivo: siguiente fase con backend de informes.
              </p>
            </div>
          )}
        </div>
      )}

      {!loadingFullList && (
        <ActivitiesKPIs
          surfaceLight={actividadesLight}
          kpis={dashboardKpis}
          rol={rol}
          liveTransport={liveTransport}
        />
      )}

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
                if (!descripcionTrabajo.trim()) {
                  setTimeValidationError(
                    'La descripción del trabajo realizado es obligatoria.',
                  );
                  return;
                }
                const parsed = parseHoursInputToDecimal(horasManualText);
                if (parsed === null) {
                  setTimeValidationError(
                    'Indica las horas en formato H:MM (ej. 1:30).',
                  );
                  return;
                }
                if (parsed <= 0) {
                  setTimeValidationError('Las horas deben ser mayores que 0.');
                  return;
                }
                if (parsed > 24) {
                  setTimeValidationError(
                    'Las horas no pueden superar 24 por registro.',
                  );
                  return;
                }
                setTimeValidationError('');
                addManualTime.mutate(parsed);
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
                Horas (H:MM)
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="1:30"
                  value={horasManualText}
                  onChange={(e) => setHorasManualText(e.target.value)}
                  required
                />
                <span className="muted small">
                  Formato horas:minutos (ej. 0:15, 2:00).
                </span>
              </label>
              <label>
                Trabajo realizado
                <textarea
                  value={descripcionTrabajo}
                  onChange={(e) => setDescripcionTrabajo(e.target.value)}
                  placeholder="Ej. Revisé movimientos, pólizas y comprobantes..."
                  rows={4}
                  required
                />
              </label>
              {timeValidationError ? (
                <p className="muted small" style={{ color: '#b91c1c' }}>
                  {timeValidationError}
                </p>
              ) : null}
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    setTimeModal(null);
                    setTimeValidationError('');
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={
                    addManualTime.isPending ||
                    !descripcionTrabajo.trim() ||
                    horasManualParsed === null ||
                    horasManualParsed <= 0 ||
                    horasManualParsed > 24
                  }
                >
                  Guardar
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      <AnimatePresence>
        {modal && (
          <motion.div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="actividad-modal-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closeCreateActivityModal}
          >
            <motion.div
              className={`modal modal-actividad-nueva${
                compactProjectCreate ? ' max-w-md' : ''
              }`}
              initial={{ opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{
                type: 'spring',
                stiffness: 420,
                damping: 24,
                mass: 0.85,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <h2 id="actividad-modal-title">Nueva actividad</h2>
              {compactProjectCreate ? (
                <p
                  className="muted small"
                  style={{ marginTop: '0.35rem', marginBottom: 0 }}
                >
                  {companies.find((c) => c.id === companyId)?.razonSocial ??
                    '—'}
                  {' · '}
                  {projectsSummary.find((p) => p.id === idProyectoCrear)
                    ?.nombreProyecto ?? '—'}
                </p>
              ) : null}
              <form onSubmit={onSubmit}>
                {compactProjectCreate ? (
                  <>
                    <label className="act-modal-full">
                      Título de la actividad
                      <input
                        value={titulo}
                        onChange={(e) => setTitulo(e.target.value)}
                        required
                        placeholder="Ej. Análisis de pruebas de recorrido"
                      />
                    </label>
                    {canUseBaseActivities && idProyectoCrear ? (
                      <label className="act-modal-full">
                        Actividad base aprobada
                        <span className="muted small" style={{ display: 'block' }}>
                          Opcional: al elegir, sugiere título y asigna responsable.
                        </span>
                        <select
                          value={idActividadBaseProyectoCrear}
                          onChange={(e) => {
                            const selectedId = e.target.value;
                            setIdActividadBaseProyectoCrear(selectedId);
                            if (!selectedId) return;
                            const selected = baseBoardForCreate?.items.find(
                              (x) => x.id === selectedId,
                            );
                            if (!selected) return;
                            if (!titulo.trim()) {
                              setTitulo(`${selected.nombre} - Ejecución`);
                            }
                            if (
                              (rol === 'SUPERVISOR' ||
                                rol === 'DIRECCION' ||
                                rol === 'SUPERADMIN') &&
                              selected.idResponsable
                            ) {
                              setIdResponsable(selected.idResponsable);
                            }
                          }}
                        >
                          <option value="">
                            Sin vinculación (o elige para sugerir datos)
                          </option>
                          {(baseBoardForCreate?.items ?? []).map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.nombre} · {item.subactivities.length}{' '}
                              subactividades
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="btn-link"
                          onClick={() =>
                            navigate(
                              `/proyectos/actividades-base?projectId=${encodeURIComponent(idProyectoCrear)}`,
                            )
                          }
                        >
                          Abrir tablero de actividades base
                        </button>
                      </label>
                    ) : null}
                    {rol === 'RESPONSABLE' && (
                      <label className="act-modal-full">
                        Supervisor que revisará (opcional)
                        <select
                          value={idSupervisorAsignador}
                          onChange={(e) =>
                            setIdSupervisorAsignador(e.target.value)
                          }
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
                    <details
                      className="act-modal-full"
                      style={{ marginTop: '0.35rem' }}
                    >
                      <summary
                        className="muted small"
                        style={{ cursor: 'pointer', userSelect: 'none' }}
                      >
                        Fechas, duración y demás
                      </summary>
                      <div
                        className="act-modal-grid"
                        style={{ marginTop: '0.6rem' }}
                      >
                        <label>
                          Inicio planeado
                          <input
                            type="date"
                            value={inicio}
                            onChange={(e) => setInicio(e.target.value)}
                          />
                        </label>
                        <label>
                          Fecha límite (deadline)
                          <input
                            type="date"
                            value={deadline}
                            onChange={(e) => setDeadline(e.target.value)}
                          />
                        </label>
                      </div>
                      {(rol === 'DIRECCION' || rol === 'SUPERADMIN') ? (
                        <div
                          className="act-modal-grid"
                          style={{ marginTop: '0.5rem' }}
                        >
                          <label>
                            Duración estimada (h)
                            <input
                              type="number"
                              min={0}
                              step={0.25}
                              value={durEst}
                              onChange={(e) =>
                                setDurEst(Number(e.target.value))
                              }
                            />
                          </label>
                          {!idProyectoCrear ? (
                            <label>
                              Importe propio de la actividad (opcional)
                              <input
                                type="number"
                                min={0}
                                step={0.01}
                                value={costo}
                                onChange={(e) =>
                                  setCosto(
                                    e.target.value === ''
                                      ? ''
                                      : Number(e.target.value),
                                  )
                                }
                              />
                            </label>
                          ) : (
                            <p
                              className="muted small"
                              style={{ alignSelf: 'end' }}
                            >
                              Proyecto vinculado: añade importe aquí solo si
                              aplica partida explícita.
                            </p>
                          )}
                        </div>
                      ) : (
                        <label
                          className="act-modal-full"
                          style={{ marginTop: '0.5rem' }}
                        >
                          Duración estimada (h)
                          <input
                            type="number"
                            min={0}
                            step={0.25}
                            value={durEst}
                            onChange={(e) =>
                              setDurEst(Number(e.target.value))
                            }
                          />
                        </label>
                      )}
                    </details>
                    <p className="muted small" style={{ marginTop: '0.65rem' }}>
                      <button
                        type="button"
                        className="btn-link"
                        onClick={() => setCompactProjectCreate(false)}
                      >
                        Abrir formulario completo
                      </button>
                    </p>
                  </>
                ) : (
                  <>
                <div className="act-modal-grid">
                  <div className="act-modal-col">
                    <label>
                      Empresa
                      <select
                        value={companyId}
                        onChange={(e) => {
                          const v = e.target.value;
                          setCompanyId(v);
                          setIdProyectoCrear((prev) => {
                            if (!v || !prev) return '';
                            const p = projectsSummary.find(
                              (x) => x.id === prev,
                            );
                            return p?.idEmpresa === v ? prev : '';
                          });
                        }}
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
                      Proyecto (opcional)
                      <select
                        value={idProyectoCrear}
                        onChange={(e) => {
                          setIdProyectoCrear(e.target.value);
                          setIdActividadBaseProyectoCrear('');
                        }}
                        disabled={!companyId}
                      >
                        <option value="">Sin proyecto</option>
                        {projectsForCompany.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombreProyecto}
                          </option>
                        ))}
                      </select>
                    </label>
                    {canUseBaseActivities && idProyectoCrear && (
                      <label>
                        Actividad base aprobada
                        <select
                          value={idActividadBaseProyectoCrear}
                          onChange={(e) => {
                            const selectedId = e.target.value;
                            setIdActividadBaseProyectoCrear(selectedId);
                            if (!selectedId) return;
                            const selected = baseBoardForCreate?.items.find(
                              (x) => x.id === selectedId,
                            );
                            if (!selected) return;
                            if (!titulo.trim()) {
                              setTitulo(`${selected.nombre} - Ejecución`);
                            }
                            if (
                              (rol === 'SUPERVISOR' ||
                                rol === 'DIRECCION' ||
                                rol === 'SUPERADMIN') &&
                              selected.idResponsable
                            ) {
                              setIdResponsable(selected.idResponsable);
                            }
                          }}
                        >
                          <option value="">Sin actividad base</option>
                          {(baseBoardForCreate?.items ?? []).map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.nombre} · {item.subactivities.length} subactividades
                            </option>
                          ))}
                        </select>
                        <p className="muted small">
                          Usa actividades base aprobadas para mantener consistencia por proyecto.
                        </p>
                        <button
                          type="button"
                          className="btn-link"
                          onClick={() =>
                            navigate(
                              `/proyectos/actividades-base?projectId=${encodeURIComponent(idProyectoCrear)}`,
                            )
                          }
                        >
                          Abrir tablero de actividades base
                        </button>
                      </label>
                    )}
                  </div>
                  <div className="act-modal-col">
                    {(rol === 'SUPERVISOR' ||
                      rol === 'DIRECCION' ||
                      rol === 'SUPERADMIN') && (
                      <label>
                        Responsable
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
                    <label>
                      Título de la actividad
                      <input
                        value={titulo}
                        onChange={(e) => setTitulo(e.target.value)}
                        required
                        placeholder="Ej. Recabar facturas"
                      />
                    </label>
                  </div>
                </div>
                {rol === 'RESPONSABLE' && (
                  <label className="act-modal-full">
                    Supervisor que revisará (opcional)
                    <select
                      value={idSupervisorAsignador}
                      onChange={(e) =>
                        setIdSupervisorAsignador(e.target.value)
                      }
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
                <div className="act-modal-grid">
                  <label>
                    Inicio planeado
                    <input
                      type="date"
                      value={inicio}
                      onChange={(e) => setInicio(e.target.value)}
                    />
                  </label>
                  <label>
                    Fecha límite (deadline)
                    <input
                      type="date"
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                    />
                  </label>
                </div>
                {(rol === 'DIRECCION' || rol === 'SUPERADMIN') ? (
                  <div className="act-modal-grid">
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
                    {!idProyectoCrear ? (
                      <label>
                        Importe propio de la actividad (opcional)
                        <input
                          type="number"
                          min={0}
                          step={0.01}
                          value={costo}
                          onChange={(e) =>
                            setCosto(
                              e.target.value === ''
                                ? ''
                                : Number(e.target.value),
                            )
                          }
                        />
                      </label>
                    ) : (
                      <p className="muted small" style={{ alignSelf: 'end' }}>
                        Proyecto vinculado: el presupuesto del proyecto no se
                        copia a la actividad. Añade importe aquí solo si aplica
                        una partida explícita.
                      </p>
                    )}
                  </div>
                ) : (
                  <label className="act-modal-full">
                    Duración estimada (h)
                    <input
                      type="number"
                      min={0}
                      step={0.25}
                      value={durEst}
                      onChange={(e) => setDurEst(Number(e.target.value))}
                    />
                  </label>
                )}
                </>
                )}
                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={closeCreateActivityModal}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={create.isPending}
                  >
                    Guardar
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {loadingFullList || (liveLoading && liveItems.length === 0) ? (
        <motion.p
          className="act-dash-loading"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          Cargando actividades…
        </motion.p>
      ) : (
        <AnimatePresence mode="wait">
          {viewMode === 'board' ? (
        <motion.div
          key="board"
          layout
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22 }}
        >
          <ActividadesDashboard
            aggregatedActivities={finalFilteredActivities}
            activities={liveItems}
            totalListado={liveTotal}
            rol={rol}
            userId={uid}
            actMenuId={actMenuId}
            setActMenuId={setActMenuId}
            opcionesEstado={opcionesEstado}
            estadoCatalog={estadoCatalogOptions}
            onEstadoCatalogCreate={(opt: ColorBadgeOption) =>
              createEstadoCatalogo.mutateAsync(opt).then(() => {})
            }
            onEstadoCatalogUpdate={(opt: ColorBadgeOption) =>
              updateEstadoCatalogo.mutateAsync(opt).then(() => {})
            }
            onEstadoCatalogDelete={(codigo: string) =>
              deleteEstadoCatalogo.mutateAsync(codigo).then(() => {})
            }
            patchEstado={patchEstado}
            patchEquipo={{
              mutate: patchEquipo.mutate,
              isPending: patchEquipo.isPending,
            }}
            patchActivityFields={{
              mutate: patchActivityFields.mutate,
              isPending: patchActivityFields.isPending,
            }}
            responsableEquipoOptions={responsableSelectOptions}
            misSupervisoresEquipo={misSupervisores}
            startT={startT}
            stopT={stopT}
            setTimeModal={setTimeModal}
            setDiaTrabajo={setDiaTrabajo}
            setHorasManual={setHorasManual}
            baja={baja}
            hardDelete={hardDelete}
            agruparPorProyecto={agruparPorProyecto}
            onOpenCollaboration={(a) => setCollabActivity(a)}
            createSubactivityFromBase={{
              mutateAsync: createSubactivityFromBase.mutateAsync,
              isPending: createSubactivityFromBase.isPending,
            }}
            createSubactivityFallback={{
              mutateAsync: createSubactivityFallback.mutateAsync,
              isPending: createSubactivityFallback.isPending,
            }}
            surfaceLight={actividadesLight}
          />
          {liveTotal > PAGE_SIZE && (
            <nav className="act-pagination" aria-label="Paginación">
              <button
                type="button"
                className="act-pagination__btn"
                disabled={page <= 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                Anterior
              </button>
              <span className="act-pagination__info">
                Página {page + 1} de{' '}
                {Math.max(1, Math.ceil(liveTotal / PAGE_SIZE))}
              </span>
              <button
                type="button"
                className="act-pagination__btn"
                disabled={(page + 1) * PAGE_SIZE >= liveTotal}
                onClick={() => setPage((p) => p + 1)}
              >
                Siguiente
              </button>
            </nav>
          )}
        </motion.div>
          ) : viewMode === 'table' ? (
        <motion.div
          key="table"
          layout
          className="act-table-view-shell"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22 }}
        >
          {liveSyncing && (
            <p className="act-live-strip" aria-live="polite">
              Sincronizando tabla…
            </p>
          )}
          {projectGroupCount > PROJECT_TABLE_GROUPS_PAGE && (
            <div
              className={
                actividadesLight
                  ? 'mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm'
                  : 'mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/60 bg-slate-950/50 px-3 py-2'
              }
            >
              <span
                className={
                  actividadesLight ? 'text-[11px] text-slate-600' : 'text-[11px] text-slate-400'
                }
              >
                Filas de proyecto (tabla): {projectGroupCount} en total, mostrando{' '}
                {PROJECT_TABLE_GROUPS_PAGE} por página
              </span>
              <nav
                className="flex items-center gap-2"
                aria-label="Página de filas de proyecto en la tabla"
              >
                <button
                  type="button"
                  className="act-pagination__btn"
                  disabled={tableProjectGroupPage <= 0}
                  onClick={() =>
                    setTableProjectGroupPage((p) => Math.max(0, p - 1))
                  }
                >
                  Anterior
                </button>
                <span
                  className={
                    actividadesLight ? 'text-[11px] text-slate-600' : 'text-[11px] text-slate-400'
                  }
                >
                  Página {tableProjectGroupPage + 1} de {projectGroupTablePages}
                </span>
                <button
                  type="button"
                  className="act-pagination__btn"
                  disabled={tableProjectGroupPage + 1 >= projectGroupTablePages}
                  onClick={() =>
                    setTableProjectGroupPage((p) =>
                      Math.min(projectGroupTablePages - 1, p + 1),
                    )
                  }
                >
                  Siguiente
                </button>
              </nav>
            </div>
          )}
          <ActivityTable
            grouped={groupedForTable}
            rol={rol}
            userId={uid}
            treeExpanded={treeExpanded}
            setTreeExpanded={setTreeExpanded}
            actMenuId={actMenuId}
            setActMenuId={setActMenuId}
            opcionesEstado={opcionesEstado}
            estadoCatalog={estadoCatalogOptions}
            onEstadoCatalogCreate={(opt: ColorBadgeOption) =>
              createEstadoCatalogo.mutateAsync(opt).then(() => {})
            }
            onEstadoCatalogUpdate={(opt: ColorBadgeOption) =>
              updateEstadoCatalogo.mutateAsync(opt).then(() => {})
            }
            onEstadoCatalogDelete={(codigo: string) =>
              deleteEstadoCatalogo.mutateAsync(codigo).then(() => {})
            }
            patchEstado={patchEstado}
            patchEquipo={{
              mutate: patchEquipo.mutate,
              isPending: patchEquipo.isPending,
            }}
            patchActivityFields={{
              mutate: patchActivityFields.mutate,
              isPending: patchActivityFields.isPending,
            }}
            patchProjectBudget={{
              mutate: patchProjectBudget.mutate,
              isPending: patchProjectBudget.isPending,
            }}
            responsableEquipoOptions={responsableSelectOptions}
            misSupervisoresEquipo={misSupervisores}
            startT={startT}
            stopT={stopT}
            setTimeModal={setTimeModal}
            setDiaTrabajo={setDiaTrabajo}
            setHorasManual={setHorasManual}
            baja={baja}
            hardDelete={hardDelete}
            allActivities={finalFilteredActivities}
            onOpenCollaboration={(a) => setCollabActivity(a)}
            createSubactivityFromBase={{
              mutateAsync: createSubactivityFromBase.mutateAsync,
              isPending: createSubactivityFromBase.isPending,
            }}
            createSubactivityFallback={{
              mutateAsync: createSubactivityFallback.mutateAsync,
              isPending: createSubactivityFallback.isPending,
            }}
            onRequestCreateActivity={openCreateActivityModal}
            surfaceLight={actividadesLight}
          />
          {!liveLoading && liveRootItems.length === 0 && !liveError && (
            <p className="act-dash-empty act-dash-empty--subtle">
              Sin resultados para los filtros seleccionados.
            </p>
          )}
          {liveTotal > PAGE_SIZE && (
            <nav className="act-pagination" aria-label="Paginación">
              <button
                type="button"
                className="act-pagination__btn"
                disabled={page <= 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                Anterior
              </button>
              <span className="act-pagination__info">
                Página {page + 1} de{' '}
                {Math.max(1, Math.ceil(liveTotal / PAGE_SIZE))}
              </span>
              <button
                type="button"
                className="act-pagination__btn"
                disabled={(page + 1) * PAGE_SIZE >= liveTotal}
                onClick={() => setPage((p) => p + 1)}
              >
                Siguiente
              </button>
            </nav>
          )}
        </motion.div>
          ) : (
        <motion.div
          key="flow"
          layout
          className="act-flow-view-shell"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22 }}
        >
          <ActivitiesFlowView sections={flowSections} surfaceLight={actividadesLight} />
        </motion.div>
          )}
        </AnimatePresence>
      )}

      {rol === 'RESPONSABLE' && (
        <section
          className={
            actividadesLight
              ? 'sub-block act-dash-sub-block rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ring-1 ring-slate-200/80'
              : 'sub-block act-dash-sub-block rounded-2xl border border-slate-800/70 bg-slate-950/40 p-4 ring-1 ring-slate-800/40'
          }
        >
          <h3
            className={
              actividadesLight ? 'text-sm font-semibold text-slate-900' : 'text-sm font-semibold text-slate-100'
            }
          >
            Plantillas / actividades de otros (copiar a tu lista)
          </h3>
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

      <ActivityCollaborationDrawer
        open={!!collabActivity}
        activity={collabActivity}
        rol={rol}
        onClose={() => setCollabActivity(null)}
      />
    </motion.div>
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
