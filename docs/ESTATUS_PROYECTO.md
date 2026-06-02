# Estatus del proyecto ERP/CRM

**Última actualización:** mayo 2026  
**Producto:** CRM/ERP propio para despacho contable (NestJS + React + PostgreSQL)  
**Nivel actual:** alpha avanzada / pre-beta  
**Desarrollo:** principalmente 1 persona desde ~febrero 2026

---

## Resumen en números

| Indicador | Valor |
|-----------|--------|
| Épicas del roadmap (total) | **24** |
| Completadas | **11** (~46% del mapa completo) |
| Parciales | **2** |
| En curso | **1** |
| Siguiente (prioridad inmediata) | **1** |
| Planeadas | **9** |
| Cimientos operativos en la app | **~92%** (base + seguridad listas; falta infra en servidor real) |

**Prioridad ahora:** cerrar **deploy en servidor** (Fase 1), luego **facturación y cobranza** (Fase 2).

---

## Por qué trabajamos por fases

No es un capricho técnico. El orden responde a dependencias reales del negocio:

1. **Primero** operación diaria y seguridad (usuarios, proyectos, horas, respaldos, auditoría) — sin esto no hay confianza para producción ni datos fiables.
2. **Después** subir el sistema a un servidor con dominio y certificado — el equipo debe poder entrar “de verdad”, no solo en la laptop de desarrollo.
3. **Luego** facturación y cobranza — cerrar el ciclo *trabajé → facturé → cobré*; hoy tenemos horas y costos pero no facturas ni saldos.
4. **Después** contabilidad integrada — necesita movimientos financieros que aún no existen en el sistema.
5. **Al final** WhatsApp, portal cliente, BI y demás — valor agregado cuando el “corazón” financiero ya bombea.

**Regla:** no activar WhatsApp ni contabilidad formal antes de tener facturación/cobranza operativa en el propio sistema.

---

## 01. Estatus del proyecto — Resumen de fases funcionales

### Fases de negocio (orden recomendado)

| Fase | Enfoque | Estado | Comentario |
|------|---------|--------|------------|
| **Fase 1** | Salida a servidor y base segura | **Parcial** | Seguridad en la app lista; falta VPS, dominio, SSL en producción y monitoreo externo |
| **Fase 2** | Facturación y cobranza | **Siguiente** | Prioridad financiera: servicio → factura → cobro |
| **Fase 3** | Contabilidad y conciliaciones | **Planeado** | Madurez tipo ERP (pólizas, conciliación bancaria) |
| **Fase 4** | WhatsApp con Twilio | **Planeado** | Recordatorios y seguimiento con clientes |

### Orden de ejecución

| Momento | Qué sigue | Por qué va ahí |
|---------|-----------|----------------|
| **Ahora** | Deploy en servidor (Fase 1) | Piloto seguro en internet antes de facturar en producción |
| **Después** | Facturación y cobranza (Fase 2) | Permite monetizar y controlar ingresos y cartera |
| **Luego** | Contabilidad y conciliaciones (Fase 3) | Un solo flujo ventas–contabilidad |
| **Después** | WhatsApp con Twilio (Fase 4) | Automatización de comunicación cuando finanzas ya son confiables |

---

## Detalle por estado (Kanban del producto)

### Completado (11)

| Módulo | Fase | Qué incluye |
|--------|------|-------------|
| Auth y roles | F0 | Login, roles, usuarios, equipo supervisor |
| CRM clientes | F0 | Empresas, contactos, contacto principal |
| Proyectos y actividades | F0 | Actividades base, subactividades, tablero operativo |
| Horas y costos | F0 | Timer, registro manual, costo por tarifa |
| Analítica y KPIs | F0 | Dashboards y métricas por rol |
| RRHH inicial | F0 | Incidencias, ausencias, evaluaciones |
| Operación colaborativa | F0 | Aprobaciones, notificaciones, comentarios |
| Sesiones seguras | F0b | Refresh rotativo, máx. 8 h, cierre por 30 min inactividad |
| Auditoría de accesos | F0b | Login, logout, fallos, lockout |
| Backups y administración | F0b | Panel SUPERADMIN, jobs, runbook |
| Salud operativa | F0b | Healthchecks, logs, password-setup único |

**Por qué se hizo primero:** el despacho ya puede operar clientes, proyectos y horas con permisos y trazabilidad; los datos están protegidos antes de exponer el sistema en internet y antes de manejar facturación.

---

### Parcial (2)

| Módulo | Fase | Qué hay | Qué falta |
|--------|------|---------|-----------|
| Producción e infra | F1 | Guías, precios de referencia, variables de producción documentadas | VPS contratado, CI/CD, monitoreo en servidor real |
| Conocimiento operativo | FB | SOPs, checklists, evaluaciones, warnings | Versionado de procedimientos, obligaciones recurrentes, portal de conocimiento |

---

### En curso (1)

| Módulo | Fase | Qué se está haciendo |
|--------|------|----------------------|
| Deploy en servidor | F1 | Subir piloto con dominio, SSL (Let's Encrypt) y backups en servidor real |

**Por qué estamos aquí ahora:** la aplicación ya es usable en desarrollo; el cuello de botella es ponerla en un servidor accesible para el equipo con respaldos reales, no seguir agregando módulos en local.

---

### Siguiente (1)

| Módulo | Fase | Qué implica |
|--------|------|-------------|
| Facturación y cobranza | F2 | Facturas por proyecto, cobros, saldos, alertas de vencimiento, rentabilidad con ingreso real |

**Por qué es la prioridad de negocio:** sin facturar y cobrar en el mismo sistema donde registramos horas, no cerramos el ciclo económico del despacho.

---

### Planeado (9)

| Módulo | Fase | Nota breve |
|--------|------|------------|
| Contabilidad | F3 | Plan de cuentas, pólizas, conciliación bancaria |
| WhatsApp con Twilio | F4 | Recordatorios y seguimiento (después de finanzas) |
| Obligaciones recurrentes | FE | Calendario fiscal, actividades automáticas |
| Documentos y expediente | FE | Contratos, entregables, versiones |
| Portal cliente | FE | Avance externo sin exponer costos internos |
| Pipeline comercial | FE | Oportunidades, cotizaciones, conversión |
| Gastos | FE | Gastos por proyecto y reembolsos |
| BI ejecutivo | FE | Rentabilidad, utilización, tendencias |
| MFA y automatizaciones | FE | Seguridad avanzada, jobs, PWA |

---

## Brecha principal (hoy vs objetivo)

| Área | Hoy | Objetivo |
|------|-----|----------|
| Operación | Proyectos, horas, KPIs operativos | Mismo + ciclo facturado y cobrado |
| Finanzas | Costos por hora; sin facturas en sistema | Facturación, cobranza, cartera |
| Infraestructura | Desarrollo local / Docker | VPS + dominio + SSL + backups en producción |
| Contabilidad / WhatsApp | No integrados | Después de Fase 2 estable |

---

## Costos de referencia (implementación infra)

Precios públicos consultados (mayo 2026). El dominio y el SSL suelen comprarse o configurarse **aparte** del VPS.

### Servidor (VPS)

| Proveedor | Ubicación | Desde | Nota |
|-----------|-----------|-------|------|
| WebHosting MX | México | $525 MXN/mes + IVA | Buen balance precio/localidad para arrancar |
| HostDime México | México | $783 MXN/mes IVA incl. | Más serio para producción local |
| JettHost MX | México | $899 MXN/mes IVA incl. | Más acompañamiento en soporte |
| NetcroHosting | Miami | $260 MXN/mes aprox. | Barato para piloto; no en México |
| DigitalOcean | NYC/Toronto | $12–24 USD/mes | Muy buen precio si se administra el servidor |

### Dominio

| Extensión | Precio/año aprox. |
|-----------|-------------------|
| .com.mx | $225–349 MXN |
| .com | $249–450 MXN |
| .mx | $699–960 MXN |

### Certificado SSL

| Opción | Precio | Nota |
|--------|--------|------|
| Let's Encrypt | $0 | Recomendado para piloto; renovación automática |
| Comercial básico | Desde ~$399 MXN/año | Si se requiere certificado de pago |

**Piloto estimado (mensual):** VPS ~$525–899 MXN + dominio ~$25 MXN/mes prorrateado + SSL $0 ≈ **$550–950 MXN/mes** según proveedor.

---

## Costos de referencia (opciones ERP)

Estimaciones ilustrativas para ~10 usuarios (mayo 2026). No son cotización contractual de Odoo.

| Opción | Costo recurrente aprox. | Control / nota |
|--------|-------------------------|----------------|
| **Odoo SaaS** | ~$25–40 USD/usuario/mes → ~$250–400 USD/mes (10 usuarios) | Rápido de arrancar; renta que sube; menos personalización |
| **Odoo On-Premise + VPS** | Licencia Odoo + VPS ($525–899 MXN/mes) + dominio | ERP maduro; migración y curva de aprendizaje |
| **ERP propio + VPS** (camino actual) | Solo VPS + dominio; sin licencia Odoo | A medida del despacho; desarrollo en curso; sin renta por usuario Odoo |

**Decisión actual:** seguir el **ERP propio** (ya hay inversión en cimientos), hospedado en VPS propio, tomando ideas de módulos conectados tipo Odoo sin migrar todo de golpe.

---

## Próximos pasos concretos

1. Cerrar **deploy** (VPS, dominio, SSL, backups en servidor).
2. Piloto interno con supervisor + responsables en producción.
3. Diseñar e implementar **facturación y cobranza** (Fase 2).
4. Revisar primeros indicadores: horas vs facturado, cartera pendiente (cuando exista el módulo).

---

## Documentos relacionados

- Roadmap funcional tipo Odoo: [`ROADMAP_ODOO_CONTADORES.md`](ROADMAP_ODOO_CONTADORES.md)
- Backlog MVP/Fase 2: [`BACKLOG_FUNCIONAL_MVP_FASE2.md`](BACKLOG_FUNCIONAL_MVP_FASE2.md)
- Runbook producción/backups: [`PRODUCTION_BACKUP_RUNBOOK.md`](PRODUCTION_BACKUP_RUNBOOK.md)
- Presentación ejecutiva (HTML): [`presentations/reporte-estrategico-junta-2026.html`](presentations/reporte-estrategico-junta-2026.html)
- Presentación fases y costos (HTML, en actualización): [`presentations/reporte-estrategico-junta-2026-explicado.html`](presentations/reporte-estrategico-junta-2026-explicado.html)

---

## Control de cambios

| Fecha | Cambio |
|-------|--------|
| Mayo 2026 | Documento inicial alineado al Kanban del canvas `erp-crm-readiness` |
