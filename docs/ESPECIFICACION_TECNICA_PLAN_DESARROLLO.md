# Especificación Técnica y Plan de Desarrollo

Sistema de gestión de proyectos enfocado en tiempos, costos y avances, con roles `DIRECCION`, `SUPERVISOR` y `RESPONSABLE`.

## Resumen técnico

- Arquitectura objetivo: monolito modular (NestJS) + SPA React (Vite) + PostgreSQL.
- Dominio principal: `Clientes -> Proyectos -> Actividades/Sub-actividades -> Registros de horas -> Costos/KPI`.
- Restricción crítica: el time tracking exige dos descripciones obligatorias por registro.
- Trazabilidad obligatoria: cambios en horas, costos por hora, responsables y estados críticos.
- Diseño para crecer: módulos desacoplados por dominio, API versionada, auditoría y notificaciones asíncronas.

## Arquitectura propuesta

## 1) Vista general

- **Frontend**: React + TypeScript + TanStack Query + React Router.
- **Backend**: NestJS modular con DTOs, validación `class-validator`, guards de autorización.
- **Base de datos**: PostgreSQL con claves UUID, timestamps, soft-delete y bitácora.
- **Auth**: JWT (access token) + refresh token opcional en fase posterior.
- **RBAC**: permisos por rol y alcance (equipo propio, proyecto asignado, propio usuario).
- **Integración interna**: eventos de dominio para notificaciones, recálculo de KPI y auditoría.

## 2) Capas backend recomendadas

- `controllers`: exposición REST.
- `services`: lógica de negocio y orquestación.
- `repositories` (TypeORM): persistencia.
- `domain/policies`: reglas complejas (estado, permisos, validaciones cruzadas).
- `events`: emisión de eventos de negocio (`time.entry.created`, `project.assigned`, etc.).

## 3) Manejo de estado y consistencia

- Estados gestionados por catálogos:
  - Proyecto: `PENDIENTE`, `EN_PROCESO`, `EN_REVISION`, `COMPLETADO`, `BLOQUEADO`, `CANCELADO`.
  - Sub-actividad: mismos estados o subset.
  - Registro de horas (si aplica revisión): `BORRADOR`, `ENVIADO`, `APROBADO`, `RECHAZADO`.
- Operaciones críticas en transacción:
  - creación de registro de horas + cálculo de costo + actualización de agregados.

## 4) Auditoría y trazabilidad

- Tabla de auditoría genérica (`audit_log`) para:
  - cambio de costo por hora,
  - edición/eliminación lógica de horas,
  - cambios de responsable,
  - cierres/cancelaciones de proyecto/sub-actividad,
  - cambio de contacto estrella.

## 5) Escalabilidad básica

- Índices en campos de consulta intensiva: `project_id`, `responsable_id`, `fecha`, `estado`.
- Endpoints de listados paginados y filtrables.
- Caché opcional para dashboards de Dirección/Supervisor.
- Jobs asíncronos para notificaciones y reportes.

## Modelo de datos

Notas:
- Se modela `roles` como catálogo y relación N:M con usuarios para flexibilidad.
- Se separa `empleados` (datos operativos/laborales) de `usuarios` (acceso sistema) cuando sea necesario.

## 1) Entidades principales

### `roles`
- **Propósito**: catálogo de perfiles de acceso.
- **Campos clave**: `id`, `code` (`DIRECCION`, `SUPERVISOR`, `RESPONSABLE`, `SUPERADMIN`), `name`.
- **Relaciones**: N:M con `users`.
- **Reglas**: `code` único e inmutable.

### `users`
- **Propósito**: identidad/autenticación.
- **Campos**: `id`, `email`, `password_hash`, `is_active`, `last_login_at`.
- **Relaciones**: N:M con `roles`; 1:1 opcional con `employees`.
- **Reglas**: email único; baja lógica.

### `employees`
- **Propósito**: perfil operativo y financiero del colaborador.
- **Campos**: `id`, `user_id`, `full_name`, `employee_code`, `active`.
- **Relaciones**: 1:N con `hourly_rates`, 1:N con asignaciones y time entries.
- **Reglas**: no asignar actividades a empleados inactivos.

### `clients`
- **Propósito**: empresas/cliente.
- **Campos**: `id`, `business_name`, `tax_id`, `status`, `industry`.
- **Relaciones**: 1:N con `contacts`; 1:N con `projects`.
- **Reglas**: `tax_id` único.

### `contacts`
- **Propósito**: contactos por cliente.
- **Campos**: `id`, `client_id`, `name`, `email`, `phone`, `position`, `is_star`, `active`.
- **Relaciones**: N:1 con `clients`.
- **Reglas**: se permiten varios `is_star=true` por cliente; cada contacto marcado recibe comunicación de avances.

### `projects`
- **Propósito**: unidad de gestión principal.
- **Campos**: `id`, `client_id`, `name`, `description`, `start_date`, `end_date`, `status`, `supervisor_id`, `budget_amount`, `revenue_amount`.
- **Relaciones**: N:1 con `clients`; N:1 con `employees` (supervisor); 1:N con `project_macro_activities`.
- **Reglas**: `end_date >= start_date`; supervisor obligatorio; no cerrar con sub-actividades abiertas.

### `macro_activities_catalog`
- **Propósito**: catálogo corporativo de actividades macro.
- **Campos**: `id`, `name`, `active`, `default_estimated_hours`.
- **Relaciones**: 1:N con `project_macro_activities`.
- **Reglas**: nombre único activo.

### `project_macro_activities`
- **Propósito**: instancia de actividad macro dentro de un proyecto.
- **Campos**: `id`, `project_id`, `macro_activity_id`, `status`, `weight`.
- **Relaciones**: N:1 con `projects`; N:1 con `macro_activities_catalog`; 1:N con `sub_activities`.
- **Reglas**: no duplicar misma macro por proyecto (decisión sugerida).

### `sub_activities`
- **Propósito**: unidad ejecutable asignable.
- **Campos**: `id`, `project_macro_activity_id`, `title`, `technical_description`, `status`, `priority`, `target_date`, `responsable_id`, `estimated_hours`.
- **Relaciones**: N:1 con `project_macro_activities`; N:1 con `employees` (responsable); 1:N con `time_entries`.
- **Reglas**: responsable obligatorio en MVP; `target_date` dentro de rango de proyecto.

### `assignments_history`
- **Propósito**: historial de cambios de responsable.
- **Campos**: `id`, `sub_activity_id`, `from_employee_id`, `to_employee_id`, `changed_by`, `changed_at`, `reason`.
- **Relaciones**: N:1 con `sub_activities`.
- **Reglas**: motivo recomendado obligatorio.

### `hourly_rates`
- **Propósito**: costo/hora histórico por empleado.
- **Campos**: `id`, `employee_id`, `rate`, `valid_from`, `valid_to`, `currency`, `active`.
- **Relaciones**: N:1 con `employees`.
- **Reglas**: no permitir traslapes de vigencia para un mismo empleado.

### `time_entries`
- **Propósito**: registro de horas por sub-actividad.
- **Campos**:
  - `id`, `sub_activity_id`, `employee_id`, `entry_date`, `hours`,
  - `sub_activity_description_snapshot`,
  - `work_description`,
  - `hourly_rate_snapshot`,
  - `cost_amount`,
  - `status`,
  - `created_at`, `updated_at`.
- **Relaciones**: N:1 con `sub_activities`; N:1 con `employees`.
- **Reglas**:
  - horas > 0,
  - descripciones obligatorias,
  - fecha válida del proyecto,
  - snapshot de tasa al momento del registro.

### `kpi_snapshots` (opcional persistente)
- **Propósito**: acelerar paneles y conservar histórico calculado.
- **Campos**: `id`, `scope_type` (`PROJECT`, `SUPERVISOR`, `RESPONSABLE`), `scope_id`, `period_start`, `period_end`, `metrics_json`, `calculated_at`.
- **Relaciones**: referencial lógica por `scope_type/scope_id`.
- **Reglas**: recalculo incremental por eventos.

### `notifications`
- **Propósito**: alertas in-app (y luego email).
- **Campos**: `id`, `user_id`, `type`, `title`, `message`, `payload_json`, `read_at`, `created_at`.
- **Relaciones**: N:1 con `users`.
- **Reglas**: no duplicar notificaciones idénticas por ventana corta configurable.

### `audit_log`
- **Propósito**: bitácora legal/operativa.
- **Campos**: `id`, `actor_user_id`, `entity_type`, `entity_id`, `action`, `before_json`, `after_json`, `ip`, `created_at`.
- **Relaciones**: N:1 con `users`.
- **Reglas**: no editable por usuarios finales.

## 2) Relaciones principales (resumen)

- `clients 1:N contacts`
- `clients 1:N projects`
- `projects 1:N project_macro_activities`
- `project_macro_activities 1:N sub_activities`
- `sub_activities 1:N time_entries`
- `employees 1:N hourly_rates`
- `users N:M roles`

## Módulos del sistema

## 1) Autenticación y Usuarios
- **Responsabilidad**: login, sesión, perfil, roles.
- **Pantallas**: Login, gestión de usuarios (admin).
- **Endpoints**:
  - `POST /api/v1/auth/login`
  - `GET /api/v1/auth/me`
  - `PATCH /api/v1/users/:id/roles`
- **Dependencias**: todos los módulos.

## 2) Clientes y Contactos
- **Responsabilidad**: CRUD clientes/contactos y contacto estrella.
- **Pantallas**: listado clientes, detalle cliente, contactos.
- **Endpoints**:
  - `GET/POST /api/v1/crm/clients`
  - `GET/PATCH /api/v1/crm/clients/:id`
  - `POST /api/v1/crm/clients/:id/contacts`
  - `PATCH /api/v1/crm/contacts/:id/star`
- **Dependencias**: proyectos.

## 3) Proyectos
- **Responsabilidad**: creación, configuración, estado y asignación de supervisor.
- **Pantallas**: listado proyectos, formulario proyecto, detalle.
- **Endpoints**:
  - `GET/POST /api/v1/projects`
  - `GET/PATCH /api/v1/projects/:id`
  - `PATCH /api/v1/projects/:id/status`
- **Dependencias**: clientes, usuarios.

## 4) Actividades y Sub-actividades
- **Responsabilidad**: catálogo macro, desglose operativo y estado.
- **Pantallas**: planeación supervisor, detalle sub-actividad.
- **Endpoints**:
  - `GET /api/v1/activities/catalog`
  - `POST /api/v1/projects/:id/macro-activities`
  - `POST /api/v1/sub-activities`
  - `PATCH /api/v1/sub-activities/:id`
  - `PATCH /api/v1/sub-activities/:id/status`
- **Dependencias**: proyectos, asignaciones.

## 5) Asignaciones
- **Responsabilidad**: asignar/reasignar responsables y trazabilidad.
- **Pantallas**: modal de asignación/reasignación.
- **Endpoints**:
  - `PATCH /api/v1/sub-activities/:id/assign`
  - `GET /api/v1/sub-activities/:id/assignments-history`
- **Dependencias**: users/employees, actividades.

## 6) Time Tracking
- **Responsabilidad**: registrar horas y asegurar calidad de captura.
- **Pantallas**: time tracking, historial.
- **Endpoints**:
  - `POST /api/v1/time-entries`
  - `GET /api/v1/time-entries?mine=true`
  - `PATCH /api/v1/time-entries/:id` (según política)
- **Dependencias**: sub-actividades, costos, auditoría.

## 7) Finanzas
- **Responsabilidad**: costo/hora, costo acumulado, rentabilidad.
- **Pantallas**: costos por hora, tablero financiero.
- **Endpoints**:
  - `GET/POST /api/v1/finance/hourly-rates`
  - `GET /api/v1/finance/projects/:id/cost-summary`
- **Dependencias**: empleados, time entries.

## 8) Dashboards y KPI
- **Responsabilidad**: métricas agregadas por rol.
- **Pantallas**: dashboard dirección, dashboard supervisor, KPI personal.
- **Endpoints**:
  - `GET /api/v1/dashboard/direction`
  - `GET /api/v1/dashboard/supervisor`
  - `GET /api/v1/dashboard/responsable`
- **Dependencias**: proyectos, time tracking, finanzas.

## 9) Notificaciones
- **Responsabilidad**: eventos relevantes y alertas.
- **Pantallas**: centro de notificaciones.
- **Endpoints**:
  - `GET /api/v1/notifications`
  - `PATCH /api/v1/notifications/:id/read`
- **Dependencias**: eventos de otros módulos.

## 10) Reportes
- **Responsabilidad**: exportables y consulta histórica.
- **Pantallas**: reportes avanzados (fase posterior).
- **Endpoints**:
  - `GET /api/v1/reports/projects`
  - `GET /api/v1/reports/productivity`
- **Dependencias**: KPI, finanzas.

## 11) Auditoría
- **Responsabilidad**: bitácora de cambios críticos.
- **Pantallas**: visor de auditoría (admin/dirección).
- **Endpoints**:
  - `GET /api/v1/audit-log`
- **Dependencias**: transversal.

## Reglas de negocio técnicas

## 1) Permisos por entidad (resumen)

- `clients/contacts`: crea/edita `DIRECCION` y `SUPERADMIN`; supervisor/responsable solo lectura restringida si se requiere.
- `projects`: crea/edita/cierra `DIRECCION`; supervisor lectura de asignados.
- `sub_activities`: crea/edita `SUPERVISOR` (y campos técnicos compartidos con responsable).
- `time_entries`: crea `RESPONSABLE` en tareas propias; edición según ventana.
- `hourly_rates`: solo `DIRECCION`/`SUPERADMIN`.

## 2) Validez de registro de horas

Registro válido si y solo si:
- usuario autenticado con rol autorizado,
- sub-actividad asignada al usuario,
- estado de sub-actividad/proyecto permite registro,
- `hours > 0`,
- `sub_activity_description_snapshot` no vacío,
- `work_description` no vacío,
- fecha dentro de rango,
- existe costo/hora vigente para ese empleado y fecha.

## 3) Cálculo de costos

- `cost_amount = hours * hourly_rate_snapshot`.
- `hourly_rate_snapshot` se toma de `hourly_rates` por fecha de entrada.
- Si no hay tarifa vigente: bloquear y devolver `422 Unprocessable Entity`.

## 4) Actualización de avance

Supuesto recomendado MVP:
- Avance de sub-actividad = manual por supervisor (0-100) + validación de coherencia por horas.
- Avance de actividad macro/proyecto = promedio ponderado por `weight` o `estimated_hours`.

Decisión pendiente: automático puro vs híbrido.

## 5) Cambio de responsable

- Permitido a supervisor (de su proyecto) y dirección.
- No reescribe históricos: registros existentes quedan al responsable anterior.
- Debe registrar en `assignments_history` con actor y motivo.

## 6) Proyecto cerrado/cancelado

- Bloquea:
  - nuevas sub-actividades,
  - nuevas asignaciones,
  - nuevos time entries.
- Solo dirección/superadmin puede reabrir.

## 7) Acciones con trazabilidad obligatoria

- Cambios de tarifa,
- cambio de contacto estrella,
- cambio de estados críticos,
- reasignación de responsable,
- edición/borrado lógico de registros de horas.

## API / Servicios

Tabla base de endpoints (MVP):

| Método | Ruta | Propósito | Rol autorizado | Validaciones clave | Respuesta esperada |
|---|---|---|---|---|---|
| POST | `/api/v1/auth/login` | Autenticar usuario | Público | email/password | `200 {accessToken,user}` |
| GET | `/api/v1/crm/clients` | Listar clientes | Dirección/Superadmin | paginación | `200 {items,total}` |
| POST | `/api/v1/crm/clients` | Crear cliente | Dirección/Superadmin | tax_id único | `201 {client}` |
| POST | `/api/v1/crm/clients/:id/contacts` | Crear contacto | Dirección/Superadmin | email válido | `201 {contact}` |
| PATCH | `/api/v1/crm/contacts/:id/star` | Marcar/desmarcar contacto estrella | Dirección/Superadmin | contacto válido y activo | `200 {contact}` |
| POST | `/api/v1/projects` | Crear proyecto | Dirección/Superadmin | fechas, supervisor, macros | `201 {project}` |
| POST | `/api/v1/sub-activities` | Crear sub-actividad | Supervisor | proyecto asignado, fecha objetivo | `201 {subActivity}` |
| PATCH | `/api/v1/sub-activities/:id/assign` | Reasignar responsable | Supervisor/Dirección | responsable activo | `200 {subActivity}` |
| POST | `/api/v1/time-entries` | Registrar horas | Responsable | reglas de validez completas | `201 {timeEntry,cost}` |
| GET | `/api/v1/dashboard/direction` | Dashboard ejecutivo | Dirección/Superadmin | filtros permitidos | `200 {kpi,charts}` |
| GET | `/api/v1/dashboard/supervisor` | Dashboard de equipo | Supervisor | solo equipo propio | `200 {kpi,team}` |
| GET | `/api/v1/dashboard/responsable` | KPI personal | Responsable | solo propio | `200 {kpi}` |

Ejemplo de request `POST /api/v1/time-entries`:

```json
{
  "subActivityId": "uuid",
  "entryDate": "2026-04-15",
  "hours": 2.5,
  "subActivityDescription": "Conciliacion bancaria del periodo",
  "workDescription": "Revision de movimientos y documentacion soporte"
}
```

Ejemplo de respuesta:

```json
{
  "id": "uuid",
  "costAmount": 625.0,
  "hourlyRateSnapshot": 250.0,
  "status": "APROBADO"
}
```

## Frontend por rol

## Dirección

**Rutas**
- `/dashboard/direccion`
- `/crm/clientes`
- `/proyectos`
- `/finanzas/tarifas`
- `/reportes`

**Componentes clave**
- `KpiCard`, `ProjectHealthTable`, `CostVsBudgetChart`, `ProfitabilityChart`.
- Formularios: `ClientForm`, `ContactForm`, `ProjectForm`, `HourlyRateForm`.

**UX esperada**
- navegación centrada en decisiones,
- filtros persistentes por sesión,
- alertas visibles por desviación.

## Supervisor

**Rutas**
- `/dashboard/supervisor`
- `/proyectos/mios`
- `/planeacion/sub-actividades`
- `/kpi/equipo`

**Componentes clave**
- `SubactivityKanban`, `AssignResponsibleModal`, `TeamKpiTable`.

**UX esperada**
- edición rápida in-contexto,
- visibilidad de carga por responsable,
- acciones de reasignación con confirmación.

## Responsable

**Rutas**
- `/mi-tablero`
- `/time-tracking`
- `/mis-actividades`
- `/mi-kpi`

**Componentes clave**
- `TimeEntryForm`, `MyEntriesTable`, `MyTasksList`, `PersonalKpiPanel`.

**UX esperada**
- captura de horas rápida y clara,
- validaciones inmediatas,
- mínimo ruido visual no operativo.

## Estados transversales frontend

- `loading`: skeletons y botones deshabilitados.
- `empty`: mensaje contextual con CTA.
- `error`: banner + botón reintentar.
- `success`: toast confirmación.

## Seguridad y permisos

Matriz resumida:

| Acción | Dirección | Supervisor | Responsable |
|---|---|---|---|
| Ver todos los clientes | Si | No* | No* |
| Crear/editar cliente y contactos | Si | No | No |
| Cambiar contacto estrella | Si | No | No |
| Crear proyecto | Si | No | No |
| Asignar supervisor | Si | No | No |
| Crear sub-actividad | No | Si (proyectos asignados) | No |
| Asignar/reasignar responsable | Si | Si (proyectos asignados) | No |
| Editar descripcion tecnica sub-actividad | Si** | Si | Si (solo asignadas) |
| Registrar horas | No | Opcional*** | Si (solo asignadas) |
| Configurar costo por hora | Si | No | No |
| Ver dashboard ejecutivo con rentabilidad | Si | No | No |
| Ver KPI de equipo | Si | Si | No |
| Ver KPI personal | Si | Si**** | Si |

Notas:
- `*` si negocio requiere, supervisor puede ver solo clientes de sus proyectos.
- `**` normalmente no necesario para Dirección; puede dejarse solo lectura.
- `***` decisión de negocio: permitir al supervisor registrar horas propias.
- `****` supervisor puede ver propio KPI y de su equipo.

## Validaciones críticas

## Backend (fuente de verdad)

- **Proyecto**
  - cliente existente y activo,
  - supervisor con rol correcto y activo,
  - rango de fechas válido.
- **Sub-actividad**
  - pertenece a proyecto existente,
  - responsable activo,
  - fecha objetivo válida.
- **Time entry**
  - tarea asignada al usuario,
  - descripciones obligatorias,
  - tarifa vigente existente,
  - estado permite registrar.
- **Consistencia**
  - evitar duplicidad exacta (misma sub-actividad, empleado, fecha, horas, texto idéntico dentro de ventana corta configurable).

## Frontend (UX y prevención)

- formularios con mensajes por campo,
- validación previa de rangos de fechas,
- bloqueo de botón guardar durante submit,
- advertencia por horas diarias altas,
- visualización clara de permisos insuficientes.

## Dashboards y cálculos

## 1) Cálculos base

- `HorasAcumuladasProyecto = SUM(time_entries.hours WHERE project_id = X)`
- `CostoAcumuladoProyecto = SUM(time_entries.cost_amount WHERE project_id = X)`
- `CostoPorResponsable = SUM(cost_amount GROUP BY employee_id)`
- `AvanceProyecto`:
  - opción sugerida MVP: promedio ponderado de sub-actividades.
- `Rentabilidad = revenue_amount - CostoAcumuladoProyecto`
- `MargenPorcentaje = Rentabilidad / revenue_amount * 100` (si `revenue_amount > 0`)
- `CumplimientoFechas = (sub_actividades_completadas_en_fecha / total_sub_actividades_completadas) * 100`
- `CargaTrabajo = horas_asignadas_periodo / capacidad_horas_periodo`
- `ActividadesVencidas = COUNT(sub_activities WHERE target_date < hoy AND status != COMPLETADO)`

## 2) Presentación por rol

- **Dirección**: avance global, costo, rentabilidad, desviaciones.
- **Supervisor**: desempeño del equipo, vencidas, carga, cumplimiento.
- **Responsable**: horas personales, tareas pendientes, cumplimiento personal.

## Plan de desarrollo por fases

## Fase 1 - Auth, RBAC y usuarios
- **Objetivo**: base segura de acceso.
- **Alcance**: login JWT, guards, roles, menú por rol.
- **Entregables**: endpoints auth, middleware RBAC, vistas de login/perfil.
- **Dependencias**: ninguna.
- **Riesgos**: permisos incompletos en rutas internas.

## Fase 2 - CRM (clientes/contactos) y proyecto base
- **Objetivo**: habilitar alta comercial y arranque de proyecto.
- **Alcance**: CRUD clientes/contactos, contacto estrella, crear proyecto y asignar supervisor.
- **Entregables**: módulos CRM/Projects + formularios UI.
- **Dependencias**: Fase 1.
- **Riesgos**: reglas de unicidad y calidad de datos.

## Fase 3 - Actividades, sub-actividades y asignaciones
- **Objetivo**: planeación operativa por supervisor.
- **Alcance**: catálogo macro, instancias por proyecto, sub-actividades, asignaciones/reasignaciones.
- **Entregables**: módulo actividades + historial de asignaciones.
- **Dependencias**: Fase 2.
- **Riesgos**: definición de estados y transiciones.

## Fase 4 - Time tracking robusto
- **Objetivo**: capturar horas con validaciones críticas.
- **Alcance**: registro de horas, historial, validaciones obligatorias, snapshots de tarifa y costo.
- **Entregables**: módulo time entries + UX de errores/éxitos.
- **Dependencias**: Fase 3 + estructura de tarifas.
- **Riesgos**: política de edición retroactiva no definida.

## Fase 5 - Finanzas, dashboards y KPI
- **Objetivo**: visibilidad de costo/avance/rentabilidad.
- **Alcance**: tarifas por hora, agregados financieros, dashboards por rol.
- **Entregables**: módulo finanzas + dashboards + queries optimizadas.
- **Dependencias**: Fase 4.
- **Riesgos**: performance de consultas sin índices/caché.

## Fase 6 - Notificaciones, reportes y auditoría avanzada
- **Objetivo**: madurez operativa y trazabilidad completa.
- **Alcance**: notificaciones in-app, reportes exportables, visor de auditoría.
- **Entregables**: módulo notifications/reporting/audit.
- **Dependencias**: Fases 1-5.
- **Riesgos**: alcance excesivo; priorizar reportes críticos.

## Riesgos y decisiones pendientes

Decisiones clave antes de cerrar desarrollo:

1. **Cálculo de avance**: manual, automático o híbrido.
2. **Flujo de aprobación de horas**: obligatorio o no en MVP.
3. **Edición retroactiva**: ventana permitida y aprobaciones.
4. **Múltiples responsables por sub-actividad**:
   - MVP recomendado: uno.
   - Fase 2: multi-responsable con distribución de horas.
5. **Contacto estrella**:
   - solo consulta en portal,
   - o notificaciones por correo automáticas.
6. **Ingresos/facturación del proyecto**:
   - necesario para rentabilidad real.
7. **Moneda y tipo de cambio**:
   - definir si habrá multi-moneda.

## Propuesta de stack tecnológico recomendado

- Frontend: React + TypeScript + Vite + TanStack Query + React Hook Form + Zod.
- Backend: NestJS + TypeORM + class-validator + Swagger.
- DB: PostgreSQL.
- Auth: JWT + bcrypt.
- Realtime/async: WebSockets (opcional) + cola (Bull/Redis) para notificaciones.
- Calidad: Jest (unit/e2e), ESLint, Prettier, Husky.
- Observabilidad: logs estructurados + health checks.

## Estructura de carpetas sugerida

```txt
backend/src/
  common/
  modules/
    auth/
    users/
    crm/
    projects/
    activities/
    assignments/
    time-tracking/
    finance/
    dashboard/
    notifications/
    reports/
    audit/
  database/
    migrations/

frontend/src/
  pages/
    direccion/
    supervisor/
    responsable/
  components/
    common/
    forms/
    tables/
    charts/
  modules/
    auth/
    crm/
    projects/
    activities/
    time-tracking/
    finance/
    dashboard/
  lib/
  hooks/
```

## Backlog inicial técnico (arranque)

1. Implementar RBAC backend + route guards frontend.
2. CRUD clientes/contactos con soporte de múltiples contactos estrella.
3. Crear proyecto con supervisor y actividades macro.
4. Crear sub-actividad y asignación de responsable.
5. Registrar horas con descripciones obligatorias.
6. Resolver tarifa vigente y calcular costo snapshot.
7. Dashboard mínimo de Dirección (avance/costo/rentabilidad).
8. Dashboard Supervisor (equipo/vencidas/carga).
9. KPI Responsable (horas, cumplimiento).
10. Bitácora de cambios críticos.

## Orden recomendado de implementación

- Orden técnico recomendado: `Auth -> CRM -> Proyectos -> Actividades -> Time Tracking -> Finanzas -> Dashboards -> Notificaciones/Auditoría avanzada`.
- Evitar construir dashboards antes de cerrar reglas de captura y cálculo.
- Asegurar pruebas e2e del flujo principal en cada fase para evitar deuda funcional.

## Avance de implementación (2026-04-15)

Cambios ya implementados en código (backend/frontend):

1. **Time tracking manual con campos obligatorios**
   - DTO `CreateManualTimeDto` ahora exige:
     - `descripcionSubactividad`
     - `descripcionTrabajo`
   - Frontend `ActividadesPage` agrega ambos campos en modal de registro manual y bloquea guardar si están vacíos.

2. **Costo por hora snapshot en registro de tiempo**
   - `TimeEntry` ahora guarda:
     - `tarifaHoraSnapshot`
     - `costoTotal`
     - descripciones del registro.
   - En `ActivitiesService.addManualTime`:
     - calcula `costoTotal = horas * tarifaHonorariosHora`.
     - bloquea registro si el usuario no tiene tarifa válida (> 0).

3. **Validaciones operativas adicionales en registro manual**
   - Bloquea registro si actividad está `COMPLETADA` o `DADA_BAJA`.
   - Si la actividad tiene proyecto, valida que la fecha del registro caiga dentro del rango del proyecto.

4. **Timer stop con costo snapshot**
   - `ActivitiesService.stopTimer` ahora calcula y guarda snapshot de tarifa y costo del bloque medido.
   - Nota: la captura obligatoria de descripciones para flujo de timer queda pendiente para siguiente iteración UX/API.

5. **Contacto estrella multi-selección por empresa**
   - `ContactsService` permite múltiples contactos con `esPrincipal=true`.
   - La UI y API mantienen el marcado de cada contacto sin desmarcar automáticamente a otros.

6. **Catálogo y plantilla de actividades base por proyecto**
   - Se implementó catálogo editable de actividades base con endpoints:
     - `GET/POST/PATCH/DELETE /projects/catalog/activities`
   - Se implementó plantillas reutilizables de selección de actividades:
     - `GET/POST /projects/templates/activity-sets`
   - Al crear proyecto (`POST /projects`) se acepta:
     - `selectedActivityCatalogIds` (checkboxes seleccionados),
     - `activityTemplateId` (aplicar plantilla),
     - `saveActivityTemplateName` (guardar selección para reuso),
     - `idSupervisorAsignado` (supervisor del proyecto).
   - Se generan actividades base activas por proyecto en `proyecto_actividades_base`.

7. **Gestión operativa de actividades base aprobadas**
   - Endpoints para flujo supervisor/dirección:
     - `GET /projects/:id/base-activities`
     - `POST /projects/:id/base-activities`
     - `POST /projects/:id/base-activities/:baseActivityId/assign`
   - La asignación crea una actividad operativa inicial para ejecución del responsable.

8. **Pantalla dedicada para Supervisor: tablero de actividades base**
   - Nueva ruta frontend: `/proyectos/actividades-base` (Supervisor/Dirección/Superadmin).
   - Incluye:
     - selector de proyecto,
     - KPIs (actividades base, asignadas, subactividades, completadas, horas),
     - lista detallada por actividad base,
     - asignación de responsable por actividad base,
     - creación explícita de subactividades operativas.
   - Endpoints backend usados:
     - `GET /projects/:id/base-activities/board`
     - `POST /projects/:id/base-activities/:baseActivityId/assign`
     - `POST /projects/:id/base-activities/:baseActivityId/subactivities`

9. **Subactividades explícitas con jerarquía padre/hija robusta**
   - `actividades` ahora guarda:
     - `idActividadBaseProyecto` para trazar origen funcional por checklist base.
     - `idActividadPadre` para separar raíz vs subactividad y evitar render incorrecto en lista principal.
   - La creación de subactividad valida que:
     - el padre exista, esté activo y pertenezca al mismo proyecto/actividad base;
     - no se permitan niveles de anidación > 1 (subactividad de subactividad).

10. **Integración en modal "Nueva actividad"**
   - En `Actividades` al crear una actividad y seleccionar proyecto, la UI carga actividades base aprobadas del proyecto.
   - Se puede elegir una actividad base con selector directo (checkboxes se mantienen en creación de proyecto).
   - Al seleccionar una actividad base:
     - se asocia `idActividadBaseProyecto` al registro,
     - se sugiere título de ejecución,
     - si ya existe responsable en la actividad base, se propone para asignación.
   - Se agregó acceso directo al tablero de gestión de actividades base desde el modal.

11. **Filtro operativo por actividad base en módulo Actividades**
   - Se añadió filtro `Actividad base` en la barra principal de `Actividades`.
   - El filtro se habilita al seleccionar proyecto y consulta actividades base del proyecto.
   - `POST /activities/query` soporta `idActividadBaseProyecto` para filtrado backend.

12. **Autogeneración de tareas para supervisor**
   - Al crear proyecto con `idSupervisorAsignado` y checklist de actividades base:
     - se crean actividades base del proyecto,
     - se generan tareas semilla en `actividades` asociadas a cada actividad base,
     - quedan visibles automáticamente para el supervisor.

13. **Refactor UI/UX de subactividades en tarjetas operativas**
   - Se separó arquitectura de componentes:
     - `ActivityCard` (actividad principal),
     - `SubactivitySection` (acordeón y resumen),
     - `SubactivityItem` (fila compacta hija),
     - `SubactivityForm` (alta integrada).
   - Se rediseñó en dark mode con mejor jerarquía visual y menor ruido:
     - actividad principal dominante,
     - subactividades compactas como elementos hijos,
     - chips de estado, iniciales de responsable/supervisor y vacío guiado.
   - Se aplicaron microinteracciones con Motion/Framer style:
     - expandir/colapsar sección,
     - aparición de subactividad,
     - transición empty/lista.
   - Endpoint utilizado: `POST /projects/:id/base-activities/:baseActivityId/subactivities` con `idActividadPadre` explícito.

Estado de build:
- Backend compila correctamente.
- Frontend mantiene errores TypeScript preexistentes en archivos no modificados por este cambio:
  - `src/pages/admin/UserProfilePage.tsx`
  - `src/pages/crm/CompanyDetailPage.tsx`
