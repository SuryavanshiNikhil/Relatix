import sqlite3
from pathlib import Path

from relatix_backend.storage.migrations import MIGRATIONS


class DatabaseError(RuntimeError):
    pass


def open_database(db_path: Path) -> sqlite3.Connection:
    path = Path(db_path).expanduser()
    path.parent.mkdir(parents=True, exist_ok=True)

    connection = sqlite3.connect(path, timeout=5.0)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA journal_mode = WAL")
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA busy_timeout = 5000")
    return connection


def initialize_database(db_path: Path) -> None:
    connection = open_database(db_path)
    target_version = len(MIGRATIONS)

    try:
        current_version = connection.execute("PRAGMA user_version").fetchone()[0]
        if current_version > target_version:
            raise DatabaseError(
                "Database schema is newer than this Relatix build supports."
            )

        for version in range(current_version + 1, target_version + 1):
            try:
                connection.execute("BEGIN IMMEDIATE")
                MIGRATIONS[version - 1](connection)
                connection.execute(f"PRAGMA user_version = {version}")
                connection.commit()
            except Exception:
                connection.rollback()
                raise
    finally:
        connection.close()
