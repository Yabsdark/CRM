# Arquitectura Integral de Sistemas de Planificación de Recursos Empresariales para Firmas de Contabilidad y Consultoría Estratégica

> **Versión corregida y complementada técnicamente.** Esta edición conserva el contenido original del documento y agrega las secciones necesarias para convertirlo en una propuesta técnica completa, utilizable tanto para desarrollo como para presentación académica.

### Alcance del producto: ERP + CRM unificado (PSA)

La plataforma objetivo es un **ERP/PSA** (planificación de recursos y automatización de servicios profesionales) **integrado con CRM**: un solo producto que cubre el ciclo **lead → cliente → cotización → proyecto → tiempo → facturación**, sin duplicar maestros de empresas, contactos ni historial comercial. El CRM aporta pipeline comercial, cuentas, contactos y trazabilidad de la relación; el ERP aporta cotización estructurada, encargos, capacidad, timesheets, entregables y cierre financiero. El frontend se implementa con **React + TypeScript** y animación de interfaz con **Motion** (biblioteca [`motion`](https://motion.dev/), antes Framer Motion): transiciones de layout, microinteracciones en tableros y formularios, y estados vacíos o de carga, respetando `prefers-reduced-motion` por accesibilidad.

## Diagnóstico de revisión técnica

El documento original presenta una base conceptual sólida: explica adecuadamente la transición del despacho contable hacia un modelo de servicios profesionales, justifica la centralidad del tiempo como activo operativo y delimita con claridad la relevancia de proyectos, tarifas y seguimiento de horas. No obstante, al evaluarlo como entregable técnico listo para implementación, se identificaron vacíos estructurales que debían resolverse para cerrar el salto entre la narrativa estratégica y la especificación de sistema.

| Área evaluada | Situación detectada en el documento base | Corrección incorporada en esta versión |
|---|---|---|
| Modelo de base de datos | Existían descripciones parciales de Empleados, Empresas, Proyectos y Registro de Tiempo, pero faltaba el modelo relacional completo con seguridad, cotizaciones, asignaciones, entregables, facturación, documentos y auditoría. | Se incorporó un modelo de base de datos detallado por dominios, incluyendo tablas, atributos, PK, FK, restricciones e índices recomendados. |
| Diagrama Entidad-Relación | No se incluía un diagrama formal del núcleo transaccional. | Se agregó un diagrama ER en formato Mermaid para el dominio principal del ERP. |
| Arquitectura del sistema | La arquitectura aparecía implícita en la narrativa y en el prompt, pero no como vista técnica por capas. | Se agregó la arquitectura objetivo del sistema, cubriendo frontend, backend, base de datos, almacenamiento, colas, seguridad y observabilidad. |
| Definición de módulos | Los módulos se mencionaban de forma dispersa, pero no estaban delimitados como capacidades funcionales implementables. | Se definieron los módulos del sistema con objetivos, entidades, procesos y salidas esperadas. |
| Lógica de horas planeadas vs. horas reales | La necesidad estaba bien descrita, pero no formalizada mediante reglas de negocio, fórmulas, alertas y pseudocódigo. | Se incorporó una lógica de negocio explícita para línea base, horas vigentes, horas reales, horas ganadas, forecast y alertas. |
| Caso de uso integral | No existía un ejemplo de punta a punta que conectara CRM, cotización, proyecto, timesheet, control y facturación. | Se agregó un caso de uso real con datos de ejemplo y recorrido completo del ciclo operativo. |
| Métricas clave | Se mencionaba el índice de utilización, pero no había una batería consolidada de KPIs. | Se agregó una matriz de métricas clave: rentabilidad, eficiencia, desviación de horas, utilización, facturabilidad y cumplimiento. |
| Criterios de implementación | El documento no cerraba con una vista no funcional suficientemente concreta. | Se añadieron requisitos no funcionales, criterios de seguridad, trazabilidad, respaldo y desempeño. |


## Introducción a la Evolución de los Sistemas de Gestión en Servicios Profesionales

La transición de un modelo de negocio basado exclusivamente en el cumplimiento tributario y la contabilidad transaccional hacia un enfoque centrado en la consultoría estratégica y el asesoramiento financiero corporativo exige una reestructuración profunda en la infraestructura tecnológica subyacente de un despacho de contadores. En el paradigma tradicional, los sistemas de software contable se limitaban a la gestión del libro mayor, cuentas por pagar y cuentas por cobrar, funcionando fundamentalmente como repositorios estáticos de datos financieros históricos. Sin embargo, a medida que las firmas de contabilidad amplían su cartera de servicios para incluir auditorías complejas, planificación fiscal estratégica, fusiones y adquisiciones, y consultoría de gestión, la naturaleza de su inventario operativo experimenta una transformación radical. En el entorno de la consultoría, el inventario primordial no es un producto físico, sino el capital humano, la experiencia especializada y, sobre todo, el tiempo.

Esta evolución operativa requiere que las firmas adopten plataformas de Planificación de Recursos Empresariales (ERP, por sus siglas en inglés) diseñadas específicamente para la automatización de servicios profesionales. A diferencia de los sistemas ERP genéricos orientados a la manufactura o la gestión de la cadena de suministro, un ERP para firmas de contabilidad y consultoría debe interconectar de manera fluida y bidireccional la gestión de relaciones con los clientes (CRM), la asignación de recursos humanos, el seguimiento riguroso del tiempo, la gestión de proyectos y la facturación. La ausencia de una arquitectura integrada a menudo resulta en lo que los analistas del sector denominan el "baile de las hojas de cálculo", donde los equipos administrativos pierden innumerables horas reconciliando datos fragmentados entre correos electrónicos, portales de clientes aislados y sistemas de nómina desconectados, lo que invariablemente conduce a retrasos en la facturación y fugas significativas de ingresos.

El análisis que se presenta en este informe aborda de manera exhaustiva el diseño, la lógica de negocio y los requisitos de interfaz de usuario necesarios para construir un sistema ERP a medida para un despacho de contadores. Respondiendo a los requerimientos fundamentales de interconectar empleados, actividades y empresas, este documento no solo formaliza el esquema de la base de datos, sino que expande la arquitectura para incluir los componentes ausentes pero críticamente necesarios para el éxito operativo: la gestión de proyectos, las estructuras de tarifas, los portales de clientes y la facturación automatizada. Asimismo, se detalla la mecánica algorítmica requerida para generar cotizaciones precisas basadas en la estimación de actividades, culminando en el diseño conceptual de cuadros de mando visuales que permiten comparar en tiempo real el esfuerzo planificado frente al esfuerzo ejecutado. Finalmente, el informe proporciona la instrucción maestra (prompt) estructurada en formato Markdown, lista para ser utilizada en el desarrollo de la aplicación, incorporando todas las expansiones arquitectónicas identificadas durante la fase de investigación.

## Análisis Estructural del Dominio: De la Contabilidad Transaccional a la Consultoría

Para diseñar un sistema ERP efectivo, es imperativo comprender la mecánica económica de un despacho de contadores moderno. En su forma más pura, la rentabilidad de una firma de consultoría se deriva de la diferencia entre el costo de emplear a sus profesionales y los ingresos generados por la facturación de sus horas de trabajo a los clientes. No obstante, la industria ha experimentado una fuerte presión para alejarse de la facturación estrictamente por horas, avanzando hacia modelos de precios basados en el valor o tarifas fijas por proyecto. Esta transición complica significativamente la gestión interna.

Cuando una firma cobra una tarifa plana por un servicio de consultoría o una auditoría anual, asume la totalidad del riesgo operativo. Si los empleados dedican más horas de las estimadas originalmente para completar el trabajo, el margen de beneficio de la firma se erosiona directamente, pudiendo incluso resultar en pérdidas financieras netas. Por el contrario, si el trabajo se ejecuta de manera más eficiente que la estimación inicial, la rentabilidad aumenta. Por lo tanto, la capacidad de cotizar proyectos con una precisión milimétrica se convierte en la ventaja competitiva central del despacho.

Para que un socio o gerente pueda cotizar de manera rentable, necesita visibilidad histórica sobre cuánto tiempo toman realmente las diversas actividades que conforman un servicio. Esta necesidad dicta la estructura fundamental del ERP: debe existir un bucle de retroalimentación cerrado donde el tiempo registrado por los empleados en proyectos actuales alimente la base de datos histórica, la cual a su vez informa y refina el motor de cotización para proyectos futuros. Si un empleado no registra adecuadamente las horas dedicadas a tareas de investigación, reuniones de alineación o revisiones de calidad, la base de datos se vuelve inexacta, lo que lleva a los socios a subestimar sistemáticamente el costo de los servicios futuros, perpetuando un ciclo de sobrecarga de trabajo y rentabilidad deficiente.

Además de la gestión del tiempo, el ERP de un despacho contable debe operar bajo estrictos protocolos de cumplimiento normativo y seguridad de la información. Los contadores manejan datos financieros altamente sensibles, números de identificación fiscal y documentos legales confidenciales. Por consiguiente, la arquitectura de la base de datos debe contemplar controles de acceso granulares basados en roles (RBAC), asegurando que un auditor junior solo tenga acceso a los datos de los proyectos a los que está directamente asignado, mientras que un socio director mantiene una visibilidad completa sobre la cartera de la empresa y las métricas de rentabilidad.

## Diseño Avanzado del Esquema de Base de Datos Relacional

La base de datos relacional constituye el núcleo del sistema ERP. Las especificaciones iniciales requerían la interconexión de empleados, actividades y empresas. Sin embargo, en el contexto de la consultoría contable, este modelo tridimensional es estructuralmente insuficiente. Una actividad no puede vincularse directamente a una empresa de manera aislada; el trabajo siempre se enmarca dentro de un mandato contractual específico, un presupuesto definido y un marco temporal acotado. Por lo tanto, es absolutamente crítico introducir la entidad de "Proyecto" (o Encargo/Engagement) como el puente relacional primario. Asimismo, para que el sistema pueda cotizar servicios financieramente, se requiere la introducción de una entidad de "Tarifas y Roles". A continuación, se detalla el esquema normalizado en tercera forma normal (3NF) diseñado para soportar la complejidad operativa del despacho.

### La Entidad de Capital Humano: Empleados y Roles

La tabla de empleados no solo actúa como un directorio de contactos, sino como el registro maestro de la capacidad productiva de la firma. Cada empleado dentro del despacho posee un costo interno, una tarifa de facturación proyectada y una capacidad máxima de horas laborables por semana. Para garantizar la escalabilidad y evitar la corrupción de datos históricos cuando un empleado recibe un aumento salarial o una promoción, los costos y tarifas no deben codificarse de manera rígida en la tabla principal. En su lugar, el empleado se vincula a una tabla de roles estructurada.

| **Nombre del Campo** | **Tipo de Dato** | **Restricción**  | **Descripción y Funcionalidad Operativa**                                                                                                   |
|----------------------|------------------|------------------|---------------------------------------------------------------------------------------------------------------------------------------------|
| ID_Empleado          | UUID             | Primary Key      | Identificador único alfanumérico generado por el sistema para asegurar la integridad referencial.                                           |
| Nombre               | VARCHAR(50)      | Not Null         | Nombre de pila del profesional.                                                                                                             |
| Apellido             | VARCHAR(50)      | Not Null         | Apellidos del profesional.                                                                                                                  |
| ID_Rol               | UUID             | Foreign Key      | Enlace a la tabla de Catálogo de Roles que define el nivel de jerarquía (ej. Analista, Gerente, Socio).                                     |
| Area_Practica        | VARCHAR(50)      | Not Null         | Departamento de especialización, vital para el enrutamiento de tareas (ej. Auditoría, Fiscal, Nómina, Consultoría Financiera).              |
| Correo_Electronico   | VARCHAR(100)     | Unique, Not Null | Dirección de correo corporativo, utilizada como identificador principal para la autenticación en el sistema y notificaciones.               |
| Numero_Contacto      | VARCHAR(20)      | Nullable         | Número telefónico directo o extensión interna.                                                                                              |
| Capacidad_Semanal    | DECIMAL(5,2)     | Not Null         | Horas estándar que el empleado debe laborar por semana (generalmente 40.00), métrica fundamental para el cálculo del índice de utilización. |

La tabla de "Catálogo de Roles" asociada permite al motor de cotización calcular los costos laborales. Contiene campos como Costo_Interno_Hora (el salario del empleado más los gastos generales de la oficina divididos por las horas laborales anuales) y Tarifa_Facturacion_Hora (el precio que se cobra al cliente por ese nivel de experiencia). Esta separación arquitectónica asegura que cuando el despacho actualiza sus tarifas al inicio de un nuevo año fiscal, las facturas y proyectos del año anterior permanecen inalterados, preservando la exactitud de los reportes de auditoría financiera.

### La Entidad de Clientes: Gestión de Empresas y CRM

En el ámbito contable, la gestión de clientes requiere una sofisticación mayor a la de un registro básico. Las empresas suelen operar bajo estructuras corporativas complejas, donde una matriz (empresa holding) puede requerir servicios de consultoría, mientras que sus múltiples subsidiarias requieren servicios de cumplimiento tributario independiente. El ERP debe ser capaz de modelar estas jerarquías. Además, la tabla de empresas debe centralizar los datos fiscales necesarios para la facturación automática y los plazos de vencimiento regulatorios asociados al cliente.

| **Nombre del Campo**  | **Tipo de Dato** | **Restricción** | **Descripción y Funcionalidad Operativa**                                                                                                                     |
|-----------------------|------------------|-----------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------|
| ID_Empresa            | UUID             | Primary Key     | Identificador único del cliente corporativo.                                                                                                                  |
| Nombre_Razon_Social   | VARCHAR(150)     | Not Null        | El nombre legal registrado de la empresa, utilizado obligatoriamente en la generación de facturas y contratos.                                                |
| Identificacion_Fiscal | VARCHAR(50)      | Unique          | El identificador fiscal regulatorio (ej. RFC en México, EIN en Estados Unidos, NIF en España), crítico para el cumplimiento.                                  |
| Sector_Industrial     | VARCHAR(50)      | Nullable        | La categorización de la industria del cliente, utilizada por los socios para analizar tendencias de rentabilidad por sector y ajustar estrategias de precios. |
| Condiciones_Pago      | VARCHAR(50)      | Not Null        | Términos predeterminados de crédito (ej. Net 30, Pago Contra Entrega) que el módulo de facturación utilizará automáticamente.                                 |
| ID_Socio_Responsable  | UUID             | Foreign Key     | Enlace al ID_Empleado del socio del despacho que maneja la relación comercial, facilitando los flujos de aprobación.                                          |

### La Entidad Estructural Crítica: El Proyecto o Encargo

El eslabón perdido en las arquitecturas de software no especializadas es la entidad de Proyecto (Engagement). Un empleado no registra tiempo simplemente en "la empresa cliente"; registra tiempo en la "Auditoría Fiscal 2025 de la empresa cliente". El proyecto define las restricciones presupuestarias y temporales contra las cuales se comparará el trabajo ejecutado, satisfaciendo la necesidad central de la solicitud original de evaluar lo que se trabaja frente a lo que se registra.

| **Nombre del Campo** | **Tipo de Dato** | **Restricción** | **Descripción y Funcionalidad Operativa**                                                                                       |
|----------------------|------------------|-----------------|---------------------------------------------------------------------------------------------------------------------------------|
| ID_Proyecto          | UUID             | Primary Key     | Identificador único del contrato o encargo específico.                                                                          |
| ID_Empresa           | UUID             | Foreign Key     | El cliente al que se le está prestando el servicio.                                                                             |
| Nombre_Proyecto      | VARCHAR(150)     | Not Null        | Nomenclatura interna para facilitar la búsqueda (ej. Consultoría Reestructuración Financiera Q3).                               |
| Tipo_Facturacion     | VARCHAR(50)      | Not Null        | Determina el modelo matemático de ingresos: Precio Fijo, Por Hora (Tiempo y Materiales) o Retenedor (Iguala Mensual).           |
| Presupuesto_Venta    | DECIMAL(12,2)    | Not Null        | El monto total acordado con el cliente, contra el cual se medirá la rentabilidad a medida que se acumulen los costos laborales. |
| Horas_Planificadas   | DECIMAL(8,2)     | Not Null        | El total de horas de trabajo estimadas durante la fase de cotización, sirviendo como la línea base del presupuesto de tiempo.   |
| Fecha_Inicio         | DATE             | Not Null        | El día en que el equipo de consultores comienza oficialmente a registrar horas en el encargo.                                   |
| Fecha_Entrega        | DATE             | Not Null        | La fecha límite estricta, a menudo vinculada a vencimientos fiscales o regulatorios externos.                                   |

### La Taxonomía del Trabajo: El Catálogo de Actividades y el Registro de Tiempo

Para resolver la necesidad de saber exactamente qué actividades realizan los empleados para poder cotizar, el sistema debe dividir esta lógica en dos tablas distintas: un diccionario estático de servicios y un libro mayor dinámico de transacciones de tiempo.

La tabla de "Catálogo de Actividades" funciona como el menú de servicios estandarizados del despacho. Contiene registros predefinidos como "Preparación de Estados Financieros", "Revisión de Control Interno", o "Reunión Estratégica con Junta Directiva". Al estandarizar las actividades en lugar de permitir que los empleados escriban texto libre, el ERP puede aplicar minería de datos para calcular, por ejemplo, el tiempo promedio exacto que toma completar una declaración de impuestos para clientes del sector manufacturero, refinando así las cotizaciones futuras.

La contraparte transaccional es la tabla de "Registro de Tiempo" (Time Entries o Timesheets). Esta es la tabla con mayor volumen de escritura en todo el ERP. Cada vez que un consultor inicia un temporizador o llena su hoja de horas, se inserta una fila aquí, capturando la ejecución granular del trabajo.

| **Nombre del Campo** | **Tipo de Dato** | **Restricción** | **Descripción y Funcionalidad Operativa**                                                                                                             |
|----------------------|------------------|-----------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|
| ID_Registro_Tiempo   | UUID             | Primary Key     | Identificador transaccional de la sesión de trabajo.                                                                                                  |
| ID_Empleado          | UUID             | Foreign Key     | El consultor que realizó el esfuerzo.                                                                                                                 |
| ID_Proyecto          | UUID             | Foreign Key     | El encargo presupuestado al que se carga el costo.                                                                                                    |
| ID_Actividad         | UUID             | Foreign Key     | La categorización del trabajo realizado, extraída del Catálogo de Actividades.                                                                        |
| Fecha_Ejecucion      | DATE             | Not Null        | El día exacto en el calendario en que ocurrió el trabajo, fundamental para los cuadros de mando de utilización.                                       |
| Horas_Reales         | DECIMAL(5,2)     | Not Null        | La duración del trabajo, típicamente capturada en incrementos decimales (ej. 1.25 horas representan 1 hora y 15 minutos).                             |
| Es_Facturable        | BOOLEAN          | Not Null        | Indicador binario crítico. Las horas no facturables (entrenamiento, administración) cuestan dinero al despacho pero no generan ingresos directamente. |
| Notas_Auditoria      | TEXT             | Nullable        | Narrativa descriptiva del trabajo, frecuentemente exigida por los clientes como justificación adjunta a la factura mensual.                           |


### Complemento técnico: modelo de base de datos detallado

Para convertir el planteamiento conceptual en un sistema implementable, el modelo relacional debe ampliarse con entidades de seguridad, cotización, asignación operativa, control de avance, facturación, documentación y trazabilidad. La recomendación base es utilizar **PostgreSQL 15 o superior**, claves primarias **UUID**, nombres en `snake_case`, y columnas de auditoría (`created_at`, `updated_at`) en todas las tablas transaccionales.

#### Convenciones de diseño recomendadas

| Convención | Recomendación |
|---|---|
| Identificadores | `UUID` como PK en todas las entidades de negocio. |
| Campos monetarios | `DECIMAL(14,2)` para importes, costos, tarifas e impuestos. |
| Campos de horas | `DECIMAL(10,2)` para planeación, ejecución y capacidad. |
| Estados de negocio | Catálogos o `ENUM` controlados para cotización, proyecto, timesheet e invoice. |
| Trazabilidad | `created_at`, `updated_at`, `created_by`, `updated_by` y bitácora de cambios para entidades críticas. |
| Eliminación lógica | Campo `activo` o `deleted_at` para catálogos, evitando pérdida de histórico. |
| Integridad | `ON UPDATE CASCADE` y `ON DELETE RESTRICT` o `SET NULL` según la semántica de la relación. |

#### Dominio de administración y seguridad

| Tabla | Atributos principales | PK | FK | Propósito |
|---|---|---|---|---|
| `catalogo_roles_profesionales` | `id_rol UUID`, `nombre_rol VARCHAR(80)`, `nivel_jerarquia SMALLINT`, `costo_interno_hora DECIMAL(10,2)`, `tarifa_facturacion_hora DECIMAL(10,2)`, `activo BOOLEAN` | `id_rol` | — | Catálogo maestro de jerarquías operativas y costos/tarifas por nivel profesional. |
| `empleados` | `id_empleado UUID`, `id_rol UUID`, `nombre VARCHAR(80)`, `apellido VARCHAR(80)`, `area_practica VARCHAR(80)`, `correo_electronico VARCHAR(150)`, `numero_contacto VARCHAR(30)`, `capacidad_semanal_horas DECIMAL(10,2)`, `fecha_ingreso DATE`, `estatus VARCHAR(30)`, `id_lider_directo UUID NULL` | `id_empleado` | `id_rol -> catalogo_roles_profesionales.id_rol`, `id_lider_directo -> empleados.id_empleado` | Registro maestro del capital humano. |
| `usuarios_sistema` | `id_usuario UUID`, `id_empleado UUID`, `email_login VARCHAR(150)`, `password_hash VARCHAR(255)`, `proveedor_auth VARCHAR(50)`, `mfa_habilitado BOOLEAN`, `ultimo_acceso_at TIMESTAMP`, `activo BOOLEAN` | `id_usuario` | `id_empleado -> empleados.id_empleado` | Capa de autenticación y acceso a la plataforma. |
| `roles_seguridad` | `id_rol_seguridad UUID`, `nombre_rol VARCHAR(80)`, `descripcion TEXT`, `activo BOOLEAN` | `id_rol_seguridad` | — | Define perfiles de acceso del sistema: Socio, Gerente, Auditor, Cliente, Administrador. |
| `permisos` | `id_permiso UUID`, `clave_permiso VARCHAR(120)`, `descripcion TEXT`, `modulo VARCHAR(80)` | `id_permiso` | — | Catálogo granular de acciones autorizables por módulo. |
| `rol_permiso` | `id_rol_seguridad UUID`, `id_permiso UUID` | Compuesta (`id_rol_seguridad`, `id_permiso`) | `id_rol_seguridad -> roles_seguridad.id_rol_seguridad`, `id_permiso -> permisos.id_permiso` | Relación N:M para RBAC granular. |
| `usuario_rol_seguridad` | `id_usuario UUID`, `id_rol_seguridad UUID` | Compuesta (`id_usuario`, `id_rol_seguridad`) | `id_usuario -> usuarios_sistema.id_usuario`, `id_rol_seguridad -> roles_seguridad.id_rol_seguridad` | Asigna uno o varios roles de seguridad a cada usuario. |

#### Dominio comercial, CRM y catálogo de servicios

| Tabla | Atributos principales | PK | FK | Propósito |
|---|---|---|---|---|
| `empresas` | `id_empresa UUID`, `razon_social VARCHAR(180)`, `nombre_comercial VARCHAR(180)`, `rfc_identificacion_fiscal VARCHAR(30)`, `sector_industrial VARCHAR(80)`, `condiciones_pago_dias INTEGER`, `moneda_base VARCHAR(10)`, `id_socio_responsable UUID`, `id_empresa_matriz UUID NULL`, `estatus_cliente VARCHAR(30)` | `id_empresa` | `id_socio_responsable -> empleados.id_empleado`, `id_empresa_matriz -> empresas.id_empresa` | Maestro de clientes corporativos, incluyendo jerarquías holding-subsidiaria. |
| `contactos_empresa` | `id_contacto UUID`, `id_empresa UUID`, `nombre VARCHAR(120)`, `cargo VARCHAR(100)`, `correo VARCHAR(150)`, `telefono VARCHAR(30)`, `es_principal BOOLEAN`, `activo BOOLEAN` | `id_contacto` | `id_empresa -> empresas.id_empresa` | Contactos operativos y de aprobación del cliente. |
| `catalogo_actividades` | `id_actividad UUID`, `clave_actividad VARCHAR(40)`, `nombre_actividad VARCHAR(120)`, `descripcion TEXT`, `area_practica VARCHAR(80)`, `es_facturable_por_defecto BOOLEAN`, `activa BOOLEAN` | `id_actividad` | — | Catálogo normalizado de actividades y servicios repetibles. |
| `cotizaciones` | `id_cotizacion UUID`, `id_empresa UUID`, `folio VARCHAR(40)`, `nombre_cotizacion VARCHAR(180)`, `estado VARCHAR(30)`, `tipo_facturacion VARCHAR(30)`, `fecha_emision DATE`, `vigencia_hasta DATE`, `subtotal_estimado DECIMAL(14,2)`, `descuento DECIMAL(14,2)`, `presupuesto_total_venta DECIMAL(14,2)`, `costo_interno_estimado DECIMAL(14,2)`, `margen_estimado_pct DECIMAL(7,2)`, `moneda VARCHAR(10)`, `aprobado_por UUID NULL` | `id_cotizacion` | `id_empresa -> empresas.id_empresa`, `aprobado_por -> empleados.id_empleado` | Documento comercial previo al proyecto, con control de precio, costo y margen. |
| `cotizacion_detalle` | `id_cotizacion_detalle UUID`, `id_cotizacion UUID`, `id_actividad UUID`, `id_rol UUID`, `descripcion_linea TEXT`, `horas_planificadas DECIMAL(10,2)`, `tarifa_hora DECIMAL(10,2)`, `costo_hora DECIMAL(10,2)`, `subtotal_venta DECIMAL(14,2)`, `subtotal_costo DECIMAL(14,2)`, `orden INTEGER` | `id_cotizacion_detalle` | `id_cotizacion -> cotizaciones.id_cotizacion`, `id_actividad -> catalogo_actividades.id_actividad`, `id_rol -> catalogo_roles_profesionales.id_rol` | Desglose de la cotización por actividad y rol profesional. |

#### Dominio operativo del proyecto y control de ejecución

| Tabla | Atributos principales | PK | FK | Propósito |
|---|---|---|---|---|
| `proyectos` | `id_proyecto UUID`, `id_empresa UUID`, `id_cotizacion_origen UUID NULL`, `folio_proyecto VARCHAR(40)`, `nombre_proyecto VARCHAR(180)`, `estado VARCHAR(30)`, `tipo_facturacion VARCHAR(30)`, `presupuesto_venta DECIMAL(14,2)`, `horas_planeadas_base DECIMAL(10,2)`, `fecha_inicio DATE`, `fecha_fin_plan DATE`, `fecha_fin_real DATE NULL`, `porcentaje_avance DECIMAL(7,2)`, `id_gerente_proyecto UUID`, `margen_objetivo_pct DECIMAL(7,2)` | `id_proyecto` | `id_empresa -> empresas.id_empresa`, `id_cotizacion_origen -> cotizaciones.id_cotizacion`, `id_gerente_proyecto -> empleados.id_empleado` | Encargo activo contra el cual se ejecuta, controla y factura el trabajo. |
| `ordenes_cambio` | `id_orden_cambio UUID`, `id_proyecto UUID`, `descripcion TEXT`, `horas_adicionales DECIMAL(10,2)`, `monto_adicional DECIMAL(14,2)`, `estado VARCHAR(30)`, `solicitado_por UUID`, `aprobado_por UUID NULL`, `fecha_aprobacion TIMESTAMP NULL` | `id_orden_cambio` | `id_proyecto -> proyectos.id_proyecto`, `solicitado_por -> empleados.id_empleado`, `aprobado_por -> empleados.id_empleado` | Controla replaneaciones autorizadas sin perder la línea base original. |
| `proyecto_equipo` | `id_proyecto_equipo UUID`, `id_proyecto UUID`, `id_empleado UUID`, `rol_en_proyecto VARCHAR(80)`, `fecha_asignacion DATE`, `horas_planificadas_asignadas DECIMAL(10,2)`, `tarifa_aplicable_hora DECIMAL(10,2)`, `costo_aplicable_hora DECIMAL(10,2)`, `activo BOOLEAN` | `id_proyecto_equipo` | `id_proyecto -> proyectos.id_proyecto`, `id_empleado -> empleados.id_empleado` | Asignación formal de recursos por proyecto. |
| `asignaciones_capacidad` | `id_asignacion UUID`, `id_empleado UUID`, `id_proyecto UUID`, `fecha DATE`, `horas_planeadas_dia DECIMAL(10,2)`, `origen VARCHAR(30)`, `estado VARCHAR(30)` | `id_asignacion` | `id_empleado -> empleados.id_empleado`, `id_proyecto -> proyectos.id_proyecto` | Distribución diaria o semanal de horas planeadas para calendarios y heatmaps. |
| `entregables_proyecto` | `id_entregable UUID`, `id_proyecto UUID`, `nombre_entregable VARCHAR(180)`, `descripcion TEXT`, `porcentaje_peso DECIMAL(7,2)`, `fecha_compromiso DATE`, `estado VARCHAR(30)`, `porcentaje_avance DECIMAL(7,2)`, `responsable_id UUID` | `id_entregable` | `id_proyecto -> proyectos.id_proyecto`, `responsable_id -> empleados.id_empleado` | Base para el cálculo de avance físico y horas ganadas. |
| `registro_tiempo` | `id_registro_tiempo UUID`, `id_empleado UUID`, `id_proyecto UUID`, `id_actividad UUID`, `id_entregable UUID NULL`, `fecha_trabajo DATE`, `hora_inicio TIMESTAMP NULL`, `hora_fin TIMESTAMP NULL`, `horas_reales DECIMAL(10,2)`, `es_facturable BOOLEAN`, `origen_registro VARCHAR(30)`, `descripcion TEXT`, `estado_aprobacion VARCHAR(30)`, `aprobado_por UUID NULL`, `aprobado_at TIMESTAMP NULL` | `id_registro_tiempo` | `id_empleado -> empleados.id_empleado`, `id_proyecto -> proyectos.id_proyecto`, `id_actividad -> catalogo_actividades.id_actividad`, `id_entregable -> entregables_proyecto.id_entregable`, `aprobado_por -> empleados.id_empleado` | Libro mayor de horas ejecutadas, núcleo operativo del ERP. |

#### Dominio de facturación, documentos y cumplimiento

| Tabla | Atributos principales | PK | FK | Propósito |
|---|---|---|---|---|
| `facturas` | `id_factura UUID`, `id_empresa UUID`, `id_proyecto UUID NULL`, `folio_factura VARCHAR(40)`, `fecha_emision DATE`, `fecha_vencimiento DATE`, `moneda VARCHAR(10)`, `subtotal DECIMAL(14,2)`, `impuestos DECIMAL(14,2)`, `total DECIMAL(14,2)`, `estado VARCHAR(30)`, `metodo_calculo VARCHAR(30)` | `id_factura` | `id_empresa -> empresas.id_empresa`, `id_proyecto -> proyectos.id_proyecto` | Documento financiero emitido al cliente. |
| `factura_detalle` | `id_factura_detalle UUID`, `id_factura UUID`, `id_registro_tiempo UUID NULL`, `descripcion TEXT`, `cantidad DECIMAL(10,2)`, `tarifa_unitaria DECIMAL(10,2)`, `importe DECIMAL(14,2)` | `id_factura_detalle` | `id_factura -> facturas.id_factura`, `id_registro_tiempo -> registro_tiempo.id_registro_tiempo` | Detalle de conceptos facturados por tiempo, hito o precio fijo. |
| `documentos_proyecto` | `id_documento UUID`, `id_proyecto UUID`, `id_empresa UUID`, `nombre_archivo VARCHAR(255)`, `ruta_almacenamiento VARCHAR(255)`, `categoria VARCHAR(80)`, `version INTEGER`, `cargado_por_tipo VARCHAR(30)`, `cargado_por_id UUID`, `visible_cliente BOOLEAN`, `hash_archivo VARCHAR(128)`, `fecha_carga TIMESTAMP` | `id_documento` | `id_proyecto -> proyectos.id_proyecto`, `id_empresa -> empresas.id_empresa` | Gestión documental segura con trazabilidad de versiones. |
| `bitacora_auditoria` | `id_evento UUID`, `entidad VARCHAR(80)`, `entidad_id UUID`, `accion VARCHAR(40)`, `usuario_id UUID`, `fecha_evento TIMESTAMP`, `valores_previos_json JSONB`, `valores_nuevos_json JSONB`, `ip_origen VARCHAR(64)` | `id_evento` | `usuario_id -> usuarios_sistema.id_usuario` | Trazabilidad de cumplimiento, revisión y evidencias de auditoría. |

#### Índices y restricciones recomendadas

| Elemento | Recomendación |
|---|---|
| Índices únicos | `empleados.correo_electronico`, `usuarios_sistema.email_login`, `empresas.rfc_identificacion_fiscal`, `cotizaciones.folio`, `proyectos.folio_proyecto`, `facturas.folio_factura`. |
| Índices compuestos | `registro_tiempo(id_proyecto, fecha_trabajo)`, `registro_tiempo(id_empleado, fecha_trabajo)`, `cotizacion_detalle(id_cotizacion, id_actividad, id_rol)`, `asignaciones_capacidad(id_empleado, fecha)`, `facturas(id_empresa, estado)`. |
| Restricciones de negocio | `CHECK (horas_reales > 0)`, `CHECK (horas_planeadas_dia >= 0)`, `CHECK (porcentaje_avance BETWEEN 0 AND 100)`, `CHECK (margen_estimado_pct BETWEEN -100 AND 100)`. |
| Consistencia temporal | No permitir registros de tiempo fuera del rango de vigencia del proyecto salvo autorización explícita del gerente. |
| Integridad financiera | Una factura emitida no debe poder eliminarse; únicamente podrá cancelarse conservando su rastro en bitácora. |

### Complemento técnico: diagrama Entidad-Relación del núcleo transaccional

El siguiente diagrama Mermaid representa el núcleo relacional necesario para la operación del ERP. Para preservar legibilidad, el foco está puesto en las entidades principales de seguridad, CRM, cotización, ejecución, documentación y facturación.

```mermaid
erDiagram
    CATALOGO_ROLES_PROFESIONALES {
        uuid id_rol PK
        string nombre_rol
        decimal costo_interno_hora
        decimal tarifa_facturacion_hora
    }
    EMPLEADOS {
        uuid id_empleado PK
        uuid id_rol FK
        string nombre
        string apellido
        string area_practica
        decimal capacidad_semanal_horas
    }
    USUARIOS_SISTEMA {
        uuid id_usuario PK
        uuid id_empleado FK
        string email_login
        boolean mfa_habilitado
    }
    ROLES_SEGURIDAD {
        uuid id_rol_seguridad PK
        string nombre_rol
    }
    PERMISOS {
        uuid id_permiso PK
        string clave_permiso
        string modulo
    }
    ROL_PERMISO {
        uuid id_rol_seguridad FK
        uuid id_permiso FK
    }
    USUARIO_ROL_SEGURIDAD {
        uuid id_usuario FK
        uuid id_rol_seguridad FK
    }
    EMPRESAS {
        uuid id_empresa PK
        string razon_social
        string rfc_identificacion_fiscal
        uuid id_socio_responsable FK
    }
    CONTACTOS_EMPRESA {
        uuid id_contacto PK
        uuid id_empresa FK
        string nombre
        string correo
    }
    CATALOGO_ACTIVIDADES {
        uuid id_actividad PK
        string clave_actividad
        string nombre_actividad
        boolean es_facturable_por_defecto
    }
    COTIZACIONES {
        uuid id_cotizacion PK
        uuid id_empresa FK
        string folio
        string estado
        decimal presupuesto_total_venta
    }
    COTIZACION_DETALLE {
        uuid id_cotizacion_detalle PK
        uuid id_cotizacion FK
        uuid id_actividad FK
        uuid id_rol FK
        decimal horas_planificadas
    }
    PROYECTOS {
        uuid id_proyecto PK
        uuid id_empresa FK
        uuid id_cotizacion_origen FK
        string nombre_proyecto
        decimal horas_planeadas_base
    }
    ORDENES_CAMBIO {
        uuid id_orden_cambio PK
        uuid id_proyecto FK
        decimal horas_adicionales
        decimal monto_adicional
        string estado
    }
    PROYECTO_EQUIPO {
        uuid id_proyecto_equipo PK
        uuid id_proyecto FK
        uuid id_empleado FK
        decimal horas_planificadas_asignadas
    }
    ASIGNACIONES_CAPACIDAD {
        uuid id_asignacion PK
        uuid id_empleado FK
        uuid id_proyecto FK
        date fecha
        decimal horas_planeadas_dia
    }
    ENTREGABLES_PROYECTO {
        uuid id_entregable PK
        uuid id_proyecto FK
        decimal porcentaje_peso
        decimal porcentaje_avance
    }
    REGISTRO_TIEMPO {
        uuid id_registro_tiempo PK
        uuid id_empleado FK
        uuid id_proyecto FK
        uuid id_actividad FK
        uuid id_entregable FK
        decimal horas_reales
        boolean es_facturable
    }
    FACTURAS {
        uuid id_factura PK
        uuid id_empresa FK
        uuid id_proyecto FK
        decimal total
        string estado
    }
    FACTURA_DETALLE {
        uuid id_factura_detalle PK
        uuid id_factura FK
        uuid id_registro_tiempo FK
        decimal importe
    }
    DOCUMENTOS_PROYECTO {
        uuid id_documento PK
        uuid id_proyecto FK
        uuid id_empresa FK
        string categoria
        integer version
    }

    CATALOGO_ROLES_PROFESIONALES ||--o{ EMPLEADOS : clasifica
    EMPLEADOS ||--o| USUARIOS_SISTEMA : autentica
    ROLES_SEGURIDAD ||--o{ ROL_PERMISO : agrupa
    PERMISOS ||--o{ ROL_PERMISO : concede
    USUARIOS_SISTEMA ||--o{ USUARIO_ROL_SEGURIDAD : posee
    ROLES_SEGURIDAD ||--o{ USUARIO_ROL_SEGURIDAD : asigna
    EMPLEADOS ||--o{ EMPRESAS : gestiona
    EMPRESAS ||--o{ CONTACTOS_EMPRESA : tiene
    EMPRESAS ||--o{ COTIZACIONES : solicita
    COTIZACIONES ||--o{ COTIZACION_DETALLE : desglosa
    CATALOGO_ACTIVIDADES ||--o{ COTIZACION_DETALLE : define
    CATALOGO_ROLES_PROFESIONALES ||--o{ COTIZACION_DETALLE : costea
    EMPRESAS ||--o{ PROYECTOS : contrata
    COTIZACIONES ||--o| PROYECTOS : origina
    PROYECTOS ||--o{ ORDENES_CAMBIO : ajusta
    PROYECTOS ||--o{ PROYECTO_EQUIPO : asigna
    EMPLEADOS ||--o{ PROYECTO_EQUIPO : participa
    PROYECTOS ||--o{ ASIGNACIONES_CAPACIDAD : planifica
    EMPLEADOS ||--o{ ASIGNACIONES_CAPACIDAD : recibe
    PROYECTOS ||--o{ ENTREGABLES_PROYECTO : contiene
    PROYECTOS ||--o{ REGISTRO_TIEMPO : acumula
    EMPLEADOS ||--o{ REGISTRO_TIEMPO : registra
    CATALOGO_ACTIVIDADES ||--o{ REGISTRO_TIEMPO : clasifica
    ENTREGABLES_PROYECTO ||--o{ REGISTRO_TIEMPO : consume
    EMPRESAS ||--o{ FACTURAS : recibe
    PROYECTOS ||--o{ FACTURAS : genera
    FACTURAS ||--o{ FACTURA_DETALLE : contiene
    REGISTRO_TIEMPO ||--o{ FACTURA_DETALLE : respalda
    PROYECTOS ||--o{ DOCUMENTOS_PROYECTO : resguarda
    EMPRESAS ||--o{ DOCUMENTOS_PROYECTO : vincula
```


## Mecanismos de Cotización y Modelado Financiero para Servicios de Consultoría

El proceso de cotización en una firma de consultoría contable no es una estimación arbitraria; es un ejercicio riguroso de modelado financiero que proyecta el costo del capital humano contra el riesgo de ejecución. El sistema ERP automatiza este proceso transformando las actividades abstractas en líneas de presupuesto cuantificables, protegiendo los márgenes de beneficio del despacho a través de algoritmos de fijación de precios y validaciones de rentabilidad.

### La Arquitectura del Motor de Cotización (Quoting Engine)

Cuando un socio del despacho inicia el módulo de cotización para un nuevo cliente prospecto, el ERP despliega una interfaz basada en el Catálogo de Actividades. El socio selecciona un paquete de servicios predefinidos; por ejemplo, una "Consultoría de Optimización Fiscal". En lugar de introducir un precio aleatorio, el sistema requiere que el socio construya el proyecto a partir de bloques de construcción de tiempo.

El socio estima que el proyecto requerirá la actividad "Análisis de Estructura Corporativa". A continuación, el sistema solicita la asignación de recursos. El socio indica que esta actividad requerirá 20 horas de un Consultor Senior y 5 horas del Socio Director. El ERP accede inmediatamente a la tabla de Catálogo de Roles, recuperando las tarifas de facturación por hora predeterminadas para ambos niveles jerárquicos. El sistema multiplica automáticamente las horas estimadas por la tarifa del rol correspondiente, agregando los resultados para establecer el Presupuesto de Venta sugerido y la suma total de las Horas Planificadas.

Esta metodología ascendente (bottom-up) garantiza que ninguna cotización se genere sin una justificación matemática sólida basada en la carga de trabajo real que los empleados tendrán que soportar. Una vez que el cliente aprueba la cotización, el estado del documento cambia, y el ERP transfiere automáticamente estas estimaciones a la tabla de Proyecto, estableciendo la línea de base oficial (Horas Planificadas) contra la cual se medirá el rendimiento futuro.

### Algoritmos de Protección de Márgenes y la Tarifa Suelo

Un componente vital de la lógica de negocio que debe integrarse en el ERP es la protección contra los descuentos excesivos. En el afán de ganar nuevos clientes, los socios pueden sentirse tentados a reducir drásticamente el precio de una cotización. Sin embargo, el ERP debe actuar como un guardián financiero calculando de manera invisible el costo interno real del proyecto.

El sistema ejecuta una ecuación matemática constante para determinar la "Tarifa Suelo" (Floor Rate) de cada recurso asignado. La tarifa suelo representa el punto de equilibrio absoluto; es el ingreso mínimo por hora necesario para cubrir el salario del empleado más la proporción exacta de los gastos operativos fijos del despacho (alquiler, licencias de software, seguros) sin generar beneficios ni pérdidas.

**Tarifa Suelo** = `(Salario Anual Base + Carga de Gastos Generales) / Capacidad Total de Horas Facturables Anuales`

Mientras el socio ajusta la cotización en la interfaz, el ERP calcula simultáneamente el costo total del proyecto basándose en las Tarifas Suelo de los empleados asignados. Si el descuento aplicado por el socio provoca que el Precio de Venta propuesto caiga por debajo del Costo Interno Total (destruyendo el margen de beneficio), el sistema bloquea automáticamente la emisión de la propuesta y activa un flujo de trabajo de aprobación, exigiendo la autorización de la junta directiva antes de que la cotización pueda ser enviada al cliente.

## Gestión del Tiempo y Seguimiento de Actividades: Planificación vs. Ejecución

El núcleo operativo de cualquier sistema de Planificación de Recursos Empresariales para servicios profesionales reside en su capacidad para capturar, categorizar y analizar el tiempo invertido por la fuerza laboral. La solicitud del usuario de implementar un sistema para "ver lo que trabajan vs lo que registran" expone el desafío más persistente en la consultoría contable: la discrepancia entre el esfuerzo físico realizado y el esfuerzo documentado formalmente.

### El Declive de las Hojas de Horas Retrospectivas (Timesheets)

Históricamente, los despachos contables han dependido de hojas de horas (timesheets) manuales o basadas en hojas de cálculo, donde los empleados intentan recordar y registrar sus actividades al final de la jornada laboral o, peor aún, al final de la semana o del mes. La investigación contemporánea en la gestión de servicios profesionales demuestra categóricamente que este enfoque retrospectivo es financieramente desastroso. Cuando los consultores confían en la memoria para reconstruir su semana, invariablemente subestiman el tiempo dedicado a pequeñas interacciones, como respuestas a correos electrónicos de clientes, llamadas telefónicas rápidas o cambios de contexto entre proyectos.

Este fenómeno, conocido en la industria como "fuga de facturación", resulta en una pérdida documentada de entre el quince y el veinticinco por ciento de las horas facturables potenciales anuales de una firma. Si un empleado no registra una hora facturable, el despacho ha incurrido en el cien por ciento del costo salarial de esa hora, pero ha perdido irrevocablemente el cien por ciento del ingreso correspondiente, impactando directamente la línea de flotación financiera.

### El Paradigma del Seguimiento de Tiempo en Tiempo Real (Time Tracking)

Para solventar esta ineficiencia, la arquitectura del ERP debe incorporar una filosofía de "Time Tracking" continuo y fricción cero, integrado directamente en el flujo de trabajo diario del empleado. En lugar de llenar cuadrículas estáticas, los usuarios del sistema disponen de temporizadores (cronómetros) interactivos en la interfaz principal del software o como extensiones del navegador. Cuando un auditor comienza a trabajar en una conciliación bancaria, inicia el temporizador asociado al proyecto y la actividad específica. Al finalizar o cambiar de tarea, detiene el temporizador, y el sistema genera automáticamente el registro en la tabla transaccional con precisión de minutos.

Además de los temporizadores manuales, los sistemas ERP de vanguardia integran tecnologías de captura automatizada. Mediante integraciones con calendarios corporativos (como Microsoft Outlook o Google Workspace), el ERP puede transformar automáticamente reuniones programadas en registros de tiempo sugeridos. Si el calendario muestra una reunión de revisión fiscal de una hora con el Cliente X, el sistema pre-llena una entrada de tiempo proponiendo esa actividad, requiriendo únicamente que el consultor apruebe y asigne el estado de facturabilidad, minimizando drásticamente la carga administrativa sobre el empleado.

### La Triangulación Analítica: Tiempo Planificado, Real y Ganado

La recopilación de datos de alta fidelidad permite al sistema ejecutar análisis complejos sobre el rendimiento del proyecto. El ERP evalúa continuamente tres métricas temporales interdependientes :

1.  **Tiempo Planificado (Planned Time):** Las horas teóricas asignadas
    al inicio durante la generación de la cotización.

2.  **Tiempo Real (Actual Time):** Las horas empíricas extraídas
    directamente de la tabla de registros de tiempo, representando el
    costo hundido.

3.  **Tiempo Ganado (Earned Time):** Una métrica cualitativa que evalúa
    el porcentaje de finalización física de los entregables reales,
    independientemente de las horas invertidas.

Esta triangulación es crucial para la gestión del despacho. Si un proyecto de auditoría fue cotizado (planificado) para cuarenta horas, y los auditores han registrado (tiempo real) veinte horas, un análisis superficial sugeriría que el proyecto está en perfectas condiciones y bajo presupuesto. Sin embargo, si el socio informa que solo se ha completado el diez por ciento del trabajo físico (tiempo ganado), la correlación algorítmica del ERP detecta inmediatamente la discrepancia y activa alertas visuales de advertencia, indicando que la trayectoria actual consumirá el doble del presupuesto originalmente cotizado. Esto permite una intervención gerencial proactiva semanas antes de que el proyecto fracase financieramente.


### Complemento técnico: lógica de negocio para el cálculo de horas planeadas vs. horas reales

El control de desviación no debe depender únicamente de una comparación binaria entre estimado y ejecutado. Para operar correctamente, el sistema debe conservar la **línea base**, registrar cambios aprobados de alcance, medir el **consumo real**, estimar el **avance físico** y proyectar el cierre del proyecto antes de que la desviación se materialice financieramente.

#### Variables operativas que debe calcular el sistema

| Variable | Regla de cálculo | Fuente |
|---|---|---|
| `horas_planeadas_base` | Suma de `cotizacion_detalle.horas_planificadas` al aprobar la cotización. | Cotización aprobada / creación del proyecto. |
| `horas_planeadas_vigentes` | `horas_planeadas_base + SUM(ordenes_cambio.horas_adicionales aprobadas)` | Proyecto + órdenes de cambio. |
| `horas_reales_aprobadas` | `SUM(registro_tiempo.horas_reales)` con estado `APROBADO` | Timesheets aprobados. |
| `avance_fisico_pct` | `SUM(entregable.porcentaje_peso * entregable.porcentaje_avance) / 100` | Entregables del proyecto. |
| `horas_ganadas` | `horas_planeadas_vigentes * (avance_fisico_pct / 100)` | Planeación vigente + avance físico. |
| `desviacion_horas` | `horas_reales_aprobadas - horas_planeadas_vigentes` | Comparativo directo. |
| `desviacion_pct` | `(desviacion_horas / horas_planeadas_vigentes) * 100` | KPI de control presupuestal. |
| `forecast_horas_finales` | `horas_reales_aprobadas / (avance_fisico_pct / 100)` si `avance_fisico_pct > 0` | Proyección a cierre. |
| `desviacion_forecast` | `forecast_horas_finales - horas_planeadas_vigentes` | Riesgo anticipado de sobreconsumo. |
| `indice_eficiencia` | `horas_ganadas / horas_reales_aprobadas` | Eficiencia operativa del equipo. |

#### Reglas de negocio obligatorias

| Regla | Descripción |
|---|---|
| Línea base inmutable | Una vez aprobada la cotización, `horas_planeadas_base` no puede editarse. Cualquier ajuste posterior debe registrarse como `orden_cambio`. |
| Aprobación obligatoria | Solo las horas con estado `APROBADO` impactan rentabilidad, facturación y KPIs oficiales. |
| Separación facturable/no facturable | Las horas no facturables sí consumen capacidad y costo, pero no deben inflar el ingreso del proyecto. |
| Trazabilidad del cambio | Toda modificación de alcance, reasignación de tarifa o ajuste de presupuesto debe quedar registrada en bitácora. |
| Control por nivel de granularidad | La desviación debe calcularse por proyecto, actividad, entregable, empleado y periodo. |
| Cierre preventivo | Si el forecast supera la línea vigente, el sistema debe alertar antes del cierre y no solo al final. |

#### Fórmulas operativas recomendadas

- **Desviación absoluta de horas:** `horas_reales_aprobadas - horas_planeadas_vigentes`
- **Desviación porcentual:** `(horas_reales_aprobadas - horas_planeadas_vigentes) / horas_planeadas_vigentes * 100`
- **Consumo presupuestal:** `horas_reales_aprobadas / horas_planeadas_vigentes * 100`
- **Eficiencia operativa:** `horas_ganadas / horas_reales_aprobadas * 100`
- **Forecast de cierre:** `horas_reales_aprobadas / (avance_fisico_pct / 100)`

#### Umbrales de alerta sugeridos

| Semáforo | Regla |
|---|---|
| Verde | `forecast_horas_finales <= horas_planeadas_vigentes * 0.95` |
| Amarillo | `forecast_horas_finales > horas_planeadas_vigentes * 0.95` y `<= horas_planeadas_vigentes * 1.05` |
| Rojo | `forecast_horas_finales > horas_planeadas_vigentes * 1.05` |
| Riesgo crítico | `horas_reales_aprobadas > horas_planeadas_vigentes` o `indice_eficiencia < 0.85` |

#### Pseudocódigo de referencia

```pseudo
function calcularControlHoras(idProyecto):
    proyecto = obtenerProyecto(idProyecto)
    horasBase = proyecto.horas_planeadas_base
    horasCambio = sumarHorasOrdenesCambioAprobadas(idProyecto)
    horasVigentes = horasBase + horasCambio

    horasReales = sumarHorasRegistroTiempo(
        idProyecto,
        estadoAprobacion = 'APROBADO'
    )

    avanceFisico = calcularAvancePonderadoEntregables(idProyecto)   // 0..100
    horasGanadas = horasVigentes * (avanceFisico / 100)

    if avanceFisico > 0:
        forecastFinal = horasReales / (avanceFisico / 100)
    else:
        forecastFinal = 0

    desviacionHoras = horasReales - horasVigentes
    desviacionPct = (desviacionHoras / horasVigentes) * 100
    eficiencia = horasGanadas / max(horasReales, 1)

    if forecastFinal > horasVigentes * 1.05 or horasReales > horasVigentes:
        alerta = 'ROJO'
    else if forecastFinal > horasVigentes * 0.95:
        alerta = 'AMARILLO'
    else:
        alerta = 'VERDE'

    return {
        horasBase,
        horasVigentes,
        horasReales,
        avanceFisico,
        horasGanadas,
        forecastFinal,
        desviacionHoras,
        desviacionPct,
        eficiencia,
        alerta
    }
```

#### Aplicación visual en tableros

El frontend debe consumir este cálculo como un servicio único y reutilizable para alimentar tres vistas: el **Gantt de desviación**, el **calendario de capacidad** y el **tablero ejecutivo de rentabilidad**. De este modo, la regla de negocio se implementa una sola vez en backend y se visualiza de forma consistente en toda la plataforma.


## Sistemas de Visualización de Datos y Cuadros de Mando de Utilización

El requerimiento central de visualizar el trabajo mediante un "calendario" o "diagrama tipo diagrama" se resuelve mediante el desarrollo de una capa de Interfaz de Usuario (UI) altamente especializada, conocida en la industria como un Cuadro de Mando de Utilización de Recursos (Resource Utilization Dashboard). El propósito de este componente no es simplemente mostrar datos sin procesar, sino transformar métricas temporales complejas en heurísticas visuales intuitivas que guíen la toma de decisiones gerenciales inmediatas.

### Principios de Diseño Visual: Densidad de Datos Progresiva

El desarrollo del panel de control frontal (frontend) debe adherirse al principio de diseño de "Densidad de Datos Progresiva". Si un despacho emplea a cincuenta contadores que registran cientos de actividades semanales, presentar toda esta información simultáneamente abrumaría la carga cognitiva del usuario. Por lo tanto, el tablero se estructura en capas.

La vista ejecutiva inicial presenta diagramas de barras de alto nivel y medidores circulares que resumen la salud de toda la firma, destacando únicamente las desviaciones críticas (por ejemplo, proyectos que superan el 90% de su presupuesto). A partir de ahí, los gerentes pueden utilizar capacidades de filtrado interactivo para profundizar (drill-down) en departamentos específicos, proyectos individuales y, finalmente, en el registro minucioso diario de un empleado en particular.

### El Diagrama de Gantt de Variación Operativa

Para visualizar de manera macroscópica la relación entre lo planificado y lo ejecutado, el ERP implementa un Diagrama de Gantt dinámico. A diferencia de un software de planificación de proyectos tradicional donde las barras del diagrama representan el cronograma teórico estático, este diagrama es interactivo y bifásico.

El eje horizontal representa la línea de tiempo del proyecto, mientras que el eje vertical enumera las fases del servicio o los empleados asignados. Para cada elemento, el sistema dibuja una barra de contorno gris semitransparente que representa la duración y el volumen de horas planificadas originales extraídas de la cotización. Superpuesta internamente en esta barra, crece una barra sólida de color primario (azul o verde) que se expande horizontalmente en tiempo real a medida que los empleados registran horas contra esa actividad en la base de datos.

La genialidad de esta visualización radica en el reconocimiento instantáneo de patrones. Si la barra sólida interior comienza a acercarse rápidamente al borde de la barra de planificación gris mucho antes de la fecha límite, el gerente sabe visualmente que el presupuesto se está agotando prematuramente. Si la barra sólida rompe y sobrepasa el límite de la barra gris, su color cambia automáticamente a rojo intenso, señalando inequívocamente una sobreexplotación de recursos y una erosión directa de los márgenes de rentabilidad del despacho.

### El Calendario de Mapeo Térmico de Capacidad (Heatmap)

Para la gestión micro-operativa de los empleados, el diagrama de Gantt se complementa con una vista de Calendario de Capacidad. Esta vista resuelve el problema específico de monitorear lo que un empleado individual tiene asignado frente a lo que realmente reporta haber hecho.

El diseño presenta una cuadrícula semanal tipo agenda. Las asignaciones de proyectos planificadas aparecen como bloques semitransparentes que reservan bloques de tiempo en el día del empleado. A medida que el empleado registra su tiempo real utilizando los temporizadores del sistema, bloques de colores sólidos y opacos se superponen en el calendario.

Esta superposición visual facilita una auditoría visual inmediata. Si el martes estaba completamente planificado con bloques transparentes de auditoría, pero el calendario muestra muy pocos bloques sólidos registrados, el sistema indica un problema agudo de cumplimiento en el reporte de tiempos o un bloqueo operativo donde el empleado no pudo realizar su trabajo. Inversamente, si el calendario se satura constantemente de bloques sólidos (horas reales) que superan ampliamente la jornada laboral estándar de 8 horas, la visualización funciona como un mapa de calor (heatmap), alertando a recursos humanos sobre un riesgo inminente de agotamiento (burnout) del consultor.

Para gobernar matemáticamente estas visualizaciones, el sistema calcula continuamente en segundo plano el Índice de Utilización, la métrica de rendimiento suprema en cualquier firma de servicios profesionales :

**Índice de Utilización** = `(Horas Facturables Registradas y Aprobadas / Capacidad Total de Horas Laborales Estándar) * 100`

El mantenimiento de un índice de utilización óptimo (generalmente entre el 70% y el 85%, para permitir capacitación administrativa) garantiza que el despacho opere cerca de su capacidad máxima de generación de ingresos sin sobrecargar a su personal.


## Arquitectura del sistema

La recomendación técnica para una primera implementación productiva es una **arquitectura de monolito modular**, con separación estricta por dominios de negocio y eventos internos para desacoplar procesos. Esta aproximación reduce complejidad operativa, facilita el control transaccional y deja una ruta clara de evolución a microservicios solo cuando el volumen y la organización del despacho realmente lo justifiquen.

### Vista por capas

| Capa | Componentes propuestos | Responsabilidad |
|---|---|---|
| Frontend | `React + TypeScript`, `Next.js` (App Router) o `Vite` + SPA, **`motion`** (animaciones y layout), `TanStack Query`, biblioteca UI (p. ej. Radix/shadcn o MUI), `FullCalendar`, `ECharts` o `D3.js` | Portal interno del despacho, portal seguro de clientes, dashboards, formularios, temporizadores, carga documental y reportes; Motion para transiciones de vistas, modales, listas y feedback visual sin sacrificar rendimiento. |
| Backend | `NestJS` (Node.js + TypeScript), API REST versionada (`/api/v1`), módulos por dominio, CQRS ligero donde aporte valor, colas (`Bull` + Redis), jobs programados, webhooks | Orquestación del negocio, autenticación, CRM, cotización, asignación, timesheets, facturación, reportes, integración con calendarios y correo. |
| Persistencia | `PostgreSQL`, `Redis`, almacenamiento de objetos `S3/MinIO`, cola de mensajería | Datos transaccionales, caché, sesiones, colas de procesos, almacenamiento de expedientes y evidencias. |
| Infraestructura | Contenedores Docker, balanceador/API gateway, CI/CD, monitoreo, backup, vault de secretos | Despliegue, observabilidad, continuidad operativa, seguridad y recuperación. |

### Estructura de carpetas del backend (NestJS, monolito modular)

Organización orientada a **bounded contexts** alineados a los módulos funcionales (CRM, cotizaciones, proyectos, etc.), con capas explícitas dentro de cada módulo:

```
src/
  main.ts
  app.module.ts
  common/
    decorators/          # @CurrentUser(), @Permissions()
    filters/             # Filtros HTTP y mapeo de errores de dominio
    guards/              # JwtAuthGuard, RolesGuard
    interceptors/        # Logging, transformación de respuestas
    pipes/               # Validación global (class-validator)
  config/                # ConfigModule: env tipado (DB, Redis, JWT, S3)
  database/
    migrations/          # TypeORM o Prisma migrate
    seeds/               # Datos mínimos de catálogo (roles, actividades)
  modules/
    auth/                # login, refresh, MFA, sesiones
    users/               # usuarios_sistema, vínculo empleado
    rbac/                # roles_seguridad, permisos, asignaciones
    crm/                 # empresas, contactos, pipeline/oportunidades (si aplica)
    catalog/             # roles profesionales, actividades
    quotes/              # cotizaciones, detalle, motor de cotización
    projects/            # proyectos, equipo, órdenes de cambio, entregables
    capacity/            # asignaciones_capacidad, planeación
    timesheets/          # registro_tiempo, aprobaciones, temporizador
    billing/             # facturas, detalle, vínculo a horas
    documents/           # metadatos + URLs firmadas a object storage
    reporting/           # agregados, vistas materializadas, exportación
    notifications/       # correo, in-app; productores a cola
    audit/               # bitácora, lectura para cumplimiento
  jobs/                  # processors Bull: reportes pesados, recordatorios
  health/                # /health, /ready para orquestadores
```

Cada módulo bajo `modules/` puede seguir el patrón **controller → service → repository** (o repositorios vía ORM), con **DTOs** validados, **entidades** de persistencia separadas de modelos de API cuando convenga, y pruebas unitarias del servicio de dominio. Los eventos de dominio internos (p. ej. “cotización aprobada → crear proyecto”) se publican vía cola o `EventEmitter` acotado al proceso, según complejidad.

### Estructura del frontend (React)

```
src/
  app/ or pages/         # Rutas (Next.js) o router (React Router)
  components/
    ui/                  # Primitivos + Motion wrappers reutilizables
    layout/              # shell, sidebar, transiciones de ruta con motion
    crm/                 # cuentas, contactos, pipeline
    quotes/              # cotizador, líneas, aprobaciones
    projects/            # ficha proyecto, equipo, órdenes de cambio
    timesheets/          # timer, semana, aprobaciones
    dashboards/          # KPIs, Gantt, heatmaps
  hooks/                 # useAuth, useProjects, TanStack Query keys
  lib/                   # api client (fetch/axios), formateo, i18n
  styles/                # tokens, tema claro/oscuro
```

**Motion** se usa de forma deliberada: transiciones en drawers y paneles laterales, *stagger* ligero en listas de proyectos o alertas, y animación de barras en Gantt/heatmap; evitar animaciones en bucles sobre miles de filas (virtualización + CSS donde baste).

### Principios arquitectónicos recomendados

| Principio | Aplicación en el ERP |
|---|---|
| Modularidad por dominio | Separar CRM, Cotizaciones, Proyectos, Timesheet, Facturación, Documentos, Reportes y Seguridad. |
| Consistencia transaccional | Operaciones críticas (aprobación de cotización, aprobación de horas, emisión de factura) deben ejecutarse bajo transacciones ACID. |
| Trazabilidad | Cada evento relevante debe registrar usuario, fecha, entidad afectada y cambios antes/después. |
| Seguridad por diseño | RBAC, MFA, cifrado de datos sensibles, expiración de sesión, auditoría y segregación de funciones. |
| Escalabilidad pragmática | Escalar horizontalmente frontend y API; separar jobs, reportes pesados y documentos según crecimiento. |

### Diagrama de arquitectura lógica

```mermaid
flowchart LR
    U1[Socios / Gerentes / Consultores]
    U2[Clientes]

    subgraph FE[Frontend]
        FE1[Portal interno]
        FE2[Portal del cliente]
    end

    subgraph BE[Backend modular]
        API[API REST / BFF]
        AUTH[Autenticacion y RBAC]
        CRM[Modulo CRM]
        Q[Modulo Cotizaciones]
        P[Modulo Proyectos]
        T[Modulo Timesheet]
        F[Modulo Facturacion]
        R[Modulo Reportes]
        D[Modulo Documentos]
        N[Notificaciones y Jobs]
    end

    subgraph DATA[Persistencia]
        PG[(PostgreSQL)]
        REDIS[(Redis)]
        OBJ[(Object Storage)]
        MQ[(Queue)]
    end

    subgraph OPS[Infraestructura]
        GW[Load Balancer / API Gateway]
        APP[Contenedores de aplicacion]
        MON[Monitoreo y alertas]
        LOG[Logs centralizados]
        BKP[Backups y recuperacion]
    end

    U1 --> FE1
    U2 --> FE2
    FE1 --> GW
    FE2 --> GW
    GW --> API
    API --> AUTH
    API --> CRM
    API --> Q
    API --> P
    API --> T
    API --> F
    API --> R
    API --> D
    API --> REDIS
    CRM --> PG
    Q --> PG
    P --> PG
    T --> PG
    F --> PG
    R --> PG
    D --> OBJ
    N --> MQ
    N --> PG
    APP --> API
    APP --> N
    MON -.-> APP
    LOG -.-> APP
    BKP -.-> PG
    BKP -.-> OBJ
```

### Despliegue recomendado

| Ambiente | Objetivo | Consideraciones |
|---|---|---|
| Desarrollo | Validación funcional y pruebas de integración | Docker Compose, datos sintéticos, trazas detalladas. |
| QA / UAT | Pruebas con usuarios clave | Ambientes aislados, datos anonimizados, pruebas de seguridad y rendimiento. |
| Producción | Operación real del despacho | TLS forzado, secretos en vault, backups automáticos, monitoreo, alertas y runbooks. |



## Definición clara de los módulos del sistema

El ERP propuesto debe organizarse en módulos desacoplados funcionalmente, aunque desplegados dentro de una misma base de código o plataforma modular. Esta separación facilita gobierno del producto, evolución de releases y asignación de responsabilidades técnicas.

| Módulo | Objetivo | Entidades principales | Operaciones críticas | Usuarios |
|---|---|---|---|---|
| Seguridad y administración | Gestionar acceso, perfiles, permisos y bitácora | `usuarios_sistema`, `roles_seguridad`, `permisos`, `bitacora_auditoria` | Login, MFA, asignación de roles, control de sesión, auditoría | Admin TI, socio, gerente |
| CRM / Empresas | Administrar clientes, responsables y contactos | `empresas`, `contactos_empresa` | Alta de cliente, jerarquía empresa matriz-subsidiaria, asignación de socio responsable | Socio, gerente comercial |
| Catálogo de actividades | Normalizar servicios y tareas facturables/no facturables | `catalogo_actividades` | Alta/baja lógica de actividades, clasificación por práctica | Administrador funcional, gerencia |
| Cotizaciones | Construir propuestas con base en horas, roles y tarifas | `cotizaciones`, `cotizacion_detalle`, `catalogo_roles_profesionales` | Cálculo de precio, costo, margen, vigencia, aprobación comercial | Socio, gerente |
| Proyectos / Encargos | Convertir una cotización aprobada en una operación controlable | `proyectos`, `proyecto_equipo`, `ordenes_cambio` | Alta de proyecto, asignación de gerente, cambios de alcance, línea base | PM, gerente, socio |
| Capacidad y planeación | Traducir horas planeadas a agenda operativa | `asignaciones_capacidad`, `proyecto_equipo` | Planeación semanal, balance de carga, heatmap de saturación | Gerente, líder de equipo |
| Timesheet | Registrar tiempo real y validarlo | `registro_tiempo`, `catalogo_actividades`, `entregables_proyecto` | Timer, carga manual, sugerencias desde calendario, aprobación/rechazo | Consultor, gerente |
| Entregables y workflow | Medir avance físico y estandarizar procesos | `entregables_proyecto` y plantillas de checklist | Gestión de hitos, % avance, dependencias, cumplimiento de entregables | Gerente, auditor, consultor |
| Facturación | Transformar horas y contratos en facturas emitibles | `facturas`, `factura_detalle` | Borrador, revisión, emisión, cancelación controlada, estatus de cobro | Finanzas, gerente, socio |
| Portal del cliente y documentos | Intercambiar archivos y evidencias de forma segura | `documentos_proyecto` | Upload/download, versionado, visibilidad por cliente, solicitudes pendientes | Cliente, auditor, gerente |
| Reportes y analítica | Consolidar rentabilidad, utilización y desviaciones | Vistas materializadas, cubos y consultas agregadas | KPIs, forecast, dashboards, exportaciones, drill-down | Dirección, gerencia, PMO |
| Notificaciones e integraciones | Automatizar eventos con correo, calendarios y mensajería | Jobs y colas, integraciones externas | Recordatorios, alertas, sincronización con agenda, disparo de workflows | Todos, según evento |

### Estados de negocio recomendados

| Entidad | Estados mínimos |
|---|---|
| Cotización | `BORRADOR`, `EN_REVISION`, `APROBADA`, `RECHAZADA`, `VENCIDA` |
| Proyecto | `PLANIFICADO`, `EN_EJECUCION`, `EN_ESPERA`, `CERRADO`, `CANCELADO` |
| Registro de tiempo | `BORRADOR`, `ENVIADO`, `APROBADO`, `RECHAZADO` |
| Orden de cambio | `BORRADOR`, `SOLICITADA`, `APROBADA`, `RECHAZADA` |
| Factura | `BORRADOR`, `EMITIDA`, `PAGADA`, `VENCIDA`, `CANCELADA` |

### Servicios y endpoints de referencia

| Método | Endpoint | Propósito |
|---|---|---|
| `POST` | `/api/auth/login` | Autenticación de usuario y emisión de token. |
| `GET` | `/api/empresas` | Consulta paginada de clientes. |
| `POST` | `/api/empresas` | Alta de empresa y contactos principales. |
| `POST` | `/api/cotizaciones` | Crear cotización con líneas por actividad y rol. |
| `POST` | `/api/cotizaciones/{id}/aprobar` | Validar tarifa suelo y convertir en cotización aprobada. |
| `POST` | `/api/proyectos` | Crear proyecto desde cotización aprobada. |
| `POST` | `/api/proyectos/{id}/equipo` | Asignar recursos al proyecto. |
| `GET` | `/api/proyectos/{id}/control-horas` | Obtener baseline, reales, earned, forecast y alertas. |
| `POST` | `/api/timesheets` | Registrar horas manuales o provenientes de temporizador. |
| `POST` | `/api/timesheets/{id}/aprobar` | Aprobar o rechazar registro de tiempo. |
| `POST` | `/api/proyectos/{id}/ordenes-cambio` | Solicitar ajuste formal de alcance/horas/presupuesto. |
| `POST` | `/api/facturas/generar` | Generar borrador de factura por proyecto o periodo. |
| `GET` | `/api/reportes/rentabilidad` | KPIs de margen, desviación y eficiencia. |
| `GET` | `/api/reportes/utilizacion` | KPIs de capacidad y uso de horas por empleado/equipo. |


## Integraciones Críticas y Componentes Funcionales Adicionales

Para que el sistema funcione verdaderamente como una Planificación de Recursos Empresariales unificada y no solo como una calculadora glorificada de tiempo, debe incorporar varios módulos auxiliares que cierren el ciclo completo del negocio, desde la captación del cliente hasta la recolección de pagos ("Quote-to-Cash").

### Gestión Documental y Portales Seguros para Clientes

Los despachos de contadores intercambian un volumen masivo de documentación sensible con sus clientes: estados de cuenta bancarios, actas constitutivas corporativas, modelos financieros y declaraciones de impuestos preliminares. Depender del correo electrónico para la transmisión de estos archivos presenta riesgos inaceptables de ciberseguridad y violaciones de privacidad de datos.

El ERP debe incluir una arquitectura de Portal de Clientes (Client Portal) integrada. Esta extensión del sistema permite a la empresa cliente iniciar sesión en un entorno cifrado y con la marca del despacho. Desde allí, pueden cargar la documentación requerida directamente en la carpeta del proyecto específico dentro de la base de datos segura del ERP. Cuando un cliente carga un documento crítico, el flujo de trabajo del sistema cambia automáticamente el estado del proyecto de "Esperando al Cliente" a "Listo para Análisis", enviando una notificación instantánea al auditor responsable. Esta eliminación de la latencia en las comunicaciones acelera significativamente el ciclo de entrega de los proyectos.

### Flujos de Trabajo y Listas de Verificación Automatizadas (Workflows)

La contabilidad es inherentemente procedimental. Las tareas repetitivas dominan el panorama operativo. Para aumentar la eficiencia, el ERP debe almacenar arquitecturas de plantillas de flujos de trabajo (workflow templates).

Cuando un socio vende un servicio de "Cierre de Mes" a una nueva empresa, no debería tener que construir el plan de proyecto desde cero. El ERP despliega una lista de verificación estandarizada pre-construida que incluye pasos obligatorios y dependencias secuenciales: reconciliación de efectivo, evaluación de inventario, cálculos de depreciación e informes de varianza. Estas plantillas aseguran que, sin importar si el trabajo es realizado por un empleado veterano o por un nuevo ingreso, la calidad y rigurosidad del servicio del despacho se mantienen absolutamente consistentes en todos los clientes, protegiendo al despacho contra responsabilidades por negligencia profesional.

### Automatización del Módulo de Facturación (Invoicing)

Finalmente, el propósito culminante del registro meticuloso del tiempo y la gestión de proyectos es la generación de ingresos. El módulo de facturación se conecta directamente a la tabla de Registro de Tiempo y a las Condiciones de Pago de la tabla de Empresas.

A final de mes, el sistema compila automáticamente todas las horas marcadas como "facturables" en un proyecto bajo contrato de Tiempo y Materiales, las cruza con la tabla de Catálogo de Roles para aplicar la Tarifa de Facturación correcta, y genera un borrador de factura detallado. El gerente revisa el borrador, aplica ajustes si es necesario, y con un solo clic, el ERP emite la factura formal, adjuntando el desglose transparente de las actividades realizadas. Este nivel de automatización elimina el retraso de varias semanas que habitualmente sufren las firmas al intentar reconciliar facturas manualmente, acelerando masivamente la entrada de flujo de efectivo al negocio.


## Caso de uso integral: de la cotización al cierre financiero

### Escenario práctico

Una firma de contabilidad recibe una solicitud de **Auditoría Fiscal 2026** para la empresa **Comercializadora del Bajío, S.A. de C.V.**. El servicio se cotiza a precio fijo, por lo que la precisión en horas estimadas y el control de desviación son críticos para proteger el margen.

### Paso 1. Alta del cliente en CRM

Se registra la empresa, su RFC, su socio responsable y sus contactos operativos. A partir de este momento el cliente ya puede vincularse con cotizaciones, proyectos, documentos y facturas dentro del mismo modelo relacional.

### Paso 2. Elaboración de la cotización

El socio construye la propuesta con actividades normalizadas y asignación de horas por rol:

| Actividad | Rol | Horas planeadas | Tarifa por hora (MXN) | Costo por hora (MXN) | Subtotal venta (MXN) | Subtotal costo (MXN) |
|---|---|---:|---:|---:|---:|---:|
| Planeación y kickoff | Gerente | 8 | 1,400 | 700 | 11,200 | 5,600 |
| Planeación y kickoff | Socio | 2 | 2,200 | 1,200 | 4,400 | 2,400 |
| Integración documental | Senior | 24 | 900 | 450 | 21,600 | 10,800 |
| Integración documental | Junior | 32 | 500 | 250 | 16,000 | 8,000 |
| Pruebas y validaciones | Senior | 18 | 900 | 450 | 16,200 | 8,100 |
| Pruebas y validaciones | Junior | 28 | 500 | 250 | 14,000 | 7,000 |
| Informe y cierre | Gerente | 10 | 1,400 | 700 | 14,000 | 7,000 |
| Informe y cierre | Socio | 4 | 2,200 | 1,200 | 8,800 | 4,800 |
| **Totales** | — | **126** | — | — | **106,200** | **53,700** |

El módulo de cotizaciones calcula automáticamente:

- **Horas planeadas base:** 126 horas
- **Presupuesto de venta:** MXN 106,200
- **Costo interno estimado:** MXN 53,700
- **Margen estimado:** 49.44%

Si el socio intentara fijar el precio total por debajo del costo interno estimado, el validador de **tarifa suelo** bloquearía la aprobación de la cotización.

### Paso 3. Conversión a proyecto operativo

La cotización aprobada se convierte en el proyecto `AUD-2026-CB-001`. El sistema congela las 126 horas como **línea base**, asigna al gerente del proyecto, distribuye al equipo y genera las primeras asignaciones de capacidad semanales.

### Paso 4. Registro de tiempo por el equipo

Los consultores registran horas desde temporizador o captura manual, clasificadas por actividad y entregable. Durante la semana 3, el tablero de control del proyecto muestra el siguiente estado:

| Indicador de control | Valor |
|---|---:|
| Horas planeadas vigentes | 126.0 |
| Horas reales aprobadas acumuladas | 82.0 |
| Avance físico ponderado | 50.0% |
| Horas ganadas | 63.0 |
| Forecast de horas finales | 164.0 |
| Desviación proyectada | +38.0 horas |
| Semáforo | Rojo |

Interpretación: el proyecto ha consumido 82 horas, pero por avance físico solo “ha ganado” 63. Si mantiene la misma productividad, cerrará en 164 horas, es decir, **30.16% por encima** de la línea planeada.

### Paso 5. Acción correctiva

El gerente identifica que la desviación proviene de la fase de validaciones. Desde el módulo de proyectos decide:

1. reasignar 8 horas de un Senior con mejor experiencia,
2. actualizar la planeación diaria del equipo,
3. solicitar una orden de cambio si el cliente amplía el alcance, o
4. absorber internamente la desviación si se trata de ineficiencia operativa.

### Paso 6. Cierre y facturación

El proyecto concluye con **144 horas reales**. Al tratarse de precio fijo, la factura emitida al cliente sigue siendo por **MXN 106,200**, pero el reporte financiero refleja el impacto real del sobreconsumo:

| Indicador final | Valor |
|---|---:|
| Horas planeadas base | 126 |
| Horas reales finales | 144 |
| Desviación absoluta | +18 |
| Desviación porcentual | +14.29% |
| Costo interno real (MXN) | 60,700 |
| Ingreso facturado (MXN) | 106,200 |
| Margen bruto real | 42.84% |

### Paso 7. Aprendizaje organizacional

Las horas reales pasan al histórico y enriquecen el motor de cotización para futuras auditorías similares. El despacho gana así un circuito de mejora continua: **cotiza con datos, ejecuta con control, factura con trazabilidad y aprende con evidencia**.



## Métricas clave del sistema

Las métricas deben calcularse a nivel de empresa, proyecto, cliente, área, empleado y periodo. El objetivo no es solo reportar, sino habilitar decisiones de pricing, staffing, rentabilidad y prevención de sobrecarga operativa.

| Métrica | Fórmula | Fuente principal | Uso gerencial |
|---|---|---|---|
| Rentabilidad bruta del proyecto | `(ingreso_facturado - costo_interno_real) / ingreso_facturado * 100` | Facturas + registro de tiempo + costos por rol | Determinar si el servicio generó el margen esperado. |
| Margen estimado vs. margen real | `margen_estimado_pct - margen_real_pct` | Cotización vs. ejecución real | Medir calidad de la cotización y disciplina de ejecución. |
| Desviación de horas | `horas_reales_aprobadas - horas_planeadas_vigentes` | Proyecto + timesheets | Identificar sobreconsumo o subutilización del presupuesto. |
| Desviación porcentual de horas | `(horas_reales_aprobadas - horas_planeadas_vigentes) / horas_planeadas_vigentes * 100` | Proyecto + timesheets | Comparar proyectos con diferentes tamaños. |
| Índice de consumo presupuestal | `horas_reales_aprobadas / horas_planeadas_vigentes * 100` | Proyecto + timesheets | Evaluar qué tan rápido se consume el presupuesto. |
| Eficiencia operativa | `horas_ganadas / horas_reales_aprobadas * 100` | Entregables + timesheets | Medir productividad real del equipo frente al avance físico. |
| Utilización del empleado | `horas_facturables_aprobadas / capacidad_disponible_periodo * 100` | Empleados + timesheets | Balancear capacidad, carga de trabajo y generación de ingresos. |
| Tasa de facturabilidad | `horas_facturables_aprobadas / horas_totales_aprobadas * 100` | Timesheets | Distinguir tiempo productivo facturable del tiempo interno. |
| Forecast de cierre de horas | `horas_reales_aprobadas / (avance_fisico_pct / 100)` | Proyecto + entregables | Anticipar desvíos antes del cierre. |
| Cumplimiento de entregables | `entregables_en_fecha / entregables_totales * 100` | Entregables | Medir disciplina de ejecución y confiabilidad frente al cliente. |
| Ciclo quote-to-cash | `fecha_cobro - fecha_emision_cotizacion` | Cotizaciones + facturas + cobranza | Medir velocidad de conversión comercial y flujo de efectivo. |

### Umbrales sugeridos para tablero ejecutivo

| Métrica | Verde | Amarillo | Rojo |
|---|---|---|---|
| Rentabilidad bruta | `>= 35%` | `25% a 34.99%` | `< 25%` |
| Desviación de horas | `<= 5%` | `> 5% y <= 10%` | `> 10%` |
| Eficiencia operativa | `>= 95%` | `85% a 94.99%` | `< 85%` |
| Utilización individual | `70% a 85%` | `60% a 69.99%` o `85.01% a 90%` | `< 60%` o `> 90%` |



## Requisitos no funcionales y criterios de calidad

| Categoría | Requisito propuesto |
|---|---|
| Seguridad | Autenticación con MFA, cifrado TLS en tránsito, cifrado de datos sensibles en reposo, RBAC, segregación de funciones y expiración controlada de sesión. |
| Trazabilidad | Bitácora obligatoria en cotizaciones, proyectos, órdenes de cambio, aprobación de horas, documentos y facturas. |
| Disponibilidad | Meta inicial de 99.5% mensual en horario operativo del despacho. |
| Rendimiento | Respuesta menor a 500 ms en consultas transaccionales típicas; reportes consolidados en menos de 60 segundos. |
| Recuperación | Backups automáticos diarios, retención histórica, restauración puntual y pruebas periódicas de recuperación. |
| Cumplimiento | Conservación de evidencias, control de acceso a expedientes, versionado de documentos y registro de aprobaciones. |
| Escalabilidad | Separación de jobs y reportes pesados; almacenamiento documental desacoplado de la base transaccional. |
| Observabilidad | Logs centralizados, métricas de aplicación, alertas por errores, saturación, caídas de integración y fallas de backup. |
| Calidad de datos | Validaciones de RFC, correos, horas positivas, porcentajes de avance y consistencia entre estados de proyecto y facturación. |
| Mantenibilidad | Arquitectura modular, pruebas automatizadas, versionado de API y documentación técnica viva. |


## Formulación de la Instrucción Maestra (Prompt) para el Desarrollo del Sistema ERP

Basado en el análisis arquitectónico exhaustivo, los requerimientos originales y la incorporación de los módulos críticos omitidos inicialmente, se ha desarrollado la siguiente instrucción maestra (prompt). Este texto en formato Markdown está diseñado para ser introducido directamente en un Modelo de Lenguaje Grande (LLM) o proporcionado a un equipo de desarrollo de software como especificación de requerimientos de producto. Asegura la generación de la estructura relacional, la lógica del backend y los componentes visuales del frontend.

### Instrucción de Desarrollo: Arquitectura ERP y PSA para Despacho Contable

Actúa como un Arquitecto de Software Senior especializado en el diseño de plataformas de Enterprise Resource Planning (ERP) y Professional Services Automation (PSA). Tu tarea es desarrollar la base de datos, la lógica algorítmica y la estructura de componentes frontend para un sistema de gestión empresarial diseñado específicamente para un despacho de contadores que ofrece consultoría estratégica y auditoría financiera.

El objetivo central del sistema es unificar el registro de clientes, la asignación de capital humano, el modelado preciso de cotizaciones de servicios y un motor riguroso de seguimiento de tiempos (Time Tracking) que permita visualizar gráficamente las desviaciones entre el trabajo planificado y la ejecución real.

Por favor, genera el código fuente y las especificaciones técnicas cubriendo los siguientes tres pilares fundamentales:

### 1. Arquitectura de la Base de Datos Relacional (Entregable: DDL en SQL)

Genera los scripts SQL para crear las siguientes tablas, garantizando la normalización en tercera forma normal (3NF), utilizando identificadores universales únicos (UUID) como claves primarias y estableciendo estrictas restricciones de integridad referencial (claves foráneas):

- **Tabla Catalogo_Roles:** Almacena los puestos jerárquicos de la firma
  (ej. Socio, Gerente, Auditor Junior). Atributos necesarios: id_rol,
  nombre_puesto, costo_interno_hora (decimal), tarifa_facturacion_hora
  (decimal).

- **Tabla Empleado:** El repositorio del capital humano. Atributos:
  id_empleado, nombre, apellido, id_rol (FK), area_practica
  (departamento), numero_contacto, correo_electronico,
  capacidad_horas_semanales.

- **Tabla Empresa (CRM):** El registro de clientes. Atributos:
  id_empresa, nombre_razon_social, rfc_identificacion_fiscal (Unique),
  sector_industrial, condiciones_pago.

- **Tabla Catalogo_Actividades:** El menú de servicios estándar
  utilizados para formular cotizaciones. Atributos: id_actividad,
  nombre_servicio (ej. Cierre Contable, Declaración Fiscal),
  descripcion, es_facturable_por_defecto (Booleano).

- **Tabla Proyecto_Encargo:** El contenedor presupuestal que vincula a
  la empresa con el trabajo a realizar. Atributos: id_proyecto,
  id_empresa (FK), nombre_proyecto, tipo_facturacion (Precio Fijo / Por
  Hora), presupuesto_total_venta, horas_totales_planificadas,
  fecha_inicio, fecha_entrega_limite.

- **Tabla Cotizacion_Estimacion:** Almacena la estructura de bloques de
  tiempo propuesta antes de convertirse en un proyecto activo. Debe
  vincular qué id_actividad requerirá qué cantidad de horas de qué
  id_rol, calculando totales automáticamente.

- **Tabla Registro_Tiempo_Timesheet:** La tabla transaccional dinámica.
  Atributos: id_registro, id_empleado (FK), id_proyecto (FK),
  id_actividad (FK), fecha_ejecucion_trabajo, horas_reales_ejecutadas
  (decimal), descripcion_narrativa_tarea, es_facturable (Booleano).

### 2. Lógica de Negocio y Algoritmos del Backend (Entregable: Endpoints y Rutinas)

Diseña y explica la estructura de las siguientes funciones algorítmicas centrales del sistema:

- **Motor de Generación de Cotizaciones:** Define la función que toma
  una lista de actividades estimadas y roles, multiplica las horas
  propuestas por la tarifa_facturacion_hora correspondiente de la tabla
  Catalogo_Roles, y produce el presupuesto_total_venta.

- **Protector de Rentabilidad (Tarifa Suelo):** Implementa un validador
  que impida guardar una cotización si el precio final propuesto cae por
  debajo del costo total derivado de multiplicar las horas por el
  costo_interno_hora de los roles asignados, evitando pérdidas
  financieras en contratos de precio fijo.

- **Cálculo del Índice de Utilización:** Una rutina de fondo que agrupe
  las horas_reales_ejecutadas facturables de un empleado en los últimos
  30 días y las divida entre su capacidad_horas_semanales multiplicada
  por 4, generando un porcentaje de productividad.

### 3. Arquitectura del Frontend: Cuadros de Mando Visuales (Entregable: Especificación de Componentes UI)

Describe la jerarquía de componentes con **React + TypeScript**, **Motion** para transiciones y microinteracciones en tableros y formularios, y **D3.js / ECharts / FullCalendar** para visualizaciones densas, resolviendo los siguientes requerimientos de visualización gerencial:

- **Diagrama de Gantt Dinámico (Visión Macro):** Un componente de
  tablero que muestre la línea de tiempo de cada proyecto activo. Debe
  aplicar "Densidad de Datos Progresiva". Se visualizará una barra
  principal (color gris) que represente la línea de tiempo y las
  horas_totales_planificadas. Directamente superpuesta, se renderizará
  una barra secundaria (color azul) que crecerá dinámicamente
  representando la sumatoria de las horas_reales_ejecutadas. Si la barra
  azul excede el límite de la gris, debe mutar a un color rojo intenso
  para alertar sobre la erosión del presupuesto.

- **Calendario de Capacidad y Variación Térmica (Visión Micro):** Una
  vista tipo agenda semanal (lunes a viernes). El sistema inyectará
  bloques semitransparentes en el calendario indicando los tiempos de
  proyecto asignados por la gerencia. A medida que el empleado
  interactúa con temporizadores en tiempo real para generar sus
  registros en la tabla Registro_Tiempo_Timesheet, el frontend pintará
  bloques opacos y sólidos sobre la agenda. Esto revelará visualmente y
  al instante la desviación entre la planificación gerencial y la
  ejecución operativa diaria del consultor.

Por favor, estructura la respuesta entregando el código SQL, seguido del seudocódigo o código de servidor para las rutinas de backend, y finaliza con la estructura de estado recomendada para los componentes visuales del frontend.

## Conclusiones y Perspectivas Estratégicas

El desarrollo y la implementación exitosa de una arquitectura tecnológica personalizada para un despacho de contabilidad no es simplemente un ejercicio de actualización de software; representa una maduración estratégica fundamental de la empresa. Al desechar los sistemas contables genéricos y las herramientas de gestión de proyectos desconectadas en favor de un sistema unificado de automatización de servicios profesionales, la firma adquiere un control absoluto e integrado sobre sus tres ejes operativos más vitales: el capital humano, el ciclo financiero y la ejecución del servicio.

El diseño del esquema de base de datos meticulosamente normalizado abordado en esta investigación—particularmente la triangulación entre la tabla transaccional de registros de tiempo, las jerarquías de tarifas por rol y la delimitación presupuestaria a través de las entidades de proyectos—asegura que ninguna hora de esfuerzo intelectual o de asesoría se disipe como trabajo no facturado. Esta arquitectura permite que la generación de cotizaciones deje de ser una conjetura basada en la intuición para convertirse en una proyección matemática predictiva anclada en datos históricos reales de rendimiento operativo.

La ventaja competitiva última de este modelo, sin embargo, se cristaliza en la interfaz de usuario del cuadro de mando. Al traducir millones de registros de bases de datos granulares en visualizaciones de calendario y diagramas de Gantt cognitivamente intuitivos, el liderazgo del despacho abandona la gestión reactiva basada en hojas de cálculo retrospectivas. En su lugar, adoptan una postura de gestión proactiva y en tiempo real, adquiriendo la capacidad sin precedentes de prever y corregir desviaciones presupuestarias, optimizar los índices de utilización de su equipo y proteger asiduamente los márgenes de beneficio, asegurando así la sostenibilidad y el crecimiento a largo plazo de la firma de consultoría en un entorno empresarial cada vez más exigente.

### Cierre técnico de revisión

Con las adiciones incorporadas en esta versión, el documento deja de ser únicamente una exposición conceptual y se convierte en una **propuesta técnica integral**. Ahora cuenta con un modelo de datos implementable, una vista arquitectónica por capas, una delimitación funcional del producto, reglas de negocio formalizadas para el control de horas, un caso de uso end-to-end y una batería de KPIs que permiten evaluar rentabilidad y eficiencia de manera objetiva. En consecuencia, el proyecto queda listo para utilizarse como base de desarrollo, documento de arquitectura preliminar o material de presentación académica con nivel profesional.
