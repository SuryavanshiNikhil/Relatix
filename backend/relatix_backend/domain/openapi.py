from typing import Any

from pydantic.json_schema import models_json_schema

from .layout import (
    CardinalityLabelLayout,
    ConnectorRoute,
    ElementLayout,
    ElementReference,
    LayoutAnchor,
    LayoutBounds,
    LayoutDocument,
    LayoutGroup,
    LayoutPoint,
    LayoutSize,
    LayoutViewport,
    RelationshipEndpointReference,
    RelationshipLayout,
)
from .models import Attribute, Entity, Relationship, RelationshipEndpoint, SchemaDocument
from .projects import (
    ProjectCreateRequest,
    ProjectDeleteRequest,
    ProjectRecord,
    ProjectSummary,
    ProjectUpdateRequest,
)

DOMAIN_MODELS = (
    Attribute,
    Entity,
    RelationshipEndpoint,
    Relationship,
    SchemaDocument,
    LayoutPoint,
    LayoutSize,
    LayoutBounds,
    ElementLayout,
    RelationshipLayout,
    ElementReference,
    RelationshipEndpointReference,
    ConnectorRoute,
    LayoutAnchor,
    CardinalityLabelLayout,
    LayoutViewport,
    LayoutGroup,
    LayoutDocument,
    ProjectCreateRequest,
    ProjectDeleteRequest,
    ProjectUpdateRequest,
    ProjectSummary,
    ProjectRecord,
)


def canonical_openapi_schemas() -> dict[str, dict[str, Any]]:
    _, definitions = models_json_schema(
        [(model, "validation") for model in DOMAIN_MODELS],
        ref_template="#/components/schemas/{model}",
        union_format="any_of",
    )
    schemas = definitions.get("$defs", {})
    return _rewrite_refs(schemas)


def _rewrite_refs(value: Any) -> Any:
    if isinstance(value, dict):
        return {
            key: (
                item.replace("#/$defs/", "#/components/schemas/")
                if key == "$ref" and isinstance(item, str)
                else _rewrite_refs(item)
            )
            for key, item in value.items()
            if key != "$defs"
        }
    if isinstance(value, list):
        return [_rewrite_refs(item) for item in value]
    return value
