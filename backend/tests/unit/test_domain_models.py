from uuid import UUID

import pytest
from pydantic import ValidationError

from relatix_backend.domain.enums import (
    AttributeKind,
    Cardinality,
    DataType,
    EntityKind,
    KeyStatus,
    Participation,
)
from relatix_backend.domain.models import (
    Attribute,
    Entity,
    Relationship,
    RelationshipEndpoint,
    SchemaDocument,
)

DOCUMENT_ID = UUID("00000000-0000-0000-0000-000000000001")
ENTITY_ID = UUID("00000000-0000-0000-0000-000000000002")


def test_models_apply_approved_defaults() -> None:
    attribute = Attribute(id=ENTITY_ID, name="name")
    entity = Entity(id=ENTITY_ID, name="Customer", attributes=[attribute])
    endpoint = RelationshipEndpoint(entity_id=ENTITY_ID)
    relationship = Relationship(id=ENTITY_ID, name="owns", endpoints=[endpoint])
    document = SchemaDocument(document_id=DOCUMENT_ID, name="Example")

    assert attribute.kind is AttributeKind.SIMPLE
    assert attribute.data_type is DataType.VARCHAR
    assert attribute.length == 255
    assert attribute.precision is None
    assert attribute.scale is None
    assert attribute.key_status is KeyStatus.NONE
    assert entity.kind is EntityKind.STRONG
    assert relationship.identifying is False
    assert endpoint.cardinality is Cardinality.ONE
    assert endpoint.participation is Participation.OPTIONAL
    assert document.description == ""


def test_models_reject_unknown_fields() -> None:
    with pytest.raises(ValidationError, match="unexpected"):
        Attribute(id=ENTITY_ID, name="name", unexpected="value")


def test_empty_names_and_semantically_invalid_references_remain_structurally_parseable() -> None:
    document = SchemaDocument(
        document_id=DOCUMENT_ID,
        name="",
        entities=[],
        relationships=[
            Relationship(
                id=ENTITY_ID,
                name="",
                endpoints=[
                    RelationshipEndpoint(entity_id=UUID("00000000-0000-0000-0000-000000000099"))
                ],
            )
        ],
    )

    assert document.name == ""
    assert len(document.relationships[0].endpoints) == 1


@pytest.mark.parametrize("endpoint_count", [0, 1, 3])
def test_relationship_accepts_structural_endpoint_counts(endpoint_count: int) -> None:
    endpoints = [
        RelationshipEndpoint(entity_id=UUID(f"00000000-0000-0000-0000-00000000000{index + 2}"))
        for index in range(endpoint_count)
    ]

    relationship = Relationship(id=ENTITY_ID, name="relates", endpoints=endpoints)

    assert len(relationship.endpoints) == endpoint_count


def test_schema_version_rejects_unsupported_versions() -> None:
    with pytest.raises(ValidationError, match="Unsupported schemaVersion 2"):
        SchemaDocument(
            schema_version=2,
            document_id=DOCUMENT_ID,
            name="Example",
        )


def test_missing_ids_are_rejected_in_imported_shapes() -> None:
    with pytest.raises(ValidationError, match="id"):
        Attribute.model_validate({"name": "missing id"})
