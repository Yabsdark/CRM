# AGENTS.md

## Cursor Cloud specific instructions

This repo is an ERP/CRM for a despacho contable. Two services plus a database:

- Backend: NestJS REST API (`backend/`) on port `3000`, base path `/api/v1`, WebSockets via Socket.IO. Dev: `cd backend && npm run start:dev`.
- Frontend: React + Vite SPA (`frontend/`) on port `5173`. Dev: `cd frontend && npm run dev`. Vite proxies `/api` and `/socket.io` to `http://localhost:3000` (see `frontend/vite.config.ts`).
- Database: PostgreSQL, database `erp_crm`, user/password `postgres`/`postgres`.

Standard scripts, roles, and first-use steps are documented in `README.md`, `backend/README.md`, and `docs/PILOTO_UBUNTU.md` — follow those rather than duplicating them here.

### Non-obvious startup caveats

- PostgreSQL is installed natively (not Docker) in this environment and does NOT auto-start on boot. Start it before running the backend:
  `sudo pg_ctlcluster 16 main start`
  The data directory persists in the VM snapshot, so the `erp_crm` database, the `postgres` password, and any previously created rows survive reboots. Only the process needs restarting.
- Native PostgreSQL listens on the default port `5432`, NOT `5433`. The `5433` in `docker-compose.yml`/`.env.example` is only for the Docker setup. `backend/.env` in this environment is already set to `DATABASE_PORT=5432`. If `backend/.env` is missing, recreate it with `sed 's/^DATABASE_PORT=.*/DATABASE_PORT=5432/' backend/.env.example > backend/.env`.
- The backend auto-creates/updates all tables on startup via TypeORM (`TYPEORM_SYNC=true` in `.env`); no manual migrations are needed for dev.
- Registration: `ALLOW_PUBLIC_REGISTER=false` by default, but the FIRST user registered at `/register` always becomes `SUPERADMIN`. After that, only admins create accounts.
- `docker compose up` from the README does not work here (no Docker daemon); use the native PostgreSQL above instead.

### Lint

- `cd backend && npm run lint` and `cd frontend && npm run lint` both run, but currently report pre-existing lint errors unrelated to environment setup. Note the backend `lint` script includes `--fix`, so it may rewrite files.

### Tests

- Backend unit tests: `cd backend && npm test` (Jest, passes, no DB required).
- Backend e2e: `cd backend && npm run test:e2e`.
- Frontend has no automated test suite; verify via the running dev server.
