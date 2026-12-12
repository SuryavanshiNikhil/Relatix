from __future__ import annotations

import json
import sqlite3
from datetime import UTC, datetime
from pathlib import Path
from uuid import UUID, uuid4

from ..domain.layout import LayoutDocument
from ..domain.models import SchemaDocument
from ..domain.projects import ProjectRecord, ProjectSummary
from .database import initialize_database, open_database


class ProjectRepositoryError(RuntimeError):
    pass


class ProjectNotFoundError(ProjectRepositoryError):
    pass


class ProjectConflictError(ProjectRepositoryError):
    pass


class ProjectRepository:
    def __init__(self, db_path: Path) -> None:
        self.db_path = Path(db_path).expanduser()
        initialize_database(self.db_path)

    def _connect(self) -> sqlite3.Connection:
        return open_database(self.db_path)

    @staticmethod
    def _timestamp() -> str:
        return datetime.now(UTC).isoformat(timespec="microseconds")

    @staticmethod
    def _parse_timestamp(value: str) -> datetime:
        return datetime.fromisoformat(value)

    @staticmethod
    def _schema(value: str) -> SchemaDocument:
        payload = json.loads(value)
        if not isinstance(payload, dict):
            raise ProjectRepositoryError("Stored schema JSON must be an object.")
        return SchemaDocument.model_validate(payload)

    @staticmethod
    def _layout(value: str) -> LayoutDocument:
        payload = json.loads(value)
        if not isinstance(payload, dict):
            raise ProjectRepositoryError("Stored layout JSON must be an object.")
        return LayoutDocument.model_validate(payload)

    def _record(self, row: sqlite3.Row) -> ProjectRecord:
        return ProjectRecord(
            id=UUID(row["id"]),
            name=row["name"],
            description=row["description"],
            schema_document=self._schema(row["schema_json"]),
            layout=self._layout(row["layout_json"]),
            revision=row["revision"],
            created_at=self._parse_timestamp(row["created_at"]),
            updated_at=self._parse_timestamp(row["updated_at"]),
        )

    def list(self) -> list[ProjectSummary]:
        connection = self._connect()
        try:
            rows = connection.execute(
                """
                SELECT id, name, description, revision, created_at, updated_at
                FROM projects
                ORDER BY updated_at DESC, id ASC
                """
            ).fetchall()
            return [
                ProjectSummary(
                    id=UUID(row["id"]),
                    name=row["name"],
                    description=row["description"],
                    revision=row["revision"],
                    created_at=self._parse_timestamp(row["created_at"]),
                    updated_at=self._parse_timestamp(row["updated_at"]),
                )
                for row in rows
            ]
        finally:
            connection.close()

    def get(self, project_id: UUID) -> ProjectRecord:
        connection = self._connect()
        try:
            row = connection.execute(
                """
                SELECT id, name, description, schema_json, layout_json,
                       schema_version, layout_version, revision,
                       created_at, updated_at
                FROM projects
                WHERE id = ?
                """,
                (str(project_id),),
            ).fetchone()
            if row is None:
                raise ProjectNotFoundError(f"Project {project_id} was not found.")
            return self._record(row)
        finally:
            connection.close()

    def create(
        self,
        *,
        name: str,
        description: str,
        schema: SchemaDocument,
        layout: LayoutDocument,
    ) -> ProjectRecord:
        project_id = uuid4()
        timestamp = self._timestamp()
        schema_json = json.dumps(
            schema.model_dump(mode="json", by_alias=True),
            ensure_ascii=False,
            sort_keys=True,
            separators=(",", ":"),
        )
        layout_json = json.dumps(
            layout.model_dump(mode="json", by_alias=True, exclude_none=True),
            ensure_ascii=False,
            sort_keys=True,
            separators=(",", ":"),
        )
        connection = self._connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            connection.execute(
                """
                INSERT INTO projects (
                  id, name, description, schema_json, layout_json,
                  schema_version, layout_version, revision, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
                """,
                (
                    str(project_id),
                    name,
                    description,
                    schema_json,
                    layout_json,
                    schema.schema_version,
                    layout.layout_version,
                    timestamp,
                    timestamp,
                ),
            )
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()
        return self.get(project_id)

    def update(
        self,
        *,
        project_id: UUID,
        name: str,
        description: str,
        schema: SchemaDocument,
        layout: LayoutDocument,
        expected_revision: int,
    ) -> ProjectRecord:
        timestamp = self._timestamp()
        schema_json = json.dumps(
            schema.model_dump(mode="json", by_alias=True),
            ensure_ascii=False,
            sort_keys=True,
            separators=(",", ":"),
        )
        layout_json = json.dumps(
            layout.model_dump(mode="json", by_alias=True, exclude_none=True),
            ensure_ascii=False,
            sort_keys=True,
            separators=(",", ":"),
        )
        connection = self._connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            row = connection.execute(
                "SELECT revision FROM projects WHERE id = ?",
                (str(project_id),),
            ).fetchone()
            if row is None:
                raise ProjectNotFoundError(f"Project {project_id} was not found.")
            if row["revision"] != expected_revision:
                raise ProjectConflictError(
                    f"Project {project_id} changed from revision "
                    f"{expected_revision} to {row['revision']}."
                )
            new_revision = expected_revision + 1
            cursor = connection.execute(
                """
                UPDATE projects
                SET name = ?, description = ?, schema_json = ?, layout_json = ?,
                    schema_version = ?, layout_version = ?, revision = ?, updated_at = ?
                WHERE id = ? AND revision = ?
                """,
                (
                    name,
                    description,
                    schema_json,
                    layout_json,
                    schema.schema_version,
                    layout.layout_version,
                    new_revision,
                    timestamp,
                    str(project_id),
                    expected_revision,
                ),
            )
            if cursor.rowcount != 1:
                raise ProjectConflictError(
                    f"Project {project_id} was modified concurrently."
                )
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()
        return self.get(project_id)

    def delete(self, project_id: UUID, expected_revision: int) -> None:
        connection = self._connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            row = connection.execute(
                "SELECT revision FROM projects WHERE id = ?",
                (str(project_id),),
            ).fetchone()
            if row is None:
                raise ProjectNotFoundError(f"Project {project_id} was not found.")
            if row["revision"] != expected_revision:
                raise ProjectConflictError(
                    f"Project {project_id} changed from revision "
                    f"{expected_revision} to {row['revision']}."
                )
            cursor = connection.execute(
                "DELETE FROM projects WHERE id = ? AND revision = ?",
                (str(project_id), expected_revision),
            )
            if cursor.rowcount != 1:
                raise ProjectConflictError(
                    f"Project {project_id} was modified concurrently."
                )
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()
