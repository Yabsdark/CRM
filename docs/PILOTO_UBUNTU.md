# Piloto en Ubuntu (laptop como servidor provisional)

Guía para levantar el ERP/CRM del despacho en una **laptop con Ubuntu**, con backend (NestJS), frontend (React/Vite) y PostgreSQL, usando un solo script.

## Requisitos

| Requisito | Detalle |
|-----------|---------|
| Sistema operativo | Ubuntu 22.04 o 24.04 (Debian/Pop!\_OS suele funcionar) |
| RAM | 4 GB mínimo (8 GB recomendado) |
| Disco | ~2 GB libres |
| Red | Wi‑Fi/LAN si otros usuarios entrarán desde sus PCs |
| Permisos | Usuario con `sudo` (para instalar Node, Docker o PostgreSQL) |

## Arranque rápido (un comando)

Desde la raíz del repositorio:

```bash
chmod +x scripts/piloto-ubuntu.sh
./scripts/piloto-ubuntu.sh
```

Eso hace, en orden:

1. Instala **Node.js 20+**, **Git** y **Docker** (si no están).
2. Levanta **PostgreSQL** (Docker en puerto `5433`; si falla, usa PostgreSQL nativo en `5432`).
3. Crea [`backend/.env`](../backend/.env) desde [`.env.example`](../backend/.env.example) si no existe.
4. Activa **`ALLOW_PUBLIC_REGISTER=true`** (registro abierto en el piloto).
5. Ejecuta `npm install` en `backend/` y `frontend/`.
6. Arranca backend y frontend en segundo plano.
7. Carga la **seed de demo** (empresa, proyecto de auditoría, actividades y usuarios).

Al terminar verás:

- **App:** http://localhost:5173
- **API health:** http://localhost:3000/api/v1/health
- Logins de prueba (abajo)

## Logins de la seed (password: `Piloto123!`)

| Email | Rol |
|-------|-----|
| `admin@piloto.local` | SUPERADMIN |
| `direccion@piloto.local` | DIRECCION |
| `supervisor@piloto.local` | SUPERVISOR |
| `responsable1@piloto.local` | RESPONSABLE |
| `responsable2@piloto.local` | RESPONSABLE |

Datos de ejemplo incluidos:

- Empresa **Constructora del Norte SA de CV**
- Proyecto **Auditoría financiera 2026**
- Actividades / subactividades con deadlines y estados
- Algunas horas registradas (plan vs ejecutado)
- Supervisor vinculado a ambos responsables

Recargar seed (si ya existe, no duplica):

```bash
./scripts/piloto-ubuntu.sh seed
```

Forzar recreación:

```bash
cd backend && SEED_FORCE=1 npm run db:seed
```

## Registro de usuarios

En el piloto el script pone `ALLOW_PUBLIC_REGISTER=true`. Cualquiera puede crear cuenta en `/register`.

- Usuarios nuevos por registro público quedan como **RESPONSABLE** (excepto el primero de una BD vacía, que sería SUPERADMIN).
- El **SUPERADMIN** puede cambiar roles en **Usuarios**.
- En **producción** deja `ALLOW_PUBLIC_REGISTER=false`.

## Monitorear GET y errores en la terminal

Los requests del backend se registran con nivel según el status:

- `2xx/3xx` → log normal (incluye GET)
- `4xx` → **WARN**
- `5xx` → **ERROR** (también el mensaje de la excepción)

Ver en vivo:

```bash
./scripts/piloto-ubuntu.sh logs
```

Equivale a `tail -f .piloto/backend.log`. Saldrás con `Ctrl+C`.

Ejemplo de líneas:

```text
[HTTP] GET /api/v1/health 200 3ms
[HTTP] GET /api/v1/activities?idEmpresa=... 200 45ms
[HTTP] POST /api/v1/auth/login 401 12ms
[GlobalHttpExceptionFilter] POST /api/v1/auth/login 401 Credenciales inválidas
```

## Demo en red local (otras PCs en la misma Wi‑Fi)

```bash
./scripts/piloto-ubuntu.sh start --host
```

O la primera vez (instala + arranca con red):

```bash
./scripts/piloto-ubuntu.sh all --host
```

El script:

- Expone el frontend en `0.0.0.0:5173`.
- Configura `CORS_ORIGIN` en `backend/.env` con la IP local detectada.

Los demás usuarios abren:

```text
http://<IP-de-tu-laptop>:5173
```

Para ver la IP:

```bash
hostname -I
```

Usa la IP tipo `192.168.x.x` o `10.x.x.x` (no `127.0.0.1` ni `172.17.x.x` de Docker).

Si usas firewall:

```bash
sudo ufw allow 5173/tcp
```

> Con el proxy de Vite, normalmente **solo necesitas abrir el puerto 5173**. El backend sigue en `localhost:3000` y el frontend reenvía `/api`.

## Comandos del script

| Comando | Qué hace |
|---------|----------|
| `./scripts/piloto-ubuntu.sh` | Instala (si falta) y arranca todo |
| `./scripts/piloto-ubuntu.sh install` | Solo instala dependencias y configura `.env` |
| `./scripts/piloto-ubuntu.sh start` | Arranca BD, backend, seed y frontend |
| `./scripts/piloto-ubuntu.sh start --host` | Igual, accesible en la red local |
| `./scripts/piloto-ubuntu.sh stop` | Detiene backend y frontend |
| `./scripts/piloto-ubuntu.sh status` | Muestra si están corriendo y las URLs |
| `./scripts/piloto-ubuntu.sh logs` | Monitorea GET/errores del backend en vivo |
| `./scripts/piloto-ubuntu.sh seed` | Carga (o reafirma) datos de demo |
| `./scripts/piloto-ubuntu.sh help` | Ayuda |

### Opciones

| Opción | Uso |
|--------|-----|
| `--host` | Frontend en la red local |
| `--skip-system` | No ejecuta `apt-get` (ya tienes Node/Docker/Postgres) |
| `--postgres-native` | Fuerza PostgreSQL nativo (puerto 5432) sin Docker |

Ejemplo sin Docker:

```bash
./scripts/piloto-ubuntu.sh all --postgres-native
```

## Primer uso de la aplicación

1. Abre http://localhost:5173 (o la IP LAN con `--host`).
2. Inicia sesión con un usuario de la seed (p. ej. `supervisor@piloto.local` / `Piloto123!`).
3. Explora **CRM · Empresas**, **Proyectos** y **Actividades**.
4. Opcional: crea más cuentas en `/register` o cambia roles desde SUPERADMIN.
5. En otra terminal, corre `./scripts/piloto-ubuntu.sh logs` mientras el equipo usa la app.

Con eso validas el piloto: tareas, seguimiento, plazos, avance y registro de usuarios.

## Logs y archivos del piloto

| Archivo / carpeta | Contenido |
|-------------------|-----------|
| `.piloto/backend.log` | Salida del backend NestJS (HTTP + errores) |
| `.piloto/frontend.log` | Salida del frontend Vite |
| `.piloto/backend.pid` | PID del proceso backend |
| `.piloto/frontend.pid` | PID del proceso frontend |
| `backend/.env` | Variables de entorno (BD, JWT, CORS, registro) |

## Detener el piloto

```bash
./scripts/piloto-ubuntu.sh stop
```

PostgreSQL en Docker sigue corriendo (datos persisten en el volumen `pgdata`). Para apagar la base:

```bash
docker compose down
```

Para apagar y **borrar datos** (cuidado):

```bash
docker compose down -v
```

## Solución de problemas

### Docker pide permisos

Tras instalar Docker, cierra sesión y vuelve a entrar, o deja que el script use `sudo docker`.

Si Docker no puede crear contenedores (error `overlay`), usa PostgreSQL nativo:

```bash
./scripts/piloto-ubuntu.sh all --postgres-native
```

### Backend no arranca / error `periodo_mes`

Desde `backend/`:

```bash
npm run db:fix-periodo-mes
./scripts/piloto-ubuntu.sh start
```

Ver [backend/README.md](../backend/README.md#troubleshooting-base-de-datos).

### Frontend muestra `ECONNREFUSED` o `Bad Gateway`

El backend no está corriendo o no escucha en el puerto 3000.

```bash
./scripts/piloto-ubuntu.sh status
curl http://localhost:3000/api/v1/health
./scripts/piloto-ubuntu.sh logs
```

### Puerto 5173 o 3000 ocupado

Detén procesos previos:

```bash
./scripts/piloto-ubuntu.sh stop
# o manualmente:
lsof -i :5173
lsof -i :3000
```

### Cambié de red Wi‑Fi (nueva IP)

Vuelve a arrancar con `--host` para actualizar CORS:

```bash
./scripts/piloto-ubuntu.sh stop
./scripts/piloto-ubuntu.sh start --host
```

### Seed falló

Asegura que PostgreSQL está arriba y que el backend ya sincronizó tablas (`TYPEORM_SYNC=true`):

```bash
./scripts/piloto-ubuntu.sh start
./scripts/piloto-ubuntu.sh seed
```

## Arranque manual (sin script)

Si prefieres hacerlo a mano, sigue el [README principal](../README.md#arranque-rápido):

1. `docker compose up -d`
2. `cd backend && cp .env.example .env` → pon `ALLOW_PUBLIC_REGISTER=true`
3. `npm install && npm run start:dev`
4. En otra terminal: `cd frontend && npm install && npm run dev`
5. `cd backend && npm run db:seed`

## Siguiente paso después del piloto

Cuando el equipo apruebe la demo:

- Subir a un **VPS** con dominio y SSL (Fase 1 del [estatus del proyecto](ESTATUS_PROYECTO.md)).
- Pasar a modo producción: `TYPEORM_SYNC=false`, `ALLOW_PUBLIC_REGISTER=false`, migraciones, `JWT_SECRET` fuerte, frontend compilado detrás de nginx.

Este script es para **piloto en laptop**, no para producción en internet.
