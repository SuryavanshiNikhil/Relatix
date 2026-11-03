import os
from collections.abc import Iterator
from pathlib import Path

os.environ.setdefault("RELATIX_TOKEN", "test-token-" + "a" * 48)
os.environ.setdefault("RELATIX_PORT", "8765")

import pytest
from fastapi.testclient import TestClient

from relatix_backend.core.config import Settings
from relatix_backend.main import create_app

TEST_TOKEN = "test-token-" + "a" * 48


@pytest.fixture()
def settings(tmp_path: Path) -> Settings:
    return Settings(
        port=8765,
        token=TEST_TOKEN,
        db_path=tmp_path / "relatix.db",
        log_path=tmp_path / "backend.log",
    )


@pytest.fixture()
def client(settings: Settings) -> Iterator[TestClient]:
    app = create_app(settings)
    with TestClient(app) as test_client:
        yield test_client
