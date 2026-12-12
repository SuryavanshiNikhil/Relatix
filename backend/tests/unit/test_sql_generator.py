import re
import sqlite3
from uuid import UUID

import pytest

from relatix_backend.domain.enums import (
    Cardinality,
    EntityKind,
    KeyStatus,
    Participation,
    SQLiteAffinity,
)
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


def test_one_to_one_relationship_adds_unique_foreign_key() -> None:
    schema = valid_schema()
    schema.relationships[0].endpoints = [
        RelationshipEndpoint(
            entity_id=schema.entities[0].id,
            cardinality=Cardinality.ONE,
            participation=Participation.MANDATORY,
        ),
        RelationshipEndpoint(
            entity_id=schema.entities[1].id,
            cardinality=Cardinality.ONE,
            participation=Participation.OPTIONAL,
        ),
    ]

    result = generate_sql(schema)

    assert "CREATE UNIQUE INDEX" in result.sql
    assert "FOREIGN KEY" not in result.sql


def test_mandatory_one_to_one_foreign_key_is_not_null() -> None:
    schema = valid_schema()
    schema.relationships[0].endpoints = [
        RelationshipEndpoint(
            entity_id=schema.entities[0].id,
            cardinality=Cardinality.ONE,
            participation=Participation.MANDATORY,
        ),
        RelationshipEndpoint(
            entity_id=schema.entities[1].id,
            cardinality=Cardinality.ONE,
            participation=Participation.OPTIONAL,
        ),
    ]

    result = generate_sql(schema)

    assert "NOT NULL REFERENCES" in result.sql
    assert any(issue.code == "SQL004" for issue in result.warnings) is False


def test_mandatory_one_to_many_foreign_key_is_not_null() -> None:
    schema = valid_schema()
    schema.relationships[0].endpoints = [
        RelationshipEndpoint(
            entity_id=schema.entities[0].id,
            cardinality=Cardinality.ONE,
            participation=Participation.OPTIONAL,
        ),
        RelationshipEndpoint(
            entity_id=schema.entities[1].id,
            cardinality=Cardinality.MANY,
            participation=Participation.MANDATORY,
        ),
    ]

    result = generate_sql(schema)

    assert "NOT NULL REFERENCES" in result.sql


def test_one_to_one_mandatory_non_holder_emits_sql004() -> None:
    schema = valid_schema()
    schema.relationships[0].endpoints = [
        RelationshipEndpoint(
            entity_id=schema.entities[0].id,
            cardinality=Cardinality.ONE,
            participation=Participation.MANDATORY,
        ),
        RelationshipEndpoint(
            entity_id=schema.entities[1].id,
            cardinality=Cardinality.ONE,
            participation=Participation.MANDATORY,
        ),
    ]

    result = generate_sql(schema)

    assert any(issue.code == "SQL004" for issue in result.warnings)


def weak_entity_schema() -> SchemaDocument:
    student = Entity(
        id=uid(1),
        name="Student",
        attributes=[Attribute(id=uid(11), name="student_id", key_status=KeyStatus.PRIMARY)],
    )
    dependent = Entity(
        id=uid(2),
        name="Dependent",
        kind=EntityKind.WEAK,
        attributes=[Attribute(id=uid(21), name="dependent_id", key_status=KeyStatus.PARTIAL)],
    )
    has = Relationship(
        id=uid(30),
        name="Has",
        identifying=True,
        endpoints=[
            RelationshipEndpoint(
                entity_id=student.id,
                cardinality=Cardinality.ONE,
                participation=Participation.MANDATORY,
            ),
            RelationshipEndpoint(
                entity_id=dependent.id,
                cardinality=Cardinality.MANY,
                participation=Participation.MANDATORY,
            ),
        ],
        attributes=[Attribute(id=uid(31), name="since")],
    )
    return SchemaDocument(
        document_id=uid(900),
        name="Weak example",
        entities=[student, dependent],
        relationships=[has],
    )


def table_block(sql: str, table: str) -> str:
    start = sql.index(f'CREATE TABLE "{table}"')
    end = sql.index("\n);", start)
    return sql[start:end]


def test_identifying_relationship_attributes_go_only_to_weak_entity_table() -> None:
    result = generate_sql(weak_entity_schema())

    assert '"since" TEXT' in table_block(result.sql, "Dependent")
    assert '"since" TEXT' not in table_block(result.sql, "Student")


def test_sql_identifiers_drop_marker_asterisks_and_warn() -> None:
    schema = valid_schema()
    schema.entities[0].name = "*Owner*"
    schema.entities[0].attributes[0].name = "*id*"
    schema.relationships[0].name = "*owns*"

    result = generate_sql(schema)

    assert "*" not in result.sql
    assert 'CREATE TABLE "Owner"' in result.sql
    assert '"id" TEXT' in result.sql
    assert '"owns_id"' in result.sql
    assert any(issue.code == "SQL001" for issue in result.warnings)
    assert any(issue.code == "SQL002" for issue in result.warnings)


def test_generated_foreign_keys_reject_invalid_inserts_in_sqlite() -> None:
    result = generate_sql(valid_schema())
    connection = sqlite3.connect(":memory:")
    connection.executescript(result.sql)

    assert connection.execute("PRAGMA foreign_keys").fetchone()[0] == 1
    connection.execute('INSERT INTO "Owner" ("id") VALUES (?)', ("owner-1",))
    connection.execute(
        'INSERT INTO "Detail" ("id", "owns_id") VALUES (?, ?)', ("detail-1", "owner-1")
    )
    with pytest.raises(sqlite3.IntegrityError):
        connection.execute(
            'INSERT INTO "Detail" ("id", "owns_id") VALUES (?, ?)', ("detail-2", "missing")
        )
    connection.close()


def test_multivalued_helper_table_references_its_owner() -> None:
    schema = valid_schema()
    schema.entities[0].attributes.append(Attribute(id=uid(12), name="tags", kind="multivalued"))

    result = generate_sql(schema)

    assert 'CREATE TABLE "Owner_tags"' in result.sql
    assert 'FOREIGN KEY ("id") REFERENCES "Owner" ("id")' in result.sql


def test_explicit_foreign_key_attribute_is_reused_for_one_to_many() -> None:
    schema = valid_schema()
    schema.entities[1].attributes.append(
        Attribute(
            id=uid(99),
            name="college_id",
            data_type="TEXT",
            key_status=KeyStatus.FOREIGN,
            foreign_key_entity_id=schema.entities[0].id,
            foreign_key_attribute_id=schema.entities[0].attributes[0].id,
        )
    )
    schema.entities[0].name = "College"
    schema.entities[1].name = "Faculty"
    schema.relationships[0].name = "Affiliation"
    schema.relationships[0].endpoints = [
        RelationshipEndpoint(entity_id=schema.entities[0].id, cardinality=Cardinality.ONE),
        RelationshipEndpoint(
            entity_id=schema.entities[1].id,
            cardinality=Cardinality.MANY,
            participation=Participation.MANDATORY,
        ),
    ]

    result = generate_sql(schema)

    # Explicit FK is reused; SQL type follows the referenced key type (D-18).
    assert '"college_id" TEXT NOT NULL' in result.sql
    assert 'FOREIGN KEY ("college_id") REFERENCES "College" ("id")' in result.sql
    assert result.sql.count('REFERENCES "College" ("id")') == 1


def test_unique_attribute_emits_unique_constraint() -> None:
    schema = valid_schema()
    schema.entities[0].attributes.append(
        Attribute(id=uid(22), name="email", key_status=KeyStatus.UNIQUE)
    )

    result = generate_sql(schema)

    assert 'UNIQUE ("email")' in result.sql


def test_faculty_m1_collage_reuses_explicit_fk_and_preserves_students_fk() -> None:
    collage = Entity(
        id=uid(1),
        name="Collage",
        attributes=[
            Attribute(
                id=uid(11),
                name="Collage_Unique_ID",
                data_type=SQLiteAffinity.INTEGER,
                key_status=KeyStatus.PRIMARY,
            )
        ],
    )
    faculty = Entity(
        id=uid(2),
        name="Faculty",
        attributes=[
            Attribute(
                id=uid(21),
                name="Fid",
                data_type=SQLiteAffinity.INTEGER,
                key_status=KeyStatus.PRIMARY,
            ),
            Attribute(
                id=uid(22),
                name="Collage_Unique_ID",
                data_type=SQLiteAffinity.TEXT,
                key_status=KeyStatus.FOREIGN,
                foreign_key_entity_id=collage.id,
                foreign_key_attribute_id=uid(11),
            ),
        ],
    )
    student = Entity(
        id=uid(3),
        name="Students",
        attributes=[
            Attribute(
                id=uid(31),
                name="Student_ID",
                data_type=SQLiteAffinity.INTEGER,
                key_status=KeyStatus.PRIMARY,
            )
        ],
    )

    faculty_collage = Relationship(
        id=uid(40),
        name="BelongsTo",
        endpoints=[
            RelationshipEndpoint(
                entity_id=faculty.id,
                cardinality=Cardinality.MANY,
                participation=Participation.MANDATORY,
            ),
            RelationshipEndpoint(
                entity_id=collage.id,
                cardinality=Cardinality.ONE,
                participation=Participation.OPTIONAL,
            ),
        ],
    )
    students_collage = Relationship(
        id=uid(41),
        name="Has",
        endpoints=[
            RelationshipEndpoint(
                entity_id=student.id,
                cardinality=Cardinality.MANY,
                participation=Participation.OPTIONAL,
            ),
            RelationshipEndpoint(
                entity_id=collage.id,
                cardinality=Cardinality.ONE,
                participation=Participation.OPTIONAL,
            ),
        ],
    )

    schema = SchemaDocument(
        document_id=uid(900),
        name="College Schema",
        entities=[collage, faculty, student],
        relationships=[faculty_collage, students_collage],
    )

    result = generate_sql(schema)
    sql = result.sql

    # 1) Faculty M:1 Collage produces FK in Faculty
    # 2) No reverse FK generated in Collage
    assert 'ALTER TABLE "Collage" ADD COLUMN "Fid"' not in sql
    assert 'ALTER TABLE "Collage"' not in sql or 'REFERENCES "Faculty"' not in sql

    # 3) Existing explicit FK attribute is reused
    # 4) Compatible data type generated (INTEGER to match Collage PK)
    faculty_block = table_block(sql, "Faculty")
    assert '"Collage_Unique_ID" INTEGER NOT NULL' in faculty_block
    assert (
        'FOREIGN KEY ("Collage_Unique_ID") REFERENCES "Collage" ("Collage_Unique_ID")'
        in faculty_block
    )
    assert sql.count('REFERENCES "Collage" ("Collage_Unique_ID")') >= 2  # Faculty + Students

    # No duplicate FK column/constraint for Faculty.Collage_Unique_ID
    assert faculty_block.count('"Collage_Unique_ID" INTEGER') == 1
    assert (
        faculty_block.count(
            'FOREIGN KEY ("Collage_Unique_ID") REFERENCES "Collage" ("Collage_Unique_ID")'
        )
        == 1
    )

    # 5) Students-Collage FK remains intact
    assert (
        'ALTER TABLE "Students" ADD COLUMN "Collage_Unique_ID" INTEGER '
        'REFERENCES "Collage" ("Collage_Unique_ID")'
        in sql
        or 'REFERENCES "Collage" ("Collage_Unique_ID")' in sql
    )

    # 6) Execute in SQLite with foreign_keys enabled
    connection = sqlite3.connect(":memory:")
    connection.execute("PRAGMA foreign_keys = ON")
    connection.executescript(sql)
    assert connection.execute("PRAGMA foreign_keys").fetchone()[0] == 1

    # 7) Verify PRAGMA foreign_key_list for both tables
    faculty_fks = connection.execute('PRAGMA foreign_key_list("Faculty")').fetchall()
    collage_fks = connection.execute('PRAGMA foreign_key_list("Collage")').fetchall()
    students_fks = connection.execute('PRAGMA foreign_key_list("Students")').fetchall()

    assert any(
        row[2] == "Collage" and row[3] == "Collage_Unique_ID" and row[4] == "Collage_Unique_ID"
        for row in faculty_fks
    )
    assert not any(row[2] == "Faculty" for row in collage_fks)
    assert any(
        row[2] == "Collage" and (row[3] == "Collage_Unique_ID" or row[4] == "Collage_Unique_ID")
        for row in students_fks
    )

    connection.close()


def test_semantic_data_types_map_to_sql_and_legacy_types_remain_supported() -> None:
    schema = SchemaDocument(
        document_id=uid(9000),
        name="Types",
        entities=[
            Entity(
                id=uid(1),
                name="Thing",
                attributes=[
                    Attribute(id=uid(10), name="id", data_type="INT", key_status=KeyStatus.PRIMARY),
                    Attribute(id=uid(11), name="name", data_type="VARCHAR", length=120),
                    Attribute(id=uid(12), name="code", data_type="CHAR", length=3),
                    Attribute(id=uid(13), name="price", data_type="DECIMAL", precision=12, scale=4),
                    Attribute(id=uid(14), name="email", data_type="EMAIL"),
                    Attribute(id=uid(15), name="flag", data_type="BOOLEAN"),
                    Attribute(id=uid(16), name="created_at", data_type="DATETIME"),
                    Attribute(id=uid(17), name="legacy_text", data_type="TEXT"),
                    Attribute(id=uid(18), name="legacy_int", data_type="INTEGER"),
                    Attribute(id=uid(19), name="legacy_real", data_type="REAL"),
                    Attribute(id=uid(20), name="legacy_blob", data_type="BLOB"),
                    Attribute(id=uid(21), name="legacy_num", data_type="NUMERIC"),
                    Attribute(id=uid(22), name="big", data_type="BIGINT"),
                    Attribute(id=uid(23), name="small", data_type="SMALLINT"),
                    Attribute(id=uid(24), name="ratio", data_type="FLOAT"),
                    Attribute(id=uid(25), name="double_ratio", data_type="DOUBLE"),
                    Attribute(id=uid(26), name="birthday", data_type="DATE"),
                    Attribute(id=uid(27), name="clock", data_type="TIME"),
                    Attribute(id=uid(28), name="stamp", data_type="TIMESTAMP"),
                ],
            )
        ],
    )

    result = generate_sql(schema)
    block = table_block(result.sql, "Thing")
    assert '"name" TEXT' in block
    assert '"code" TEXT' in block
    assert '"price" NUMERIC' in block
    assert '"email" TEXT' in block
    assert '"flag" NUMERIC' in block
    assert '"created_at" NUMERIC' in block
    assert '"legacy_text" TEXT' in block
    assert '"legacy_int" INTEGER' in block
    assert '"legacy_real" REAL' in block
    assert '"legacy_blob" BLOB' in block
    assert '"legacy_num" NUMERIC' in block
    assert '"big" INTEGER' in block
    assert '"small" INTEGER' in block
    assert '"ratio" REAL' in block
    assert '"double_ratio" REAL' in block
    assert '"birthday" NUMERIC' in block
    assert '"clock" NUMERIC' in block
    assert '"stamp" NUMERIC' in block
    for legacy_type in (
        "VARCHAR(",
        "CHAR(",
        "DECIMAL(",
        "DATETIME",
        "BOOLEAN",
        "BIGINT",
        "SMALLINT",
    ):
        assert legacy_type not in block

    connection = sqlite3.connect(":memory:")
    connection.execute("PRAGMA foreign_keys = ON")
    connection.executescript(result.sql)
    connection.close()


def test_fk_compatibility_uses_semantic_sql_type_key() -> None:
    parent = Entity(
        id=uid(1),
        name="Parent",
        attributes=[
            Attribute(
                id=uid(10),
                name="id",
                data_type="VARCHAR",
                length=36,
                key_status=KeyStatus.PRIMARY,
            )
        ],
    )
    child = Entity(
        id=uid(2),
        name="Child",
        attributes=[
            Attribute(id=uid(20), name="id", data_type="INT", key_status=KeyStatus.PRIMARY),
            Attribute(
                id=uid(21),
                name="parent_id",
                data_type="VARCHAR",
                length=36,
                key_status=KeyStatus.FOREIGN,
                foreign_key_entity_id=uid(1),
                foreign_key_attribute_id=uid(10),
            ),
        ],
    )
    rel = Relationship(
        id=uid(30),
        name="owns",
        endpoints=[
            RelationshipEndpoint(entity_id=uid(1), cardinality=Cardinality.ONE),
            RelationshipEndpoint(
                entity_id=uid(2),
                cardinality=Cardinality.MANY,
                participation=Participation.MANDATORY,
            ),
        ],
    )
    result = generate_sql(
        SchemaDocument(
            document_id=uid(9001),
            name="FK",
            entities=[parent, child],
            relationships=[rel],
        )
    )
    child_block = table_block(result.sql, "Child")
    assert '"parent_id" TEXT NOT NULL' in child_block
    assert 'FOREIGN KEY ("parent_id") REFERENCES "Parent" ("id")' in child_block
    connection = sqlite3.connect(":memory:")
    connection.execute("PRAGMA foreign_keys = ON")
    connection.executescript(result.sql)
    connection.close()


def many_to_many_collision_schema() -> SchemaDocument:
    def entity(value: int, name: str) -> Entity:
        return Entity(
            id=uid(value),
            name=name,
            attributes=[
                Attribute(
                    id=uid(value * 100),
                    name=f"{name.lower()}_id",
                    key_status=KeyStatus.PRIMARY,
                )
            ],
        )

    alpha = entity(1, "Alpha")
    beta = entity(2, "Beta")
    gamma = entity(3, "Gamma")
    delta = entity(4, "Delta")
    epsilon = entity(5, "Epsilon")

    def relationship(value: int, name: str, left: Entity, right: Entity) -> Relationship:
        return Relationship(
            id=uid(value),
            name=name,
            endpoints=[
                RelationshipEndpoint(entity_id=left.id, cardinality=Cardinality.MANY),
                RelationshipEndpoint(entity_id=right.id, cardinality=Cardinality.MANY),
            ],
        )

    return SchemaDocument(
        document_id=uid(900),
        name="Collisions",
        entities=[alpha, beta, gamma, delta, epsilon],
        relationships=[
            relationship(31, "Manage", alpha, beta),
            relationship(32, "Has", alpha, gamma),
            relationship(33, "Manage", beta, gamma),
            relationship(34, "Has", beta, delta),
            relationship(35, "Manage", gamma, delta),
            relationship(36, "Has", gamma, epsilon),
            relationship(37, "Manage", delta, epsilon),
        ],
    )


def test_duplicate_many_to_many_names_allocate_unique_tables_with_clear_sql001() -> None:
    schema = many_to_many_collision_schema()
    original_names = [relationship.name for relationship in schema.relationships]
    original_dump = schema.model_dump()

    first = generate_sql(schema)
    second = generate_sql(schema)

    assert first.sql == second.sql
    assert [warning.message for warning in first.warnings] == [
        warning.message for warning in second.warnings
    ]
    # The canonical schema and its display names are never mutated.
    assert [relationship.name for relationship in schema.relationships] == original_names
    assert schema.model_dump() == original_dump

    table_names = re.findall(r'CREATE TABLE "([^"]+)"', first.sql)
    assert len(table_names) == len(set(table_names))
    for expected in (
        "Manage",
        "Manage_2",
        "Manage_3",
        "Manage_4",
        "Has",
        "Has_2",
        "Has_3",
    ):
        assert expected in table_names

    sql001 = [warning for warning in first.warnings if warning.code == "SQL001"]
    assert len(sql001) == 5
    assert all(warning.severity == "warning" for warning in sql001)
    mapping_text = "\n".join(
        f"{warning.message} {warning.hint or ''}" for warning in sql001
    )
    for generated in ("Manage_2", "Manage_3", "Manage_4", "Has_2", "Has_3"):
        assert f"table '{generated}'" in mapping_text
    for warning in sql001:
        assert "Relationship '" in warning.message
        assert warning.hint is not None
        assert "maps to table" in warning.hint


def test_duplicate_many_to_many_junction_foreign_keys_reference_correct_tables() -> None:
    schema = many_to_many_collision_schema()
    result = generate_sql(schema)

    connection = sqlite3.connect(":memory:")
    connection.execute("PRAGMA foreign_keys = ON")
    connection.executescript(result.sql)

    expected_references = {
        "Manage": {"Alpha", "Beta"},
        "Has": {"Alpha", "Gamma"},
        "Manage_2": {"Beta", "Gamma"},
        "Has_2": {"Beta", "Delta"},
        "Manage_3": {"Gamma", "Delta"},
        "Has_3": {"Gamma", "Epsilon"},
        "Manage_4": {"Delta", "Epsilon"},
    }
    for table, referenced_tables in expected_references.items():
        rows = connection.execute(f'PRAGMA foreign_key_list("{table}")').fetchall()
        assert {row[2] for row in rows} == referenced_tables
        assert len(rows) == 2
        for row in rows:
            # Junction column is "<referenced table>_<referenced key column>".
            assert row[3] == f"{row[2]}_{row[4]}"

    connection.close()


def test_mapping_warnings_match_generated_sql_for_relationship_table_collisions() -> None:
    schema = many_to_many_collision_schema()
    mapping = [
        warning
        for warning in _mapping_warnings(schema, build_rule_context(schema))
        if warning.code == "SQL001"
    ]
    generated = [warning for warning in generate_sql(schema).warnings if warning.code == "SQL001"]

    def signature(warning):
        return (str(warning.target.id), warning.message, warning.hint)

    assert sorted(signature(warning) for warning in mapping) == sorted(
        signature(warning) for warning in generated
    )


def test_one_to_many_relationship_does_not_reserve_a_table_name() -> None:
    def entity(value: int, name: str) -> Entity:
        return Entity(
            id=uid(value),
            name=name,
            attributes=[Attribute(id=uid(value * 100), name="id", key_status=KeyStatus.PRIMARY)],
        )

    alpha = entity(1, "Alpha")
    beta = entity(2, "Beta")
    gamma = entity(3, "Gamma")
    delta = entity(4, "Delta")

    schema = SchemaDocument(
        document_id=uid(900),
        name="Mixed cardinalities",
        entities=[alpha, beta, gamma, delta],
        relationships=[
            Relationship(
                id=uid(31),
                name="Manage",
                endpoints=[
                    RelationshipEndpoint(entity_id=alpha.id, cardinality=Cardinality.ONE),
                    RelationshipEndpoint(entity_id=beta.id, cardinality=Cardinality.MANY),
                ],
            ),
            Relationship(
                id=uid(32),
                name="Manage",
                endpoints=[
                    RelationshipEndpoint(entity_id=gamma.id, cardinality=Cardinality.MANY),
                    RelationshipEndpoint(entity_id=delta.id, cardinality=Cardinality.MANY),
                ],
            ),
        ],
    )

    result = generate_sql(schema)

    # The 1:M relationship creates no table, so it must not consume the "Manage"
    # table name or raise a misleading table-collision warning.
    assert 'CREATE TABLE "Manage"' in result.sql
    assert 'CREATE TABLE "Manage_2"' not in result.sql
    assert not any(warning.code == "SQL001" for warning in result.warnings)


def test_sql001_relationship_collision_warning_does_not_block_generation() -> None:
    schema = many_to_many_collision_schema()
    result = generate_sql(schema)

    assert result.sql.strip()
    sql001 = [warning for warning in result.warnings if warning.code == "SQL001"]
    assert sql001
    assert all(warning.severity == "warning" for warning in sql001)
