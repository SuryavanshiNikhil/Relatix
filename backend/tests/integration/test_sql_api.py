def test_sql_api_returns_sql_for_valid_schema(client) -> None:
    payload = {
        "schemaVersion": 1,
        "documentId": "00000000-0000-0000-0000-000000000900",
        "name": "Example",
        "entities": [
            {
                "id": "00000000-0000-0000-0000-000000000001",
                "name": "Owner",
                "attributes": [
                    {
                        "id": "00000000-0000-0000-0000-000000000011",
                        "name": "id",
                        "keyStatus": "primary",
                    }
                ],
            }
        ],
        "relationships": [],
    }
    response = client.post(
        "/api/v1/sql/generate",
        headers={"X-Relatix-Token": "test-token-" + "a" * 48},
        json=payload,
    )
    assert response.status_code == 200
    assert "CREATE TABLE" in response.json()["sql"]


def test_sql_api_rejects_semantic_errors(client) -> None:
    response = client.post(
        "/api/v1/sql/generate",
        headers={"X-Relatix-Token": "test-token-" + "a" * 48},
        json={
            "schemaVersion": 1,
            "documentId": "00000000-0000-0000-0000-000000000900",
            "name": "Example",
            "entities": [],
            "relationships": [],
        },
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_FAILED"


def test_sql_api_accepts_null_description_and_explicit_fk(client) -> None:
    payload = {
        "schemaVersion": 1,
        "documentId": "00000000-0000-0000-0000-000000000900",
        "name": "Example",
        "description": None,
        "entities": [
            {
                "id": "00000000-0000-0000-0000-000000000001",
                "name": "College",
                "kind": "strong",
                "attributes": [
                    {
                        "id": "00000000-0000-0000-0000-000000000011",
                        "name": "college_id",
                        "kind": "simple",
                        "dataType": "TEXT",
                        "keyStatus": "primary",
                        "parentId": None,
                        "derivationDescription": None,
                        "foreignKeyEntityId": None,
                        "foreignKeyAttributeId": None,
                    }
                ],
            },
            {
                "id": "00000000-0000-0000-0000-000000000002",
                "name": "Faculty",
                "kind": "strong",
                "attributes": [
                    {
                        "id": "00000000-0000-0000-0000-000000000021",
                        "name": "faculty_id",
                        "kind": "simple",
                        "dataType": "TEXT",
                        "keyStatus": "primary",
                        "parentId": None,
                        "derivationDescription": None,
                        "foreignKeyEntityId": None,
                        "foreignKeyAttributeId": None,
                    },
                    {
                        "id": "00000000-0000-0000-0000-000000000022",
                        "name": "college_id",
                        "kind": "simple",
                        "dataType": "TEXT",
                        "keyStatus": "foreign",
                        "parentId": None,
                        "derivationDescription": None,
                        "foreignKeyEntityId": "00000000-0000-0000-0000-000000000001",
                        "foreignKeyAttributeId": "00000000-0000-0000-0000-000000000011",
                    },
                ],
            },
            {
                "id": "00000000-0000-0000-0000-000000000003",
                "name": "Department",
                "kind": "strong",
                "attributes": [
                    {
                        "id": "00000000-0000-0000-0000-000000000031",
                        "name": "department_id",
                        "kind": "simple",
                        "dataType": "TEXT",
                        "keyStatus": "primary",
                        "parentId": None,
                        "derivationDescription": None,
                        "foreignKeyEntityId": None,
                        "foreignKeyAttributeId": None,
                    }
                ],
            },
        ],
        "relationships": [
            {
                "id": "00000000-0000-0000-0000-000000000101",
                "name": "belongs",
                "identifying": False,
                "endpoints": [
                    {
                        "entityId": "00000000-0000-0000-0000-000000000001",
                        "cardinality": "1",
                        "participation": "optional",
                        "roleLabel": None,
                    },
                    {
                        "entityId": "00000000-0000-0000-0000-000000000002",
                        "cardinality": "M",
                        "participation": "mandatory",
                        "roleLabel": None,
                    },
                ],
                "attributes": [],
            },
            {
                "id": "00000000-0000-0000-0000-000000000102",
                "name": "has",
                "identifying": False,
                "endpoints": [
                    {
                        "entityId": "00000000-0000-0000-0000-000000000003",
                        "cardinality": "1",
                        "participation": "optional",
                        "roleLabel": None,
                    },
                    {
                        "entityId": "00000000-0000-0000-0000-000000000002",
                        "cardinality": "M",
                        "participation": "optional",
                        "roleLabel": None,
                    },
                ],
                "attributes": [],
            },
        ],
    }

    response = client.post(
        "/api/v1/sql/generate",
        headers={"X-Relatix-Token": "test-token-" + "a" * 48},
        json=payload,
    )

    assert response.status_code == 200
    body = response.json()
    assert "CREATE TABLE" in body["sql"]
    assert 'FOREIGN KEY ("college_id") REFERENCES "College" ("college_id")' in body["sql"]
    assert body["sql"].count('REFERENCES "College" ("college_id")') == 1


def test_sql_api_accepts_phase4_semantic_types_and_config(client) -> None:
    """Regression: Phase 4 D-18 payload must not be rejected as INVALID_PAYLOAD."""
    payload = {
        "schemaVersion": 1,
        "documentId": "00000000-0000-0000-0000-000000000001",
        "name": "Phase4 Types",
        "description": None,
        "entities": [
            {
                "id": "00000000-0000-0000-0000-000000000010",
                "name": "Product",
                "kind": "strong",
                "attributes": [
                    {
                        "id": "00000000-0000-0000-0000-000000000011",
                        "name": "id",
                        "kind": "simple",
                        "dataType": "VARCHAR",
                        "length": 36,
                        "precision": None,
                        "scale": None,
                        "keyStatus": "primary",
                        "parentId": None,
                        "derivationDescription": None,
                        "foreignKeyEntityId": None,
                        "foreignKeyAttributeId": None,
                    },
                    {
                        "id": "00000000-0000-0000-0000-000000000012",
                        "name": "price",
                        "kind": "simple",
                        "dataType": "DECIMAL",
                        "length": None,
                        "precision": 10,
                        "scale": 2,
                        "keyStatus": "none",
                        "parentId": None,
                        "derivationDescription": None,
                        "foreignKeyEntityId": None,
                        "foreignKeyAttributeId": None,
                    },
                    {
                        "id": "00000000-0000-0000-0000-000000000013",
                        "name": "email",
                        "kind": "simple",
                        "dataType": "EMAIL",
                        "length": None,
                        "precision": None,
                        "scale": None,
                        "keyStatus": "none",
                        "parentId": None,
                        "derivationDescription": None,
                        "foreignKeyEntityId": None,
                        "foreignKeyAttributeId": None,
                    },
                ],
            }
        ],
        "relationships": [],
    }

    response = client.post(
        "/api/v1/sql/generate",
        headers={"X-Relatix-Token": "test-token-" + "a" * 48},
        json=payload,
    )

    assert response.status_code == 200
    body = response.json()
    assert '"id" TEXT' in body["sql"]
    assert '"price" NUMERIC' in body["sql"]
    assert '"email" TEXT' in body["sql"]


def test_sql_api_invalid_payload_has_meaningful_errors(client) -> None:
    response = client.post(
        "/api/v1/sql/generate",
        headers={"X-Relatix-Token": "test-token-" + "a" * 48},
        json={"schemaVersion": 1, "name": "Broken"},
    )

    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "INVALID_PAYLOAD"
    assert body["error"]["message"] == "Request payload is invalid."
    assert isinstance(body["error"].get("details", {}).get("errors"), list)
    assert body["error"]["details"]["errors"]
