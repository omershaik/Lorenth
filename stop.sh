#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════════
#  AXIOM — Stop all services
# ═══════════════════════════════════════════════════════════════════════════════

GOLD='\033[38;5;178m'
GREEN='\033[0;32m'
DIM='\033[2m'
BOLD='\033[1m'
RESET='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo -e "\n${GOLD}▸${RESET} ${BOLD}Stopping Axiom services...${RESET}\n"

# Stop API server
if [ -f /tmp/axiom-api.pid ]; then
    API_PID=$(cat /tmp/axiom-api.pid)
    if kill -0 "$API_PID" 2>/dev/null; then
        kill "$API_PID" 2>/dev/null
        echo -e "  ${GREEN}✓${RESET} API server stopped (PID $API_PID)"
    fi
    rm -f /tmp/axiom-api.pid
else
    # Fallback: kill by port
    lsof -ti:8000 2>/dev/null | xargs kill -9 2>/dev/null && echo -e "  ${GREEN}✓${RESET} API server stopped" || true
fi

# Stop frontend
if [ -f /tmp/axiom-frontend.pid ]; then
    FRONTEND_PID=$(cat /tmp/axiom-frontend.pid)
    if kill -0 "$FRONTEND_PID" 2>/dev/null; then
        kill "$FRONTEND_PID" 2>/dev/null
        echo -e "  ${GREEN}✓${RESET} Frontend dev server stopped (PID $FRONTEND_PID)"
    fi
    rm -f /tmp/axiom-frontend.pid
else
    lsof -ti:5173 2>/dev/null | xargs kill -9 2>/dev/null && echo -e "  ${GREEN}✓${RESET} Frontend dev server stopped" || true
fi

# Stop Docker containers
cd "$SCRIPT_DIR/axiom-backend"
if docker compose ps -q 2>/dev/null | grep -q .; then
    docker compose down 2>/dev/null
    echo -e "  ${GREEN}✓${RESET} Docker containers stopped (Postgres + Redis)"
elif docker-compose ps -q 2>/dev/null | grep -q .; then
    docker-compose down 2>/dev/null
    echo -e "  ${GREEN}✓${RESET} Docker containers stopped (Postgres + Redis)"
fi

# Clean up logs
rm -f /tmp/axiom-api.log /tmp/axiom-frontend.log

echo -e "\n${DIM}All Axiom services stopped.${RESET}\n"
