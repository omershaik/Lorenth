#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════════
#  AXIOM — Quick Start Setup Script
#  One command to launch the full stack (Postgres + Redis + API + Frontend)
# ═══════════════════════════════════════════════════════════════════════════════

set -e

# ── Colors ────────────────────────────────────────────────────────────────────
GOLD='\033[38;5;178m'
GREEN='\033[0;32m'
RED='\033[0;31m'
DIM='\033[2m'
BOLD='\033[1m'
RESET='\033[0m'

print_step()  { echo -e "\n${GOLD}▸${RESET} ${BOLD}$1${RESET}"; }
print_ok()    { echo -e "  ${GREEN}✓${RESET} $1"; }
print_fail()  { echo -e "  ${RED}✗${RESET} $1"; }
print_info()  { echo -e "  ${DIM}$1${RESET}"; }

# ── Root directory ────────────────────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/axiom-backend"
FRONTEND_DIR="$SCRIPT_DIR/axiom-frontend"

echo -e "\n${GOLD}╔═══════════════════════════════════════════╗${RESET}"
echo -e "${GOLD}║${RESET}   ${BOLD}AXIOM${RESET} — Research Intelligence Platform   ${GOLD}║${RESET}"
echo -e "${GOLD}╚═══════════════════════════════════════════╝${RESET}"

# ═══════════════════════════════════════════════════════════════════════════════
# STEP 1: Pre-flight checks
# ═══════════════════════════════════════════════════════════════════════════════
print_step "Pre-flight checks"

# Check Docker
if command -v docker &>/dev/null && docker info &>/dev/null; then
    print_ok "Docker is running"
else
    print_fail "Docker is not installed or not running"
    echo -e "    Install Docker Desktop: ${GOLD}https://docker.com/products/docker-desktop${RESET}"
    exit 1
fi

# Check Docker Compose
if docker compose version &>/dev/null; then
    COMPOSE_CMD="docker compose"
    print_ok "Docker Compose (v2)"
elif command -v docker-compose &>/dev/null; then
    COMPOSE_CMD="docker-compose"
    print_ok "Docker Compose (v1)"
else
    print_fail "Docker Compose not found"
    exit 1
fi

# Check Python
if command -v python3 &>/dev/null; then
    PY_VERSION=$(python3 --version 2>&1 | awk '{print $2}')
    print_ok "Python $PY_VERSION"
else
    print_fail "Python 3 not found"
    echo -e "    Install Python 3.10+: ${GOLD}https://python.org${RESET}"
    exit 1
fi

# Check Node.js
if command -v node &>/dev/null; then
    NODE_VERSION=$(node --version)
    print_ok "Node.js $NODE_VERSION"
else
    print_fail "Node.js not found"
    echo -e "    Install Node.js 18+: ${GOLD}https://nodejs.org${RESET}"
    exit 1
fi

# ═══════════════════════════════════════════════════════════════════════════════
# STEP 2: Backend environment
# ═══════════════════════════════════════════════════════════════════════════════
print_step "Setting up backend environment"

cd "$BACKEND_DIR"

if [ ! -f .env ]; then
    cp .env.example .env
    print_ok "Created .env from .env.example"

    # Check if ANTHROPIC_API_KEY needs to be set
    if grep -q 'ANTHROPIC_API_KEY=sk-ant-\.\.\.' .env || grep -q 'ANTHROPIC_API_KEY=$' .env; then
        echo ""
        echo -e "  ${GOLD}⚠  Anthropic API key required for report generation${RESET}"
        echo -e "  ${DIM}Get one at: https://console.anthropic.com/settings/keys${RESET}"
        echo ""
        read -rp "  Enter your Anthropic API key (or press Enter to skip): " API_KEY
        if [ -n "$API_KEY" ]; then
            # Use different sed syntax for macOS vs Linux
            if [[ "$OSTYPE" == "darwin"* ]]; then
                sed -i '' "s|ANTHROPIC_API_KEY=.*|ANTHROPIC_API_KEY=$API_KEY|" .env
            else
                sed -i "s|ANTHROPIC_API_KEY=.*|ANTHROPIC_API_KEY=$API_KEY|" .env
            fi
            print_ok "API key saved to .env"
        else
            print_info "Skipped — report generation will fail without an API key"
        fi
    fi
else
    print_ok ".env already exists"
fi

# ═══════════════════════════════════════════════════════════════════════════════
# STEP 3: Start Postgres + Redis
# ═══════════════════════════════════════════════════════════════════════════════
print_step "Starting Postgres & Redis (Docker)"

$COMPOSE_CMD up -d postgres redis 2>&1 | tail -5
print_info "Waiting for databases to be healthy..."

# Wait for Postgres
for i in {1..30}; do
    if $COMPOSE_CMD exec -T postgres pg_isready -U axiom &>/dev/null; then
        print_ok "PostgreSQL is ready (port 5432)"
        break
    fi
    if [ $i -eq 30 ]; then
        print_fail "PostgreSQL failed to start"
        exit 1
    fi
    sleep 1
done

# Wait for Redis
for i in {1..15}; do
    if $COMPOSE_CMD exec -T redis redis-cli ping &>/dev/null; then
        print_ok "Redis is ready (port 6379)"
        break
    fi
    if [ $i -eq 15 ]; then
        print_fail "Redis failed to start"
        exit 1
    fi
    sleep 1
done

# ═══════════════════════════════════════════════════════════════════════════════
# STEP 4: Python virtual environment + dependencies
# ═══════════════════════════════════════════════════════════════════════════════
print_step "Installing Python dependencies"

if [ ! -d "venv" ]; then
    python3 -m venv venv
    print_ok "Created virtual environment"
fi

source venv/bin/activate
pip install -q --upgrade pip
pip install -q -r requirements.txt 2>&1 | tail -3
print_ok "Python packages installed"

# ═══════════════════════════════════════════════════════════════════════════════
# STEP 5: Database migrations
# ═══════════════════════════════════════════════════════════════════════════════
print_step "Running database migrations"

# Check if any migration versions exist (besides __init__.py and __pycache__)
MIGRATION_COUNT=$(find alembic/versions -name "*.py" ! -name "__init__.py" 2>/dev/null | wc -l | tr -d ' ')

if [ "$MIGRATION_COUNT" -eq 0 ]; then
    print_info "No migrations found — generating initial schema..."
    alembic revision --autogenerate -m "initial schema" 2>&1 | tail -3
    print_ok "Migration generated"
fi

alembic upgrade head 2>&1 | tail -3
print_ok "Database schema is up to date"

# ═══════════════════════════════════════════════════════════════════════════════
# STEP 6: Frontend dependencies
# ═══════════════════════════════════════════════════════════════════════════════
print_step "Installing frontend dependencies"

cd "$FRONTEND_DIR"

if [ ! -d "node_modules" ]; then
    npm install --silent 2>&1 | tail -3
    print_ok "npm packages installed"
else
    print_ok "node_modules already exists"
fi

# ═══════════════════════════════════════════════════════════════════════════════
# STEP 7: Launch everything
# ═══════════════════════════════════════════════════════════════════════════════
print_step "Launching Axiom"

# Start backend
cd "$BACKEND_DIR"
source venv/bin/activate

# Kill any existing processes on our ports
lsof -ti:8000 2>/dev/null | xargs kill -9 2>/dev/null || true
lsof -ti:5173 2>/dev/null | xargs kill -9 2>/dev/null || true

# Start API server in background
echo -e "  ${DIM}Starting API server...${RESET}"
nohup uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 > /tmp/axiom-api.log 2>&1 &
API_PID=$!

# Wait for API to be ready
for i in {1..20}; do
    if curl -s http://localhost:8000/health &>/dev/null; then
        print_ok "API server running (PID $API_PID)"
        break
    fi
    if [ $i -eq 20 ]; then
        print_fail "API server failed to start. Check /tmp/axiom-api.log"
        cat /tmp/axiom-api.log | tail -20
        exit 1
    fi
    sleep 1
done

# Start frontend dev server in background
cd "$FRONTEND_DIR"
echo -e "  ${DIM}Starting frontend dev server...${RESET}"
nohup npx vite --host 0.0.0.0 > /tmp/axiom-frontend.log 2>&1 &
FRONTEND_PID=$!

# Wait for frontend
for i in {1..15}; do
    if curl -s http://localhost:5173 &>/dev/null; then
        print_ok "Frontend dev server running (PID $FRONTEND_PID)"
        break
    fi
    if [ $i -eq 15 ]; then
        print_fail "Frontend failed to start. Check /tmp/axiom-frontend.log"
        exit 1
    fi
    sleep 1
done

# ═══════════════════════════════════════════════════════════════════════════════
# DONE
# ═══════════════════════════════════════════════════════════════════════════════
echo ""
echo -e "${GOLD}═══════════════════════════════════════════════════════════════${RESET}"
echo -e "${GREEN}${BOLD}  Axiom is running!${RESET}"
echo -e "${GOLD}═══════════════════════════════════════════════════════════════${RESET}"
echo ""
echo -e "  ${BOLD}App:${RESET}      ${GOLD}http://localhost:5173${RESET}"
echo -e "  ${BOLD}API:${RESET}      http://localhost:8000"
echo -e "  ${BOLD}API Docs:${RESET} http://localhost:8000/docs"
echo -e "  ${BOLD}Health:${RESET}   http://localhost:8000/health"
echo ""
echo -e "  ${DIM}Logs:${RESET}"
echo -e "  ${DIM}  API log:      tail -f /tmp/axiom-api.log${RESET}"
echo -e "  ${DIM}  Frontend log: tail -f /tmp/axiom-frontend.log${RESET}"
echo ""
echo -e "  ${DIM}To stop everything:${RESET}"
echo -e "  ${DIM}  ./stop.sh${RESET}"
echo ""

# Save PIDs for stop script
echo "$API_PID" > /tmp/axiom-api.pid
echo "$FRONTEND_PID" > /tmp/axiom-frontend.pid

# Open browser (macOS only)
if [[ "$OSTYPE" == "darwin"* ]]; then
    sleep 1
    open "http://localhost:5173"
fi
