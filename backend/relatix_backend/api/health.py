import platform
from typing import Literal

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from .. import APP_NAME, LAYOUT_VERSION, SCHEMA_VERSION, __version__
from .deps import get_settings, require_token

router = APIRouter(dependencies=[Depends(require_token)])


class HealthResponse(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    status: Literal["ok"] = "ok"
    app_name: str = APP_NAME
    app_version: str = __version__
    backend_version: str = __version__
    schema_version: int = SCHEMA_VERSION
    layout_version: int = LAYOUT_VERSION
    python_version: str


@router.get("/health", response_model=HealthResponse, summary="Sidecar readiness")
def health(request: Request) -> HealthResponse:
    get_settings(request)
    return HealthResponse(python_version=platform.python_version())
