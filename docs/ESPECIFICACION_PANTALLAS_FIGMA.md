# Especificación de Pantallas Lista para Figma

Documento UX/UI operativo para diseño de layouts, componentes, estados y microcopy del sistema por roles.

## 1) Guía global de diseño

## Estructura base de aplicación (todas las pantallas autenticadas)

- **Header fijo**:
  - Logo y nombre del sistema.
  - Selector de periodo global (cuando aplique).
  - Buscador global (cliente/proyecto/actividad).
  - Centro de notificaciones.
  - Menú de perfil.
- **Menú lateral fijo por rol**:
  - Íconos + texto.
  - Estado activo visible.
  - Colapsable en desktop; drawer en mobile.
- **Área de contenido**:
  - Encabezado de módulo (título + breadcrumb + acciones primarias).
  - Bloques de KPI.
  - Bloques de visualización (tablas, gráficas, formularios).

## Componentes base (Design System)

- Botones: `Primario`, `Secundario`, `Ghost`, `Peligro`.
- Campos: texto, textarea, fecha, select, multi-select, checkbox, buscador con autocompletado.
- Tarjetas KPI con:
  - Título
  - Valor principal
  - Variación vs periodo anterior
  - Semáforo opcional
- Tabla con:
  - Columnas configurables
  - Ordenamiento
  - Filtros inline
  - Paginación
  - Estado vacío por contexto
- Badges de estado:
  - `Pendiente`, `En proceso`, `En revisión`, `Completado`, `Bloqueado`, `Cancelado`
- Alertas: info, warning, error, success.
- Modales:
  - Confirmación simple
  - Formulario contextual
  - Rechazo con motivo obligatorio

## 2) Pantallas por rol

## Dirección

### D1 - Dashboard Ejecutivo

**Objetivo**
- Monitorear salud general de proyectos en avance, costo y rentabilidad.

**Layout**
- Header global.
- Menú lateral Dirección.
- Fila 1: 4 tarjetas KPI
  - Proyectos activos
  - Avance promedio
  - Costo acumulado
  - Margen promedio
- Fila 2: 2 gráficas
  - Avance por proyecto
  - Costo real vs presupuesto
- Fila 3: tabla de proyectos con acciones rápidas.

**Acciones principales**
- `Crear proyecto`
- `Ver detalle`
- `Exportar reporte`

**Filtros**
- Cliente, supervisor, estado, fecha inicio/fin.

**Estados vacíos**
- "Aún no hay proyectos activos. Crea tu primer proyecto para comenzar a medir avance y costo."

**Estados de error**
- "No pudimos cargar el dashboard. Reintenta en unos segundos."

### D2 - Clientes y Contactos

**Objetivo**
- Mantener cartera y contacto estrella para comunicación externa.

**Layout**
- Split view:
  - Izquierda: lista de clientes.
  - Derecha: ficha de cliente + pestañas (`Datos`, `Contactos`, `Proyectos`).

**Formulario contacto**
- Nombre, correo, cargo, teléfono.
- Checkbox `Contacto Estrella`.

**Modal crítico**
- Cambio de contacto estrella:
  - "Este cambio actualizará el contacto principal para avances externos. ¿Deseas continuar?"

**Validaciones UX**
- Correo con formato válido.
- Se pueden marcar varios contactos estrella por cliente.

### D3 - Crear/Editar Proyecto

**Objetivo**
- Configurar proyecto listo para operación.

**Layout**
- Formulario vertical con sección por bloques:
  - Datos generales
  - Asignación
  - Planeación inicial

**Campos**
- Cliente, nombre del proyecto, fecha inicio, fecha fin, supervisor, actividades macro (multi-select).

**Mensajes de validación**
- "La fecha final debe ser igual o posterior a la fecha de inicio."
- "Selecciona al menos una actividad macro."
- "Asigna un supervisor para continuar."

### D4 - Finanzas (Costo por hora)

**Objetivo**
- Mantener costos vigentes por empleado para cálculo automático.

**Layout**
- Tabla editable:
  - Empleado
  - Costo por hora
  - Vigencia desde
  - Vigencia hasta
  - Estado

**Alerta importante**
- "Hay responsables asignados sin costo por hora vigente. Los registros de tiempo no podrán consolidar costo."

---

## Supervisor

### S1 - Dashboard de Supervisión

**Objetivo**
- Monitorear avance de su equipo y detectar desviaciones.

**Layout**
- Fila KPI:
  - Sub-actividades activas
  - En tiempo
  - Vencidas
  - Horas del equipo
- Zona principal:
  - Kanban de sub-actividades por estado
  - Panel lateral de carga por responsable

**Acciones**
- `Nueva sub-actividad`
- `Reasignar responsable`
- `Cambiar estado`

**Estado vacío**
- "No tienes sub-actividades activas en este periodo."

### S2 - Planeación de Sub-actividades

**Objetivo**
- Desglosar actividades macro en tareas ejecutables.

**Layout**
- Tabla jerárquica:
  - Proyecto > Actividad Macro > Sub-actividad.
- Barra de filtros:
  - Proyecto, responsable, estado, prioridad.

**Modal: Crear sub-actividad**
- Campos: actividad macro padre, nombre, responsable, prioridad, fecha objetivo, descripción técnica.

**Validaciones UX**
- Responsable obligatorio.
- Fecha objetivo dentro del rango del proyecto.

### S3 - KPI del Equipo

**Objetivo**
- Evaluar desempeño por responsable.

**Layout**
- Gráfica comparativa (barras): horas planeadas vs reales.
- Tabla KPI:
  - Responsable
  - Actividades completadas
  - Horas registradas
  - Cumplimiento (%)
  - Alertas

**Estado error**
- "No se pudo actualizar el KPI del equipo. Reintenta o contacta al administrador."

---

## Responsable

### R1 - Time Tracking (pantalla núcleo)

**Objetivo**
- Registrar tiempo de forma rápida y con datos de calidad.

**Layout**
- Bloque superior: KPI personal rápido
  - Horas hoy
  - Horas semana
  - Actividades pendientes
- Bloque central: Formulario de registro de horas
- Bloque inferior: Historial de registros recientes

**Formulario obligatorio**
- Proyecto (auto filtrado)
- Actividad macro (contextual)
- Sub-actividad
- Fecha
- Horas
- Descripción de sub-actividad (obligatoria)
- Descripción de trabajo realizado (obligatoria)

**Botones**
- `Guardar registro`
- `Guardar y continuar`

**Mensajes de validación**
- "Describe la sub-actividad para continuar."
- "Describe el trabajo realizado en este bloque de horas."
- "Las horas deben ser mayores a 0."
- "No puedes registrar horas en actividades completadas o canceladas."

**Alertas preventivas**
- "Has registrado más de 12 horas hoy. Verifica antes de guardar."

### R2 - Mis Actividades

**Objetivo**
- Ver tareas asignadas y su contexto técnico.

**Layout**
- Lista tipo tabla o tarjetas:
  - Sub-actividad
  - Proyecto
  - Estado
  - Fecha objetivo
  - Prioridad
- Panel detalle:
  - Descripción técnica
  - Historial de horas

### R3 - Mi KPI

**Objetivo**
- Dar visibilidad personal de desempeño sin exponer datos de terceros.

**Layout**
- Tarjetas:
  - Cumplimiento semanal
  - Productividad (avance/hora)
  - Puntualidad de registro
- Gráfica de tendencia semanal.

**Estado vacío**
- "Aún no hay registros suficientes para calcular tu KPI."

## 3) Estados UX transversales

## Carga (skeleton)

- Tablas con filas skeleton.
- Tarjetas KPI con placeholders.
- Botones deshabilitados durante acciones críticas.

## Vacío

- Mensaje contextual + CTA:
  - "No hay datos para este filtro."
  - Botón sugerido: `Limpiar filtros` o `Crear`.

## Error recuperable

- Bloque de error con:
  - Mensaje claro
  - Acción `Reintentar`
  - Código de referencia opcional para soporte

## Éxito

- Toast breve:
  - "Registro guardado correctamente."
  - "Sub-actividad creada y asignada."

## 4) Microcopy recomendado

## Botones

- `Crear proyecto`
- `Guardar borrador`
- `Crear y asignar`
- `Registrar horas`
- `Enviar a revisión`
- `Aprobar`
- `Rechazar`
- `Exportar`

## Confirmaciones

- "¿Deseas guardar este registro de horas?"
- "¿Confirmas cambiar el contacto estrella?"
- "Esta acción puede afectar los KPI del proyecto. ¿Continuar?"

## Errores de validación

- "Este campo es obligatorio."
- "Formato no válido."
- "No tienes permisos para esta acción."
- "No existe costo por hora vigente para la fecha seleccionada."

## Avisos de negocio

- "No se puede cerrar el proyecto con sub-actividades pendientes."
- "La rentabilidad está por debajo del umbral definido."
- "Hay registros pendientes de revisión."

## 5) Interacciones críticas para prototipo Figma

- Flujo completo Dirección -> Supervisor -> Responsable -> Dirección (retorno de costo).
- Crear proyecto con validaciones de fecha y asignación.
- Crear sub-actividad y asignación a responsable.
- Registro de horas con validaciones obligatorias.
- Visualización de costo acumulado y rentabilidad en dashboard Dirección.
- Estados de error y vacío en dashboards y tablas.

## 6) Recomendaciones de handoff a desarrollo

- Cada pantalla debe tener variantes por rol y por estado (`default`, `loading`, `empty`, `error`).
- Definir tokens de color por estado de negocio (no solo estético).
- Documentar componentes con propiedades (inputs/outputs) para evitar ambigüedad entre diseño y frontend.
- Alinear naming de campos de formulario con DTO/API para reducir retrabajo.
