from uuid import UUID

from relatix_backend.domain.enums import (
    AttributeKind,
    Cardinality,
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
from relatix_backend.validation.engine import validate_schema


def uid(value: int) -> UUID:
    return UUID(f"00000000-0000-0000-0000-{value:012d}")


def document(
    *, entities: list[Entity], relationships: list[Relationship] | None = None
) -> SchemaDocument:
    return SchemaDocument(
        document_id=uid(900),
        name="Example",
        entities=entities,
        relationships=relationships or [],
    )


def entity(
    value: int, name: str, attributes: list[Attribute], kind: EntityKind = EntityKind.STRONG
) -> Entity:
    return Entity(id=uid(value), name=name, kind=kind, attributes=attributes)


def attribute(value: int, name: str, **kwargs: object) -> Attribute:
    return Attribute(id=uid(value), name=name, **kwargs)


def test_empty_schema_and_empty_entity_are_reported() -> None:
    report = validate_schema(document(entities=[]))
    assert "SCH001" in {issue.code for issue in report.issues}

    report = validate_schema(document(entities=[entity(1, "Customer", [])]))
    assert {"SCH006", "ENT001"} <= {issue.code for issue in report.issues}


def test_duplicate_names_report_every_conflicting_object() -> None:
    first = entity(1, "Customer", [attribute(11, "id", key_status=KeyStatus.PRIMARY)])
    second = entity(2, "customer", [attribute(21, "id", key_status=KeyStatus.PRIMARY)])
    report = validate_schema(document(entities=[first, second]))
    issues = [issue for issue in report.issues if issue.code == "SCH002"]
    assert {issue.target.id for issue in issues} == {uid(1), uid(2)}
    assert all(set(issue.related_ids) == {uid(1), uid(2)} for issue in issues)


def test_relationship_and_attribute_duplicate_names_and_invalid_names_are_reported() -> None:
    duplicate_attribute_one = attribute(11, "code")
    duplicate_attribute_two = attribute(12, "CODE")
    first = entity(1, "", [duplicate_attribute_one, duplicate_attribute_two])
    second = entity(2, "Valid", [])
    relationship_one = Relationship(
        id=uid(30),
        name="Connects",
        endpoints=[
            RelationshipEndpoint(entity_id=uid(1)),
            RelationshipEndpoint(entity_id=uid(2)),
        ],
        attributes=[attribute(31, "status"), attribute(32, "STATUS")],
    )
    relationship_two = Relationship(
        id=uid(31),
        name="connects",
        endpoints=[
            RelationshipEndpoint(entity_id=uid(1)),
            RelationshipEndpoint(entity_id=uid(2)),
        ],
    )
    report = validate_schema(
        document(
            entities=[first, second],
            relationships=[relationship_one, relationship_two],
        )
    )
    codes = {issue.code for issue in report.issues}
    assert {"SCH003", "SCH004", "SCH006", "SCH007"} <= codes
    assert {issue.target.id for issue in report.issues if issue.code == "SCH004"} == {
        uid(11),
        uid(12),
        uid(31),
        uid(32),
    }

    invalid_name_report = validate_schema(
        document(
            entities=[
                entity(3, "Valid", [attribute(41, "")]),
            ],
            relationships=[
                Relationship(
                    id=uid(42),
                    name="",
                    endpoints=[
                        RelationshipEndpoint(entity_id=uid(3)),
                        RelationshipEndpoint(entity_id=uid(3)),
                    ],
                )
            ],
        )
    )
    assert {
        (issue.code, issue.target.kind, issue.target.id)
        for issue in invalid_name_report.issues
        if issue.code == "SCH007"
    } >= {
        ("SCH007", "attribute", uid(41)),
        ("SCH007", "relationship", uid(42)),
    }


def test_duplicate_ids_use_occurrence_location_and_survive_deduplication() -> None:
    duplicate = uid(11)
    first = entity(
        1, "Customer", [Attribute(id=duplicate, name="id", key_status=KeyStatus.PRIMARY)]
    )
    second = entity(2, "Order", [Attribute(id=duplicate, name="id", key_status=KeyStatus.PRIMARY)])
    report = validate_schema(document(entities=[first, second]))
    issues = [issue for issue in report.issues if issue.code == "SCH008"]
    assert len(issues) == 2
    assert {(issue.target.owner_id, issue.target.collection_index) for issue in issues} == {
        (uid(1), 0),
        (uid(2), 0),
    }
    assert issues[0].identity() != issues[1].identity()


def test_document_id_is_excluded_from_duplicate_element_ids() -> None:
    document_id = uid(1)
    schema = SchemaDocument(
        document_id=document_id,
        name="Example",
        entities=[Entity(id=document_id, name="Customer", attributes=[])],
    )
    assert "SCH008" not in {issue.code for issue in validate_schema(schema).issues}


def test_endpoint_count_and_missing_reference_targets_are_consistent() -> None:
    relationship = Relationship(
        id=uid(30),
        name="owns",
        endpoints=[
            RelationshipEndpoint(entity_id=uid(999)),
        ],
    )
    report = validate_schema(document(entities=[], relationships=[relationship]))
    assert any(
        issue.code == "REL001" and issue.target.endpoint_index is None for issue in report.issues
    )

    relationship.endpoints.append(RelationshipEndpoint(entity_id=uid(998)))
    report = validate_schema(document(entities=[], relationships=[relationship]))
    missing = [issue for issue in report.issues if issue.code == "REL002"]
    assert {(issue.target.id, issue.target.endpoint_index) for issue in missing} == {
        (uid(30), 0),
        (uid(30), 1),
    }
    assert all(issue.target.collection is None for issue in missing)


def test_identifying_relationship_rules_and_self_relationship_warning() -> None:
    strong = entity(1, "Owner", [attribute(11, "id", key_status=KeyStatus.PRIMARY)])
    weak = entity(
        2,
        "Detail",
        [attribute(21, "id", key_status=KeyStatus.PARTIAL)],
        kind=EntityKind.WEAK,
    )
    identifying = Relationship(
        id=uid(30),
        name="owns",
        identifying=True,
        endpoints=[
            RelationshipEndpoint(entity_id=uid(1), cardinality=Cardinality.ONE),
            RelationshipEndpoint(
                entity_id=uid(2),
                cardinality=Cardinality.MANY,
                participation=Participation.MANDATORY,
            ),
        ],
    )
    assert validate_schema(document(entities=[strong, weak], relationships=[identifying])).is_valid

    self_relationship = Relationship(
        id=uid(31),
        name="reports",
        endpoints=[
            RelationshipEndpoint(entity_id=uid(1)),
            RelationshipEndpoint(entity_id=uid(1)),
        ],
    )
    assert "REL005" in {
        issue.code
        for issue in validate_schema(
            document(entities=[strong], relationships=[self_relationship])
        ).issues
    }


def test_attribute_key_and_composite_rules_have_non_overlapping_codes() -> None:
    composite = attribute(11, "address", kind=AttributeKind.COMPOSITE, key_status=KeyStatus.PRIMARY)
    multivalued = attribute(
        12, "tags", kind=AttributeKind.MULTIVALUED, key_status=KeyStatus.PRIMARY
    )
    report = validate_schema(
        document(
            entities=[
                entity(
                    1,
                    "Customer",
                    [composite, multivalued, attribute(13, "id", key_status=KeyStatus.PRIMARY)],
                )
            ]
        )
    )
    codes = {issue.code for issue in report.issues}
    assert "ATTR006" in codes
    assert "ATTR005" not in codes


def test_attribute_parent_ownership_composite_and_cycle_rules() -> None:
    composite = attribute(11, "address", kind=AttributeKind.COMPOSITE)
    empty_composite = attribute(10, "empty-address", kind=AttributeKind.COMPOSITE)
    child = attribute(12, "street", parent_id=uid(11))
    invalid_parent = attribute(13, "city", parent_id=uid(99))
    external_parent = attribute(14, "state", parent_id=uid(21))
    non_composite_parent = attribute(15, "zip", parent_id=uid(18))
    simple_parent = attribute(18, "simple-parent")
    cycle_one = attribute(16, "cycle-one", parent_id=uid(17))
    cycle_two = attribute(17, "cycle-two", parent_id=uid(16))
    other_owner_parent = attribute(21, "other-parent", kind=AttributeKind.COMPOSITE)
    report = validate_schema(
        document(
            entities=[
                entity(
                    1,
                    "Customer",
                    [
                        empty_composite,
                        composite,
                        child,
                        invalid_parent,
                        external_parent,
                        non_composite_parent,
                        simple_parent,
                        cycle_one,
                        cycle_two,
                    ],
                ),
                entity(2, "Other", [other_owner_parent]),
            ]
        )
    )
    codes_by_id: dict[UUID, set[str]] = {}
    for issue in report.issues:
        if issue.target.id in {uid(10), uid(13), uid(14), uid(15), uid(16), uid(17)}:
            codes_by_id.setdefault(issue.target.id, set()).add(issue.code)
    assert "ATTR001" in codes_by_id[uid(10)]
    assert "SCH005" in codes_by_id[uid(13)]
    assert "ATTR002" in codes_by_id[uid(14)]
    assert "ATTR002" in codes_by_id[uid(15)]
    assert "ATTR003" in codes_by_id[uid(16)]
    assert "ATTR003" in codes_by_id[uid(17)]

    non_composite_child_report = validate_schema(
        document(
            entities=[
                entity(
                    3,
                    "Customer",
                    [attribute(22, "simple"), attribute(23, "child", parent_id=uid(22))],
                )
            ]
        )
    )
    assert any(issue.code == "ATTR004" for issue in non_composite_child_report.issues)

    keyed_parent_report = validate_schema(
        document(
            entities=[
                entity(
                    4,
                    "Customer",
                    [
                        attribute(40, "group", key_status=KeyStatus.PRIMARY),
                        attribute(43, "member", parent_id=uid(40)),
                    ],
                )
            ]
        )
    )
    assert any(issue.code == "ATTR005" for issue in keyed_parent_report.issues)


def test_relationship_attribute_keys_and_entity_key_kinds_are_reported() -> None:
    strong = entity(
        1,
        "Owner",
        [attribute(11, "partial", key_status=KeyStatus.PARTIAL)],
    )
    weak = entity(
        2,
        "Detail",
        [
            attribute(21, "primary", key_status=KeyStatus.PRIMARY),
            attribute(22, "partial", key_status=KeyStatus.PARTIAL),
        ],
        kind=EntityKind.WEAK,
    )
    relationship = Relationship(
        id=uid(30),
        name="owns",
        endpoints=[
            RelationshipEndpoint(entity_id=uid(1)),
            RelationshipEndpoint(entity_id=uid(2)),
        ],
        attributes=[attribute(31, "relationship-key", key_status=KeyStatus.PRIMARY)],
    )
    report = validate_schema(document(entities=[strong, weak], relationships=[relationship]))
    codes = {(issue.code, issue.target.id) for issue in report.issues}
    assert ("ENT005", uid(11)) in codes
    assert ("ENT006", uid(21)) in codes
    assert ("ATTR007", uid(31)) in codes


def test_weak_entity_identifying_relationship_rules_cover_missing_owner_and_endpoint_shape() -> (
    None
):
    weak_one = entity(
        1,
        "Detail",
        [attribute(11, "id", key_status=KeyStatus.PARTIAL)],
        kind=EntityKind.WEAK,
    )
    weak_two = entity(
        2,
        "OtherDetail",
        [attribute(21, "id", key_status=KeyStatus.PARTIAL)],
        kind=EntityKind.WEAK,
    )
    no_owner = entity(3, "Orphan", [], kind=EntityKind.WEAK)
    identifying = Relationship(
        id=uid(40),
        name="invalid-identifying",
        identifying=True,
        endpoints=[
            RelationshipEndpoint(entity_id=uid(1), cardinality=Cardinality.ONE),
            RelationshipEndpoint(
                entity_id=uid(2),
                cardinality=Cardinality.ONE,
                participation=Participation.OPTIONAL,
            ),
        ],
    )
    report = validate_schema(
        document(entities=[weak_one, weak_two, no_owner], relationships=[identifying])
    )
    codes = {issue.code for issue in report.issues}
    assert {"ENT003", "ENT004", "REL003", "REL004", "REL006"} <= codes


def test_invalid_identifying_endpoint_cardinality_targets_weak_endpoint() -> None:
    strong = entity(1, "Owner", [attribute(11, "id", key_status=KeyStatus.PRIMARY)])
    weak = entity(
        2,
        "Detail",
        [attribute(21, "id", key_status=KeyStatus.PARTIAL)],
        kind=EntityKind.WEAK,
    )
    relationship = Relationship(
        id=uid(30),
        name="owns",
        identifying=True,
        endpoints=[
            RelationshipEndpoint(entity_id=uid(1)),
            RelationshipEndpoint(
                entity_id=uid(2),
                cardinality=Cardinality.ONE,
                participation=Participation.OPTIONAL,
            ),
        ],
    )
    report = validate_schema(document(entities=[strong, weak], relationships=[relationship]))
    endpoint_issues = [issue for issue in report.issues if issue.code == "REL004"]
    assert len(endpoint_issues) == 1
    assert endpoint_issues[0].target.endpoint_index == 1


def test_sql_warnings_are_present_in_validation_reports() -> None:
    derived = attribute(11, "computed", kind=AttributeKind.DERIVED)
    schema = document(
        entities=[
            entity(
                1,
                "Customer",
                [attribute(12, "id", key_status=KeyStatus.PRIMARY), derived],
            )
        ]
    )
    report = validate_schema(schema)
    assert any(issue.code == "SQL003" for issue in report.issues)
    assert report.is_valid
    assert not any(
        issue.code.startswith("SQL")
        for issue in validate_schema(schema, include_sql_warnings=False).issues
    )
