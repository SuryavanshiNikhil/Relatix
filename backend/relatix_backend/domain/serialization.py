import json
from typing import Any

from .models import SchemaDocument


def schema_to_dict(document: SchemaDocument) -> dict[str, Any]:
    return document.model_dump(mode="json", by_alias=True)


def schema_to_json(document: SchemaDocument) -> str:
    return json.dumps(
        schema_to_dict(document),
        ensure_ascii=False,
        indent=2,
        sort_keys=True,
    ) + "\n"


def schema_from_dict(payload: dict[str, Any]) -> SchemaDocument:
    return SchemaDocument.model_validate(payload)


def schema_from_json(payload: str) -> SchemaDocument:
    decoded: Any = json.loads(payload)
    if not isinstance(decoded, dict):
        raise ValueError("Schema JSON must contain an object.")
    return schema_from_dict(decoded)
