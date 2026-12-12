from datetime import datetime
from uuid import UUID

from pydantic import Field, field_validator

from .layout import LayoutDocument
from .models import DomainModel, SchemaDocument


class ProjectCreateRequest(DomainModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = ""
    schema_document: SchemaDocument = Field(alias="schema")
    layout: LayoutDocument

    @field_validator("description", mode="before")
    @classmethod
    def coerce_description(cls, value: object) -> object:
        if value is None:
            return ""
        return value


class ProjectUpdateRequest(DomainModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = ""
    schema_document: SchemaDocument = Field(alias="schema")
    layout: LayoutDocument
    expected_revision: int = Field(ge=0)

    @field_validator("description", mode="before")
    @classmethod
    def coerce_description(cls, value: object) -> object:
        if value is None:
            return ""
        return value


class ProjectDeleteRequest(DomainModel):
    expected_revision: int = Field(ge=0)


class ProjectSummary(DomainModel):
    id: UUID
    name: str
    description: str
    revision: int
    created_at: datetime
    updated_at: datetime


class ProjectRecord(DomainModel):
    id: UUID
    name: str
    description: str
    schema_document: SchemaDocument = Field(alias="schema")
    layout: LayoutDocument
    revision: int
    created_at: datetime
    updated_at: datetime
