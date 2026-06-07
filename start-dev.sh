#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════════
#  AXIOM — Dev Quick Start (no Docker needed)
#  Starts backend + frontend for local development
# ═══════════════════════════════════════════════════════════════════════════════

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/axiom-backend"
FRONTEND_DIR="$SCRIPT_DIR/axiom-frontend"

echo "🚀 Starting Axiom Dev Environment..."
echo ""

# ── Check for ANTHROPIC_API_KEY ──────────────────────────────────────────────
if [ -f "$BACKEND_DIR/.env" ]; then
  export $(grep '^ANTHROPIC_API_KEY=' "$BACKEND_DIR/.env" | xargs)
fi

if [ -z "$ANTHROPIC_API_KEY" ]; then
  echo "❌ ANTHROPIC_API_KEY not found in axiom-backend/.env"
  echo "   Add it: echo 'ANTHROPIC_API_KEY=your-key' >> axiom-backend/.env"
  exit 1
fi

echo "✅ ANTHROPIC_API_KEY found"

# ── Activate virtual environment if it exists ────────────────────────────────
if [ -d "$BACKEND_DIR/venv" ]; then
  echo "📦 Activating virtual environment..."
  source "$BACKEND_DIR/venv/bin/activate"
  echo "   Using Python: $(which python) ($(python --version 2>&1))"
else
  echo "⚠️  No venv found at axiom-backend/venv"
  echo "   Creating one and installing dependencies..."
  python3 -m venv "$BACKEND_DIR/venv"
  source "$BACKEND_DIR/venv/bin/activate"
  pip install -r "$BACKEND_DIR/requirements.txt"
  echo "   ✅ Virtual environment ready"
fi

# ── Verify key dependencies are installed ────────────────────────────────────
python -c "import sse_starlette" 2>/dev/null || {
  echo "📦 Installing missing Python dependencies..."
  pip install -r "$BACKEND_DIR/requirements.txt"
}

# ── Start backend ────────────────────────────────────────────────────────────
echo "📡 Starting backend on port 8000..."
cd "$BACKEND_DIR"
USE_SQLITE=1 ANTHROPIC_API_KEY="$ANTHROPIC_API_KEY" python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!
echo "   Backend PID: $BACKEND_PID"

# Wait for backend to be ready
echo "   Waiting for backend..."
for i in $(seq 1 30); do
  if curl -s http://localhost:8000/health > /dev/null 2>&1; then
    echo "   ✅ Backend ready!"
    break
  fi
  if [ $i -eq 30 ]; then
    echo "   ❌ Backend failed to start. Check logs above for errors."
    kill $BACKEND_PID 2>/dev/null
    exit 1
  fi
  sleep 1
done

# ── Start frontend ───────────────────────────────────────────────────────────
echo "🎨 Starting frontend on port 5173..."
cd "$FRONTEND_DIR"

# Install node modules if needed
if [ ! -d "node_modules" ]; then
  echo "   Installing npm dependencies..."
  npm install
fi

npx vite --host 0.0.0.0 &
FRONTEND_PID=$!
echo "   Frontend PID: $FRONTEND_PID"

sleep 2
echo ""
echo "═══════════════════════════════════════════════════"
echo "  Axiom is running!"
echo "  Frontend: http://localhost:5173"
echo "  Backend:  http://localhost:8000"
echo "  Health:   http://localhost:8000/health"
echo ""
echo "  Press Ctrl+C to stop both servers"
echo "═══════════════════════════════════════════════════"

# Trap Ctrl+C to kill both
trap "echo ''; echo 'Stopping...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM
wait
