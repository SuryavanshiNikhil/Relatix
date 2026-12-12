import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError

from . import __version__
from .api.errors import ApiError, api_error_handler, validation_error_handler
from .api.health import router as health_router
from .api.projects import router as projects_router
from .api.sql import router as sql_router
from .api.validation import router as validation_router
from .core.config import Settings
from .domain.openapi import canonical_openapi_schemas
from .storage.database import initialize_database


@asynccontextmanager
async def lifespan(application: FastAPI) -> AsyncIterator[None]:
    settings: Settings = application.state.settings
    await asyncio.to_thread(initialize_database, settings.db_path)
    yield


def create_app(settings: Settings | None = None) -> FastAPI:
    resolved_settings = settings or Settings.from_env()

    app = FastAPI(
        title="Relatix Backend",
        version=__version__,
        docs_url=None,
        redoc_url=None,
        lifespan=lifespan,
    )
    app.state.settings = resolved_settings
    app.add_exception_handler(ApiError, api_error_handler)
    app.add_exception_handler(RequestValidationError, validation_error_handler)
    app.include_router(health_router, prefix="/api/v1")
    app.include_router(projects_router, prefix="/api/v1")
    app.include_router(validation_router, prefix="/api/v1")
    app.include_router(sql_router, prefix="/api/v1")
    openapi_document = app.openapi()
    openapi_document.setdefault("components", {}).setdefault("schemas", {}).update(
        canonical_openapi_schemas()
    )
    app.openapi_schema = openapi_document
    return app


app = create_app()
