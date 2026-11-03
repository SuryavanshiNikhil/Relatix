from fastapi import APIRouter, Depends

from ..domain.issues import ValidationReport
from ..domain.models import SchemaDocument
from ..validation.engine import validate_schema
from .deps import require_token

router = APIRouter(dependencies=[Depends(require_token)])


@router.post("/validate", response_model=ValidationReport, summary="Validate a schema")
def validate(schema: SchemaDocument) -> ValidationReport:
    return validate_schema(schema)
