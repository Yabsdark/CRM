# Roadmap Tipo Odoo Para Despacho Contable

Este documento resume qué tiene actualmente el sistema y qué falta para acercarlo a una experiencia tipo Odoo, enfocada en un despacho contable o firma de servicios profesionales.

La idea no es copiar Odoo pantalla por pantalla, sino adoptar su lógica: módulos conectados entre sí para que CRM, proyectos, horas, facturación, contabilidad, documentos, RRHH, conocimiento y analítica trabajen como un solo sistema.

## Lo Que Ya Tenemos

### CRM y Clientes

- Alta de empresas/clientes.
- Contactos por empresa.
- Contactos principales o estrella.
- Relación empresa -> proyectos.
- Datos base como razón social, RFC/identificación, sector, moneda y condiciones de pago.

### Proyectos

- Creación de proyectos asociados a clientes.
- Fechas de inicio y fin planeado.
- Presupuesto de venta.
- Tipo de facturación.
- Supervisor asignado.
- Horas planeadas base.
- Estado del proyecto.
- Vista de proyectos dentro del detalle de empresa.

### Actividades y Subactividades

- Actividades principales.
- Subactividades jerárquicas.
- Responsables y supervisores.
- Estados operativos.
- Prioridad.
- Fechas planeadas y fechas de revisión.
- Actividades base de proyecto.
- Plantillas/checklists iniciales para crear actividades desde proyecto.
- Edición inline de campos operativos.

### Registro de Horas

- Timer.
- Registro manual de horas.
- Descripción del trabajo en registro manual.
- Horas registradas por actividad.
- Cálculo de horas registradas vs horas estimadas.
- Costo por hora desde tarifa del usuario.
- Costo total por registro de tiempo.

### Roles y Permisos

- `RESPONSABLE`.
- `SUPERVISOR`.
- `DIRECCION`.
- `SUPERADMIN`.
- Visibilidad de costos limitada a Dirección/Superadmin.
- Responsable no ve costos globales.
- Supervisor ve equipo.
- Superadmin puede hacer acciones excepcionales.

### Equipo y Usuarios

- Gestión de usuarios.
- Asignación de roles.
- Relación supervisor -> responsables.
- Tarifa por hora del usuario.
- Área operativa.

### Analítica y KPIs

- Dashboard por rol.
- KPIs de horas.
- Costos visibles para Dirección.
- Filtros por empresa/proyecto/estado en varias vistas.
- Gráficas de avance y distribución.
- Comparación de horas planeadas vs registradas.

### Operación y Colaboración

- Comentarios/colaboración en actividades o proyectos.
- Notificaciones internas.
- Solicitudes/aprobaciones operativas existentes.

### RRHH Inicial

- Incidencias.
- Ausencias.
- Evaluaciones.
- Base para conectar desempeño con operación.

## Lo Que Falta Para Parecerse Más A Odoo

## 1. Contabilidad Real

Este es el faltante más grande si se quiere competir con una lógica tipo Odoo Contabilidad.

Falta:

- Plan de cuentas.
- Cuentas contables por empresa.
- Pólizas/asientos contables.
- Diario contable.
- Balanza de comprobación.
- Estado de resultados.
- Balance general.
- Flujo de efectivo.
- Impuestos, IVA y retenciones.
- Conciliación bancaria.
- Cuentas por cobrar.
- Cuentas por pagar.
- Reportes contables exportables.

Prioridad: alta, pero después de estabilizar proyectos, horas y facturación.

## 2. Facturación y Cobranza Formal

Actualmente el sistema tiene presupuesto y costo, pero falta cerrar el ciclo vendido -> ejecutado -> facturado -> cobrado.

Falta:

- Facturas por proyecto.
- Folio o referencia externa.
- Fecha de emisión.
- Fecha de vencimiento.
- Monto facturado.
- Monto cobrado.
- Saldo pendiente.
- Estado: borrador, emitida, pagada, vencida, cancelada.
- Pagos parciales.
- Recordatorios de cobranza.
- Alertas de facturas vencidas.
- Rentabilidad con facturado real, no solo presupuesto.

Prioridad: muy alta.

## 3. Gastos

Odoo separa muy bien gastos, reembolsos y costos externos. Para un despacho esto es importante.

Falta:

- Registro de gastos internos.
- Gastos por proyecto.
- Gastos por cliente.
- Comprobantes/evidencias.
- Gastos reembolsables al cliente.
- Aprobación de gasto.
- Relación gasto -> factura -> proyecto.
- Reporte de gastos por periodo.
- Centros de costo.

Prioridad: alta.

## 4. Documentos y Expediente Digital

El despacho necesita un expediente por cliente/proyecto.

Falta:

- Contratos.
- Entregables.
- Anexos.
- Evidencias.
- Versiones de documentos.
- Tipo documental.
- URL/ruta de archivo.
- Documento interno vs publicado para cliente.
- Historial de cambios.
- Relación documento -> cliente/proyecto/actividad.

Prioridad: alta.

## 5. Portal Cliente

Odoo permite conectar operación interna con vista externa. Aquí sería muy útil para que el cliente no pida avances por WhatsApp.

Falta:

- Acceso por enlace seguro o usuario contacto.
- Vista externa del proyecto.
- Porcentaje de avance.
- Hitos.
- Entregables publicados.
- Comentarios externos.
- Ocultar costos, tarifas y desempeño interno.
- Bitácora de acceso del cliente.

Prioridad: media-alta.

## 6. Conocimiento Operativo

Este es uno de los módulos más importantes para diferenciar el sistema.

Falta:

- Base de conocimiento por servicio.
- Procedimientos/SOPs.
- Checklists por actividad base.
- Plantillas de descripción técnica.
- Evidencia requerida por entregable.
- Versionado de procedimientos.
- Relación SOP -> servicio -> actividad base -> subactividad.

Ejemplos:

- Declaración mensual IVA.
- Cierre contable mensual.
- Nómina.
- Auditoría.
- Opinión de cumplimiento.
- DIOT.
- Declaración anual.

Prioridad: muy alta.

## 7. Evaluación De Conocimiento Por Actividad/Subactividad

Esta función conviene hacerla porque conecta capacitación, operación y calidad.

Falta:

- Evaluaciones ligadas a tipo de actividad.
- Preguntas por servicio o subactividad.
- Casos prácticos.
- Checklist evaluable.
- Puntaje mínimo aprobado.
- Intentos.
- Historial de resultados.
- Certificación interna por servicio.
- Alertas si alguien no está capacitado para una actividad.
- Matriz de conocimiento por responsable.

Ejemplo:

- Actividad: "Declaración mensual".
- Subactividad: "Validar IVA acreditable".
- Evaluación:
  - Preguntas de criterio fiscal.
  - Checklist de documentos.
  - Evidencia requerida.
  - Puntaje mínimo para poder ejecutar sin supervisión.

Prioridad: muy alta.

## 8. Matriz De Habilidades

Relacionado con conocimiento y evaluaciones.

Falta:

- Habilidades por usuario.
- Nivel: básico, intermedio, avanzado, experto.
- Servicios dominados.
- Certificaciones.
- Fecha de última evaluación.
- Brechas de capacitación.
- Recomendaciones de formación.

Prioridad: alta.

## 9. Planeación y Capacidad

Odoo tiene planeación para saber quién puede hacer qué y cuándo.

Falta:

- Carga semanal por responsable.
- Capacidad disponible.
- Vacaciones/ausencias conectadas con planeación.
- Sobreasignación.
- Calendario por supervisor.
- Vista por responsable.
- Forecast de capacidad.

Prioridad: alta.

## 10. Pipeline Comercial y Cotizaciones

Para que no todo empiece hasta que ya existe el proyecto.

Falta:

- Oportunidades comerciales.
- Etapa comercial.
- Probabilidad.
- Monto estimado.
- Fecha esperada de cierre.
- Origen del lead.
- Seguimientos: llamada, correo, reunión.
- Cotización formal.
- Conversión oportunidad -> cotización -> proyecto.

Prioridad: media-alta.

## 11. Catálogo De Servicios y Precios

Odoo funciona con productos/servicios. Aquí conviene tener servicios contables/fiscales parametrizados.

Falta:

- Catálogo de servicios:
  - Fiscal.
  - Contabilidad.
  - Nómina.
  - Auditoría.
  - Consultoría.
  - Cumplimiento.
- Precio base.
- Tipo de facturación.
- Horas estimadas.
- Actividades base asociadas.
- Plantilla de proyecto asociada.
- Lista de precios por moneda/vigencia.

Prioridad: alta.

## 12. Obligaciones Recurrentes

Para despacho contable esto es clave.

Falta:

- Calendario fiscal por cliente.
- Obligaciones mensuales.
- Declaraciones.
- Auditorías.
- Entregables fiscales.
- Fechas legales.
- Generación automática de actividades recurrentes.
- Alertas por vencimiento.

Prioridad: muy alta.

## 13. Gobierno De Proyectos

Además de actividades, se necesitan controles de alcance.

Falta:

- Hitos.
- Entregables internos/externos.
- Riesgos.
- Bloqueos.
- Cambios de alcance.
- Impacto en horas.
- Impacto en presupuesto.
- Aprobación interna.
- Baseline inicial vs plan actual.

Prioridad: media-alta.

## 14. Automatizaciones

Odoo se apoya mucho en automatización.

Falta:

- Reglas configurables.
- Recordatorios.
- Alertas por proyecto sin horas.
- Alertas por vencimiento.
- Alertas por costo excedido.
- Alertas por cotización vencida.
- Jobs programados.
- Plantillas de notificación.

Prioridad: media.

## 15. BI Ejecutivo

Falta una capa directiva más fuerte.

Falta:

- Rentabilidad por cliente.
- Rentabilidad por línea de servicio.
- Utilización del equipo.
- Ventas proyectadas.
- Forecast de capacidad.
- Tendencias mensuales/trimestrales.
- Ranking de clientes.
- Ranking de servicios.
- Ranking de responsables.

Prioridad: media.

## 16. Seguridad y Auditoría Completa

Ya hay permisos base, pero falta endurecer para producción.

Falta:

- Bitácora completa de:
  - Login.
  - Cambios de rol.
  - Cambios de tarifa.
  - Cambios de presupuesto.
  - Edición/baja de horas.
  - Exportaciones.
- Permisos finos:
  - Ver costo.
  - Editar costo.
  - Exportar.
  - Borrar.
  - Dar de baja.
  - Reasignar.
- Pruebas de permisos por rol.

Prioridad: alta.

## 17. Producción y Operación

Falta madurez técnica para operar sin miedo.

Falta:

- Migraciones formales.
- `TYPEORM_SYNC=false` en producción.
- Backups automáticos.
- Runbook de producción.
- CI/CD.
- Monitoreo de errores.
- Healthchecks.
- Logs estructurados.
- Pruebas e2e.

Prioridad: alta antes de usar con datos reales.

## Orden Recomendado De Implementación

## Fase A - Pulir Lo Actual

1. Timer con descripción obligatoria al detener.
2. Histórico de tarifas por vigencia.
3. Alertas operativas.
4. Rentabilidad real mínima.
5. Exportaciones.

## Fase B - Núcleo Para Despacho Contable

1. Obligaciones recurrentes.
2. Conocimiento operativo.
3. Checklists por actividad/subactividad.
4. Evaluación de conocimiento.
5. Matriz de habilidades.

## Fase C - Dinero

1. Facturación.
2. Cobranza.
3. Gastos.
4. Rentabilidad neta.
5. Contabilidad base.

## Fase D - Cliente y Comercial

1. Pipeline comercial.
2. Cotizaciones.
3. Portal cliente.
4. Documentos publicados.

## Fase E - Madurez Tipo Odoo

1. BI ejecutivo.
2. Automatizaciones.
3. Seguridad avanzada.
4. Producción.
5. PWA/móvil.

## Prioridad Más Inteligente Ahora

Si el objetivo es que el sistema sea útil para un despacho contable y no solo un CRM de tareas, lo siguiente debería ser:

1. **Conocimiento operativo por actividad/subactividad.**
2. **Evaluación de conocimiento por actividad/subactividad.**
3. **Obligaciones recurrentes por cliente.**
4. **Facturación y cobranza.**
5. **Documentos/expediente digital.**

La parte de evaluación de conocimiento es especialmente valiosa porque permite saber quién realmente domina cada actividad, qué checklist debe seguir y qué evidencia debe entregar. Eso ayuda a reducir errores, retrabajo y dependencia de una sola persona.
