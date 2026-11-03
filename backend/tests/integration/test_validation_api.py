from uuid import UUID


def test_semantically_invalid_schema_returns_report(client) -> None:
    response = client.post(
        "/api/v1/validate",
        headers={"X-Relatix-Token": "test-token-" + "a" * 48},
        json={
            "schemaVersion": 1,
            "documentId": "00000000-0000-0000-0000-000000000001",
            "name": "Example",
            "entities": [],
            "relationships": [],
        },
    )
    assert response.status_code == 200
    assert response.json()["isValid"] is False
    assert any(issue["code"] == "SCH001" for issue in response.json()["issues"])


def test_structurally_invalid_schema_returns_422(client) -> None:
    response = client.post(
        "/api/v1/validate",
        headers={"X-Relatix-Token": "test-token-" + "a" * 48},
        json={
            "schemaVersion": 1,
            "documentId": str(UUID(int=1)),
            "name": "Example",
            "unknown": True,
        },
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "INVALID_PAYLOAD"
