import json
from copy import deepcopy
from uuid import UUID

import pytest
from pydantic import ValidationError

from relatix_backend.domain.enums import AttributeKind, KeyStatus
from relatix_backend.domain.layout import (
    LayoutDocument,
    LayoutValidationError,
    validate_layout_against_schema,
)
from relatix_backend.domain.models import (
    Attribute,
    Entity,
    Relationship,
    RelationshipEndpoint,
    SchemaDocument,
)
from relatix_backend.domain.serialization import layout_to_json

DOCUMENT_ID = UUID("00000000-0000-0000-0000-000000000001")
CUSTOMER_ID = UUID("00000000-0000-0000-0000-000000000010")
ORDER_ID = UUID("00000000-0000-0000-0000-000000000020")
RELATIONSHIP_ID = UUID("00000000-0000-0000-0000-000000000030")
CUSTOMER_KEY_ID = UUID("00000000-0000-0000-0000-000000000011")
ADDRESS_ID = UUID("00000000-0000-0000-0000-000000000012")
STREET_ID = UUID("00000000-0000-0000-0000-000000000013")
ORDER_KEY_ID = UUID("00000000-0000-0000-0000-000000000021")
RELATIONSHIP_ATTRIBUTE_ID = UUID("00000000-0000-0000-0000-000000000031")


def schema() -> SchemaDocument:
    return SchemaDocument(
        document_id=DOCUMENT_ID,
        name="Customer Orders",
        entities=[
            Entity(
                id=CUSTOMER_ID,
                name="Customer",
                attributes=[
                    Attribute(id=CUSTOMER_KEY_ID, name="customerId", key_status=KeyStatus.PRIMARY),
                    Attribute(
                        id=ADDRESS_ID,
                        name="address",
                        kind=AttributeKind.COMPOSITE,
                    ),
                    Attribute(
                        id=STREET_ID,
                        name="street",
                        parent_id=ADDRESS_ID,
                    ),
                ],
            ),
            Entity(
                id=ORDER_ID,
                name="Order",
                kind="weak",
                attributes=[
                    Attribute(id=ORDER_KEY_ID, name="orderNumber", key_status=KeyStatus.PARTIAL)
                ],
            ),
        ],
        relationships=[
            Relationship(
                id=RELATIONSHIP_ID,
                name="Places",
                identifying=True,
                endpoints=[
                    RelationshipEndpoint(entity_id=CUSTOMER_ID),
                    RelationshipEndpoint(
                        entity_id=ORDER_ID,
                        cardinality="M",
                        participation="mandatory",
                    ),
                ],
                attributes=[Attribute(id=RELATIONSHIP_ATTRIBUTE_ID, name="placedAt")],
            )
        ],
    )


def layout_payload() -> dict:
    return {
        "layoutVersion": 1,
        "schemaDocumentId": str(DOCUMENT_ID),
        "entities": [
            {
                "elementId": str(CUSTOMER_ID),
                "bounds": {"x": 1.23456, "y": -2, "width": 100, "height": 80},
            },
            {
                "elementId": str(ORDER_ID),
                "bounds": {"x": 500, "y": 0, "width": 100, "height": 80},
            },
        ],
        "relationships": [
            {
                "elementId": str(RELATIONSHIP_ID),
                "bounds": {"x": 300, "y": 0, "width": 100, "height": 60},
            }
        ],
        "attributes": [
            {
                "elementId": str(CUSTOMER_KEY_ID),
                "bounds": {"x": 0, "y": 0, "width": 80, "height": 30},
            },
            {
                "elementId": str(ADDRESS_ID),
                "bounds": {"x": 0, "y": 100, "width": 80, "height": 30},
            },
            {
                "elementId": str(STREET_ID),
                "bounds": {"x": 0, "y": 150, "width": 80, "height": 30},
            },
            {
                "elementId": str(ORDER_KEY_ID),
                "bounds": {"x": 600, "y": 0, "width": 80, "height": 30},
            },
            {
                "elementId": str(RELATIONSHIP_ATTRIBUTE_ID),
                "bounds": {"x": 300, "y": -60, "width": 80, "height": 30},
            },
        ],
        "connectors": [
            {
                "source": {"refKind": "element", "elementId": str(CUSTOMER_ID)},
                "target": {"refKind": "element", "elementId": str(CUSTOMER_KEY_ID)},
                "points": [{"x": 0, "y": 0}, {"x": 1, "y": 1}],
                "sourceAnchor": {"side": "right", "offset": 0.5},
            },
            {
                "source": {"refKind": "element", "elementId": str(CUSTOMER_ID)},
                "target": {"refKind": "element", "elementId": str(ADDRESS_ID)},
                "points": [{"x": 0, "y": 0}, {"x": 1, "y": 1}],
            },
            {
                "source": {"refKind": "element", "elementId": str(ADDRESS_ID)},
                "target": {"refKind": "element", "elementId": str(STREET_ID)},
                "points": [{"x": 0, "y": 0}, {"x": 1, "y": 1}],
            },
            {
                "source": {"refKind": "element", "elementId": str(ORDER_ID)},
                "target": {"refKind": "element", "elementId": str(ORDER_KEY_ID)},
                "points": [{"x": 0, "y": 0}, {"x": 1, "y": 1}],
            },
            {
                "source": {"refKind": "element", "elementId": str(RELATIONSHIP_ID)},
                "target": {"refKind": "element", "elementId": str(RELATIONSHIP_ATTRIBUTE_ID)},
                "points": [{"x": 0, "y": 0}, {"x": 1, "y": 1}],
            },
            {
                "source": {"refKind": "element", "elementId": str(CUSTOMER_ID)},
                "target": {
                    "refKind": "relationshipEndpoint",
                    "relationshipId": str(RELATIONSHIP_ID),
                    "endpointIndex": 0,
                },
                "points": [{"x": 0, "y": 0}, {"x": 1, "y": 1}],
            },
            {
                "source": {"refKind": "element", "elementId": str(ORDER_ID)},
                "target": {
                    "refKind": "relationshipEndpoint",
                    "relationshipId": str(RELATIONSHIP_ID),
                    "endpointIndex": 1,
                },
                "points": [{"x": 0, "y": 0}, {"x": 1, "y": 1}],
            },
        ],
        "cardinalityLabels": [],
        "viewport": {"zoom": 1, "panX": 0, "panY": 0},
    }


def layout() -> LayoutDocument:
    return LayoutDocument.model_validate(layout_payload())


def test_valid_json_layout_parses_and_normalizes_numbers() -> None:
    parsed = LayoutDocument.model_validate_json(json.dumps(layout_payload()))

    assert parsed.entities[0].bounds.x == 1.235
    assert parsed.schema_document_id == DOCUMENT_ID


@pytest.mark.parametrize(
    ("path", "value"),
    [
        (("unexpected",), True),
        (("layoutVersion",), True),
        (("viewport", "zoom"), "1.5"),
        (("viewport", "zoom"), float("nan")),
        (("viewport", "zoom"), float("inf")),
        (("viewport", "zoom"), float("-inf")),
        (("entities", 0, "bounds", "width"), 0),
        (("entities", 0, "bounds", "height"), -1),
        (("entities", 0, "bounds", "width"), 100001),
        (("entities", 0, "bounds", "x"), 1000001),
        (("entities", 0, "elementId"), "not-a-uuid"),
        (("viewport", "zoom"), 0.09),
        (("viewport", "zoom"), 4.01),
        (("connectors", 0, "sourceAnchor", "offset"), 1.01),
        (("entities", 0, "zIndex"), 1000001),
    ],
)
def test_invalid_layout_values_are_rejected(path: tuple[object, ...], value: object) -> None:
    payload = deepcopy(layout_payload())
    target = payload
    for key in path[:-1]:
        target = target[key]  # type: ignore[index]
    target[path[-1]] = value  # type: ignore[index]

    with pytest.raises(ValidationError):
        LayoutDocument.model_validate(payload)


def test_unsupported_layout_version_is_rejected() -> None:
    payload = layout_payload()
    payload["layoutVersion"] = 2

    with pytest.raises(ValidationError, match="Unsupported layoutVersion"):
        LayoutDocument.model_validate(payload)


def test_layout_serialization_is_deterministic() -> None:
    document = layout()

    serialized = layout_to_json(document)
    assert serialized == layout_to_json(LayoutDocument.model_validate_json(serialized))


def test_cross_schema_validation_accepts_valid_layout() -> None:
    validate_layout_against_schema(schema(), layout())


def test_entity_and_attribute_bounds_may_be_absent_and_serialize_as_absent() -> None:
    payload = layout_payload()
    del payload["entities"][0]["bounds"]
    del payload["attributes"][0]["bounds"]

    document = LayoutDocument.model_validate(payload)
    validate_layout_against_schema(schema(), document)
    serialized = json.loads(layout_to_json(document))

    assert "bounds" not in serialized["entities"][0]
    assert "bounds" not in serialized["attributes"][0]


def test_relationship_bounds_are_required() -> None:
    payload = layout_payload()
    del payload["relationships"][0]["bounds"]

    with pytest.raises(ValidationError):
        LayoutDocument.model_validate(payload)


@pytest.mark.parametrize(
    "connector_index",
    [0, 1, 2, 3, 4],
)
def test_approved_element_connector_pairs_accept_reverse_direction(connector_index: int) -> None:
    payload = layout_payload()
    connector = payload["connectors"][connector_index]
    connector["source"], connector["target"] = connector["target"], connector["source"]

    validate_layout_against_schema(schema(), LayoutDocument.model_validate(payload))


@pytest.mark.parametrize("connector_index", [0, 4])
def test_wrong_owner_connector_is_rejected_in_either_direction(connector_index: int) -> None:
    payload = layout_payload()
    connector = payload["connectors"][connector_index]
    if connector_index == 0:
        connector["target"]["elementId"] = str(ORDER_KEY_ID)
    else:
        connector["target"]["elementId"] = str(CUSTOMER_KEY_ID)
    connector["source"], connector["target"] = connector["target"], connector["source"]

    with pytest.raises(LayoutValidationError, match="ownership"):
        validate_layout_against_schema(schema(), LayoutDocument.model_validate(payload))


@pytest.mark.parametrize("reverse", [False, True])
def test_non_direct_composite_connector_is_rejected_in_either_direction(reverse: bool) -> None:
    payload = layout_payload()
    connector = payload["connectors"][2]
    connector["target"]["elementId"] = str(CUSTOMER_KEY_ID)
    if reverse:
        connector["source"], connector["target"] = connector["target"], connector["source"]

    with pytest.raises(LayoutValidationError, match="Composite connector"):
        validate_layout_against_schema(schema(), LayoutDocument.model_validate(payload))


def test_reversed_relationship_endpoint_connector_is_rejected() -> None:
    payload = layout_payload()
    connector = payload["connectors"][5]
    connector["source"], connector["target"] = connector["target"], connector["source"]

    with pytest.raises(LayoutValidationError, match="must start at an entity"):
        validate_layout_against_schema(schema(), LayoutDocument.model_validate(payload))


def test_duplicate_element_route_is_rejected_regardless_of_direction() -> None:
    payload = layout_payload()
    reverse = deepcopy(payload["connectors"][0])
    reverse["source"], reverse["target"] = reverse["target"], reverse["source"]
    payload["connectors"].append(reverse)

    with pytest.raises(LayoutValidationError, match="Duplicate connector route"):
        validate_layout_against_schema(schema(), LayoutDocument.model_validate(payload))


@pytest.mark.parametrize(
    ("mutation", "message"),
    [
        (lambda payload: payload.update(schemaDocumentId=str(ORDER_ID)), "schemaDocumentId"),
        (
            lambda payload: payload["attributes"].append(
                {
                    "elementId": str(CUSTOMER_ID),
                    "bounds": {"x": 0, "y": 0, "width": 10, "height": 10},
                }
            ),
            "stale or ambiguous",
        ),
        (
            lambda payload: payload["connectors"].pop(5),
            "endpoint 0",
        ),
        (
            lambda payload: payload["connectors"].append(payload["connectors"][5]),
            "Duplicate connector route",
        ),
    ],
)
def test_cross_schema_validation_rejects_invalid_layout(mutation, message: str) -> None:
    payload = layout_payload()
    mutation(payload)

    with pytest.raises(LayoutValidationError, match=message):
        validate_layout_against_schema(schema(), LayoutDocument.model_validate(payload))


def test_composite_to_grandchild_is_rejected() -> None:
    payload = layout_payload()
    payload["connectors"][2]["target"]["elementId"] = str(CUSTOMER_KEY_ID)

    with pytest.raises(LayoutValidationError, match="Composite connector"):
        validate_layout_against_schema(schema(), LayoutDocument.model_validate(payload))


def test_missing_relationship_layout_entry_is_rejected() -> None:
    payload = layout_payload()
    payload["relationships"] = []

    with pytest.raises(LayoutValidationError, match="Relationship layout entry is required"):
        validate_layout_against_schema(schema(), LayoutDocument.model_validate(payload))


def test_self_relationship_routes_are_distinct() -> None:
    self_schema = schema()
    self_schema.relationships[0].endpoints[1].entity_id = CUSTOMER_ID
    payload = layout_payload()
    payload["connectors"][6]["source"]["elementId"] = str(CUSTOMER_ID)

    validate_layout_against_schema(
        self_schema,
        LayoutDocument.model_validate(payload),
    )
