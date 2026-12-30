# ruff: noqa: E402
import logging
import sys
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

core_dir = str(Path(__file__).resolve().parents[2])
if core_dir not in sys.path:
    sys.path.insert(0, core_dir)

import re

import mne  # noqa: F401
import sklearn  # noqa: F401
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from ..config.settings import get_settings
from ..database.connection import default_db_manager
from ..logging.logger import setup_logging
from . import lab
from .router import api_router, ws_router

logger = logging.getLogger("neuromove.api")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Application startup and shutdown lifecycle management."""
    setup_logging()
    settings = get_settings()

    core_dir = str(Path(__file__).resolve().parents[2])
    if core_dir not in sys.path:
        sys.path.insert(0, core_dir)

    logger.info(
        "Initializing NeuroMove Core Control Station in %s mode...", settings.neuromove_mode.value
    )

    # Initialize local SQLite persistence
    try:
        default_db_manager.initialize_db()
    except Exception as exc:
        logger.warning("Database bootstrap encountered warning: %s", exc)

    logger.info(
        "NeuroMove Core initialized and ready on %s:%d", settings.api_host, settings.api_port
    )
    try:
        yield
    finally:
        lab.shutdown()
    logger.info("Shutting down NeuroMove Core Control Station safely.")


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    core_dir = str(Path(__file__).resolve().parents[2])
    if core_dir not in sys.path:
        sys.path.insert(0, core_dir)

    app = FastAPI(
        title="NeuroMove Core Control Station API",
        description="Local safety-critical BCI control, telemetry, and research service for NeuroMove.",
        version="0.1.0",
        lifespan=lifespan,
    )

    # Configure secure CORS for web command center
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://localhost:3001",
            "http://127.0.0.1:3001",
            "http://localhost:8000",
            "http://127.0.0.1:8000",
        ],
        allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:[0-9]+)?$",
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.add_middleware(
        TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"]
    )

    @app.middleware("http")
    async def loopback(request, call_next):
        origin = request.headers.get("origin")
        if origin and not re.fullmatch(r"https?://(localhost|127\.0\.0\.1)(:[0-9]+)?", origin):
            return JSONResponse({"detail": "Local origin required"}, status_code=403)
        return await call_next(request)

    @app.exception_handler(ValueError)
    async def invalid_input(request, exc):
        return JSONResponse({"detail": "Invalid input or unverified recording"}, status_code=422)

    @app.exception_handler(KeyError)
    async def missing_record(request, exc):
        return JSONResponse({"detail": "Unknown resource"}, status_code=404)

    app.include_router(lab.router)

    # Health check endpoints
    @app.get("/health", tags=["System"])
    @app.get("/api/system/health", tags=["System"])
    def get_health_status() -> dict[str, str]:
        return {"status": "healthy", "service": "neuromove-core"}

    # Attach routers
    app.include_router(api_router)
    app.include_router(ws_router)

    return app


app = create_app()
