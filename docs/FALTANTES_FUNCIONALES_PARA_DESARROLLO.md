# Faltantes Funcionales para Desarrollo (Checklist)

Checklist operativo para cerrar puntos ciegos antes y durante implementación.

## Avance aplicado (2026-04-15)

- Implementado:
  - registro manual de horas con descripciones obligatorias de sub-actividad y trabajo realizado;
  - validación de tarifa por hora vigente (en el modelo actual: `tarifaHonorariosHora` del usuario);
  - cálculo y persistencia de `costoTotal` por registro;
  - soporte de múltiples contactos estrella (`esPrincipal`) por empresa.
  - catálogo de actividades base para proyecto con CRUD backend;
  - selección de actividades base con checkbox en creación de proyecto;
  - guardado/aplicación de plantilla de actividades base;
  - asignación de supervisor al proyecto y endpoints para asignar actividad base a responsable.
  - tablero dedicado de gestión de actividades base por proyecto (Supervisor/Dirección);
  - creación explícita de subactividades por actividad base con seguimiento de estado y horas.
  - integración del selector de actividad base aprobada dentro del modal "Nueva actividad" en `Actividades`.
  - vista de `Empresa > Proyectos` ahora muestra cantidad y muestra parcial de actividades base guardadas por proyecto.
  - filtro en `Actividades` por `Actividad base` (además de empresa/proyecto/estado) con soporte backend real.
  - al crear proyecto con supervisor + checklist, se generan automáticamente tareas semilla para el supervisor.
  - en tarjetas de `Actividades`, la sección de subactividades usa datos reales y jerarquía padre/hija explícita (`idActividadPadre`), con UI modular (`SubactivitySection`, `SubactivityItem`, `SubactivityForm`) y animaciones sutiles.
  - edición inline en subactividades (manteniendo diseño visual de tarjetas) para: `titulo`, `estado`, `responsable`, `supervisor` y `duracionEstimadaHoras` (formato `H:MM` en UI).
- Pendiente inmediato:
  - exigir las dos descripciones también en flujo `timer stop` con UX dedicada;
  - formalizar histórico de tarifas por vigencia (`hourly_rates`) en vez de una sola tarifa por usuario.
  - UI dedicada para que supervisor gestione/edite actividades base ya creadas dentro del detalle del proyecto (post-creación).
  - rediseño visual transversal completo en todas las vistas (se avanzó en creación de proyecto y tablero de actividades base, faltan módulos restantes).

## 1) Reglas de negocio por definir/cerrar

- Definir cálculo oficial de `% avance`:
  - Opción A: basado en horas planeadas vs registradas.
  - Opción B: actualización manual por supervisor.
  - Opción C: híbrido.
- Definir política de edición de horas:
  - Ventana permitida (ej. 24h/72h).
  - Quién puede editar fuera de ventana.
  - Si se requiere aprobación.
- Definir si aprobación de horas entra en MVP o Fase 2.
- Definir umbrales de alerta:
  - Horas máximas por día.
  - Desviación de costo.
  - Retrasos por fecha objetivo.

## 2) Backend (obligatorio)

- Validar en API de time tracking:
  - `subactividad_id` obligatorio y asignada al responsable.
  - `descripcion_subactividad` obligatoria (no vacía).
  - `descripcion_trabajo` obligatoria (no vacía).
  - `horas > 0`.
  - fecha dentro de vigencia del proyecto.
- Resolver `costo_hora` por vigencia de fecha (histórico).
- Bloquear registro si actividad está `COMPLETADO` o `CANCELADO`.
- Agregar bitácora en:
  - edición de horas
  - cambio de costo/hora
  - reasignación de responsable
- Endpoints de dashboard con filtros por rol y periodo.

## 3) Frontend (obligatorio)

- Formularios con validación en tiempo real y mensajes específicos.
- Menú lateral estrictamente por rol (ocultar y proteger ruta).
- Time tracking con:
  - campos obligatorios visibles
  - advertencia por horas altas
  - historial de registros reciente
- Estados UX en pantallas críticas:
  - loading, empty, error, success
- Alertas in-app para asignaciones, vencimientos y bloqueos financieros.

## 4) Seguridad y permisos (obligatorio)

- Dirección:
  - CRUD clientes/proyectos
  - costos por hora
  - reportes globales
- Supervisor:
  - CRUD sub-actividades en proyectos asignados
  - asignación de responsables
  - KPI de su equipo
- Responsable:
  - registrar horas solo en tareas propias
  - ver solo su KPI y sus actividades
- Superadmin:
  - mantenimiento y acciones excepcionales

## 5) Datos y reportes (obligatorio)

- Definir fuente para `monto facturado` por proyecto (necesario para rentabilidad).
- Definir si reportes permiten exportación CSV/XLSX en MVP.
- Definir periodicidad de refresco de dashboards (tiempo real o batch corto).

## 6) Criterios de salida a producción

- Pruebas e2e del flujo principal:
  - Dirección crea proyecto
  - Supervisor crea sub-actividad
  - Responsable registra horas
  - Dirección ve costo y avance
- Pruebas de permisos por rol en rutas y endpoints.
- Monitoreo de errores en APIs de registro de horas y dashboards.
