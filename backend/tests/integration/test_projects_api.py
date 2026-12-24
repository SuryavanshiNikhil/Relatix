from uuid import uuid4

from relatix_backend.domain.layout import (
    CardinalityLabelLayout,
    ConnectorRoute,
    ElementLayout,
    ElementReference,
    LayoutAnchor,
    LayoutBounds,
    LayoutDocument,
    LayoutGroup,
    LayoutPoint,
    LayoutViewport,
    RelationshipEndpointReference,
    RelationshipLayout,
)
from relatix_backend.domain.models import (
    Attribute,
    Cardinality,
    Entity,
    KeyStatus,
    Participation,
    Relationship,
    RelationshipEndpoint,
    SchemaDocument,
)

TEST_TOKEN = "test-token-" + "a" * 48
HEADERS = {"X-Relatix-Token": TEST_TOKEN}


def valid_project_payload() -> dict[str, object]:
    document_id = uuid4()
    entity_id = uuid4()
    schema = SchemaDocument(
        document_id=document_id,
        name="University",
        entities=[
            Entity(
                id=entity_id,
                name="Student",
                attributes=[
                    Attribute(
                        id=uuid4(),
                        name="student_id",
                        key_status=KeyStatus.PRIMARY,
                    )
                ],
            )
        ],
    )
    layout = LayoutDocument(
        layout_version=1,
        schema_document_id=document_id,
        entities=[{"elementId": str(entity_id)}],
        relationships=[],
        attributes=[],
        connectors=[],
        cardinality_labels=[],
        viewport=LayoutViewport(zoom=1.0, pan_x=0.0, pan_y=0.0),
    )
    return {
        "name": "First project",
        "description": "Saved project",
        "schema": schema.model_dump(mode="json", by_alias=True),
        "layout": layout.model_dump(mode="json", by_alias=True, exclude_none=True),
    }


def test_project_crud_conflict_reopen_and_delete(client) -> None:
    payload = valid_project_payload()
    created_response = client.post("/api/v1/projects", json=payload, headers=HEADERS)
    assert created_response.status_code == 201
    created = created_response.json()
    assert created["revision"] == 0

    list_response = client.get("/api/v1/projects", headers=HEADERS)
    assert list_response.status_code == 200
    assert list_response.json()[0]["id"] == created["id"]

    get_response = client.get(f"/api/v1/projects/{created['id']}", headers=HEADERS)
    assert get_response.status_code == 200
    assert get_response.json()["schema"]["entities"][0]["attributes"][0]["name"] == "student_id"

    update_payload = {
        **payload,
        "name": "Renamed project",
        "expectedRevision": 0,
    }
    update_response = client.put(
        f"/api/v1/projects/{created['id']}",
        json=update_payload,
        headers=HEADERS,
    )
    assert update_response.status_code == 200
    assert update_response.json()["revision"] == 1

    conflict_response = client.put(
        f"/api/v1/projects/{created['id']}",
        json=update_payload,
        headers=HEADERS,
    )
    assert conflict_response.status_code == 409
    assert conflict_response.json()["error"]["code"] == "CONFLICT"

    delete_response = client.request(
        "DELETE",
        f"/api/v1/projects/{created['id']}",
        json={"expectedRevision": 1},
        headers=HEADERS,
    )
    assert delete_response.status_code == 200
    assert delete_response.json() == {"deleted": True, "id": created["id"]}
    assert client.get(f"/api/v1/projects/{created['id']}", headers=HEADERS).status_code == 404


def test_delete_rejects_stale_revision_and_missing_project(client) -> None:
    payload = valid_project_payload()
    created_response = client.post("/api/v1/projects", json=payload, headers=HEADERS)
    assert created_response.status_code == 201
    created = created_response.json()

    stale_response = client.request(
        "DELETE",
        f"/api/v1/projects/{created['id']}",
        json={"expectedRevision": 9},
        headers=HEADERS,
    )
    assert stale_response.status_code == 409
    assert stale_response.json()["error"]["code"] == "CONFLICT"

    still_there = client.get(f"/api/v1/projects/{created['id']}", headers=HEADERS)
    assert still_there.status_code == 200
    assert still_there.json()["revision"] == 0

    missing_id = uuid4()
    missing_response = client.request(
        "DELETE",
        f"/api/v1/projects/{missing_id}",
        json={"expectedRevision": 0},
        headers=HEADERS,
    )
    assert missing_response.status_code == 404
    assert missing_response.json()["error"]["code"] == "NOT_FOUND"

    deleted_response = client.request(
        "DELETE",
        f"/api/v1/projects/{created['id']}",
        json={"expectedRevision": 0},
        headers=HEADERS,
    )
    assert deleted_response.status_code == 200
    assert client.get(f"/api/v1/projects/{created['id']}", headers=HEADERS).status_code == 404


def rich_import_payload(name: str) -> dict[str, object]:
    document_id = uuid4()
    customer_id = uuid4()
    order_id = uuid4()
    customer_pk = uuid4()
    order_pk = uuid4()
    places_id = uuid4()
    group_id = uuid4()
    schema = SchemaDocument(
        document_id=document_id,
        name="Rich import",
        description="Complete exported schema",
        entities=[
            Entity(
                id=customer_id,
                name="Customer",
                attributes=[
                    Attribute(id=customer_pk, name="customer_id", key_status=KeyStatus.PRIMARY)
                ],
            ),
            Entity(
                id=order_id,
                name="Order",
                attributes=[
                    Attribute(id=order_pk, name="order_id", key_status=KeyStatus.PRIMARY)
                ],
            ),
        ],
        relationships=[
            Relationship(
                id=places_id,
                name="Places",
                endpoints=[
                    RelationshipEndpoint(
                        entity_id=customer_id,
                        cardinality=Cardinality.ONE,
                        participation=Participation.MANDATORY,
                    ),
                    RelationshipEndpoint(
                        entity_id=order_id,
                        cardinality=Cardinality.MANY,
                        participation=Participation.OPTIONAL,
                    ),
                ],
            )
        ],
    )
    layout = LayoutDocument(
        layout_version=1,
        schema_document_id=document_id,
        entities=[
            ElementLayout(
                element_id=customer_id,
                bounds=LayoutBounds(x=40.0, y=80.0, width=180.0, height=90.0),
                z_index=1,
            ),
            ElementLayout(
                element_id=order_id,
                bounds=LayoutBounds(x=520.0, y=80.0, width=180.0, height=90.0),
                z_index=2,
            ),
        ],
        relationships=[
            RelationshipLayout(
                element_id=places_id,
                bounds=LayoutBounds(x=300.0, y=90.0, width=140.0, height=70.0),
                z_index=2,
            )
        ],
        attributes=[
            ElementLayout(
                element_id=customer_pk,
                bounds=LayoutBounds(x=60.0, y=220.0, width=140.0, height=56.0),
                z_index=3,
            ),
            ElementLayout(
                element_id=order_pk,
                bounds=LayoutBounds(x=540.0, y=220.0, width=140.0, height=56.0),
                z_index=3,
            ),
        ],
        connectors=[
            ConnectorRoute(
                source=ElementReference(ref_kind="element", element_id=customer_id),
                target=RelationshipEndpointReference(
                    ref_kind="relationshipEndpoint", relationship_id=places_id, endpoint_index=0
                ),
                points=[LayoutPoint(x=220.0, y=125.0), LayoutPoint(x=300.0, y=125.0)],
                source_anchor=LayoutAnchor(side="right", offset=0.5),
                target_anchor=LayoutAnchor(side="left", offset=0.25),
            ),
            ConnectorRoute(
                source=ElementReference(ref_kind="element", element_id=order_id),
                target=RelationshipEndpointReference(
                    ref_kind="relationshipEndpoint", relationship_id=places_id, endpoint_index=1
                ),
                points=[LayoutPoint(x=520.0, y=125.0), LayoutPoint(x=440.0, y=125.0)],
                source_anchor=LayoutAnchor(side="left", offset=0.5),
                target_anchor=LayoutAnchor(side="right", offset=0.75),
            ),
            ConnectorRoute(
                source=ElementReference(ref_kind="element", element_id=customer_id),
                target=ElementReference(ref_kind="element", element_id=customer_pk),
                points=[LayoutPoint(x=130.0, y=170.0), LayoutPoint(x=130.0, y=220.0)],
                source_anchor=LayoutAnchor(side="bottom", offset=0.5),
                target_anchor=LayoutAnchor(side="top", offset=0.5),
            ),
            ConnectorRoute(
                source=ElementReference(ref_kind="element", element_id=order_id),
                target=ElementReference(ref_kind="element", element_id=order_pk),
                points=[LayoutPoint(x=610.0, y=170.0), LayoutPoint(x=610.0, y=220.0)],
                source_anchor=LayoutAnchor(side="bottom", offset=0.5),
                target_anchor=LayoutAnchor(side="top", offset=0.5),
            ),
        ],
        cardinality_labels=[
            CardinalityLabelLayout(
                relationship_id=places_id,
                endpoint_index=0,
                bounds=LayoutBounds(x=240.0, y=128.0, width=36.0, height=24.0),
                z_index=4,
            ),
            CardinalityLabelLayout(
                relationship_id=places_id,
                endpoint_index=1,
                bounds=LayoutBounds(x=464.0, y=128.0, width=36.0, height=24.0),
                z_index=4,
            ),
        ],
        groups=[LayoutGroup(group_id=group_id, member_ids=[customer_id, order_id])],
        locked_element_ids=[customer_id, places_id],
        viewport=LayoutViewport(zoom=1.25, pan_x=-32.5, pan_y=48.75),
    )
    return {
        "name": name,
        "description": "Imported canonical schema",
        "schema": schema.model_dump(mode="json", by_alias=True),
        "layout": layout.model_dump(mode="json", by_alias=True),
    }


def test_import_round_trip_preserves_schema_layout_and_existing_projects(client) -> None:
    original_payload = rich_import_payload("Rich import")
    original_response = client.post("/api/v1/projects", json=original_payload, headers=HEADERS)
    assert original_response.status_code == 201
    original = original_response.json()

    exported = {
        "exportKind": "relatix-project",
        "exportVersion": 1,
        "project": {
            "id": original["id"],
            "name": original["name"],
            "description": original["description"],
            "revision": original["revision"],
            "createdAt": original["createdAt"],
            "updatedAt": original["updatedAt"],
        },
        "schema": original["schema"],
        "layout": original["layout"],
    }

    imported_payload = {
        "name": "Rich import (imported)",
        "description": exported["project"]["description"],
        "schema": exported["schema"],
        "layout": exported["layout"],
    }
    imported_response = client.post("/api/v1/projects", json=imported_payload, headers=HEADERS)
    assert imported_response.status_code == 201
    imported = imported_response.json()
    assert imported["id"] != original["id"]
    assert imported["name"] == "Rich import (imported)"
    assert imported["revision"] == 0

    reopened = client.get(f"/api/v1/projects/{imported['id']}", headers=HEADERS)
    assert reopened.status_code == 200
    assert reopened.json()["schema"] == exported["schema"]
    assert reopened.json()["layout"] == exported["layout"]
    assert reopened.json()["layout"]["groups"] == exported["layout"]["groups"]
    assert reopened.json()["layout"]["lockedElementIds"] == exported["layout"]["lockedElementIds"]
    assert reopened.json()["layout"]["viewport"] == exported["layout"]["viewport"]
    assert reopened.json()["layout"]["connectors"] == exported["layout"]["connectors"]

    still_original = client.get(f"/api/v1/projects/{original['id']}", headers=HEADERS).json()
    assert still_original["name"] == "Rich import"
    assert still_original["revision"] == 0
    assert still_original["schema"] == exported["schema"]
    assert still_original["layout"] == exported["layout"]
    assert len(client.get("/api/v1/projects", headers=HEADERS).json()) == 2


def test_invalid_import_payload_is_rejected_transactionally(client) -> None:
    payload = rich_import_payload("Invalid import")
    payload["schema"]["entities"][0]["attributes"][0]["keyStatus"] = "partial"
    response = client.post("/api/v1/projects", json=payload, headers=HEADERS)
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_FAILED"
    assert client.get("/api/v1/projects", headers=HEADERS).json() == []

    valid = rich_import_payload("Invalid layout")
    valid["layout"]["connectors"][0]["target"]["endpointIndex"] = 1
    layout_response = client.post("/api/v1/projects", json=valid, headers=HEADERS)
    assert layout_response.status_code == 422
    assert layout_response.json()["error"]["code"] == "INVALID_LAYOUT"
    assert client.get("/api/v1/projects", headers=HEADERS).json() == []
