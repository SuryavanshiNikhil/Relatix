from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel

from .. import SCHEMA_VERSION
from .enums import (
    AttributeKind,
    Cardinality,
    EntityKind,
    KeyStatus,
    Participation,
    SQLiteAffinity,
)


class DomainModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        extra="forbid",
        populate_by_name=True,
        validate_assignment=True,
    )


class Attribute(DomainModel):
    id: UUID
    name: str
    kind: AttributeKind = AttributeKind.SIMPLE
    data_type: SQLiteAffinity = SQLiteAffinity.TEXT
    key_status: KeyStatus = KeyStatus.NONE
    parent_id: UUID | None = None
    derivation_description: str | None = None


class Entity(DomainModel):
    id: UUID
    name: str
    kind: EntityKind = EntityKind.STRONG
    attributes: list[Attribute] = Field(default_factory=list)


class RelationshipEndpoint(DomainModel):
    entity_id: UUID
    cardinality: Cardinality = Cardinality.ONE
    participation: Participation = Participation.OPTIONAL
    role_label: str | None = None


class Relationship(DomainModel):
    id: UUID
    name: str
    identifying: bool = False
    endpoints: list[RelationshipEndpoint] = Field(default_factory=list)
    attributes: list[Attribute] = Field(default_factory=list)


class SchemaDocument(DomainModel):
    schema_version: int = SCHEMA_VERSION
    document_id: UUID
    name: str
    description: str = ""
    entities: list[Entity] = Field(default_factory=list)
    relationships: list[Relationship] = Field(default_factory=list)

    @field_validator("schema_version")
    @classmethod
    def validate_schema_version(cls, value: int) -> int:
        if value != SCHEMA_VERSION:
            raise ValueError(
                f"Unsupported schemaVersion {value}; supported version is {SCHEMA_VERSION}."
            )
        return value
