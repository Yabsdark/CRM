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
4. Ejecuta `npm install` en `backend/` y `frontend/`.
5. Arranca backend y frontend en segundo plano.

Al terminar verás:

- **App:** http://localhost:5173
- **API health:** http://localhost:3000/api/v1/health

## Demo en red local (otras PCs en la misma Wi‑Fi)

Para que el equipo entre desde sus laptops/tablets:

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
| `./scripts/piloto-ubuntu.sh start` | Arranca base de datos, backend y frontend |
| `./scripts/piloto-ubuntu.sh start --host` | Igual, pero accesible en la red local |
| `./scripts/piloto-ubuntu.sh stop` | Detiene backend y frontend |
| `./scripts/piloto-ubuntu.sh status` | Muestra si están corriendo y las URLs |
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
2. Ve a **Registro** (`/register`) y crea el **primer usuario** → queda `SUPERADMIN`.
3. En **Usuarios**, crea cuentas con roles `SUPERVISOR`, `RESPONSABLE`, `DIRECCION`.
4. En **Equipo supervisor**, vincula supervisor → responsables.
5. En **CRM · Empresas**, crea un cliente de prueba.
6. Crea un **proyecto** con actividades base y fechas.
7. En **Actividades**, asigna responsables, deadlines y registra horas.

Con eso validas el piloto: tareas, seguimiento, plazos y avance del proyecto.

## Logs y archivos del piloto

| Archivo / carpeta | Contenido |
|-------------------|-----------|
| `.piloto/backend.log` | Salida del backend NestJS |
| `.piloto/frontend.log` | Salida del frontend Vite |
| `.piloto/backend.pid` | PID del proceso backend |
| `.piloto/frontend.pid` | PID del proceso frontend |
| `backend/.env` | Variables de entorno (BD, JWT, CORS) |

Ver logs en vivo:

```bash
tail -f .piloto/backend.log
tail -f .piloto/frontend.log
```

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
tail -f .piloto/backend.log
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

## Arranque manual (sin script)

Si prefieres hacerlo a mano, sigue el [README principal](../README.md#arranque-rápido):

1. `docker compose up -d`
2. `cd backend && cp .env.example .env && npm install && npm run start:dev`
3. `cd frontend && npm install && npm run dev`

## Siguiente paso después del piloto

Cuando el equipo apruebe la demo:

- Subir a un **VPS** con dominio y SSL (Fase 1 del [estatus del proyecto](ESTATUS_PROYECTO.md)).
- Pasar a modo producción: `TYPEORM_SYNC=false`, migraciones, `JWT_SECRET` fuerte, frontend compilado detrás de nginx.

Este script es para **piloto en laptop**, no para producción en internet.
