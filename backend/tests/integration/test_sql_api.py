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
