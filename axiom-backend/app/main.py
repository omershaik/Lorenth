"""
Lorenth Research Intelligence Platform API
Main FastAPI application entry point.
"""
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
import logging
from contextlib import asynccontextmanager

from app.core.config import settings
from app.core.database import init_db, close_db
import app.models  # noqa: F401 — ensure all models are registered with Base before init_db
from app.api.routes import auth, reports, briefs, billing, exports, data
from app.api.routes import export_templates

logger = logging.getLogger(__name__)

# Path to built frontend static files
STATIC_DIR = Path(__file__).resolve().parent.parent / "static"


# ============================================================================
# Lifecycle Events
# ============================================================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application startup and shutdown events."""
    # Startup
    logger.info("=" * 60)
    logger.info("Lorenth Research Intelligence Platform API Starting")
    logger.info("=" * 60)
    logger.info(f"Environment: {settings.APP_ENV}")
    logger.info(f"Database: {settings.DATABASE_URL}")
    logger.info(f"Redis: {settings.REDIS_URL}")
    logger.info(f"Frontend URL: {settings.FRONTEND_URL}")
    logger.info(f"Static dir: {STATIC_DIR} (exists={STATIC_DIR.exists()})")
    logger.info("=" * 60)

    # Auto-create tables in dev mode
    if settings.APP_ENV == "development":
        logger.info("Development mode: auto-creating database tables...")
        await init_db()
        logger.info("Database tables ready.")

    yield
    # Shutdown
    logger.info("Lorenth API shutting down...")
    await close_db()


# ============================================================================
# FastAPI App
# ============================================================================

app = FastAPI(
    title="Lorenth Research Intelligence Platform",
    description="Enterprise AI-powered research intelligence and report generation",
    version="1.0.0",
    lifespan=lifespan,
)

# ============================================================================
# CORS Middleware
# ============================================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_URL,
        "http://localhost:5173",
        "http://localhost:3000",
        "http://localhost:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================================
# No-Cache Middleware (raw ASGI — does NOT buffer streaming responses)
# ============================================================================

class NoCacheMiddleware:
    """Raw ASGI middleware that adds no-cache headers without buffering."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_with_no_cache(message):
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                headers.append((b"cache-control", b"no-store, no-cache, must-revalidate, max-age=0"))
                headers.append((b"pragma", b"no-cache"))
                headers.append((b"expires", b"0"))
                message["headers"] = headers
            await send(message)

        await self.app(scope, receive, send_with_no_cache)

app.add_middleware(NoCacheMiddleware)

# ============================================================================
# Health Check
# ============================================================================

@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {
        "status": "operational",
        "service": "Lorenth API",
        "version": "1.0.0",
    }


# ============================================================================
# Include API Routers
# ============================================================================

app.include_router(auth.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(briefs.router, prefix="/api")
app.include_router(billing.router, prefix="/api")
app.include_router(exports.router, prefix="/api")
app.include_router(data.router, prefix="/api")
app.include_router(export_templates.router, prefix="/api")


# ============================================================================
# Serve Frontend Static Files
# ============================================================================

if STATIC_DIR.exists():
    # Serve static assets (JS, CSS, images) from /assets
    app.mount("/assets", StaticFiles(directory=str(STATIC_DIR / "assets")), name="static-assets")

    # Catch-all route: serve index.html for any non-API route (React Router support)
    @app.api_route("/{full_path:path}", methods=["GET"], include_in_schema=False)
    async def serve_frontend(request: Request, full_path: str):
        """Serve the React frontend for all non-API routes."""
        # If a specific static file exists, serve it
        file_path = STATIC_DIR / full_path
        if full_path and file_path.exists() and file_path.is_file():
            return FileResponse(str(file_path))
        # Otherwise serve index.html for React Router
        return FileResponse(str(STATIC_DIR / "index.html"))


# ============================================================================
# Exception Handlers
# ============================================================================

@app.exception_handler(Exception)
async def general_exception_handler(request, exc):
    """Handle uncaught exceptions."""
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=settings.APP_ENV == "development",
    )
