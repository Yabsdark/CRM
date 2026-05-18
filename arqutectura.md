# ESQUEMA BASE DE DATOS — ERP · CRM (PostgreSQL: erp_crm)
# Formato: tabla → columnas (PK / FK) → tabla referenciada
# Fuente: entidades TypeORM en backend/src

================================================================================
NOTA: La captura de BOLETA / PRODUCTO / CLIENTE_PER_NATURAL es OTRO modelo.
      Este documento es el CRM del despacho (21 tablas).
================================================================================


┌─────────────────────────────────────────────────────────────────────────────┐
│ USUARIOS_SISTEMA                                                            │
├─────────────────────────────────────────────────────────────────────────────┤
│ id                      (PK) uuid                                           │
│ email_login             UNIQUE                                              │
│ password_hash                                                               │
│ nombre, apellido                                                            │
│ activo, rol                                                                 │
│ tarifa_honorarios_hora  nullable                                            │
│ area                    nullable                                            │
│ created_at, updated_at                                                      │
└─────────────────────────────────────────────────────────────────────────────┘
     │
     │ Referenciada por (FK entrantes) ───────────────────────────────────────
     ├─► empresas.id_socio_responsable
     ├─► proyectos.id_supervisor_asignado
     ├─► actividades.id_responsable
     ├─► actividades.id_supervisor_asignador
     ├─► registro_tiempo_actividad.id_usuario
     ├─► supervisor_responsables.id_supervisor
     ├─► supervisor_responsables.id_responsable
     ├─► plantillas_actividades_proyecto.id_creado_por
     ├─► proyecto_actividades_base.id_responsable
     ├─► proyecto_actividades_base.id_asignado_por
     ├─► collaboration_entries.id_autor
     ├─► approval_requests.id_solicitante
     ├─► approval_requests.id_resolutor
     ├─► user_notifications.id_usuario
     ├─► people_hr_incidents.id_autor
     ├─► people_hr_incidents.id_asignado
     ├─► people_leave_requests.id_usuario
     ├─► people_leave_requests.id_aprobador
     ├─► people_eval_assignments.id_evaluador
     └─► people_eval_assignments.id_evaluado


┌─────────────────────────────────────────────────────────────────────────────┐
│ EMPRESAS                                                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│ id                           (PK) uuid                                      │
│ id_socio_responsable         (FK) ──► usuarios_sistema.id    ON DELETE SET NULL
│ id_empresa_matriz            (FK) ──► empresas.id            ON DELETE SET NULL
│ razon_social                                                                │
│ nombre_comercial             nullable                                       │
│ rfc_identificacion_fiscal    nullable, UNIQUE                               │
│ sector_industrial            nullable                                       │
│ condiciones_pago_dias                                                       │
│ moneda_base                                                                 │
│ estatus_cliente                                                             │
│ created_at, updated_at                                                      │
└─────────────────────────────────────────────────────────────────────────────┘
     │
     ├─► contactos_empresa.id_empresa          (CASCADE)
     ├─► proyectos.id_empresa                    (RESTRICT)
     └─► actividades.id_empresa                  (CASCADE)


┌─────────────────────────────────────────────────────────────────────────────┐
│ CONTACTOS_EMPRESA                                                           │
├─────────────────────────────────────────────────────────────────────────────┤
│ id              (PK) uuid                                                   │
│ id_empresa      (FK) ──► empresas.id                         ON DELETE CASCADE
│ nombre                                                                      │
│ cargo           nullable                                                    │
│ correo          nullable                                                    │
│ telefono        nullable                                                    │
│ es_principal                                                                │
│ activo                                                                      │
│ created_at, updated_at                                                    │
└─────────────────────────────────────────────────────────────────────────────┘


┌─────────────────────────────────────────────────────────────────────────────┐
│ PROYECTOS                                                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│ id                      (PK) uuid                                           │
│ id_empresa              (FK) ──► empresas.id                 ON DELETE RESTRICT
│ id_supervisor_asignado  (FK) ──► usuarios_sistema.id         ON DELETE SET NULL
│ folio_proyecto          nullable, UNIQUE                                    │
│ nombre_proyecto                                                             │
│ estado                                                                      │
│ tipo_facturacion                                                            │
│ presupuesto_venta                                                           │
│ moneda_presupuesto                                                          │
│ horas_planeadas_base                                                        │
│ fecha_inicio, fecha_fin_plan                                                │
│ created_at, updated_at                                                      │
└─────────────────────────────────────────────────────────────────────────────┘
     │
     ├─► proyecto_actividades_base.id_proyecto   (CASCADE)
     ├─► actividades.id_proyecto                 (SET NULL)
     ├─► collaboration_entries.id_proyecto       (CASCADE)
     └─► approval_requests.id_proyecto           (CASCADE)


┌─────────────────────────────────────────────────────────────────────────────┐
│ CATALOGO_ACTIVIDADES_BASE                                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│ id              (PK) uuid                                                   │
│ nombre                                                                      │
│ descripcion     nullable                                                    │
│ orden                                                                       │
│ activo                                                                      │
│ created_at, updated_at                                                    │
└─────────────────────────────────────────────────────────────────────────────┘
     │
     └─► proyecto_actividades_base.id_catalogo_actividad  (SET NULL)


┌─────────────────────────────────────────────────────────────────────────────┐
│ PLANTILLAS_ACTIVIDADES_PROYECTO                                             │
├─────────────────────────────────────────────────────────────────────────────┤
│ id                  (PK) uuid                                               │
│ id_creado_por       (FK) ──► usuarios_sistema.id             ON DELETE SET NULL
│ nombre                                                                      │
│ catalog_item_ids    uuid[]  (IDs de catálogo, SIN FK en BD)                 │
│ activo                                                                      │
│ created_at, updated_at                                                    │
└─────────────────────────────────────────────────────────────────────────────┘
     (sin hijos con FK; solo referencia lógica al array catalog_item_ids)


┌─────────────────────────────────────────────────────────────────────────────┐
│ PROYECTO_ACTIVIDADES_BASE                                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│ id                      (PK) uuid                                           │
│ id_proyecto             (FK) ──► proyectos.id                ON DELETE CASCADE
│ id_catalogo_actividad   (FK) ──► catalogo_actividades_base.id ON DELETE SET NULL
│ id_responsable          (FK) ──► usuarios_sistema.id         ON DELETE SET NULL
│ id_asignado_por         (FK) ──► usuarios_sistema.id         ON DELETE SET NULL
│ nombre                                                                      │
│ descripcion             nullable                                            │
│ orden                                                                       │
│ estado                                                                      │
│ activo                                                                      │
│ created_at, updated_at                                                    │
└─────────────────────────────────────────────────────────────────────────────┘
     │
     └─► actividades.id_actividad_base_proyecto  (lógico; sin FK TypeORM)


┌─────────────────────────────────────────────────────────────────────────────┐
│ ACTIVITY_ESTADO_DEF                                                         │
├─────────────────────────────────────────────────────────────────────────────┤
│ codigo          (PK) varchar                                                │
│ label                                                                       │
│ bg_color, text_color, dot_color  nullable                                   │
│ orden                                                                       │
│ es_sistema                                                                  │
│ created_at, updated_at                                                    │
└─────────────────────────────────────────────────────────────────────────────┘
     (actividades.estado guarda el CÓDIGO como texto; sin FK formal)


┌─────────────────────────────────────────────────────────────────────────────┐
│ ACTIVIDADES                                                                 │
├─────────────────────────────────────────────────────────────────────────────┤
│ id                          (PK) uuid                                       │
│ id_empresa                  (FK) ──► empresas.id               ON DELETE CASCADE
│ id_proyecto                 (FK) ──► proyectos.id              ON DELETE SET NULL
│ id_responsable              (FK) ──► usuarios_sistema.id     ON DELETE RESTRICT
│ id_supervisor_asignador     (FK) ──► usuarios_sistema.id     ON DELETE SET NULL
│ id_actividad_base_proyecto  uuid nullable  ──► proyecto_actividades_base.id (lógico)
│ id_actividad_padre          uuid nullable  ──► actividades.id (auto; lógico)
│ titulo, descripcion         nullable                                        │
│ auto_asignada                                                               │
│ duracion_estimada_horas                                                     │
│ horas_capacitadas_empresa                                                   │
│ horas_capacitadas_actividad                                                 │
│ inicio_planeado                                                             │
│ revision_desde, revision_hasta  nullable                                    │
│ fecha_inicio_real           nullable                                        │
│ estado                      (código; alinea con activity_estado_def)        │
│ area                        nullable                                        │
│ responsables_ids            uuid[] nullable  (usuarios; sin FK)             │
│ supervisores_ids            uuid[] nullable  (usuarios; sin FK)             │
│ costo_estimado              nullable                                        │
│ presupuesto_disponible_manual nullable                                      │
│ activo                                                                      │
│ created_at, updated_at                                                    │
└─────────────────────────────────────────────────────────────────────────────┘
     │
     ├─► registro_tiempo_actividad.id_actividad     (CASCADE)
     ├─► collaboration_entries.id_actividad         (CASCADE)
     └─► approval_requests.id_actividad               (CASCADE)


┌─────────────────────────────────────────────────────────────────────────────┐
│ REGISTRO_TIEMPO_ACTIVIDAD                                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│ id                  (PK) uuid                                               │
│ id_actividad        (FK) ──► actividades.id                  ON DELETE CASCADE
│ id_usuario          (FK) ──► usuarios_sistema.id             ON DELETE CASCADE
│ inicio_at                                                                   │
│ fin_at              nullable                                                │
│ duracion_segundos   nullable                                                │
│ descripcion_trabajo nullable                                                │
│ tarifa_hora_snapshot nullable                                               │
│ costo_total         nullable                                                │
│ created_at                                                                  │
└─────────────────────────────────────────────────────────────────────────────┘


┌─────────────────────────────────────────────────────────────────────────────┐
│ SUPERVISOR_RESPONSABLES                                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│ id              (PK) uuid                                                   │
│ id_supervisor   (FK) ──► usuarios_sistema.id                 ON DELETE CASCADE
│ id_responsable  (FK) ──► usuarios_sistema.id                 ON DELETE CASCADE
│ UNIQUE (id_supervisor, id_responsable)                                      │
└─────────────────────────────────────────────────────────────────────────────┘


┌─────────────────────────────────────────────────────────────────────────────┐
│ COLLABORATION_ENTRIES                                                       │
├─────────────────────────────────────────────────────────────────────────────┤
│ id              (PK) uuid                                                   │
│ id_actividad    (FK) nullable ──► actividades.id             ON DELETE CASCADE
│ id_proyecto     (FK) nullable ──► proyectos.id               ON DELETE CASCADE
│ id_autor        (FK) ──► usuarios_sistema.id                 ON DELETE CASCADE
│ tipo            COMMENT | INTERNAL_NOTE | EVIDENCE_META                     │
│ cuerpo                                                                      │
│ adjuntos_json   jsonb nullable                                              │
│ created_at                                                                  │
└─────────────────────────────────────────────────────────────────────────────┘


┌─────────────────────────────────────────────────────────────────────────────┐
│ APPROVAL_REQUESTS                                                           │
├─────────────────────────────────────────────────────────────────────────────┤
│ id                      (PK) uuid                                           │
│ id_solicitante          (FK) ──► usuarios_sistema.id         ON DELETE CASCADE
│ id_resolutor            (FK) nullable ──► usuarios_sistema.id ON DELETE SET NULL
│ id_actividad            (FK) nullable ──► actividades.id      ON DELETE CASCADE
│ id_proyecto             (FK) nullable ──► proyectos.id        ON DELETE CASCADE
│ tipo, estado, nivel_requerido                                               │
│ payload_json            jsonb nullable                                      │
│ comentario_solicitud, comentario_resolucion  nullable                         │
│ created_at                                                                  │
│ resolved_at             nullable                                            │
└─────────────────────────────────────────────────────────────────────────────┘


┌─────────────────────────────────────────────────────────────────────────────┐
│ USER_NOTIFICATIONS                                                        │
├─────────────────────────────────────────────────────────────────────────────┤
│ id              (PK) uuid                                                   │
│ id_usuario      (FK) ──► usuarios_sistema.id                 ON DELETE CASCADE
│ severidad       info | warn | critical                                      │
│ categoria, titulo, cuerpo                                                   │
│ id_actividad    uuid nullable  (sin FK en entidad)                          │
│ id_proyecto     uuid nullable  (sin FK en entidad)                          │
│ read_at         nullable                                                    │
│ created_at                                                                  │
└─────────────────────────────────────────────────────────────────────────────┘


┌─────────────────────────────────────────────────────────────────────────────┐
│ PEOPLE_HR_INCIDENTS                                                        │
├─────────────────────────────────────────────────────────────────────────────┤
│ id              (PK) uuid                                                   │
│ id_autor        (FK) ──► usuarios_sistema.id                 ON DELETE CASCADE
│ id_asignado     (FK) nullable ──► usuarios_sistema.id      ON DELETE SET NULL
│ tipo, estado                                                                │
│ titulo, descripcion                                                         │
│ created_at, updated_at                                                    │
└─────────────────────────────────────────────────────────────────────────────┘


┌─────────────────────────────────────────────────────────────────────────────┐
│ PEOPLE_LEAVE_REQUESTS                                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│ id              (PK) uuid                                                   │
│ id_usuario      (FK) ──► usuarios_sistema.id                 ON DELETE CASCADE
│ id_aprobador    (FK) nullable ──► usuarios_sistema.id      ON DELETE SET NULL
│ fecha_inicio, fecha_fin                                                     │
│ tipo, motivo nullable                                                       │
│ estado                                                                      │
│ decided_at      nullable                                                    │
│ created_at, updated_at                                                    │
└─────────────────────────────────────────────────────────────────────────────┘


┌─────────────────────────────────────────────────────────────────────────────┐
│ PEOPLE_EVAL_TEMPLATES                                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│ id              (PK) uuid                                                   │
│ nombre                                                                      │
│ version                                                                     │
│ created_at                                                                  │
└─────────────────────────────────────────────────────────────────────────────┘
     │
     ├─► people_eval_criteria.id_template        (CASCADE)
     └─► people_eval_cycles.id_template          (SET NULL)


┌─────────────────────────────────────────────────────────────────────────────┐
│ PEOPLE_EVAL_CRITERIA                                                      │
├─────────────────────────────────────────────────────────────────────────────┤
│ id              (PK) uuid                                                   │
│ id_template     (FK) ──► people_eval_templates.id            ON DELETE CASCADE
│ bloque, etiqueta                                                            │
│ texto_ayuda     nullable                                                    │
│ peso, orden                                                                 │
│ escala_min, escala_max                                                      │
└─────────────────────────────────────────────────────────────────────────────┘
     │
     └─► people_eval_responses.id_criterio       (CASCADE)


┌─────────────────────────────────────────────────────────────────────────────┐
│ PEOPLE_EVAL_CYCLES                                                        │
├─────────────────────────────────────────────────────────────────────────────┤
│ id              (PK) uuid                                                   │
│ id_template     (FK) nullable ──► people_eval_templates.id   ON DELETE SET NULL
│ nombre                                                                      │
│ estado                                                                      │
│ fecha_inicio, fecha_fin     nullable                                        │
│ created_at, updated_at                                                    │
└─────────────────────────────────────────────────────────────────────────────┘
     │
     └─► people_eval_assignments.id_ciclo        (CASCADE)


┌─────────────────────────────────────────────────────────────────────────────┐
│ PEOPLE_EVAL_ASSIGNMENTS                                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│ id                          (PK) uuid                                       │
│ id_ciclo                    (FK) ──► people_eval_cycles.id   ON DELETE CASCADE
│ id_evaluador                (FK) ──► usuarios_sistema.id     ON DELETE CASCADE
│ id_evaluado                 (FK) ──► usuarios_sistema.id     ON DELETE CASCADE
│ periodo_mes                 date (mes competencia)                          │
│ estado                                                                      │
│ submitted_at                nullable                                      │
│ fecha_evaluacion            nullable                                      │
│ respuestas_modificadas_at   nullable                                      │
│ activo                                                                      │
│ fecha_baja, motivo_baja     nullable                                      │
│ created_at, updated_at                                                    │
│ UNIQUE (id_ciclo, id_evaluador, id_evaluado, periodo_mes)                    │
└─────────────────────────────────────────────────────────────────────────────┘
     │
     └─► people_eval_responses.id_asignacion     (CASCADE)


┌─────────────────────────────────────────────────────────────────────────────┐
│ PEOPLE_EVAL_RESPONSES                                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│ id              (PK) uuid                                                   │
│ id_asignacion   (FK) ──► people_eval_assignments.id          ON DELETE CASCADE
│ id_criterio     (FK) ──► people_eval_criteria.id             ON DELETE CASCADE
│ score                                                                       │
│ comentario      nullable                                                    │
│ updated_at                                                                  │
│ UNIQUE (id_asignacion, id_criterio)                                         │
└─────────────────────────────────────────────────────────────────────────────┘


================================================================================
RESUMEN DE CONEXIONES (quién se conecta con quién)
================================================================================

usuarios_sistema ──centro──► casi todo (empleados del despacho)

empresas ◄──id_empresa── contactos_empresa
empresas ◄──id_empresa── proyectos ◄──id_proyecto── proyecto_actividades_base
empresas ◄──id_empresa── actividades
empresas ──id_empresa_matriz──► empresas (matriz / subsidiaria)

proyectos ◄──id_proyecto── actividades | collaboration | approvals
catalogo_actividades_base ◄──id_catalogo── proyecto_actividades_base

actividades ◄──id_actividad── registro_tiempo | collaboration | approvals
actividades ──id_actividad_padre──► actividades (subactividades)

people_eval_templates ──► people_eval_criteria
people_eval_templates ──► people_eval_cycles ──► people_eval_assignments
                                                      └──► people_eval_responses
                                                           └── criterio

supervisor_responsables: usuarios_sistema (supervisor) ↔ usuarios_sistema (responsable)


================================================================================
DIAGRAMA MERMAID (vista relaciones)
================================================================================

erDiagram
  usuarios_sistema ||--o{ empresas : id_socio_responsable
  usuarios_sistema ||--o{ proyectos : id_supervisor_asignado
  usuarios_sistema ||--o{ actividades : id_responsable
  usuarios_sistema ||--o{ registro_tiempo_actividad : id_usuario
  usuarios_sistema ||--o{ supervisor_responsables : id_supervisor
  usuarios_sistema ||--o{ supervisor_responsables : id_responsable
  usuarios_sistema ||--o{ collaboration_entries : id_autor
  usuarios_sistema ||--o{ approval_requests : id_solicitante
  usuarios_sistema ||--o{ user_notifications : id_usuario
  usuarios_sistema ||--o{ people_hr_incidents : id_autor
  usuarios_sistema ||--o{ people_leave_requests : id_usuario
  usuarios_sistema ||--o{ people_eval_assignments : id_evaluador
  empresas ||--o{ empresas : id_empresa_matriz
  empresas ||--o{ contactos_empresa : id_empresa
  empresas ||--o{ proyectos : id_empresa
  empresas ||--o{ actividades : id_empresa
  proyectos ||--o{ proyecto_actividades_base : id_proyecto
  proyectos ||--o{ actividades : id_proyecto
  catalogo_actividades_base ||--o{ proyecto_actividades_base : id_catalogo
  proyecto_actividades_base ||--o{ actividades : id_actividad_base
  actividades ||--o{ registro_tiempo_actividad : id_actividad
  actividades ||--o{ collaboration_entries : id_actividad
  people_eval_templates ||--o{ people_eval_criteria : id_template
  people_eval_templates ||--o{ people_eval_cycles : id_template
  people_eval_cycles ||--o{ people_eval_assignments : id_ciclo
  people_eval_assignments ||--o{ people_eval_responses : id_asignacion
  people_eval_criteria ||--o{ people_eval_responses : id_criterio
