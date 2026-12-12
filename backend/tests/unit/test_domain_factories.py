from relatix_backend.domain.factories import (
    create_attribute,
    create_entity,
    create_relationship,
    create_schema_document,
)
from relatix_backend.domain.models import SchemaDocument


def test_factories_generate_ids_for_new_objects() -> None:
    attribute = create_attribute("id")
    entity = create_entity("Customer", attributes=[attribute])
    relationship = create_relationship("owns")
    document = create_schema_document(
        "Example",
        entities=[entity],
        relationships=[relationship],
    )

    ids = {attribute.id, entity.id, relationship.id, document.document_id}
    assert len(ids) == 4
    assert all(value is not None for value in ids)


def test_factory_defaults_match_contract() -> None:
    attribute = create_attribute("name")
    document = create_schema_document("Example")

    assert attribute.data_type.value == "VARCHAR"
    assert attribute.length == 255
    assert attribute.precision is None
    assert attribute.scale is None
    assert document.description == ""
    assert isinstance(document, SchemaDocument)
