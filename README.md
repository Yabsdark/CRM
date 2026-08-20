# ERP + CRM — despacho contable

**Excel / SGI:** mapeo de columnas a campos del CRM: [`docs/SGI_EXCEL_MAPEO_COLUMNAS.md`](docs/SGI_EXCEL_MAPEO_COLUMNAS.md).

Aplicación web de referencia: **NestJS** (API REST `/api/v1`) + **React** (Vite) con **Motion** y **TanStack Query**.

## Tecnologías

| Área | Tecnologías |
|------|-------------|
| **Backend** | [NestJS](https://nestjs.com/) 11, [TypeORM](https://typeorm.io/) 0.3, [PostgreSQL](https://www.postgresql.org/) (driver `pg`), [Passport](http://www.passportjs.org/) + JWT, [bcrypt](https://github.com/kelektiv/node.bcrypt.js), [class-validator](https://github.com/typestack/class-validator) / [class-transformer](https://github.com/typestack/class-transformer), [Socket.IO](https://socket.io/) (WebSockets) |
| **API y seguridad** | REST bajo `/api/v1`, autenticación JWT, variables con `@nestjs/config` |
| **Frontend** | [React](https://react.dev/) 19, [Vite](https://vitejs.dev/) 8, [TypeScript](https://www.typescriptlang.org/) 5.9, [Tailwind CSS](https://tailwindcss.com/) 4 (integración Vite) |
| **UI y datos (SPA)** | [TanStack Query](https://tanstack.com/query) (React Query), [Motion](https://motion.dev/), [React Router](https://reactrouter.com/) 7, [Recharts](https://recharts.org/), [react-day-picker](https://react-day-picker.js.org/) 9, [date-fns](https://date-fns.org/) 4 |
| **Tiempo real** | Cliente y servidor: [Socket.IO](https://socket.io/) 4.8 |
| **Calidad (front)** | ESLint 9, TypeScript-ESLint, plugins React Hooks y React Refresh |
| **Calidad (back)** | ESLint, Prettier, [Jest](https://jestjs.io/) y [Supertest](https://github.com/ladjs/supertest) |
| **Contenedores** | [Docker](https://www.docker.com/) Compose: **PostgreSQL 16** (`docker-compose.yml`) |
| **Runtime** | **Node.js** 20+ |

Las versiones exactas de dependencias están en `backend/package.json` y `frontend/package.json`.

## Requisitos

- Node.js 20+
- Docker (para PostgreSQL) o una instancia PostgreSQL accesible

## Arranque rápido

**Piloto en laptop Ubuntu (un solo script):** [`docs/PILOTO_UBUNTU.md`](docs/PILOTO_UBUNTU.md) — `./scripts/piloto-ubuntu.sh` instala dependencias y levanta backend + frontend.

### 1. Base de datos

En la raíz del proyecto:

```bash
docker compose up -d
```

Crea PostgreSQL expuesto en el puerto **`5433`** en tu máquina (mapeado al `5432` interno del contenedor), base `erp_crm`, usuario/contraseña `postgres`/`postgres`.

**¿Debo crear las tablas a mano?** No, si en `backend/.env` tienes `TYPEORM_SYNC=true` (viene así en `.env.example`). Al arrancar el backend, **TypeORM genera o actualiza las tablas** a partir de las entidades (`usuarios_sistema`, `empresas`, `contactos_empresa`, `proyectos`, `actividades`, `registro_tiempo_actividad`, `supervisor_responsables`). Solo asegúrate de que `DATABASE_PORT=5433` coincida con Docker.

En **producción** conviene poner `TYPEORM_SYNC=false` y usar **migraciones** (scripts en `backend/scripts/`), para no alterar el esquema sin control. Si no defines `TYPEORM_SYNC`, el backend usa `synchronize=true` solo fuera de `NODE_ENV=production`.

### Seguridad (variables en `backend/.env`)

| Variable | Uso |
|----------|-----|
| `JWT_SECRET` | Obligatorio en producción (≥ 32 caracteres). |
| `JWT_EXPIRES_IN` | TTL del access token. El ejemplo usa `15m`; la sesión total dura como máximo 8h con rotación de refresh token. |
| `ALLOW_PUBLIC_REGISTER` | `false` por defecto: solo el primer usuario puede registrarse sin invitación; luego solo administración crea cuentas. |
| `ALLOW_PUBLIC_REGISTER=true` | Habilita `POST /auth/register` para cualquiera (solo entornos controlados). |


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
6. En **Administración** (solo `SUPERADMIN`) puedes ver auditoría de accesos, estado de backups y solicitudes de restauración.
7. La sesión se renueva automáticamente mientras haya actividad, pero nunca dura más de 8 horas; tras 30 minutos de inactividad se cierra y vuelve a pedir login.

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

- Mapeo columnas Excel SGI → CRM: `docs/SGI_EXCEL_MAPEO_COLUMNAS.md`
- **Estatus del proyecto (fases, por qué, costos):** `docs/ESTATUS_PROYECTO.md`
- Backlog funcional priorizado (MVP/Fase 2): `docs/BACKLOG_FUNCIONAL_MVP_FASE2.md`
- Especificación de pantallas lista para Figma: `docs/ESPECIFICACION_PANTALLAS_FIGMA.md`
- Checklist de faltantes funcionales para desarrollo: `docs/FALTANTES_FUNCIONALES_PARA_DESARROLLO.md`
- Especificación técnica y plan de desarrollo: `docs/ESPECIFICACION_TECNICA_PLAN_DESARROLLO.md`

## Producción

- Desactiva sincronización automática de TypeORM: `TYPEORM_SYNC=false` y usa migraciones.
- Define `JWT_SECRET` largo y único.
- Sirve el frontend compilado (`frontend/dist`) detrás del mismo dominio o configura `CORS_ORIGIN`.
- Healthchecks disponibles:
  - `GET /api/v1/health`
  - `GET /api/v1/health/live`
  - `GET /api/v1/health/ready`
- Variables operativas nuevas en `backend/.env`:
  - `TYPEORM_MIGRATIONS_RUN`
  - `ADMIN_ALLOW_JOB_EXECUTION`
  - `ADMIN_BACKUP_COMMAND`
  - `ADMIN_RESTORE_COMMAND`
  - `BACKUP_RETENTION_DAYS`
  - `BACKUP_STORAGE_PATH`
- Scripts operativos:
  - `npm run ops:backup`
  - `npm run ops:restore -- <referencia>`
- Runbook inicial: `docs/PRODUCTION_BACKUP_RUNBOOK.md`
- Presentación ejecutiva para junta directiva (HTML): `docs/presentations/reporte-estrategico-junta-2026.html`
- Versión explicada paso a paso (ELI5, para audiencias no técnicas): `docs/presentations/reporte-estrategico-junta-2026-explicado.html`


que no puede ser lo posible de esto 

una fuerza superior esta frente a el muy util se a dicho como un desempeño divino y eliminar auin 

como se obtienen las cosas de mas alla de el dinero o las desgracias 

cree que must escondio

un que 



sentado en la cama nota que las cosas son asi e influyen en las cosas que suceden o es clave en una carrera 

