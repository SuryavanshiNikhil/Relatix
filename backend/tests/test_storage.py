import sqlite3
from pathlib import Path

import pytest

from relatix_backend.storage.database import (
    DatabaseError,
    initialize_database,
    open_database,
)
from relatix_backend.storage.migrations import MIGRATIONS


def _table_names(connection: sqlite3.Connection) -> set[str]:
    rows = connection.execute(
        "SELECT name FROM sqlite_master WHERE type = 'table'"
    ).fetchall()
    return {row["name"] for row in rows}


def _index_names(connection: sqlite3.Connection) -> set[str]:
    rows = connection.execute(
        "SELECT name FROM sqlite_master WHERE type = 'index'"
    ).fetchall()
    return {row["name"] for row in rows}


def test_initialize_creates_database_and_sets_user_version(tmp_path: Path) -> None:
    db_path = tmp_path / "nested" / "relatix.db"

    initialize_database(db_path)

    connection = open_database(db_path)
    try:
        version = connection.execute("PRAGMA user_version").fetchone()[0]
        assert version == len(MIGRATIONS)
        assert {"projects", "app_meta"} <= _table_names(connection)
        assert "idx_projects_updated_at" in _index_names(connection)
        assert connection.execute("PRAGMA journal_mode").fetchone()[0] == "wal"
        assert connection.execute("PRAGMA foreign_keys").fetchone()[0] == 1
    finally:
        connection.close()


def test_initialize_is_idempotent(tmp_path: Path) -> None:
    db_path = tmp_path / "relatix.db"

    initialize_database(db_path)
    initialize_database(db_path)

    connection = open_database(db_path)
    try:
        assert connection.execute("PRAGMA user_version").fetchone()[0] == len(MIGRATIONS)
    finally:
        connection.close()


def test_initialize_rejects_newer_database_version(tmp_path: Path) -> None:
    db_path = tmp_path / "relatix.db"
    initialize_database(db_path)

    connection = open_database(db_path)
    try:
        connection.execute(f"PRAGMA user_version = {len(MIGRATIONS) + 1}")
        connection.commit()
    finally:
        connection.close()

    with pytest.raises(DatabaseError):
        initialize_database(db_path)
