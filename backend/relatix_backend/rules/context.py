from dataclasses import dataclass
from uuid import UUID

from ..domain.enums import Cardinality
from ..domain.models import Attribute, Entity, Relationship, SchemaDocument


@dataclass(frozen=True, slots=True)
class ElementOccurrence:
    id: UUID
    kind: str
    value: Entity | Relationship | Attribute
    owner_kind: str | None
    owner_id: UUID | None
    collection: str
    collection_index: int


@dataclass(frozen=True, slots=True)
class RuleContext:
    schema: SchemaDocument
    occurrences_by_id: dict[UUID, tuple[ElementOccurrence, ...]]
    entity_by_id: dict[UUID, Entity]
    relationship_by_id: dict[UUID, Relationship]
    attribute_by_id: dict[UUID, Attribute]
    attribute_owner: dict[UUID, tuple[str, UUID]]
    children_by_parent: dict[UUID, tuple[Attribute, ...]]
    leaves_by_owner: dict[tuple[str, UUID], tuple[Attribute, ...]]
    primary_keys: dict[UUID, tuple[Attribute, ...]]
    partial_keys: dict[UUID, tuple[Attribute, ...]]
    cardinality_summaries: dict[UUID, str | None]

    def unique_occurrences(self, element_id: UUID) -> tuple[ElementOccurrence, ...]:
        return self.occurrences_by_id.get(element_id, ())

    def is_ambiguous(self, element_id: UUID) -> bool:
        return len(self.unique_occurrences(element_id)) > 1


def _collect_occurrences(schema: SchemaDocument) -> dict[UUID, tuple[ElementOccurrence, ...]]:
    grouped: dict[UUID, list[ElementOccurrence]] = {}

    def add(occurrence: ElementOccurrence) -> None:
        grouped.setdefault(occurrence.id, []).append(occurrence)

    for index, entity in enumerate(schema.entities):
        add(ElementOccurrence(entity.id, "entity", entity, None, None, "entities", index))
        for attr_index, attribute in enumerate(entity.attributes):
            add(
                ElementOccurrence(
                    attribute.id,
                    "attribute",
                    attribute,
                    "entity",
                    entity.id,
                    "entity.attributes",
                    attr_index,
                )
            )
    for index, relationship in enumerate(schema.relationships):
        add(
            ElementOccurrence(
                relationship.id,
                "relationship",
                relationship,
                None,
                None,
                "relationships",
                index,
            )
        )
        for attr_index, attribute in enumerate(relationship.attributes):
            add(
                ElementOccurrence(
                    attribute.id,
                    "attribute",
                    attribute,
                    "relationship",
                    relationship.id,
                    "relationship.attributes",
                    attr_index,
                )
            )
    return {key: tuple(value) for key, value in grouped.items()}


def _cardinality_summary(relationship: Relationship, entities: dict[UUID, Entity]) -> str | None:
    if len(relationship.endpoints) != 2:
        return None
    if any(endpoint.entity_id not in entities for endpoint in relationship.endpoints):
        return None
    first, second = relationship.endpoints
    if first.cardinality is Cardinality.ONE and second.cardinality is Cardinality.ONE:
        return "1:1"
    if first.cardinality is Cardinality.MANY and second.cardinality is Cardinality.MANY:
        return "M:M"
    return "1:M"


def build_rule_context(schema: SchemaDocument) -> RuleContext:
    occurrences = _collect_occurrences(schema)
    entities = {entity.id: entity for entity in schema.entities if len(occurrences[entity.id]) == 1}
    relationships = {
        relationship.id: relationship
        for relationship in schema.relationships
        if len(occurrences[relationship.id]) == 1
    }
    attributes: dict[UUID, Attribute] = {}
    owners: dict[UUID, tuple[str, UUID]] = {}
    for entity in schema.entities:
        for attribute in entity.attributes:
            if len(occurrences[attribute.id]) == 1:
                attributes[attribute.id] = attribute
                owners[attribute.id] = ("entity", entity.id)
    for relationship in schema.relationships:
        for attribute in relationship.attributes:
            if len(occurrences[attribute.id]) == 1:
                attributes[attribute.id] = attribute
                owners[attribute.id] = ("relationship", relationship.id)

    children: dict[UUID, list[Attribute]] = {}
    leaves: dict[tuple[str, UUID], list[Attribute]] = {}
    primary: dict[UUID, tuple[Attribute, ...]] = {}
    partial: dict[UUID, tuple[Attribute, ...]] = {}
    for entity in schema.entities:
        owner = ("entity", entity.id)
        for attribute in entity.attributes:
            if attribute.parent_id is not None:
                children.setdefault(attribute.parent_id, []).append(attribute)
        leaves[owner] = tuple(
            attribute for attribute in entity.attributes if attribute.id not in children
        )
        primary[entity.id] = tuple(
            attribute for attribute in entity.attributes if attribute.key_status.value == "primary"
        )
        partial[entity.id] = tuple(
            attribute for attribute in entity.attributes if attribute.key_status.value == "partial"
        )
    for relationship in schema.relationships:
        owner = ("relationship", relationship.id)
        for attribute in relationship.attributes:
            if attribute.parent_id is not None:
                children.setdefault(attribute.parent_id, []).append(attribute)
        leaves[owner] = tuple(
            attribute for attribute in relationship.attributes if attribute.id not in children
        )

    return RuleContext(
        schema=schema,
        occurrences_by_id=occurrences,
        entity_by_id=entities,
        relationship_by_id=relationships,
        attribute_by_id=attributes,
        attribute_owner=owners,
        children_by_parent={key: tuple(value) for key, value in children.items()},
        leaves_by_owner={key: tuple(value) for key, value in leaves.items()},
        primary_keys=primary,
        partial_keys=partial,
        cardinality_summaries={
            relationship.id: _cardinality_summary(relationship, entities)
            for relationship in schema.relationships
            if len(occurrences[relationship.id]) == 1
        },
    )
