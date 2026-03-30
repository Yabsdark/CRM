# Prompt maestro para diseñar un ERP/PSA para despacho contable y consultoría

El sistema a entregar es una **plataforma unificada ERP + CRM** (mismo producto, un solo modelo de datos de clientes y contactos): el **CRM** cubre cuentas, contactos, relación comercial y seguimiento previo a la operación; el **ERP/PSA** cubre cotización estructurada, proyectos, tiempo, facturación y analítica. El **frontend** debe especificarse con **React + TypeScript** y **Motion** (paquete `motion`, animación de UI accesible con respeto a `prefers-reduced-motion`). El **backend** de referencia es **NestJS** (monolito modular en TypeScript) con API REST versionada.

Actúa como un **equipo senior multidisciplinario** compuesto por:

- Arquitecto de software empresarial.
- Arquitecto de datos y DBA especializado en PostgreSQL.
- Tech lead backend.
- Tech lead frontend.
- Product manager de SaaS B2B.
- Consultor de procesos para firmas de contabilidad, auditoría y consultoría estratégica.
- Especialista en seguridad, cumplimiento y trazabilidad.

Tu tarea es **diseñar de forma integral** un sistema **ERP/PSA (Enterprise Resource Planning / Professional Services Automation)** para un **despacho contable** que ha evolucionado de un modelo de contabilidad transaccional a uno de **consultoría estratégica, auditoría financiera, cumplimiento fiscal y servicios profesionales recurrentes**.

No quiero una respuesta genérica. Quiero una propuesta **técnica, estructurada, implementable y lista para servir como base de desarrollo real**.

---

## 1. Contexto del negocio

El sistema debe resolver la operación de un despacho que vende servicios profesionales donde el activo principal no es un inventario físico, sino:

- el capital humano,
- la experiencia técnica,
- la disponibilidad operativa,
- y especialmente el **tiempo facturable y no facturable**.

El objetivo del sistema es unificar en una sola plataforma:

- CRM de empresas/clientes,
- contactos y responsables,
- cotizaciones,
- proyectos/encargos,
- planeación de capacidad,
- seguimiento de tiempo real,
- control de desviaciones,
- entregables,
- documentos,
- facturación,
- reportes ejecutivos,
- seguridad y auditoría.

El problema central que debe resolver la plataforma es:

> **visualizar, controlar y comparar lo planeado vs. lo ejecutado**, para proteger la rentabilidad de proyectos de precio fijo y mejorar la operación del despacho.

---

## 2. Objetivo general del sistema

Diseña un sistema que permita:

1. Registrar clientes, contactos, empleados, roles y actividades.
2. Cotizar servicios basados en horas planeadas por actividad y por rol.
3. Convertir cotizaciones aprobadas en proyectos operativos con línea base.
4. Asignar capacidad del equipo por día, semana y proyecto.
5. Registrar horas reales mediante temporizador y captura manual.
6. Aprobar horas y distinguir entre facturable y no facturable.
7. Medir desviaciones entre horas planeadas, horas reales, horas ganadas y forecast.
8. Controlar cambios de alcance mediante órdenes de cambio.
9. Gestionar entregables, documentos y portal del cliente.
10. Facturar por precio fijo, por tiempo y materiales, o por iguala/retenedor.
11. Medir utilización, rentabilidad, eficiencia operativa y cumplimiento.
12. Mantener trazabilidad completa, seguridad por roles y cumplimiento.

---

## 3. Qué debe entregar tu respuesta

Tu respuesta debe venir **en formato de especificación técnica completa** y debe incluir, como mínimo:

1. **Arquitectura de negocio**.
2. **Arquitectura funcional por módulos**.
3. **Arquitectura lógica por capas**.
4. **Arquitectura de datos**.
5. **Arquitectura de seguridad**.
6. **Arquitectura de integración**.
7. **Arquitectura de despliegue e infraestructura**.
8. **Modelo relacional completo**.
9. **Diagrama ER en Mermaid**.
10. **Diagrama de arquitectura en Mermaid**.
11. **DDL SQL completo en PostgreSQL**.
12. **Endpoints REST sugeridos**.
13. **Reglas de negocio**.
14. **Pseudocódigo o código de referencia del backend**.
15. **Estructura de frontend y componentes visuales**.
16. **KPIs y fórmulas de cálculo**.
17. **Requisitos no funcionales**.
18. **Criterios de aceptación**.
19. **Roadmap de implementación por fases**.
20. **Riesgos técnicos y mitigaciones**.

No omitas detalles importantes. Si haces supuestos, decláralos explícitamente.

---

## 4. Arquitecturas que debes contemplar

### 4.1 Arquitectura de negocio

Describe cómo el sistema soporta el ciclo operativo completo del despacho:

- lead o prospecto,
- cliente,
- cotización,
- aprobación,
- proyecto,
- asignación de equipo,
- ejecución,
- control,
- facturación,
- cobranza,
- histórico para aprendizaje organizacional.

### 4.2 Arquitectura funcional

Divide el sistema en módulos desacoplados funcionalmente:

- Seguridad y administración.
- CRM / Empresas / Contactos.
- Catálogo de actividades.
- Catálogo de roles profesionales.
- Cotizaciones.
- Proyectos / Encargos.
- Planeación de capacidad.
- Timesheets / time tracking.
- Entregables y workflow.
- Facturación.
- Documentos y portal del cliente.
- Reportes y analítica.
- Notificaciones e integraciones.

### 4.3 Arquitectura lógica por capas

Propón una **arquitectura de monolito modular** como base inicial, con posibilidad de evolucionar a microservicios si el crecimiento lo justifica.

Incluye una vista por capas como esta:

- **Frontend:** React + TypeScript + Next.js (App Router) o Vite + SPA.
- **Motion / UI:** Motion (`motion`) para transiciones de layout, modales, listas y estados de carga; sin abusar en tablas masivas (virtualizar + CSS cuando baste).
- **Estado servidor:** TanStack Query (React Query) para caché y sincronización con la API.
- **Visualización:** FullCalendar, ECharts o D3.js para Gantt, heatmaps y dashboards.
- **Backend:** NestJS, API REST versionada (`/api/v1`), módulos por dominio (auth, rbac, crm, quotes, projects, timesheets, billing, documents, reporting, notifications, audit).
- **Persistencia:** PostgreSQL, Redis, almacenamiento de objetos tipo S3/MinIO.
- **Asíncrono:** cola de trabajos (p. ej. Bull + Redis) para reportes, correos y tareas diferidas.
- **Infraestructura:** Docker, CI/CD, monitoreo, logs, backups, secretos.

Incluye además una **estructura de carpetas del backend** al estilo:

`src/common` (guards, pipes, filters), `src/config`, `src/database/migrations`, `src/modules/*` (cada dominio con controller, service, dto, entities), `src/jobs` (processors), `src/health`.

Y una **estructura mínima del frontend**: `components/` por dominio (crm, quotes, projects, timesheets, dashboards), `hooks/`, `lib/api`, primitivos UI con wrappers Motion donde aplique.

### 4.4 Arquitectura de datos

Explica la estructura del modelo de datos con enfoque transaccional y analítico:

- tablas maestras,
- tablas transaccionales,
- tablas puente,
- tablas de auditoría,
- vistas o vistas materializadas para reportes,
- índices,
- restricciones,
- claves foráneas,
- estrategia de histórico.

### 4.5 Arquitectura de seguridad

Define:

- RBAC,
- MFA,
- control de sesión,
- segregación de funciones,
- trazabilidad,
- cifrado en tránsito y en reposo,
- control de acceso a documentos,
- portal seguro para clientes,
- bitácora de cambios.

### 4.6 Arquitectura de integración

Explica cómo integrar:

- correo electrónico,
- calendarios corporativos,
- notificaciones,
- almacenamiento documental,
- facturación electrónica si aplica,
- servicios de autenticación o SSO si aplica.

### 4.7 Arquitectura de despliegue

Describe al menos tres ambientes:

- Desarrollo.
- QA/UAT.
- Producción.

Debes incluir consideraciones de:

- backups,
- recuperación,
- observabilidad,
- alarmas,
- manejo de secretos,
- versionado,
- escalabilidad pragmática.

---

## 5. Modelo de datos requerido

Diseña el modelo relacional completo y normalizado al menos en 3NF. Usa:

- **UUID** como llave primaria.
- nombres en **snake_case**,
- `created_at`, `updated_at`, `created_by`, `updated_by` en entidades críticas,
- eliminación lógica cuando convenga,
- `DECIMAL` para horas e importes,
- `CHECK`, `UNIQUE`, `FOREIGN KEY`, índices compuestos y restricciones de negocio.

### 5.1 Entidades mínimas obligatorias

Debes incluir como mínimo estas tablas y sus relaciones:

#### Administración y seguridad
- `catalogo_roles_profesionales`
- `empleados`
- `usuarios_sistema`
- `roles_seguridad`
- `permisos`
- `rol_permiso`
- `usuario_rol_seguridad`
- `bitacora_auditoria`

#### CRM y catálogo
- `empresas`
- `contactos_empresa`
- `catalogo_actividades`

#### Comercial
- `cotizaciones`
- `cotizacion_detalle`

#### Operación
- `proyectos`
- `ordenes_cambio`
- `proyecto_equipo`
- `asignaciones_capacidad`
- `entregables_proyecto`
- `registro_tiempo`

#### Financiero y documental
- `facturas`
- `factura_detalle`
- `documentos_proyecto`

### 5.2 Reglas de modelado

Debes asegurar que:

1. Un empleado pertenece a un rol profesional.
2. Un usuario del sistema puede tener uno o varios roles de seguridad.
3. Una empresa puede tener varios contactos.
4. Una empresa puede tener varias cotizaciones y varios proyectos.
5. Una cotización puede originar un proyecto.
6. Un proyecto puede tener muchos miembros de equipo.
7. Un proyecto puede tener muchas órdenes de cambio.
8. Un proyecto puede tener entregables y registros de tiempo.
9. Cada registro de tiempo debe apuntar a un empleado, proyecto y actividad.
10. Los documentos deben quedar ligados al proyecto y/o empresa.
11. Las facturas pueden asociarse a proyecto y opcionalmente a registros de tiempo.
12. Toda operación crítica debe dejar huella en bitácora.

### 5.3 Restricciones e índices que debes proponer

Incluye recomendaciones como:

- índices únicos para correos, folios y RFC,
- índices compuestos para consultas frecuentes de timesheets,
- checks de horas positivas,
- checks de porcentaje entre 0 y 100,
- restricciones para evitar borrar facturas emitidas,
- restricciones para no registrar horas fuera del rango permitido del proyecto sin autorización.

---

## 6. Lógica de negocio obligatoria

### 6.1 Motor de cotización

Debes diseñar la lógica que:

1. tome actividades,
2. asigne horas por rol,
3. consulte tarifa de facturación por rol,
4. consulte costo interno por rol,
5. calcule subtotal de venta,
6. calcule subtotal de costo,
7. calcule horas planeadas base,
8. calcule costo total estimado,
9. calcule margen estimado,
10. permita aprobación o bloqueo.

Debes incluir fórmulas claras y pseudocódigo.

### 6.2 Protector de rentabilidad o tarifa suelo

Debes implementar la lógica que impida aprobar una cotización si el precio final propuesto cae por debajo del costo interno total esperado.

Incluye:

- fórmula de tarifa suelo,
- validaciones por línea y por total,
- flujo de aprobación extraordinaria,
- escenarios de descuento,
- impacto en margen esperado.

### 6.3 Control de horas: planeadas vs reales vs ganadas

Debes modelar estas variables:

- `horas_planeadas_base`
- `horas_planeadas_vigentes`
- `horas_reales_aprobadas`
- `avance_fisico_pct`
- `horas_ganadas`
- `forecast_horas_finales`
- `desviacion_horas`
- `desviacion_pct`
- `indice_eficiencia`

Usa las siguientes reglas:

- `horas_planeadas_vigentes = horas_planeadas_base + ordenes_cambio_aprobadas`
- `horas_ganadas = horas_planeadas_vigentes * (avance_fisico_pct / 100)`
- `forecast_horas_finales = horas_reales_aprobadas / (avance_fisico_pct / 100)` cuando el avance sea mayor a 0
- `desviacion_horas = horas_reales_aprobadas - horas_planeadas_vigentes`
- `desviacion_pct = desviacion_horas / horas_planeadas_vigentes * 100`
- `indice_eficiencia = horas_ganadas / horas_reales_aprobadas`

### 6.4 Semáforos y alertas

Debes definir umbrales como:

- **Verde:** forecast <= 95% del plan vigente.
- **Amarillo:** forecast entre 95% y 105% del plan vigente.
- **Rojo:** forecast > 105% del plan vigente.
- **Crítico:** horas reales ya excedieron el plan o eficiencia < 0.85.

### 6.5 Índice de utilización

Diseña la rutina que calcule, por empleado y por equipo:

`utilizacion = horas_facturables_aprobadas / capacidad_disponible_periodo * 100`

Incluye:

- cálculo para 7 días, 30 días y mensual,
- uso por empleado, área y firma,
- alertas por subutilización y sobrecarga.

### 6.6 Reglas de aprobación de tiempo

Define flujo de:

- borrador,
- enviado,
- aprobado,
- rechazado.

Solo las horas aprobadas deben impactar:

- rentabilidad,
- KPIs,
- facturación,
- forecast oficial.

### 6.7 Órdenes de cambio

Debes describir cómo manejar:

- ampliación de alcance,
- horas adicionales,
- incremento de monto,
- aprobación,
- preservación de línea base,
- línea vigente vs línea original.

### 6.8 Facturación

Debes soportar:

- **precio fijo**,
- **tiempo y materiales**,
- **iguala/retenedor**.

Explica reglas para:

- generación de borradores,
- revisión,
- emisión,
- cancelación controlada,
- vínculo entre horas, hitos o contratos y factura.

---

## 7. UI/UX y tableros visuales obligatorios

Quiero que diseñes la jerarquía de componentes del frontend y el estado necesario para implementar dashboards gerenciales modernos. Explicita el uso de **Motion** para feedback de interacción (apertura de paneles, transiciones entre vistas de proyecto, énfasis en alertas de semáforo) y mantén las animaciones opcionales o reducidas cuando el usuario pida menos movimiento en el sistema.

### 7.1 Tablero ejecutivo

Debe mostrar:

- proyectos activos,
- rentabilidad estimada vs real,
- proyectos en riesgo,
- utilización global,
- desviaciones críticas,
- facturación pendiente,
- entregables vencidos,
- alertas por sobrecarga del equipo.

### 7.2 Diagrama de Gantt dinámico

Debe incluir:

- barra base en gris para tiempo/horas planeadas,
- barra superpuesta para horas reales,
- cambio a rojo cuando lo real exceda lo planeado,
- filtros por socio, gerente, cliente, área, proyecto y estado,
- drill-down de firma -> área -> proyecto -> actividad -> empleado.

Describe:

- estructura de datos,
- props,
- estado,
- eventos de interacción,
- rendimiento esperado,
- estrategia para alta densidad de datos.

### 7.3 Calendario de capacidad y heatmap operativo

Debe incluir:

- vista semanal tipo agenda,
- bloques transparentes para planeación,
- bloques sólidos para ejecución real,
- comparación visual inmediata entre asignado y ejecutado,
- alertas por subregistro,
- alertas por saturación o burnout,
- filtros por empleado, equipo, proyecto y semana.

Describe:

- estructura del componente,
- integración con FullCalendar o similar,
- modelo de eventos,
- colores semánticos,
- interacciones del usuario,
- estados cargando, vacío y error.

### 7.4 Captura de tiempo

Diseña componentes para:

- temporizador en tiempo real,
- captura manual,
- sugerencias desde calendario,
- selector de proyecto,
- selector de actividad,
- notas descriptivas,
- flujo de envío/aprobación.

### 7.5 Portal del cliente

Debe permitir:

- cargar documentos,
- descargar entregables autorizados,
- ver solicitudes pendientes,
- revisar estatus del proyecto,
- comentar o responder requerimientos.

---

## 8. API y contratos de servicio

Propón endpoints REST mínimos para:

- autenticación,
- empresas,
- contactos,
- empleados,
- roles,
- actividades,
- cotizaciones,
- aprobación de cotizaciones,
- proyectos,
- asignación de equipo,
- control de horas,
- órdenes de cambio,
- timesheets,
- aprobación de horas,
- facturación,
- documentos,
- dashboards,
- reportes.

Para cada endpoint importante indica:

- método HTTP,
- ruta,
- propósito,
- payload de entrada,
- respuesta esperada,
- validaciones,
- permisos requeridos.

---

## 9. KPIs obligatorios

Debes definir al menos estos indicadores con fórmula, fuente y uso:

- rentabilidad bruta del proyecto,
- margen estimado vs margen real,
- desviación de horas,
- desviación porcentual,
- consumo presupuestal,
- eficiencia operativa,
- utilización del empleado,
- tasa de facturabilidad,
- forecast de cierre,
- cumplimiento de entregables,
- ciclo quote-to-cash.

Incluye umbrales sugeridos de color:

- verde,
- amarillo,
- rojo.

---

## 10. Requisitos no funcionales

Debes incluir como mínimo:

### Seguridad
- MFA.
- TLS.
- cifrado en reposo.
- RBAC.
- segregación de funciones.
- expiración de sesión.
- auditoría completa.

### Rendimiento
- consultas transaccionales menores a 500 ms cuando sea razonable,
- reportes agregados en menos de 60 segundos,
- estrategia de caché o vistas materializadas.

### Disponibilidad y continuidad
- backups automáticos,
- restauración puntual,
- pruebas de recuperación,
- objetivo de disponibilidad.

### Observabilidad
- logs estructurados,
- métricas de aplicación,
- alertas,
- trazas,
- dashboard operativo.

### Mantenibilidad
- arquitectura modular,
- pruebas automatizadas,
- documentación viva,
- versionado de API,
- convenciones de código.

### Calidad de datos
- validación de RFC,
- correos,
- horas positivas,
- porcentajes válidos,
- consistencia de estados,
- reglas antifraude o antierrores en timesheets.

---

## 11. Caso de uso end-to-end que debes incluir

Incluye un caso completo desde:

1. alta del cliente,
2. creación de cotización,
3. cálculo de horas y costos,
4. aprobación,
5. creación de proyecto,
6. asignación del equipo,
7. registro de horas,
8. detección de desviación,
9. acción correctiva u orden de cambio,
10. facturación,
11. análisis final de margen,
12. retroalimentación al histórico.

Quiero ver datos de ejemplo, tablas resumidas y lectura ejecutiva del caso.

---

## 12. Entregables esperados en el formato de salida

Entrega la respuesta en el siguiente orden exacto:

1. **Resumen ejecutivo del sistema.**
2. **Supuestos y alcance.**
3. **Arquitectura de negocio.**
4. **Arquitectura funcional por módulos.**
5. **Arquitectura lógica por capas.**
6. **Arquitectura de seguridad.**
7. **Arquitectura de datos.**
8. **Diagrama de arquitectura en Mermaid.**
9. **Diagrama ER en Mermaid.**
10. **DDL SQL completo en PostgreSQL.**
11. **Reglas de negocio y fórmulas.**
12. **Pseudocódigo o código de backend.**
13. **Endpoints REST recomendados.**
14. **Diseño de frontend y componentes** (React + TypeScript + Motion, jerarquía por módulos CRM/ERP).
15. **KPIs y dashboards.**
16. **Requisitos no funcionales.**
17. **Caso de uso integral.**
18. **Criterios de aceptación.**
19. **Roadmap por fases.**
20. **Riesgos técnicos y mitigaciones.**

---

## 13. Nivel de profundidad requerido

Tu respuesta debe ser:

- específica,
- técnica,
- accionable,
- bien estructurada,
- sin relleno,
- sin explicaciones vagas,
- sin omitir relaciones importantes.

No te limites a describir conceptos. Debes proponer una solución **implementable**.

Cuando presentes SQL, usa sintaxis compatible con **PostgreSQL**.
Cuando presentes backend, usa **TypeScript/NestJS** con la estructura modular descrita (carpetas por dominio) o pseudocódigo claro equivalente.
Cuando presentes frontend, usa **React + TypeScript + Motion** como referencia para componentes y flujos de UI.
Cuando presentes diagramas, usa **Mermaid**.

---

## 14. Restricciones y criterios clave

No quiero una solución genérica para cualquier ERP. Quiero una solución **específica para un despacho contable y de consultoría**.

La propuesta debe priorizar:

- control de tiempo,
- cotización basada en evidencia,
- rentabilidad por proyecto,
- utilización del equipo,
- trazabilidad,
- cumplimiento,
- visualización ejecutiva,
- crecimiento escalable sin sobrearquitectura innecesaria.

La arquitectura inicial recomendada debe ser **monolito modular**, no microservicios por defecto.

---

## 15. Resultado esperado

Genera una propuesta que pueda servir como:

- base para un documento de arquitectura,
- base para backlog técnico y funcional,
- insumo para UI/UX,
- insumo para backend y base de datos,
- base para una presentación ejecutiva o académica,
- prompt maestro para un LLM que vaya a desarrollar prototipos o código base.

