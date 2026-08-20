#!/usr/bin/env bash
# Piloto ERP/CRM en Ubuntu: instala dependencias, levanta PostgreSQL, backend y frontend.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$ROOT/backend"
FRONTEND_DIR="$ROOT/frontend"
ENV_FILE="$BACKEND_DIR/.env"
ENV_EXAMPLE="$BACKEND_DIR/.env.example"
PID_DIR="$ROOT/.piloto"
BACKEND_PID="$PID_DIR/backend.pid"
FRONTEND_PID="$PID_DIR/frontend.pid"
BACKEND_LOG="$PID_DIR/backend.log"
FRONTEND_LOG="$PID_DIR/frontend.log"

USE_HOST=false
SKIP_SYSTEM=false
FORCE_NATIVE_PG=false
CMD="all"

usage() {
  cat <<'EOF'
Uso: ./scripts/piloto-ubuntu.sh [comando] [opciones]

Comandos:
  all       Instala (si falta) y arranca todo. Es el predeterminado.
  install   Solo instala dependencias del sistema, base de datos y npm.
  start     Arranca PostgreSQL (si aplica), backend y frontend.
  stop      Detiene backend y frontend iniciados por este script.
  status    Muestra estado de servicios y URLs.
  logs      Muestra en vivo los logs del backend (GET y errores).
  seed      Carga datos de demo (idempotente).
  help      Muestra esta ayuda.

Opciones:
  --host              Expone el frontend en la red local (0.0.0.0:5173).
  --skip-system       No ejecuta apt-get (Node/Docker/PostgreSQL ya instalados).
  --postgres-native   Usa PostgreSQL nativo en puerto 5432 en lugar de Docker.

Ejemplos:
  ./scripts/piloto-ubuntu.sh
  ./scripts/piloto-ubuntu.sh start --host
  ./scripts/piloto-ubuntu.sh logs
  ./scripts/piloto-ubuntu.sh seed
  ./scripts/piloto-ubuntu.sh stop
EOF
}

log() { printf '[piloto] %s\n' "$*"; }
warn() { printf '[piloto] AVISO: %s\n' "$*" >&2; }
die() { printf '[piloto] ERROR: %s\n' "$*" >&2; exit 1; }

parse_args() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      all|install|start|stop|status|logs|seed|help)
        CMD="$1"
        shift
        ;;
      --host)
        USE_HOST=true
        shift
        ;;
      --skip-system)
        SKIP_SYSTEM=true
        shift
        ;;
      --postgres-native)
        FORCE_NATIVE_PG=true
        shift
        ;;
      -h|--help)
        CMD="help"
        shift
        ;;
      *)
        die "Opción desconocida: $1 (usa --help)"
        ;;
    esac
  done
}

need_cmd() {
  command -v "$1" >/dev/null 2>&1 || die "Falta el comando '$1'."
}

require_ubuntu_like() {
  if [[ ! -f /etc/os-release ]]; then
    warn "No se detectó /etc/os-release; el script está pensado para Ubuntu/Debian."
    return
  fi
  # shellcheck disable=SC1091
  source /etc/os-release
  case "${ID:-}" in
    ubuntu|debian|pop) ;;
    *)
      warn "SO detectado: ${PRETTY_NAME:-desconocido}. El script puede funcionar, pero solo está probado en Ubuntu."
      ;;
  esac
}

node_major_version() {
  node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0
}

install_system_deps() {
  if $SKIP_SYSTEM; then
    log "Omitiendo instalación de paquetes del sistema (--skip-system)."
    return
  fi

  log "Instalando dependencias del sistema..."
  sudo apt-get update -qq
  sudo apt-get install -y curl ca-certificates gnupg lsb-release git

  if ! command -v node >/dev/null 2>&1 || [[ "$(node_major_version)" -lt 20 ]]; then
    log "Instalando Node.js 20..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt-get install -y nodejs
  fi

  need_cmd node
  need_cmd npm
  log "Node $(node -v) / npm $(npm -v)"
}

docker_available() {
  if $FORCE_NATIVE_PG; then
    return 1
  fi
  command -v docker >/dev/null 2>&1 || return 1
  if docker info >/dev/null 2>&1; then
    return 0
  fi
  if sudo docker info >/dev/null 2>&1; then
    return 0
  fi
  return 1
}

docker_cmd() {
  if docker info >/dev/null 2>&1; then
    docker "$@"
  else
    sudo docker "$@"
  fi
}

install_docker_if_needed() {
  if $FORCE_NATIVE_PG; then
    return
  fi
  if command -v docker >/dev/null 2>&1; then
    return
  fi
  log "Instalando Docker..."
  sudo apt-get install -y docker.io docker-compose-v2
  sudo usermod -aG docker "$USER" 2>/dev/null || true
  warn "Si Docker pide permisos, cierra sesión y vuelve a entrar, o el script usará 'sudo docker'."
}

install_native_postgres() {
  if command -v psql >/dev/null 2>&1; then
    log "PostgreSQL ya instalado."
  else
    log "Instalando PostgreSQL nativo..."
    sudo apt-get install -y postgresql postgresql-contrib
  fi

  sudo pg_ctlcluster 16 main start 2>/dev/null || sudo service postgresql start 2>/dev/null || true
  sudo -u postgres psql -tc "SELECT 1 FROM pg_roles WHERE rolname='postgres'" | grep -q 1 \
    || die "No se pudo acceder a PostgreSQL."
  sudo -u postgres psql -c "ALTER USER postgres WITH PASSWORD 'postgres';" >/dev/null
  sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname='erp_crm'" | grep -q 1 \
    || sudo -u postgres psql -c "CREATE DATABASE erp_crm OWNER postgres;" >/dev/null
  echo "native"
}

start_docker_postgres() {
  install_docker_if_needed
  if ! docker_available; then
    warn "Docker no está operativo; se usará PostgreSQL nativo."
    install_native_postgres
    return
  fi

  log "Levantando PostgreSQL con Docker Compose..."
  cd "$ROOT"
  if docker_cmd compose up -d 2>/dev/null; then
    echo "docker"
    return
  fi

  warn "Docker Compose falló (¿overlay en VM?). Usando PostgreSQL nativo."
  install_native_postgres
}

ensure_env_file() {
  if [[ ! -f "$ENV_EXAMPLE" ]]; then
    die "No se encontró $ENV_EXAMPLE"
  fi

  if [[ ! -f "$ENV_FILE" ]]; then
    cp "$ENV_EXAMPLE" "$ENV_FILE"
    log "Creado $ENV_FILE desde .env.example"
  fi
}

set_env_var() {
  local key="$1"
  local value="$2"
  if grep -q "^${key}=" "$ENV_FILE"; then
    sed -i "s|^${key}=.*|${key}=${value}|" "$ENV_FILE"
  else
    printf '%s=%s\n' "$key" "$value" >>"$ENV_FILE"
  fi
}

configure_env_for_db() {
  local mode="$1"
  ensure_env_file
  if [[ "$mode" == "native" ]]; then
    set_env_var DATABASE_PORT 5432
  else
    set_env_var DATABASE_PORT 5433
  fi
  set_env_var DATABASE_HOST localhost
  set_env_var DATABASE_USER postgres
  set_env_var DATABASE_PASSWORD postgres
  set_env_var DATABASE_NAME erp_crm
  set_env_var TYPEORM_SYNC true
  # Piloto: permitir registro público en /register (en producción usar false).
  set_env_var ALLOW_PUBLIC_REGISTER true
}

lan_ip() {
  hostname -I 2>/dev/null | awk '{print $1}'
}

configure_cors_for_host() {
  $USE_HOST || return 0
  local ip
  ip="$(lan_ip)"
  [[ -n "$ip" ]] || return 0
  set_env_var CORS_ORIGIN "http://localhost:5173,http://${ip}:5173"
  log "CORS configurado para red local: http://${ip}:5173"
}

install_npm_deps() {
  log "Instalando dependencias npm (backend)..."
  (cd "$BACKEND_DIR" && npm install)
  log "Instalando dependencias npm (frontend)..."
  (cd "$FRONTEND_DIR" && npm install)
}

is_running() {
  local pid_file="$1"
  [[ -f "$pid_file" ]] || return 1
  local pid
  pid="$(cat "$pid_file")"
  kill -0 "$pid" 2>/dev/null
}

stop_process() {
  local name="$1"
  local pid_file="$2"
  if is_running "$pid_file"; then
    local pid
    pid="$(cat "$pid_file")"
    log "Deteniendo $name (PID $pid)..."
    kill "$pid" 2>/dev/null || true
    sleep 1
    kill -9 "$pid" 2>/dev/null || true
  fi
  rm -f "$pid_file"
}

wait_for_url() {
  local url="$1"
  local label="$2"
  local attempts="${3:-40}"
  local i
  for ((i = 1; i <= attempts; i++)); do
    if curl -sf "$url" >/dev/null 2>&1; then
      log "$label listo."
      return 0
    fi
    sleep 2
  done
  die "$label no respondió en $url. Revisa $BACKEND_LOG o $FRONTEND_LOG"
}

run_seed() {
  log "Cargando seed de demo (idempotente)..."
  (cd "$BACKEND_DIR" && npm run db:seed) || warn "La seed falló; puedes reintentar con: ./scripts/piloto-ubuntu.sh seed"
}

cmd_logs() {
  mkdir -p "$PID_DIR"
  if [[ ! -f "$BACKEND_LOG" ]]; then
    die "No hay log aún ($BACKEND_LOG). Arranca primero: ./scripts/piloto-ubuntu.sh start"
  fi
  log "Monitoreando backend (Ctrl+C para salir)..."
  echo "  Archivo: $BACKEND_LOG"
  echo "  Verás GET/POST y WARN/ERROR en fallos."
  echo ""
  tail -n 40 -f "$BACKEND_LOG"
}

cmd_seed() {
  need_cmd node
  need_cmd npm
  ensure_env_file
  run_seed
}

cmd_stop() {
  mkdir -p "$PID_DIR"
  stop_process "backend" "$BACKEND_PID"
  stop_process "frontend" "$FRONTEND_PID"
  log "Servicios detenidos."
}

cmd_status() {
  mkdir -p "$PID_DIR"
  echo "=== Piloto ERP ==="
  if is_running "$BACKEND_PID"; then
    echo "Backend:  CORRIENDO (PID $(cat "$BACKEND_PID")) -> http://localhost:3000/api/v1"
  else
    echo "Backend:  DETENIDO"
  fi
  if is_running "$FRONTEND_PID"; then
    echo "Frontend: CORRIENDO (PID $(cat "$FRONTEND_PID")) -> http://localhost:5173"
  else
    echo "Frontend: DETENIDO"
  fi
  local ip
  ip="$(lan_ip)"
  if [[ -n "$ip" ]]; then
    echo "Red local: http://${ip}:5173 (si arrancaste con --host)"
  fi
  if curl -sf http://localhost:3000/api/v1/health >/dev/null 2>&1; then
    echo "Health:   OK"
  else
    echo "Health:   no responde"
  fi
}

start_backend() {
  mkdir -p "$PID_DIR"
  stop_process "backend" "$BACKEND_PID"
  log "Arrancando backend..."
  (
    cd "$BACKEND_DIR"
    nohup npm run start:dev >"$BACKEND_LOG" 2>&1 &
    echo $! >"$BACKEND_PID"
  )
  wait_for_url "http://localhost:3000/api/v1/health" "Backend"
}

start_frontend() {
  mkdir -p "$PID_DIR"
  stop_process "frontend" "$FRONTEND_PID"
  log "Arrancando frontend..."
  local host_args=()
  if $USE_HOST; then
    host_args=(-- --host)
  fi
  (
    cd "$FRONTEND_DIR"
    nohup npm run dev "${host_args[@]}" >"$FRONTEND_LOG" 2>&1 &
    echo $! >"$FRONTEND_PID"
  )
  wait_for_url "http://localhost:5173" "Frontend"
}

cmd_install() {
  require_ubuntu_like
  install_system_deps
  local db_mode
  db_mode="$(start_docker_postgres)"
  configure_env_for_db "$db_mode"
  configure_cors_for_host
  install_npm_deps
  log "Instalación completada."
}

cmd_start() {
  require_ubuntu_like
  need_cmd node
  need_cmd npm
  need_cmd curl

  local db_mode="docker"
  if $FORCE_NATIVE_PG || ! docker_available; then
    db_mode="native"
    install_native_postgres
  else
    cd "$ROOT"
    docker_cmd compose up -d
  fi

  configure_env_for_db "$db_mode"
  configure_cors_for_host
  start_backend
  run_seed
  start_frontend

  local ip
  ip="$(lan_ip)"
  echo ""
  log "Piloto listo."
  echo "  Local:    http://localhost:5173"
  echo "  API:      http://localhost:3000/api/v1/health"
  if $USE_HOST && [[ -n "$ip" ]]; then
    echo "  Red LAN:  http://${ip}:5173"
    echo ""
    echo "  Si el firewall está activo: sudo ufw allow 5173/tcp"
  fi
  echo ""
  echo "  Registro público: ACTIVO (ALLOW_PUBLIC_REGISTER=true)"
  echo "  Logins demo (password: Piloto123!):"
  echo "    admin@piloto.local          SUPERADMIN"
  echo "    direccion@piloto.local      DIRECCION"
  echo "    supervisor@piloto.local     SUPERVISOR"
  echo "    responsable1@piloto.local   RESPONSABLE"
  echo "    responsable2@piloto.local   RESPONSABLE"
  echo ""
  echo "  Monitorear GET/errores: ./scripts/piloto-ubuntu.sh logs"
  echo "  Logs en disco: $BACKEND_LOG | $FRONTEND_LOG"
  echo "  Detener: ./scripts/piloto-ubuntu.sh stop"
}

main() {
  parse_args "$@"

  case "$CMD" in
    help)
      usage
      ;;
    install)
      cmd_install
      ;;
    start)
      cmd_start
      ;;
    stop)
      cmd_stop
      ;;
    status)
      cmd_status
      ;;
    logs)
      cmd_logs
      ;;
    seed)
      cmd_seed
      ;;
    all)
      cmd_install
      cmd_start
      ;;
    *)
      usage
      die "Comando inválido: $CMD"
      ;;
  esac
}

main "$@"
