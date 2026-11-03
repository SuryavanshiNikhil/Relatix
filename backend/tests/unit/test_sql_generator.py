import sqlite3
from uuid import UUID

import pytest

from relatix_backend.domain.enums import Cardinality, KeyStatus, Participation
from relatix_backend.domain.models import (
    Attribute,
    Entity,
    Relationship,
    RelationshipEndpoint,
    SchemaDocument,
)
from relatix_backend.rules.context import build_rule_context
from relatix_backend.sql.generator import _mapping_warnings, generate_sql


def uid(value: int) -> UUID:
    return UUID(f"00000000-0000-0000-0000-{value:012d}")


def valid_schema() -> SchemaDocument:
    owner = Entity(
        id=uid(1),
        name="Owner",
        attributes=[Attribute(id=uid(11), name="id", key_status=KeyStatus.PRIMARY)],
    )
    detail = Entity(
        id=uid(2),
        name="Detail",
        attributes=[Attribute(id=uid(21), name="id", key_status=KeyStatus.PRIMARY)],
    )
    relationship = Relationship(
        id=uid(30),
        name="owns",
        endpoints=[
            RelationshipEndpoint(entity_id=owner.id, cardinality=Cardinality.ONE),
            RelationshipEndpoint(
                entity_id=detail.id,
                cardinality=Cardinality.MANY,
                participation=Participation.MANDATORY,
            ),
        ],
    )
    return SchemaDocument(
        document_id=uid(900),
        name="Example",
        entities=[owner, detail],
        relationships=[relationship],
    )


def test_sql_is_deterministic_and_executes_in_sqlite() -> None:
    schema = valid_schema()
    first = generate_sql(schema)
    second = generate_sql(schema)
    assert first.sql == second.sql

    connection = sqlite3.connect(":memory:")
    connection.executescript(first.sql)
    tables = {
        row[0]
        for row in connection.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"
        )
    }
    assert {"Owner", "Detail"} <= tables
    connection.close()


def test_sql_generation_is_blocked_by_validation_errors() -> None:
    schema = valid_schema()
    schema.entities[0].attributes[0].key_status = KeyStatus.NONE
    with pytest.raises(ValueError):
        generate_sql(schema)


def test_sql_warning_codes_are_non_blocking() -> None:
    schema = valid_schema()
    schema.entities[0].attributes.append(Attribute(id=uid(12), name="calculated", kind="derived"))
    result = generate_sql(schema)
    assert any(issue.code == "SQL003" for issue in result.warnings)


def test_many_to_many_mandatory_participation_emits_sql004_warning() -> None:
    schema = valid_schema()
    schema.relationships[0].endpoints = [
        RelationshipEndpoint(
            entity_id=schema.entities[0].id,
            cardinality=Cardinality.MANY,
            participation=Participation.MANDATORY,
        ),
        RelationshipEndpoint(
            entity_id=schema.entities[1].id,
            cardinality=Cardinality.MANY,
            participation=Participation.OPTIONAL,
        ),
    ]
    result = generate_sql(schema)
    assert any(issue.code == "SQL004" for issue in result.warnings)


def test_mapping_collision_warnings_are_deterministic() -> None:
    schema = valid_schema()
    schema.entities[1].name = schema.entities[0].name
    schema.entities[0].attributes.append(Attribute(id=uid(12), name="id"))
    warnings = _mapping_warnings(schema, build_rule_context(schema))
    assert [warning.code for warning in warnings].count("SQL001") == 1
    assert [warning.code for warning in warnings].count("SQL002") == 1
