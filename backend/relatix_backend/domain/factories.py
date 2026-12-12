from uuid import UUID, uuid4

from .enums import AttributeKind, DataType, EntityKind, KeyStatus
from .models import Attribute, Entity, Relationship, RelationshipEndpoint, SchemaDocument


def create_attribute(
    name: str,
    *,
    kind: AttributeKind = AttributeKind.SIMPLE,
    data_type: DataType = DataType.VARCHAR,
    length: int | None = None,
    precision: int | None = None,
    scale: int | None = None,
    key_status: KeyStatus = KeyStatus.NONE,
    parent_id: UUID | None = None,
    derivation_description: str | None = None,
) -> Attribute:
    return Attribute(
        id=uuid4(),
        name=name,
        kind=kind,
        data_type=data_type,
        length=length,
        precision=precision,
        scale=scale,
        key_status=key_status,
        parent_id=parent_id,
        derivation_description=derivation_description,
    )


def create_entity(
    name: str,
    *,
    kind: EntityKind = EntityKind.STRONG,
    attributes: list[Attribute] | None = None,
) -> Entity:
    return Entity(id=uuid4(), name=name, kind=kind, attributes=attributes or [])


def create_relationship(
    name: str,
    *,
    identifying: bool = False,
    endpoints: list[RelationshipEndpoint] | None = None,
    attributes: list[Attribute] | None = None,
) -> Relationship:
    return Relationship(
        id=uuid4(),
        name=name,
        identifying=identifying,
        endpoints=list(endpoints or []),
        attributes=attributes or [],
    )


def create_schema_document(
    name: str,
    *,
    description: str = "",
    entities: list[Entity] | None = None,
    relationships: list[Relationship] | None = None,
) -> SchemaDocument:
    return SchemaDocument(
        document_id=uuid4(),
        name=name,
        description=description,
        entities=entities or [],
        relationships=relationships or [],
    )
