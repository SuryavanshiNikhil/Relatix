from typing import Annotated, NoReturn
from uuid import UUID

from fastapi import APIRouter, Depends, status

from ..api.errors import ApiError
from ..domain.layout import LayoutValidationError, validate_layout_against_schema
from ..domain.projects import (
    ProjectCreateRequest,
    ProjectDeleteRequest,
    ProjectRecord,
    ProjectSummary,
    ProjectUpdateRequest,
)
from ..storage.projects_repo import (
    ProjectConflictError,
    ProjectNotFoundError,
    ProjectRepository,
)
from ..validation.engine import validate_schema
from .deps import get_project_repository, require_token

router = APIRouter(dependencies=[Depends(require_token)])


def _repository(
    repository: Annotated[ProjectRepository, Depends(get_project_repository)],
) -> ProjectRepository:
    return repository


def _validate_project_payload(schema: object, layout: object) -> None:
    from ..domain.layout import LayoutDocument
    from ..domain.models import SchemaDocument

    if not isinstance(schema, SchemaDocument) or not isinstance(layout, LayoutDocument):
        raise ApiError(
            status_code=422,
            code="INVALID_PAYLOAD",
            message="Project schema and layout are invalid.",
        )
    report = validate_schema(schema, include_sql_warnings=False)
    if not report.is_valid:
        raise ApiError(
            status_code=422,
            code="VALIDATION_FAILED",
            message="Schema has validation errors.",
            details={"issues": report.model_dump(mode="json", by_alias=True)["issues"]},
        )
    try:
        validate_layout_against_schema(schema, layout)
    except LayoutValidationError as exc:
        raise ApiError(
            status_code=422,
            code="INVALID_LAYOUT",
            message="Diagram layout is invalid.",
            details={"errors": list(exc.errors)},
        ) from exc


def _map_repository_error(exc: Exception) -> NoReturn:
    if isinstance(exc, ProjectNotFoundError):
        raise ApiError(status_code=404, code="NOT_FOUND", message=str(exc))
    if isinstance(exc, ProjectConflictError):
        raise ApiError(status_code=409, code="CONFLICT", message=str(exc))
    if isinstance(exc, (OSError, RuntimeError)):
        raise ApiError(
            status_code=500,
            code="INTERNAL_ERROR",
            message="The project database could not complete the operation.",
        ) from exc
    raise exc


@router.post("/projects", response_model=ProjectRecord, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreateRequest,
    repository: Annotated[ProjectRepository, Depends(get_project_repository)],
) -> ProjectRecord:
    _validate_project_payload(payload.schema_document, payload.layout)
    try:
        return repository.create(
            name=payload.name,
            description=payload.description,
            schema=payload.schema_document,
            layout=payload.layout,
        )
    except (ProjectNotFoundError, ProjectConflictError, OSError, RuntimeError) as exc:
        _map_repository_error(exc)


@router.get("/projects", response_model=list[ProjectSummary])
def list_projects(
    repository: Annotated[ProjectRepository, Depends(get_project_repository)],
) -> list[ProjectSummary]:
    try:
        return repository.list()
    except (OSError, RuntimeError) as exc:
        _map_repository_error(exc)


@router.get("/projects/{project_id}", response_model=ProjectRecord)
def get_project(
    project_id: UUID,
    repository: Annotated[ProjectRepository, Depends(get_project_repository)],
) -> ProjectRecord:
    try:
        return repository.get(project_id)
    except (ProjectNotFoundError, OSError, RuntimeError) as exc:
        _map_repository_error(exc)


@router.put("/projects/{project_id}", response_model=ProjectRecord)
def update_project(
    project_id: UUID,
    payload: ProjectUpdateRequest,
    repository: Annotated[ProjectRepository, Depends(get_project_repository)],
) -> ProjectRecord:
    _validate_project_payload(payload.schema_document, payload.layout)
    try:
        return repository.update(
            project_id=project_id,
            name=payload.name,
            description=payload.description,
            schema=payload.schema_document,
            layout=payload.layout,
            expected_revision=payload.expected_revision,
        )
    except (ProjectNotFoundError, ProjectConflictError, OSError, RuntimeError) as exc:
        _map_repository_error(exc)


@router.delete("/projects/{project_id}")
def delete_project(
    project_id: UUID,
    payload: ProjectDeleteRequest,
    repository: Annotated[ProjectRepository, Depends(get_project_repository)],
) -> dict[str, object]:
    try:
        repository.delete(project_id, payload.expected_revision)
        return {"deleted": True, "id": str(project_id)}
    except (ProjectNotFoundError, ProjectConflictError, OSError, RuntimeError) as exc:
        _map_repository_error(exc)
