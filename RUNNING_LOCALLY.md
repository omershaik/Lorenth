# Axiom — Running Locally

## Quick Start (Single Command)

```bash
cd axiom-backend
pip install -r requirements.txt   # first time only
USE_SQLITE=1 python -m uvicorn app.main:app --host 0.0.0.0 --port 5173
```

Then open **http://localhost:5173** in your browser.

The backend serves the pre-built React frontend from `axiom-backend/static/`. No separate frontend server needed.

## Environment Setup

1. Make sure your `.env` file is in `axiom-backend/.env` with at minimum:

```
ANTHROPIC_API_KEY=sk-ant-api03-your-key-here
APP_ENV=development
```

2. If you have PostgreSQL and Redis, you can remove `USE_SQLITE=1` and set:
```
DATABASE_URL=postgresql+asyncpg://user:password@localhost:5432/axiom
REDIS_URL=redis://localhost:6379/0
```

Without those, the app falls back to SQLite (at `/tmp/axiom_dev.db`) and an in-memory Redis substitute.

## Development Mode (Hot Reload)

If you want to modify the React frontend with hot reloading:

```bash
# Terminal 1: Backend on port 8000
cd axiom-backend
USE_SQLITE=1 python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 2: Frontend dev server on port 5173 (proxies /api → :8000)
cd axiom-frontend
npm install   # first time only
npx vite
```

Open **http://localhost:5173**. The Vite dev server proxies `/api` requests to the backend.

## Rebuilding the Frontend

After making frontend changes, rebuild:

```bash
cd axiom-frontend
npx vite build --outDir ../axiom-backend/static
```

## How Report Generation Works

1. **POST** `/api/reports` — starts generation in the background, returns `{ report_id, status: "pending" }`
2. **GET** `/api/reports/{id}/progress` — poll every 2s for phase updates and streamed content
3. **GET** `/api/reports/{id}` — fetch the completed report

The frontend handles this automatically: submit a question → see generation phases animate → auto-redirect to the report viewer when done.

## Architecture

- **Backend**: FastAPI + SQLAlchemy (async) + Anthropic Claude API
- **Frontend**: React + Vite + TailwindCSS
- **AI**: Claude claude-sonnet-4-6 via multi-phase orchestrator (framing → enrichment → generation → quality check)
- **Auth**: JWT-based with guest mode for anonymous usage
