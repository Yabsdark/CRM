import type { UserRole } from './roles';

/** Usuario ligado a una actividad (responsable, supervisor, socio cliente, etc.) */
export type ActividadPersona = {
  id: string;
  nombre: string;
  apellido: string;
  rol: UserRole;
};

const API_BASE = '/api/v1';

function getToken(): string | null {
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
  return data as T;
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
  nombreProyecto: string;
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

export type Actividad = {
  id: string;
  idEmpresa: string;
  idProyecto?: string | null;
  titulo: string;
  descripcion: string | null;
  idResponsable: string;
  autoAsignada: boolean;
  duracionEstimadaHoras: string;
  horasCapacitadasEmpresa: string;
  horasCapacitadasActividad: string;
  inicioPlaneado: string;
  revisionDesde: string | null;
  revisionHasta: string | null;
  fechaInicioReal: string | null;
  estado: string;
  activo: boolean;
  costoEstimado?: string | null;
  horasRegistradas?: number;
  proyecto?: {
    id: string;
    nombreProyecto: string;
    presupuestoVenta?: string;
    monedaPresupuesto?: string;
    horasPlaneadasBase?: string;
  } | null;
  empresa?: {
    id: string;
    razonSocial: string;
    sectorIndustrial?: string | null;
    /** Socio / responsable comercial del cliente en el despacho */
    socioResponsable?: ActividadPersona | null;
  };
  responsable?: ActividadPersona;
  supervisorAsignador?: ActividadPersona;
  /** Supervisor operativo (asignador o 1.º del equipo). */
  supervisorVista?: ActividadPersona | null;
  /** Segundo supervisor del equipo si aplica. */
  supervisorBVista?: ActividadPersona | null;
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
};
