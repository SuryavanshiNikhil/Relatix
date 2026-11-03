import os
from dataclasses import dataclass
from pathlib import Path

from .exceptions import ConfigurationError

TOKEN_MIN_LENGTH = 32


@dataclass(frozen=True, slots=True)
class Settings:
    port: int
    token: str
    db_path: Path
    log_path: Path
    host: str = "127.0.0.1"

    def __post_init__(self) -> None:
        if self.host != "127.0.0.1":
            raise ConfigurationError("Relatix backend may only bind to 127.0.0.1.")
        if not 1 <= self.port <= 65535:
            raise ConfigurationError("RELATIX_PORT must be between 1 and 65535.")
        if len(self.token) < TOKEN_MIN_LENGTH:
            raise ConfigurationError(
                f"RELATIX_TOKEN must contain at least {TOKEN_MIN_LENGTH} characters."
            )

    @classmethod
    def from_env(cls) -> "Settings":
        token = os.environ.get("RELATIX_TOKEN", "").strip()
        if len(token) < TOKEN_MIN_LENGTH:
            raise ConfigurationError(
                "RELATIX_TOKEN is required and must contain at least "
                f"{TOKEN_MIN_LENGTH} characters."
            )

        raw_port = os.environ.get("RELATIX_PORT", "").strip()
        if not raw_port:
            raise ConfigurationError("RELATIX_PORT is required.")
        try:
            port = int(raw_port)
        except ValueError as exc:
            raise ConfigurationError("RELATIX_PORT must be an integer.") from exc

        db_path = Path(os.environ.get("RELATIX_DB_PATH", "dev-data/relatix.db")).expanduser()
        log_path = Path(os.environ.get("RELATIX_LOG_PATH", "dev-data/backend.log")).expanduser()

        return cls(port=port, token=token, db_path=db_path, log_path=log_path)
