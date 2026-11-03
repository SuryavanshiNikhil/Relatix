import sqlite3
from collections.abc import Callable

Migration = Callable[[sqlite3.Connection], None]


def _migration_001_initial_schema(connection: sqlite3.Connection) -> None:
    connection.execute(
        """
        CREATE TABLE projects (
          id              TEXT PRIMARY KEY NOT NULL,
          name            TEXT NOT NULL,
          description     TEXT NOT NULL DEFAULT '',
          schema_json     TEXT NOT NULL,
          layout_json     TEXT NOT NULL,
          schema_version  INTEGER NOT NULL,
          layout_version  INTEGER NOT NULL,
          revision        INTEGER NOT NULL DEFAULT 0,
          created_at      TEXT NOT NULL,
          updated_at      TEXT NOT NULL
        )
        """
    )
    connection.execute(
        "CREATE INDEX idx_projects_updated_at ON projects(updated_at DESC)"
    )
    connection.execute(
        """
        CREATE TABLE app_meta (
          key   TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        )
        """
    )


MIGRATIONS: tuple[Migration, ...] = (_migration_001_initial_schema,)
