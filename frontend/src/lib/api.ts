import type { UserRole } from './roles';

/** Usuario ligado a una actividad (responsable, supervisor, socio cliente, etc.) */
export type ActivityPrioridad = 'URGENTE' | 'ALTA' | 'MEDIA' | 'BAJA';

export type ActividadPersona = {
  id: string;
  nombre: string;
  apellido: string;
  rol: UserRole;
  /** Tarifa de honorarios por hora (configuración de usuario), si aplica. */
  tarifaHonorariosHora?: string | null;
};

const API_BASE = '/api/v1';

function normalizeYmd(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const s = value.trim();
  if (!s) return value;
  // Accept already-normalized YYYY-MM-DD.
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  // If backend returns full ISO datetime, keep only date part.
  const m = s.match(/^(\d{4}-\d{2}-\d{2})T/);
  if (m) return m[1];
  return value;
}

export function normalizeActivityLikeDates(input: unknown): unknown {
  if (Array.isArray(input)) {
    return input.map(normalizeActivityLikeDates);
  }
  if (!input || typeof input !== 'object') return input;

  const obj = input as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (
      k === 'inicioPlaneado' ||
      k === 'revisionDesde' ||
      k === 'revisionHasta' ||
      k === 'fechaInicio' ||
      k === 'fechaFinPlan' ||
      k === 'fechaFin'
    ) {
      out[k] = normalizeYmd(v);
    } else {
      out[k] = normalizeActivityLikeDates(v);
    }
  }
  return out;
}

export function getToken(): string | null {
  return localStorage.getItem('token');
}

export function setToken(token: string | null) {
  if (token) {
    localStorage.setItem('token', token);
  } else {
    localStorage.removeItem('token');
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!res.ok) {
    const msg =
      typeof data === 'object' &&
      data !== null &&
      'message' in data &&
      typeof (data as { message: unknown }).message === 'string'
        ? (data as { message: string }).message
        : Array.isArray((data as { message?: string[] })?.message)
          ? (data as { message: string[] }).message.join(', ')
          : res.statusText;
    throw new Error(msg || `Error ${res.status}`);
  }
  // Some endpoints may return date-time strings for date-only fields; normalize
  // to YYYY-MM-DD so date widgets and formatters do not render them as blank.
  const normalized = normalizeActivityLikeDates(data);
  return normalized as T;
}

export type AuthUser = {
  id: string;
  email: string;
  nombre: string;
  apellido: string;
  rol: UserRole;
};

export type LoginResponse = {
  access_token: string;
  user: AuthUser;
};

export type Company = {
  id: string;
  razonSocial: string;
  nombreComercial: string | null;
  rfcIdentificacionFiscal: string | null;
  sectorIndustrial: string | null;
  condicionesPagoDias: number;
  monedaBase: string;
  estatusCliente: string;
};

export type Contact = {
  id: string;
  idEmpresa: string;
  nombre: string;
  cargo: string | null;
  correo: string | null;
  telefono: string | null;
  esPrincipal: boolean;
  activo: boolean;
};

export type Project = {
  id: string;
  idEmpresa: string;
  nombreProyecto: string;
  idSupervisorAsignado?: string | null;
  supervisorAsignado?: ActividadPersona | null;
  estado: string;
  tipoFacturacion: string;
  presupuestoVenta: string;
  /** ISO 4217, p. ej. MXN, USD */
  monedaPresupuesto?: string;
  horasPlaneadasBase: string;
  fechaInicio: string;
  fechaFinPlan: string;
  empresa?: Company;
};

/** Respuesta de `GET /projects?page=&limit=` (máx. 5 ítems por página en el servidor). */
export type PaginatedProjectsResponse = {
  items: Project[];
  total: number;
  page: number;
  pageSize: number;
};

/** Listado ligero de `GET /projects/summary` (sin relaciones cargadas). */
export type ProjectListSummary = Pick<
  Project,
  | 'id'
  | 'idEmpresa'
  | 'nombreProyecto'
  | 'idSupervisorAsignado'
  | 'presupuestoVenta'
  | 'estado'
  | 'tipoFacturacion'
  | 'monedaPresupuesto'
  | 'horasPlaneadasBase'
  | 'fechaInicio'
  | 'fechaFinPlan'
>;

export type ActivityCatalogItem = {
  id: string;
  nombre: string;
  descripcion: string | null;
  orden: number;
  activo: boolean;
};

export type KnowledgeWarning = {
  type: string;
  severity: 'warning' | 'info' | 'critical';
  message: string;
  idCatalogoActividad?: string | null;
  idUsuario?: string | null;
};

export type KnowledgeArticle = {
  id: string;
  idCatalogoActividad: string | null;
  catalogoActividad?: ActivityCatalogItem | null;
  titulo: string;
  categoria: string | null;
  contenido: string;
  version: number;
  activo: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ChecklistItem = {
  id: string;
  idTemplate: string;
  texto: string;
  evidenciaRequerida: string | null;
  obligatorio: boolean;
  orden: number;
};

export type ActivityChecklistTemplate = {
  id: string;
  idCatalogoActividad: string | null;
  catalogoActividad?: ActivityCatalogItem | null;
  titulo: string;
  descripcion: string | null;
  activo: boolean;
  items?: ChecklistItem[];
  createdAt: string;
  updatedAt: string;
};

export type AssessmentQuestion = {
  id: string;
  idAssessment: string;
  pregunta: string;
  tipo: string;
  opciones: string[] | null;
  respuestaCorrecta?: string | null;
  puntos: number;
  orden: number;
};

export type KnowledgeAssessment = {
  id: string;
  idCatalogoActividad: string | null;
  catalogoActividad?: ActivityCatalogItem | null;
  titulo: string;
  descripcion: string | null;
  puntajeMinimo: number;
  activo: boolean;
  preguntas?: AssessmentQuestion[];
  createdAt: string;
  updatedAt: string;
};

export type KnowledgeBundle = {
  articles: KnowledgeArticle[];
  checklists: ActivityChecklistTemplate[];
  assessments: KnowledgeAssessment[];
};

export type KnowledgeActivityContext = KnowledgeBundle & {
  idCatalogoActividad: string | null;
  warnings: KnowledgeWarning[];
};

export type UserSkill = {
  id: string;
  idUsuario: string;
  idCatalogoActividad: string;
  nivel: string;
  aprobado: boolean;
  puntajeUltimo: string;
  fechaUltimaEvaluacion: string | null;
  usuario?: PublicUser;
  catalogoActividad?: ActivityCatalogItem;
  assessment?: KnowledgeAssessment | null;
};

export type ProjectActivityTemplate = {
  id: string;
  nombre: string;
  catalogItemIds: string[];
  activo: boolean;
  createdAt: string;
};

export type ProjectBaseActivity = {
  id: string;
  idProyecto: string;
  idCatalogoActividad: string | null;
  nombre: string;
  descripcion: string | null;
  orden: number;
  estado: string;
  idResponsable: string | null;
  responsable?: ActividadPersona | null;
};

export type ProjectBaseActivityBoard = {
  project: {
    id: string;
    nombreProyecto: string;
    idSupervisorAsignado: string | null;
  };
  stats: {
    totalBaseActivities: number;
    assignedBaseActivities: number;
    totalSubactivities: number;
    completedSubactivities: number;
    horasRegistradas: number;
  };
  items: Array<{
    id: string;
    nombre: string;
    descripcion: string | null;
    estado: string;
    idResponsable: string | null;
    responsable: { id: string; nombre: string; apellido: string } | null;
    subactivities: Array<{
      id: string;
      titulo: string;
      estado: string;
      idResponsable: string;
      responsable: { id: string; nombre: string; apellido: string } | null;
      horasRegistradas: number;
      createdAt: string;
      updatedAt: string;
    }>;
  }>;
};

export type Actividad = {
  id: string;
  idEmpresa: string;
  idProyecto?: string | null;
  idActividadBaseProyecto?: string | null;
  idActividadPadre?: string | null;
  titulo: string;
  descripcion: string | null;
  idResponsable: string;
  /** Co-responsables ordenados (mismo orden que en UI); el primero es `idResponsable`. */
  responsablesIds?: string[];
  supervisoresIds?: string[];
  responsables?: ActividadPersona[];
  supervisores?: ActividadPersona[];
  /** Área operativa (texto libre / catálogo en cliente). */
  area?: string | null;
  autoAsignada: boolean;
  duracionEstimadaHoras: string;
  horasCapacitadasEmpresa: string;
  horasCapacitadasActividad: string;
  inicioPlaneado: string;
  revisionDesde: string | null;
  revisionHasta: string | null;
  fechaInicioReal: string | null;
  estado: string;
  /** Solo subactividades; null en actividades raíz o legado. */
  prioridad?: ActivityPrioridad | null;
  activo: boolean;
  createdAt?: string;
  updatedAt?: string;
  costoEstimado?: string | null;
  /** Si existe, el UI muestra este «disponible» en lugar de cupo − imputado. */
  presupuestoDisponibleManual?: string | null;
  horasRegistradas?: number;
  knowledgeWarnings?: KnowledgeWarning[];
  proyecto?: {
    id: string;
    nombreProyecto: string;
    presupuestoVenta?: string;
    monedaPresupuesto?: string;
    horasPlaneadasBase?: string;
    fechaInicio?: string;
    fechaFinPlan?: string;
  } | null;
  empresa?: {
    id: string;
    razonSocial: string;
    sectorIndustrial?: string | null;
    /** Socio / responsable comercial del cliente en el despacho */
    socioResponsable?: ActividadPersona | null;
  };
  responsable?: ActividadPersona;
  idSupervisorAsignador?: string | null;
  supervisorAsignador?: ActividadPersona;
  /** Supervisor operativo (asignador o 1.º del equipo). */
  supervisorVista?: ActividadPersona | null;
  /** Segundo supervisor del equipo si aplica. */
  supervisorBVista?: ActividadPersona | null;
};

export type ActivitiesSortField =
  | 'vencimiento'
  | 'inicio'
  | 'prioridad'
  | 'estado'
  | 'cliente'
  | 'proyecto'
  | 'horas_reg'
  | 'plan'
  | 'eco_disp';

export type ActivitiesQueryStats = {
  total: number;
  pendientes: number;
  atrasadas: number;
  activasCount: number;
  hReg: number;
  hPlan: number;
  dispApprox: number;
};

export type ActivitiesQueryResult = {
  items: Actividad[];
  total: number;
  stats: ActivitiesQueryStats;
  syncedAt: string;
};

/** Fila del catálogo global de estados (API `GET /activities/estados-catalogo`). */
export type ActivityEstadoDef = {
  codigo: string;
  label: string;
  bgColor: string | null;
  textColor: string | null;
  dotColor: string | null;
  orden: number;
  esSistema: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PublicUser = {
  id: string;
  emailLogin: string;
  nombre: string;
  apellido: string;
  rol: UserRole;
  activo: boolean;
  /** Solo en respuestas para Dirección / administración global */
  tarifaHonorariosHora?: string | null;
  /** Área interna a la que pertenece el usuario (p. ej. Auditoría, TI, Fiscal) */
  area?: string | null;
};

export type CollaborationTipo = 'COMMENT' | 'INTERNAL_NOTE' | 'EVIDENCE_META';

export type CollaborationEntryDto = {
  id: string;
  idActividad: string | null;
  idProyecto: string | null;
  tipo: CollaborationTipo;
  cuerpo: string;
  adjuntos: Record<string, unknown>[];
  createdAt: string;
  autor: { id: string; nombre: string; apellido: string } | null;
};

export type ApprovalTipo =
  | 'ESTADO'
  | 'FECHAS'
  | 'PRESUPUESTO'
  | 'CIERRE_PROYECTO'
  | 'ACTIVIDAD_CRITICA';

export type ApprovalRequestDto = {
  id: string;
  tipo: ApprovalTipo;
  estado: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';
  nivelRequerido: 'SUPERVISOR' | 'DIRECCION';
  idActividad: string | null;
  idProyecto: string | null;
  payload: Record<string, unknown>;
  comentarioSolicitud: string | null;
  comentarioResolucion: string | null;
  createdAt: string;
  resolvedAt: string | null;
  solicitante: { id: string; nombre: string; apellido: string } | null;
  resolutor: { id: string; nombre: string; apellido: string } | null;
};

export type HrIncidentDto = {
  id: string;
  idAutor: string;
  idAsignado: string | null;
  tipo: string;
  estado: string;
  titulo: string;
  descripcion: string;
  createdAt: string;
  updatedAt: string;
  autor?: PublicUser;
  asignado?: PublicUser | null;
};

export type LeaveRequestDto = {
  id: string;
  idUsuario: string;
  fechaInicio: string;
  fechaFin: string;
  tipo: string;
  motivo: string | null;
  estado: string;
  idAprobador: string | null;
  decidedAt: string | null;
  createdAt: string;
  updatedAt: string;
  usuario?: PublicUser;
};

export type EvaluationCriterionDto = {
  id: string;
  idTemplate: string;
  bloque: string;
  etiqueta: string;
  peso: string;
  orden: number;
  escalaMin: number;
  escalaMax: number;
  textoAyuda?: string | null;
};

export type EvaluationSummaryDto = {
  assignmentId: string;
  indice100: number;
  /** Índice 0–100 por rubro F.E.D. (Focus, Engagement, Discipline). */
  porBloque?: Record<string, number>;
  items: Array<{
    etiqueta: string;
    bloque: string;
    score: number;
    peso: number;
    escalaMin: number;
    escalaMax: number;
    textoAyuda: string | null;
  }>;
};

export type EvaluationTemplateDto = {
  id: string;
  nombre: string;
  version: number;
  createdAt: string;
  criterios?: EvaluationCriterionDto[];
};

export type EvaluationCycleDto = {
  id: string;
  nombre: string;
  estado: string;
  idTemplate: string | null;
  fechaInicio: string | null;
  fechaFin: string | null;
  createdAt: string;
  updatedAt: string;
};

export type EvaluationAssignmentDto = {
  id: string;
  idCiclo: string;
  idEvaluador: string;
  idEvaluado: string;
  /** Primer día del mes (YYYY-MM-DD). */
  periodoMes: string;
  estado: string;
  submittedAt: string | null;
  fechaEvaluacion: string | null;
  respuestasModificadasAt: string | null;
  activo: boolean;
  fechaBaja: string | null;
  motivoBaja: string | null;
  createdAt: string;
  updatedAt: string;
  evaluador?: PublicUser;
  evaluado?: PublicUser;
  ciclo?: EvaluationCycleDto;
  /** 0–100 cuando hay respuestas completas (mismo criterio que resumen). */
  indiceFed100?: number | null;
  /** Subíndices por bloque F.E.D. (Focus, Engagement, Discipline). */
  fedPorBloque?: Record<string, number> | null;
  respuestas?: Array<{
    id: string;
    score: number;
    comentario: string | null;
    criterio: EvaluationCriterionDto;
  }>;
  criteriosPlantilla?: EvaluationCriterionDto[];
};

export type AnalyticsSummaryDto = {
  activityCount: number;
  kpis: {
    total: number;
    pendientes: number;
    porVencer: number;
    atrasadas: number;
    activasCount: number;
    hReg: number;
    hPlan: number;
    cotSum: number;
    dispApprox: number;
  };
  byEstado: { estado: string; count: number }[];
  hoursCompare: { plan: number; reg: number };
  monthlyTrend: {
    key: string;
    actividades: number;
    horasReg: number;
    costo: number;
  }[];
  costByEmpresa: { id: string; name: string; cost: number }[];
  filterOptions: {
    empresas: { id: string; label: string }[];
    proyectos: { id: string; label: string; idEmpresa: string }[];
  };
};
