from fastapi.testclient import TestClient

TEST_TOKEN = "test-token-" + "a" * 48
AUTH_HEADERS = {"X-Relatix-Token": TEST_TOKEN}


def test_health_requires_token(client: TestClient) -> None:
    response = client.get("/api/v1/health")

    assert response.status_code == 401
    assert response.json() == {
        "error": {
            "code": "UNAUTHORIZED",
            "message": "A valid Relatix token is required.",
        }
    }


def test_health_rejects_wrong_token(client: TestClient) -> None:
    response = client.get(
        "/api/v1/health",
        headers={"X-Relatix-Token": "wrong-token-" + "b" * 48},
    )

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHORIZED"


def test_health_returns_readiness_without_echoing_token(client: TestClient) -> None:
    response = client.get("/api/v1/health", headers=AUTH_HEADERS)

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["appName"] == "Relatix"
    assert payload["schemaVersion"] == 1
    assert payload["layoutVersion"] == 1
    assert payload["pythonVersion"]
    assert TEST_TOKEN not in response.text
    assert "token" not in response.text.lower()
