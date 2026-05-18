# Arquitectura — ERP + CRM (despacho contable / PSA)

Documento vivo de referencia para el repositorio. Detalle funcional, modelo de datos y prompts: ver `erp_despacho_contable_propuesta_tecnica_revisada (1).md` y `prompt_maestro_erp_despacho_contable (1).md`.

## Alcance del producto

- **Una sola plataforma ERP + CRM**: CRM (cuentas, contactos, relación comercial) y ERP/PSA (cotización, proyectos, capacidad, timesheets, facturación, documentos) comparten el mismo modelo de clientes y trazabilidad end-to-end (lead → quote-to-cash).
- **Enfoque inicial**: monolito modular (NestJS) + SPA o Next.js; evolución a microservicios solo si el volumen lo exige.

## Stack acordado

| Capa | Tecnología |
|------|------------|
| Frontend | React, TypeScript, Next.js (App Router) o Vite + SPA |
| Animación UI | Motion (`motion`; respetar `prefers-reduced-motion`) |
| Estado remoto | TanStack Query |
| UI | Radix + shadcn, MUI u otra base accesible y temable |
| Visualización | FullCalendar; ECharts o D3 para Gantt, heatmaps y KPIs |
| Backend | NestJS, REST versionada (`/api/v1`), validación con class-validator |
| Datos | PostgreSQL (UUID, `snake_case`, auditoría en tablas críticas) |
| Caché / sesiones / colas | Redis; Bull (o equivalente) para jobs |
| Archivos | S3-compatible (S3, MinIO) |
| Contenedores | Docker; CI/CD; observabilidad (logs, métricas, healthchecks) |

## Principios

- **Modularidad por dominio**: límites claros entre auth, CRM, cotizaciones, proyectos, timesheets, facturación, documentos, reportes.
- **Consistencia transaccional**: aprobaciones de cotización, horas y facturas en transacciones ACID.
- **Trazabilidad**: bitácora en operaciones críticas; RBAC y MFA en autenticación.
- **Escalabilidad pragmática**: escalar API y frontend horizontalmente; reportes pesados y jobs en workers.

## Backend — estructura de carpetas (NestJS)

```
src/
  main.ts
  app.module.ts
  common/
    decorators/
    filters/
    guards/
    interceptors/
    pipes/
  config/
  database/
    migrations/
    seeds/
  modules/
    auth/
    users/
    rbac/
    crm/
    catalog/
    quotes/
    projects/
    capacity/
    timesheets/
    billing/
    documents/
    reporting/
    notifications/
    audit/
  jobs/
  health/
```

Patrón por módulo: `controller` → `service` → persistencia (ORM); DTOs validados; tests de servicios de dominio.

## Frontend — estructura de carpetas (React)

```
src/
  app/ or pages/
  components/
    ui/
    layout/
    crm/
    quotes/
    projects/
    timesheets/
    dashboards/
  hooks/
  lib/
  styles/
```

**Motion**: transiciones de layout, modales, listas y estados vacíos/carga; en tablas grandes usar virtualización y animación mínima o solo CSS.

## Diagrama lógico (resumen)

```
[Portal interno] [Portal cliente]
        → API Gateway / Load Balancer
        → NestJS (módulos por dominio)
        → PostgreSQL + Redis + cola + object storage
```

## Despliegue

- **Desarrollo**: Docker Compose, datos sintéticos.
- **QA/UAT**: datos anonimizados, pruebas de seguridad y carga.
- **Producción**: TLS, secretos en vault, backups automatizados, alertas y runbooks.

## Convenciones de API

- Prefijo versionado: `/api/v1`.
- Errores coherentes (código, mensaje, detalles de validación).
- Paginación y filtros explícitos en listados de CRM, proyectos y timesheets.

---

*Última alineación con la propuesta técnica revisada y el prompt maestro del mismo directorio.*


