from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from pydantic.alias_generators import to_camel

from .. import SCHEMA_VERSION
from .enums import (
    AttributeKind,
    Cardinality,
    DataType,
    EntityKind,
    KeyStatus,
    Participation,
)


class DomainModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        extra="forbid",
        populate_by_name=True,
        validate_assignment=True,
        protected_namespaces=(),
    )


class Attribute(DomainModel):
    id: UUID
    name: str
    kind: AttributeKind = AttributeKind.SIMPLE
    data_type: DataType = DataType.VARCHAR
    length: int | None = None
    precision: int | None = None
    scale: int | None = None
    key_status: KeyStatus = KeyStatus.NONE
    parent_id: UUID | None = None
    derivation_description: str | None = None
    foreign_key_entity_id: UUID | None = None
    foreign_key_attribute_id: UUID | None = None

    @model_validator(mode="after")
    def normalize_data_type_config(self) -> "Attribute":
        # Use object.__setattr__ to avoid validate_assignment recursion.
        if self.data_type == DataType.VARCHAR:
            if self.length is None:
                object.__setattr__(self, "length", 255)
            object.__setattr__(self, "precision", None)
            object.__setattr__(self, "scale", None)
        elif self.data_type == DataType.CHAR:
            object.__setattr__(self, "precision", None)
            object.__setattr__(self, "scale", None)
        elif self.data_type == DataType.DECIMAL:
            object.__setattr__(self, "length", None)
        else:
            object.__setattr__(self, "length", None)
            object.__setattr__(self, "precision", None)
            object.__setattr__(self, "scale", None)
        return self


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

    @field_validator("description", mode="before")
    @classmethod
    def coerce_description(cls, value: object) -> object:
        if value is None:
            return ""
        return value

    @field_validator("schema_version")
    @classmethod
    def validate_schema_version(cls, value: int) -> int:
        if value != SCHEMA_VERSION:
            raise ValueError(
                f"Unsupported schemaVersion {value}; supported version is {SCHEMA_VERSION}."
            )
        return value
