from pathlib import Path
from uuid import UUID

from relatix_backend.domain.serialization import schema_from_json, schema_to_json

FIXTURES = Path(__file__).parents[1] / "fixtures"


def test_schema_json_round_trips_without_changing_ids() -> None:
    source = (FIXTURES / "schema_relationships.json").read_text(encoding="utf-8")

    document = schema_from_json(source)
    serialized = schema_to_json(document)
    restored = schema_from_json(serialized)

    assert restored == document
    assert restored.document_id == UUID("00000000-0000-0000-0000-000000000010")
    assert '"roleLabel": "placed order"' in serialized
    assert serialized == schema_to_json(restored)


def test_schema_serialization_uses_canonical_aliases_and_excludes_layout() -> None:
    source = (FIXTURES / "schema_attributes.json").read_text(encoding="utf-8")

    serialized = schema_to_json(schema_from_json(source))

    assert '"schemaVersion"' in serialized
    assert '"documentId"' in serialized
    assert '"parentId"' in serialized
    assert "layout" not in serialized
    assert '"children"' not in serialized
