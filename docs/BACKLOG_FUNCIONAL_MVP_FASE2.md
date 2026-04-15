# Backlog Funcional Priorizado (MVP vs Fase 2)

Documento base para planificación de producto, UX/UI, desarrollo y QA del sistema de gestión de proyectos por tiempo, costo y avance.

## 1) Objetivo del backlog

- Definir alcance ejecutable por incrementos (MVP y Fase 2).
- Alinear reglas de negocio entre Dirección, Supervisor y Responsable.
- Traducir necesidades operativas en historias de usuario con criterios de aceptación verificables.

## 2) Supuestos funcionales

- El sistema usa RBAC con tres roles primarios: `DIRECCION`, `SUPERVISOR`, `RESPONSABLE` (más `SUPERADMIN` técnico).
- El cálculo de costo se deriva de horas registradas por actividad y costo por hora vigente del empleado.
- El registro de tiempo es la fuente primaria para KPI operativos y financieros.

## 3) Épicas y prioridades

## MVP (imprescindible para operación)

### Épica M1 - Base organizacional y seguridad de acceso

**Historia M1.1 - Login por rol**
- Como usuario del sistema, quiero iniciar sesión según mi rol para ver solo los módulos que me corresponden.
- Criterios de aceptación:
  - Dado un usuario válido, cuando inicia sesión, entonces accede al menú de su rol.
  - Dado un usuario sin permisos a un módulo, cuando intenta acceder por URL directa, entonces el sistema bloquea acceso con error de permisos.
  - Se registra evento de autenticación en bitácora.

**Historia M1.2 - Menú dinámico por rol**
- Como Dirección/Supervisor/Responsable, quiero un menú lateral adaptado para navegar sin fricción.
- Criterios de aceptación:
  - Dirección ve módulos estratégicos (Clientes, Proyectos, Finanzas, Reportes).
  - Supervisor ve módulos tácticos (Mis Proyectos, Planeación, Seguimiento, KPI equipo).
  - Responsable ve módulos operativos (Time Tracking, Mis Actividades, Mi KPI).

### Épica M2 - CRM mínimo para crear proyectos

**Historia M2.1 - Alta de cliente**
- Como Dirección, quiero registrar clientes para asociar proyectos.
- Criterios de aceptación:
  - El formulario valida campos obligatorios y evita duplicados por RFC/NIT.
  - El cliente queda disponible en selector de proyectos.

**Historia M2.2 - Gestión de contactos y contacto estrella**
- Como Dirección, quiero registrar contactos y marcar un contacto estrella para el seguimiento externo.
- Criterios de aceptación:
  - Un contacto se puede crear, editar, activar/inactivar.
  - Puede haber varios `Contacto Estrella` activos por cliente.
  - Al cambiar el contacto estrella, el sistema solicita confirmación.

### Épica M3 - Configuración de proyecto y actividades macro

**Historia M3.1 - Crear proyecto**
- Como Dirección, quiero crear proyectos con fechas, supervisor y actividades macro para iniciar operación.
- Criterios de aceptación:
  - Fecha final no puede ser menor a fecha de inicio.
  - Debe existir un supervisor asignado.
  - Debe seleccionarse al menos una actividad macro.
  - El proyecto inicia en estado `PENDIENTE`.

**Historia M3.2 - Asignación de supervisor**
- Como Dirección, quiero asignar supervisor para delegar descomposición operativa.
- Criterios de aceptación:
  - Solo usuarios con rol supervisor aparecen como asignables.
  - El supervisor recibe notificación de asignación.

### Épica M4 - Planeación operativa por supervisor

**Historia M4.1 - Crear sub-actividades**
- Como Supervisor, quiero desglosar actividades macro en sub-actividades para ejecutar trabajo real.
- Criterios de aceptación:
  - Cada sub-actividad pertenece a una actividad macro.
  - Campos obligatorios: nombre, responsable, fecha objetivo.
  - Fecha objetivo debe estar dentro del rango del proyecto.

**Historia M4.2 - Asignar responsables**
- Como Supervisor, quiero asignar responsables para distribuir carga.
- Criterios de aceptación:
  - Solo se pueden asignar usuarios activos con rol responsable.
  - El responsable recibe notificación inmediata.

**Historia M4.3 - Descripción técnica colaborativa**
- Como Supervisor o Responsable, quiero añadir descripción técnica de la sub-actividad para alinear ejecución.
- Criterios de aceptación:
  - Ambos roles pueden editar la descripción técnica.
  - El sistema guarda autor y fecha de cada edición.

### Épica M5 - Time Tracking obligatorio y trazable

**Historia M5.1 - Registrar horas**
- Como Responsable, quiero registrar horas en mis sub-actividades para reportar avance real.
- Criterios de aceptación:
  - Campos obligatorios: fecha, horas, sub-actividad, descripción de sub-actividad y descripción del trabajo realizado.
  - No se permite guardar si falta cualquier campo obligatorio.
  - Horas deben ser mayores a 0.

**Historia M5.2 - Restricciones de registro**
- Como sistema, quiero validar consistencia temporal del registro para proteger la calidad de datos.
- Criterios de aceptación:
  - No se permite registrar horas en actividades canceladas o completadas.
  - La fecha del registro debe estar dentro del periodo del proyecto.
  - Configurable: alertar o bloquear cuando horas por día excedan umbral (ej. 12h).

### Épica M6 - Cálculo de costos y visibilidad ejecutiva

**Historia M6.1 - Configurar costo por hora**
- Como Dirección, quiero definir costo por hora por empleado para calcular costo real.
- Criterios de aceptación:
  - Costo por hora no puede ser cero o negativo.
  - Se guarda vigencia del costo (desde/hasta).
  - Si un responsable asignado no tiene costo vigente, el sistema muestra alerta operativa.

**Historia M6.2 - Costo automático por registro**
- Como sistema, quiero calcular costo por registro para actualizar costo real del proyecto.
- Criterios de aceptación:
  - Formula: `costo_registro = horas * costo_hora_vigente`.
  - El costo se actualiza en agregados de sub-actividad, actividad y proyecto.
  - Si no existe costo vigente para la fecha del registro, el sistema bloquea guardado y notifica.

**Historia M6.3 - Dashboard Dirección**
- Como Dirección, quiero visualizar avance, costo y rentabilidad por proyecto para tomar decisiones.
- Criterios de aceptación:
  - El tablero muestra avance %, horas totales, costo total y margen.
  - Permite filtrar por cliente, supervisor, estado y rango de fechas.
  - Incluye alerta visual por desviación de costo.

### Épica M7 - KPI operativos y de desempeño

**Historia M7.1 - KPI del Supervisor**
- Como Supervisor, quiero ver KPI del equipo para gestionar desempeño y cuellos de botella.
- Criterios de aceptación:
  - Visualiza cumplimiento por responsable, horas registradas y tareas vencidas.
  - Puede filtrar por proyecto y rango de fechas.

**Historia M7.2 - KPI del Responsable**
- Como Responsable, quiero ver mi KPI para autogestionar productividad.
- Criterios de aceptación:
  - Muestra horas semana, cumplimiento de fechas y avance propio.
  - No muestra costos globales ni datos de otros responsables.

## Fase 2 (mejoras de madurez)

### Épica F2.1 - Flujo de revisión y aprobación de horas

**Historia F2.1.1 - Envío a revisión**
- Como Responsable, quiero enviar mis registros a revisión para control de calidad.
- Criterios de aceptación:
  - El registro cambia de estado a `EN_REVISION`.
  - El Supervisor recibe bandeja de revisión.

**Historia F2.1.2 - Aprobar/rechazar registro**
- Como Supervisor, quiero aprobar o rechazar registros para consolidar datos de costo.
- Criterios de aceptación:
  - Rechazo exige motivo obligatorio.
  - El historial guarda quién revisó, cuándo y resultado.

### Épica F2.2 - Portal de contacto estrella (cliente)

**Historia F2.2.1 - Vista externa simplificada**
- Como Contacto Estrella, quiero ver avances sin acceder a información interna sensible.
- Criterios de aceptación:
  - Solo muestra progreso por actividad y hitos relevantes.
  - No expone costos internos ni KPI de empleados.

### Épica F2.3 - Planeación avanzada y capacidad

**Historia F2.3.1 - Carga de trabajo por responsable**
- Como Supervisor, quiero ver capacidad vs carga para evitar sobreasignación.
- Criterios de aceptación:
  - Vista semanal de disponibilidad y carga.
  - Alertas de sobreasignación configurable.

### Épica F2.4 - Analítica y reportes avanzados

**Historia F2.4.1 - Reporte de rentabilidad histórica**
- Como Dirección, quiero comparar rentabilidad por tipo de proyecto para mejorar decisiones comerciales.
- Criterios de aceptación:
  - Exportable a CSV/XLSX.
  - Filtros por cliente, periodo, supervisor y tipo de actividad.

**Historia F2.4.2 - Auditoría completa**
- Como auditor interno, quiero trazabilidad de cambios críticos.
- Criterios de aceptación:
  - Registra cambios en costos por hora, reasignaciones y edición de horas.
  - Consulta filtrable por usuario, fecha y entidad.

## 4) Priorización sugerida por sprint

- Sprint 1: M1, M2
- Sprint 2: M3, M4
- Sprint 3: M5
- Sprint 4: M6
- Sprint 5: M7 + hardening de seguridad y performance
- Fase 2: F2.1-F2.4 según validación con usuarios

## 5) Definición de terminado (DoD) transversal

- Historia implementada con validaciones de backend y frontend.
- Tests mínimos: unitarios de reglas críticas + e2e del flujo principal.
- Control de permisos por rol validado.
- Mensajes UX claros (errores y éxito).
- Evento de auditoría en operaciones críticas.

## 6) Faltantes críticos a cerrar antes de desarrollo completo

- Definir método oficial de cálculo de `% avance` (por horas planeadas, manual o híbrido).
- Definir política de edición retroactiva de horas (ventana, aprobación, bitácora).
- Definir catálogo final de estados de actividad y registro de horas.
- Definir si la revisión/aprobación de horas será MVP o Fase 2.
- Definir umbrales de alertas (costos, retrasos, horas máximas diarias).
