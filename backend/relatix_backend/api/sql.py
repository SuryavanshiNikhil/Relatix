from fastapi import APIRouter, Depends

from ..api.errors import ApiError
from ..domain.issues import ValidationReport
from ..domain.models import SchemaDocument
from ..sql.generator import generate_sql
from ..validation.engine import validate_schema
from .deps import require_token

router = APIRouter(dependencies=[Depends(require_token)])


@router.post("/sql/generate", response_model=dict, summary="Generate SQLite SQL")
def generate(schema: SchemaDocument) -> dict[str, object]:
    report = validate_schema(schema)
    if not report.is_valid:
        raise ApiError(
            status_code=422,
            code="VALIDATION_FAILED",
            message="Schema has validation errors.",
            details={"issues": report.model_dump(mode="json", by_alias=True)["issues"]},
        )
    result = generate_sql(schema)
    return {
        "sql": result.sql,
        "warnings": [warning.model_dump(mode="json", by_alias=True) for warning in result.warnings],
        "validation": ValidationReport.from_issues(schema.schema_version, list(result.warnings)),
    }
