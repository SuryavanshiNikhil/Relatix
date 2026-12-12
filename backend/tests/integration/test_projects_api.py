from uuid import uuid4

from relatix_backend.domain.layout import LayoutDocument, LayoutViewport
from relatix_backend.domain.models import Attribute, Entity, KeyStatus, SchemaDocument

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
