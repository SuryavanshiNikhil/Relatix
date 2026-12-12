from typing import Annotated

from fastapi import Request, Security
from fastapi.security import APIKeyHeader

from ..core.config import Settings
from ..core.security import token_matches
from ..storage.projects_repo import ProjectRepository
from .errors import ApiError

api_key_header = APIKeyHeader(name="X-Relatix-Token", auto_error=False)


def get_settings(request: Request) -> Settings:
    settings = request.app.state.settings
    if not isinstance(settings, Settings):
        raise RuntimeError("Backend settings were not initialized.")
    return settings


def get_project_repository(request: Request) -> ProjectRepository:
    settings = get_settings(request)
    return ProjectRepository(settings.db_path)


def require_token(
    request: Request,
    provided_token: Annotated[str | None, Security(api_key_header)] = None,
) -> None:
    settings = get_settings(request)
    if not token_matches(provided_token, settings.token):
        raise ApiError(
            status_code=401,
            code="UNAUTHORIZED",
            message="A valid Relatix token is required.",
        )
