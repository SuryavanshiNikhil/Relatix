from pathlib import Path
from uuid import uuid4

import pytest

from relatix_backend.domain.layout import LayoutDocument, LayoutViewport
from relatix_backend.domain.models import Attribute, Entity, KeyStatus, SchemaDocument
from relatix_backend.storage.projects_repo import (
    ProjectNotFoundError,
    ProjectRepository,
)


def valid_project_data() -> tuple[SchemaDocument, LayoutDocument]:
    document_id = uuid4()
    entity_id = uuid4()
    schema = SchemaDocument(
        document_id=document_id,
        name="University",
        entities=[
            Entity(
                id=entity_id,
                name="Student",
                attributes=[
                    Attribute(
                        id=uuid4(),
                        name="student_id",
                        key_status=KeyStatus.PRIMARY,
                    )
                ],
            )
        ],
    )
    layout = LayoutDocument(
        layout_version=1,
        schema_document_id=document_id,
        entities=[{"elementId": str(entity_id)}],
        relationships=[],
        attributes=[],
        connectors=[],
        cardinality_labels=[],
        viewport=LayoutViewport(zoom=1.0, pan_x=0.0, pan_y=0.0),
    )
    return schema, layout


def test_project_crud_round_trip_and_schema_persistence(tmp_path: Path) -> None:
    repository = ProjectRepository(tmp_path / "relatix.db")
    schema, layout = valid_project_data()

    created = repository.create(
        name="First project",
        description="Saved project",
        schema=schema,
        layout=layout,
    )
    assert created.revision == 0
    assert created.schema_document == schema
    assert created.layout == layout

    summaries = repository.list()
    assert [summary.id for summary in summaries] == [created.id]

    reopened = repository.get(created.id)
    assert reopened.name == "First project"
    assert reopened.schema_document.entities[0].attributes[0].name == "student_id"

    updated = repository.update(
        project_id=created.id,
        name="Renamed project",
        description="Updated",
        schema=schema,
        layout=layout,
        expected_revision=0,
    )
    assert updated.revision == 1

    repository.delete(updated.id, expected_revision=1)
    with pytest.raises(ProjectNotFoundError):
        repository.get(updated.id)
