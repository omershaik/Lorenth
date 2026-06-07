<h1 align="center">◆ Lorenth</h1>
<p align="center"><b>Research Intelligence Platform — "Big-4-level" research reports, for everyone.</b><br>
<i>Describe a topic; Lorenth runs the research and produces a structured, sourced report as a document, deck, or PDF.</i></p>

<p align="center">
  <img src="https://img.shields.io/badge/status-MVP-blue">
  <img src="https://img.shields.io/badge/stack-FastAPI%20%C2%B7%20React%20%C2%B7%20Claude%20API-success">
  <img src="https://img.shields.io/badge/research-Perplexity%20%2B%20live%20data-orange">
  <img src="https://img.shields.io/badge/license-MIT-lightgrey">
</p>

> *Internally codenamed "Axiom" — folder and some module names still use that name.*

---

## What it is

Lorenth turns a research question into a polished, sourced report — the kind a Big-4 analyst would produce — through an **agentic pipeline**: it plans the research, gathers live evidence (web + market data), synthesizes cited findings, and renders a structured report you can export as a document, slide deck, or PDF. The thesis (from the PRD): *the same rigour and structure for a student writing their first market report and a partner preparing a board deck — democratised by a freemium model.*

> Built by a product-minded founder using AI coding tools (Claude Code, Cursor, Codex, Gemini) — product & architecture led, AI-assisted.

---

## System architecture

```mermaid
flowchart TB
    subgraph FE["🖥️ Frontend — React + Vite"]
        UI[Report Builder & Viewer]
        TPL[Templates · version history · export]
    end
    subgraph API["⚙️ Backend — FastAPI"]
        AUTH[Auth — JWT + Google OAuth]
        PIPE[Research Pipeline]
        BILL[Billing / freemium tiers]
        EXPORT[Export — DOCX · PPTX · PDF]
    end
    subgraph DATA["🗄️ Data"]
        PG[(PostgreSQL)]
        RD[(Redis)]
    end
    subgraph EXT["🌐 External services"]
        CLAUDE[Anthropic Claude API]
        PPLX[Perplexity — live web]
        FRED[FRED / data.gov market data]
        STRIPE[Stripe]
        GOOG[Google OAuth]
    end

    UI --> API
    TPL --> EXPORT
    AUTH --> GOOG
    PIPE --> CLAUDE
    PIPE --> PPLX
    PIPE --> FRED
    BILL --> STRIPE
    API --> PG
    API --> RD
    PIPE --> EXPORT --> UI
```

## The research pipeline

```mermaid
flowchart LR
    Q[Research question] --> PLAN[1. Plan<br/>outline the report]
    PLAN --> GATHER[2. Gather<br/>Perplexity + FRED, recency-filtered]
    GATHER --> SYNTH[3. Synthesize<br/>Claude writes cited sections]
    SYNTH --> RENDER[4. Render<br/>structured report from templates]
    RENDER --> EXPORT[5. Export<br/>DOCX · PPTX · PDF]
```

---

## Repository layout

```
axiom-backend/     FastAPI service — research pipeline, auth, billing, exports
  app/             routes, services, models
  alembic/         database migrations
  templates/ static/  report templates & assets
axiom-frontend/    React + Vite app — report builder & viewer
docker-compose.dev.yml   local dev (backend + db + redis)
RUNNING_LOCALLY.md       detailed local setup
```

## Tech stack
`FastAPI (Python)` · `React + Vite` · `Anthropic Claude API` · `Perplexity` · `PostgreSQL` · `Redis` · `Stripe` (billing) · `Google OAuth` · `Alembic`

## Quickstart

```bash
cp .env.example axiom-backend/.env     # fill in keys (Claude, Perplexity, etc.)
./start-dev.sh                          # or: docker compose -f docker-compose.dev.yml up
```
See `RUNNING_LOCALLY.md` for the full local setup.

## Status & roadmap
MVP. The core research → report → export pipeline works; freemium tiers and the template/version-history system are in progress.

## License
MIT.
