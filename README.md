# ERP + CRM — despacho contable

Aplicación web de referencia: **NestJS** (API REST `/api/v1`) + **React** (Vite) con **Motion** y **TanStack Query**.

## Requisitos

- Node.js 20+
- Docker (para PostgreSQL) o una instancia PostgreSQL accesible

## Arranque rápido

### 1. Base de datos

En la raíz del proyecto:

```bash
docker compose up -d
```


Crea PostgreSQL expuesto en el puerto **`5433`** en tu máquina (mapeado al `5432` interno del contenedor), base `erp_crm`, usuario/contraseña `postgres`/`postgres`.

**¿Debo crear las tablas a mano?** No, si en `backend/.env` tienes `TYPEORM_SYNC=true` (viene así en `.env.example`). Al arrancar el backend, **TypeORM genera o actualiza las tablas** a partir de las entidades (`usuarios_sistema`, `empresas`, `contactos_empresa`, `proyectos`, `actividades`, `registro_tiempo_actividad`, `supervisor_responsables`). Solo asegúrate de que `DATABASE_PORT=5433` coincida con Docker.

En **producción** conviene poner `TYPEORM_SYNC=false` y usar **migraciones**, para no alterar el esquema sin control.

### 2. Backend

```bash
cd backend
copy .env.example .env
npm install
npm run start:dev
```

La API queda en `http://localhost:3000/api/v1`. Salud: `GET http://localhost:3000/api/v1/health`.

### 3. Frontend

En otra terminal:

```bash
cd frontend
npm install
npm run dev
```

Abre `http://localhost:5173`. El proxy de Vite envía `/api` al backend.

### 4. Primer uso

1. Registra un usuario en `/register`. El **primer usuario** del sistema pasa a ser **SUPERADMIN** (puedes luego asignar roles en **Usuarios**).
2. En **Usuarios** (solo superadmin), asigna roles: **RESPONSABLE**, **SUPERVISOR**, **DIRECCION**, **SUPERADMIN**.
3. En **Equipo supervisor** (superadmin o dirección), vincula cada **supervisor** con sus **responsables** (necesario para que un supervisor asigne actividades).
4. En **CRM · Empresas**, crea clientes y contactos.
5. En **Actividades**: el responsable registra tiempo (timer), estados (`LISTO_REVISAR_A` / `B`), y puede **copiar** actividades de otros de la misma empresa. **Dirección** ve costos en panel y listados; el responsable **no** ve costos. **Dar de baja** es lógico; el botón **Borrar** real solo aparece para superadmin.

## Roles (resumen)

| Rol | Acceso principal |
|-----|------------------|
| **RESPONSABLE** | Solo sus actividades; sin costos; timer; gráfico de su avance. |
| **SUPERVISOR** | Actividades de su equipo; tiempos por empresa; sin costos globales de dirección. |
| **DIRECCION** | Costos vs horas; equipo; empresas/proyectos. |
| **SUPERADMIN** | Todo; **borrado físico**; resto de roles solo **dan de baja** (soft). |

## Estructura

| Carpeta    | Contenido                                      |
|-----------|-------------------------------------------------|
| `backend` | NestJS: `auth`, `crm`, `projects`, `activities`, `team`, `users` |
| `frontend`| React + Motion + Recharts + React Query        |
| `docker-compose.yml` | PostgreSQL 16                          |

Documentación de arquitectura: `ARCHITECTURE.md`. Especificación funcional ampliada: los `.md` de propuesta y prompt maestro en esta carpeta.

## Documentación funcional y UX/UI

- Backlog funcional priorizado (MVP/Fase 2): `docs/BACKLOG_FUNCIONAL_MVP_FASE2.md`
- Especificación de pantallas lista para Figma: `docs/ESPECIFICACION_PANTALLAS_FIGMA.md`
- Checklist de faltantes funcionales para desarrollo: `docs/FALTANTES_FUNCIONALES_PARA_DESARROLLO.md`
- Especificación técnica y plan de desarrollo: `docs/ESPECIFICACION_TECNICA_PLAN_DESARROLLO.md`

## Producción

- Desactiva sincronización automática de TypeORM: `TYPEORM_SYNC=false` y usa migraciones.
- Define `JWT_SECRET` largo y único.
- Sirve el frontend compilado (`frontend/dist`) detrás del mismo dominio o configura `CORS_ORIGIN`.
