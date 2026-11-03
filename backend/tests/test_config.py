from pathlib import Path

import pytest

from relatix_backend.core.config import Settings
from relatix_backend.core.exceptions import ConfigurationError


def test_settings_reads_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("RELATIX_TOKEN", "environment-token-" + "c" * 40)
    monkeypatch.setenv("RELATIX_PORT", "8123")
    monkeypatch.setenv("RELATIX_DB_PATH", "data/test.db")
    monkeypatch.setenv("RELATIX_LOG_PATH", "logs/test.log")

    settings = Settings.from_env()

    assert settings.host == "127.0.0.1"
    assert settings.port == 8123
    assert settings.db_path == Path("data/test.db")
    assert settings.log_path == Path("logs/test.log")


def test_settings_rejects_missing_token(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("RELATIX_TOKEN", raising=False)
    monkeypatch.setenv("RELATIX_PORT", "8123")

    with pytest.raises(ConfigurationError, match="RELATIX_TOKEN"):
        Settings.from_env()


def test_settings_rejects_non_loopback_host() -> None:
    with pytest.raises(ConfigurationError, match="127.0.0.1"):
        Settings(
            host="0.0.0.0",
            port=8123,
            token="loopback-token-" + "d" * 40,
            db_path=Path("data/test.db"),
            log_path=Path("logs/test.log"),
        )


def test_settings_rejects_invalid_port() -> None:
    with pytest.raises(ConfigurationError, match="65535"):
        Settings(
            port=70000,
            token="port-token-" + "e" * 40,
            db_path=Path("data/test.db"),
            log_path=Path("logs/test.log"),
        )
