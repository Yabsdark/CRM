import type { UserRole } from './roles';

/**
 * Matriz de capacidades por rol (UI + reglas de negocio alineadas al backend).
 * Usar para ocultar acciones; el servidor sigue siendo la fuente de verdad.
 */
export const crmCapabilities = {
  collaboration: {
    /** Comentarios y evidencia en actividades/proyectos */
    commentActivity: (r: UserRole | undefined) =>
      !!r &&
      ['RESPONSABLE', 'SUPERVISOR', 'DIRECCION', 'SUPERADMIN'].includes(r),
    internalNote: (r: UserRole | undefined) =>
      r === 'SUPERVISOR' || r === 'DIRECCION' || r === 'SUPERADMIN',
    evidenceMeta: (r: UserRole | undefined) =>
      !!r &&
      ['RESPONSABLE', 'SUPERVISOR', 'DIRECCION', 'SUPERADMIN'].includes(r),
  },
  notifications: {
    center: (r: UserRole | undefined) => !!r,
  },
  approvals: {
    /** Crear solicitud formal de aprobación */
    submitRequest: (r: UserRole | undefined) =>
      !!r &&
      ['RESPONSABLE', 'SUPERVISOR', 'DIRECCION', 'SUPERADMIN'].includes(r),
    /** Bandeja de pendientes */
    reviewQueue: (r: UserRole | undefined) =>
      r === 'SUPERVISOR' || r === 'DIRECCION' || r === 'SUPERADMIN',
    resolveOperational: (r: UserRole | undefined) =>
      r === 'SUPERVISOR' || r === 'DIRECCION' || r === 'SUPERADMIN',
    resolveStrategic: (r: UserRole | undefined) =>
      r === 'DIRECCION' || r === 'SUPERADMIN',
  },
  analytics: {
    /** Vista ejecutiva completa */
    executive: (r: UserRole | undefined) =>
      r === 'DIRECCION' || r === 'SUPERADMIN',
    /** Vista de equipo */
    team: (r: UserRole | undefined) =>
      r === 'SUPERVISOR' || r === 'DIRECCION' || r === 'SUPERADMIN',
    /** Vista personal operativa */
    self: (r: UserRole | undefined) => !!r,
  },
  export: {
    operationalCsv: (r: UserRole | undefined) =>
      !!r &&
      ['RESPONSABLE', 'SUPERVISOR', 'DIRECCION', 'SUPERADMIN'].includes(r),
    executiveCsv: (r: UserRole | undefined) =>
      r === 'DIRECCION' || r === 'SUPERADMIN',
  },
  health: {
    economicDetail: (r: UserRole | undefined) =>
      r === 'DIRECCION' || r === 'SUPERADMIN',
    operationalSummary: (r: UserRole | undefined) => !!r,
  },
} as const;
