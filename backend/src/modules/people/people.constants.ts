/**
 * Glosario mínimo del dominio Talento / Personas (incidencias, ausencias, evaluaciones).
 * Cuando llegue el documento formal de KPIs, ajustar pesos y bloques vía plantillas versionables.
 */
export const INCIDENT_TYPES = ['RRHH', 'OPERACION', 'OTRO'] as const;
export type IncidentType = (typeof INCIDENT_TYPES)[number];

export const INCIDENT_STATES = ['ABIERTO', 'EN_CURSO', 'CERRADO'] as const;
export type IncidentState = (typeof INCIDENT_STATES)[number];

export const LEAVE_TYPES = ['VACACION', 'PERMISO', 'INCAPACIDAD', 'OTRO'] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export const LEAVE_STATES = ['PENDIENTE', 'APROBADA', 'RECHAZADA'] as const;
export type LeaveState = (typeof LEAVE_STATES)[number];

export const EVAL_CYCLE_STATES = ['DRAFT', 'OPEN', 'CLOSED'] as const;
export type EvalCycleState = (typeof EVAL_CYCLE_STATES)[number];

export const EVAL_ASSIGNMENT_STATES = ['DRAFT', 'SENT', 'CLOSED'] as const;
export type EvalAssignmentState = (typeof EVAL_ASSIGNMENT_STATES)[number];

/**
 * Matriz RBAC (resumen; la aplicación en endpoints está en controladores + servicios):
 *
 * | Acción                         | RESPONSABLE | SUPERVISOR | DIRECCION | SUPERADMIN |
 * |--------------------------------|-------------|------------|-----------|------------|
 * | Incidencia: crear              | sí          | sí         | sí        | sí         |
 * | Incidencia: ver listado amplio | propias/asign | equipo + propias | global | global |
 * | Incidencia: asignar / estado   | no          | sí*        | sí        | sí         |
 * | Ausencia: solicitar            | sí          | sí         | sí        | sí         |
 * | Ausencia: aprobar/rechazar     | no          | subordinados vinculados | global | global |
 * | Evaluación: plantilla/ciclo    | no          | no         | sí        | sí         |
 * | Evaluación: asignar (evaluador)| no          | sí (solo evaluado en su equipo) | sí | sí |
 * | Evaluación: responder / enviar | evaluador  | evaluador  | evaluador | evaluador |
 * | Evaluación: ver resultados ajenos | no      | equipo     | global    | global     |
 * | Evaluación: ver propio informe | cuando enviado/cerrado | idem | idem | idem |
 *
 * *Asignación de incidencias: supervisor solo sobre incidencias de su equipo o las suyas.
 */

/**
 * Cadena de evaluación: solo quien pasa `assertCanEvaluate` puede ser evaluador.
 * - DIRECCION y SUPERADMIN: cualquier usuario activo.
 * - SUPERVISOR: solo responsables vinculados en `supervisor_responsables` (mismo criterio que actividades).
 * - RESPONSABLE: no evalúa a otros.
 */
