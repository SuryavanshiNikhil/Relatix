from __future__ import annotations

import math
from collections import defaultdict
from collections.abc import Iterable
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, StrictInt, field_validator

from .. import LAYOUT_VERSION
from .models import DomainModel, SchemaDocument

MAX_COORDINATE = 1_000_000.0
MAX_DIMENSION = 100_000.0
MIN_ZOOM = 0.1
MAX_ZOOM = 4.0
MAX_Z_INDEX = 1_000_000
DECIMAL_PLACES = 3


def _normalize_number(value: object) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError("Layout numbers must be finite JSON numbers.")
    result = float(value)
    if not math.isfinite(result):
        raise ValueError("Layout numbers must be finite.")
    return round(result, DECIMAL_PLACES)


def _coordinate(value: object) -> float:
    result = _normalize_number(value)
    if abs(result) > MAX_COORDINATE:
        raise ValueError("Layout coordinate exceeds the supported limit.")
    return result


def _dimension(value: object) -> float:
    result = _normalize_number(value)
    if result <= 0 or result > MAX_DIMENSION:
        raise ValueError("Layout dimension must be positive and within the supported limit.")
    return result


LayoutNumber = Annotated[float, Field()]
BoundedZIndex = Annotated[StrictInt, Field(ge=-MAX_Z_INDEX, le=MAX_Z_INDEX)]


class LayoutPoint(DomainModel):
    x: LayoutNumber
    y: LayoutNumber

    @field_validator("x", "y", mode="before")
    @classmethod
    def validate_coordinate(cls, value: object) -> float:
        return _coordinate(value)


class LayoutSize(DomainModel):
    width: LayoutNumber
    height: LayoutNumber

    @field_validator("width", "height", mode="before")
    @classmethod
    def validate_dimension(cls, value: object) -> float:
        return _dimension(value)


class LayoutBounds(LayoutPoint, LayoutSize):
    pass


class ElementLayout(DomainModel):
    element_id: UUID
    bounds: LayoutBounds | None = None
    z_index: BoundedZIndex = 0


class RelationshipLayout(DomainModel):
    element_id: UUID
    bounds: LayoutBounds
    z_index: BoundedZIndex = 0


class ElementReference(DomainModel):
    ref_kind: Literal["element"]
    element_id: UUID


class RelationshipEndpointReference(DomainModel):
    ref_kind: Literal["relationshipEndpoint"]
    relationship_id: UUID
    endpoint_index: Annotated[StrictInt, Field(ge=0, le=1)]


ConnectorReference = Annotated[
    ElementReference | RelationshipEndpointReference,
    Field(discriminator="ref_kind"),
]


class LayoutAnchor(DomainModel):
    side: Literal["top", "right", "bottom", "left"]
    offset: LayoutNumber = 0.5

    @field_validator("offset", mode="before")
    @classmethod
    def validate_offset(cls, value: object) -> float:
        result = _normalize_number(value)
        if not 0 <= result <= 1:
            raise ValueError("Anchor offset must be between 0 and 1.")
        return result


class ConnectorRoute(DomainModel):
    source: ConnectorReference
    target: ConnectorReference
    points: list[LayoutPoint] = Field(min_length=2)
    source_anchor: LayoutAnchor | None = None
    target_anchor: LayoutAnchor | None = None


class CardinalityLabelLayout(DomainModel):
    relationship_id: UUID
    endpoint_index: Annotated[StrictInt, Field(ge=0, le=1)]
    bounds: LayoutBounds
    z_index: BoundedZIndex = 0


class LayoutViewport(DomainModel):
    zoom: LayoutNumber
    pan_x: LayoutNumber
    pan_y: LayoutNumber

    @field_validator("zoom", mode="before")
    @classmethod
    def validate_zoom(cls, value: object) -> float:
        result = _normalize_number(value)
        if not MIN_ZOOM <= result <= MAX_ZOOM:
            raise ValueError("Viewport zoom must be between 0.1 and 4.0.")
        return result

    @field_validator("pan_x", "pan_y", mode="before")
    @classmethod
    def validate_pan(cls, value: object) -> float:
        return _coordinate(value)


class LayoutGroup(DomainModel):
    group_id: UUID
    member_ids: list[UUID] = Field(min_length=1)

    @field_validator("member_ids")
    @classmethod
    def validate_member_ids(cls, value: list[UUID]) -> list[UUID]:
        seen: set[UUID] = set()
        for member_id in value:
            if member_id in seen:
                raise ValueError("Group memberIds must be unique within a group.")
            seen.add(member_id)
        return value


class LayoutDocument(DomainModel):
    layout_version: Annotated[StrictInt, Field(gt=0)]
    schema_document_id: UUID
    entities: list[ElementLayout] = Field(default_factory=list)
    relationships: list[RelationshipLayout] = Field(default_factory=list)
    attributes: list[ElementLayout] = Field(default_factory=list)
    connectors: list[ConnectorRoute] = Field(default_factory=list)
    cardinality_labels: list[CardinalityLabelLayout] = Field(default_factory=list)
    groups: list[LayoutGroup] = Field(default_factory=list)
    locked_element_ids: list[UUID] = Field(default_factory=list)
    viewport: LayoutViewport

    @field_validator("layout_version")
    @classmethod
    def validate_layout_version(cls, value: int) -> int:
        if value != LAYOUT_VERSION:
            raise ValueError(
                f"Unsupported layoutVersion {value}; supported version is {LAYOUT_VERSION}."
            )
        return value

    @field_validator("locked_element_ids")
    @classmethod
    def validate_locked_element_ids(cls, value: list[UUID]) -> list[UUID]:
        seen: set[UUID] = set()
        deduped: list[UUID] = []
        for element_id in value:
            if element_id in seen:
                continue
            seen.add(element_id)
            deduped.append(element_id)
        return deduped


class LayoutValidationError(ValueError):
    def __init__(self, errors: Iterable[str]) -> None:
        self.errors = tuple(errors)
        super().__init__("; ".join(self.errors))


def _canonical_elements(
    schema: SchemaDocument,
) -> tuple[dict[UUID, str], dict[UUID, tuple[str, UUID | None, UUID | None, str]]]:
    kinds: dict[UUID, str] = {}
    attributes: dict[UUID, tuple[str, UUID | None, UUID | None, str]] = {}
    for entity in schema.entities:
        if entity.id in kinds:
            kinds[entity.id] = "ambiguous"
        else:
            kinds[entity.id] = "entity"
        for attribute in entity.attributes:
            if attribute.id in kinds:
                kinds[attribute.id] = "ambiguous"
            else:
                kinds[attribute.id] = "attribute"
            attributes[attribute.id] = (
                "entity",
                entity.id,
                attribute.parent_id,
                attribute.kind.value,
            )
    for relationship in schema.relationships:
        if relationship.id in kinds:
            kinds[relationship.id] = "ambiguous"
        else:
            kinds[relationship.id] = "relationship"
        for attribute in relationship.attributes:
            if attribute.id in kinds:
                kinds[attribute.id] = "ambiguous"
            else:
                kinds[attribute.id] = "attribute"
            attributes[attribute.id] = (
                "relationship",
                relationship.id,
                attribute.parent_id,
                attribute.kind.value,
            )
    return kinds, attributes


def _layout_ids(
    items: list[ElementLayout] | list[RelationshipLayout],
    category: str,
    errors: list[str],
) -> set[UUID]:
    ids: set[UUID] = set()
    for item in items:
        if item.element_id in ids:
            errors.append(f"Duplicate {category} layout entry: {item.element_id}.")
        ids.add(item.element_id)
    return ids


def _validate_connector(
    route: ConnectorRoute,
    *,
    kinds: dict[UUID, str],
    attributes: dict[UUID, tuple[str, UUID | None, UUID | None, str]],
    relationships: dict[UUID, object],
    errors: list[str],
) -> tuple[object, ...] | None:
    source, target = route.source, route.target
    if isinstance(source, RelationshipEndpointReference):
        errors.append("Relationship endpoint connectors must start at an entity element.")
        return None
    if isinstance(target, RelationshipEndpointReference):
        if kinds.get(target.relationship_id) != "relationship":
            errors.append(f"Missing or ambiguous relationship reference: {target.relationship_id}.")
            return None
        if kinds.get(source.element_id) != "entity":
            errors.append("Relationship endpoint connectors must start at an entity element.")
            return None
        relationship = relationships.get(target.relationship_id)
        if relationship is None:
            errors.append(f"Missing relationship endpoint reference: {target.relationship_id}.")
            return None
        if target.endpoint_index >= len(relationship.endpoints):
            errors.append("Relationship endpoint index is outside the canonical relationship.")
            return None
        endpoint = relationship.endpoints[target.endpoint_index]
        if endpoint.entity_id != source.element_id:
            errors.append("Relationship endpoint does not resolve to the source entity.")
            return None
        return ("endpoint", source.element_id, target.relationship_id, target.endpoint_index)
    source_kind = kinds.get(source.element_id)
    target_kind = kinds.get(target.element_id)
    if source_kind not in {"entity", "relationship", "attribute"} or target_kind not in {
        "entity",
        "relationship",
        "attribute",
    }:
        errors.append("Unsupported connector pair.")
        return None
    element_ids = (source.element_id, target.element_id)
    if source_kind == "attribute" and target_kind == "attribute":
        source_owner_kind, source_owner_id, source_parent_id, source_attribute_kind = attributes[
            source.element_id
        ]
        target_owner_kind, target_owner_id, target_parent_id, target_attribute_kind = attributes[
            target.element_id
        ]
        if (
            source_owner_kind != target_owner_kind
            or source_owner_id != target_owner_id
            or not (
                source_attribute_kind == "composite"
                and target_parent_id == source.element_id
                or target_attribute_kind == "composite"
                and source_parent_id == target.element_id
            )
        ):
            errors.append(
                "Composite connector must connect a composite attribute to its direct child."
            )
            return None
        return ("element",) + tuple(sorted(element_ids, key=str))

    entity_id = source.element_id if source_kind == "entity" else target.element_id
    attribute_id = source.element_id if source_kind == "attribute" else target.element_id
    if source_kind == "entity" or target_kind == "entity":
        owner_kind, owner_id, _, _ = attributes.get(attribute_id, ("", None, None, ""))
        if owner_kind != "entity" or owner_id != entity_id:
            errors.append("Entity-to-attribute connector has incorrect ownership.")
            return None
        return ("element",) + tuple(sorted(element_ids, key=str))

    if source_kind == "relationship" or target_kind == "relationship":
        owner_kind, owner_id, _, _ = attributes.get(attribute_id, ("", None, None, ""))
        if owner_kind != "relationship" or owner_id != (
            source.element_id if source_kind == "relationship" else target.element_id
        ):
            errors.append("Relationship-to-attribute connector has incorrect ownership.")
            return None
        return ("element",) + tuple(sorted(element_ids, key=str))

    errors.append("Unsupported connector pair.")
    return None


def validate_layout_against_schema(schema: SchemaDocument, layout: LayoutDocument) -> None:
    errors: list[str] = []
    if layout.schema_document_id != schema.document_id:
        errors.append("Layout schemaDocumentId does not match schema documentId.")

    kinds, attributes = _canonical_elements(schema)
    relationships = {relationship.id: relationship for relationship in schema.relationships}
    entity_layout_ids = _layout_ids(layout.entities, "entity", errors)
    relationship_layout_ids = _layout_ids(layout.relationships, "relationship", errors)
    attribute_layout_ids = _layout_ids(layout.attributes, "attribute", errors)

    for element_id in entity_layout_ids:
        if kinds.get(element_id) != "entity":
            errors.append(f"Entity layout reference is stale or ambiguous: {element_id}.")
    for element_id in relationship_layout_ids:
        if kinds.get(element_id) != "relationship":
            errors.append(f"Relationship layout reference is stale or ambiguous: {element_id}.")
    for element_id in attribute_layout_ids:
        if kinds.get(element_id) != "attribute":
            errors.append(f"Attribute layout reference is stale or ambiguous: {element_id}.")
    for relationship in schema.relationships:
        if relationship.id not in relationship_layout_ids:
            errors.append(f"Relationship layout entry is required: {relationship.id}.")

    route_keys: set[tuple[object, ...]] = set()
    endpoint_routes: dict[tuple[UUID, int], int] = defaultdict(int)
    for route in layout.connectors:
        key = _validate_connector(
            route,
            kinds=kinds,
            attributes=attributes,
            relationships=relationships,
            errors=errors,
        )
        if key is not None:
            if key in route_keys:
                errors.append(f"Duplicate connector route: {key}.")
            route_keys.add(key)
            if key[0] == "endpoint":
                endpoint_routes[(key[2], key[3])] += 1

    for relationship in schema.relationships:
        if len(relationship.endpoints) != 2:
            errors.append(f"Relationship must have exactly two endpoints: {relationship.id}.")
            continue
        for endpoint_index in (0, 1):
            count = endpoint_routes[(relationship.id, endpoint_index)]
            if count != 1:
                errors.append(
                    f"Relationship {relationship.id} endpoint {endpoint_index} "
                    f"must have exactly one connector route."
                )

    label_keys: set[tuple[UUID, int]] = set()
    for label in layout.cardinality_labels:
        relationship = relationships.get(label.relationship_id)
        if (
            kinds.get(label.relationship_id) != "relationship"
            or relationship is None
            or label.endpoint_index >= len(relationship.endpoints)
        ):
            errors.append("Cardinality label references an invalid relationship endpoint.")
            continue
        key = (label.relationship_id, label.endpoint_index)
        if key in label_keys:
            errors.append(f"Duplicate cardinality label: {key}.")
        label_keys.add(key)

    group_ids: set[UUID] = set()
    grouped_members: set[UUID] = set()
    for group in layout.groups:
        if group.group_id in group_ids:
            errors.append(f"Duplicate layout group id: {group.group_id}.")
        group_ids.add(group.group_id)
        for member_id in group.member_ids:
            if kinds.get(member_id) not in {"entity", "relationship", "attribute"}:
                errors.append(f"Layout group member is stale or ambiguous: {member_id}.")
                continue
            if member_id in grouped_members:
                errors.append(f"Layout group member belongs to multiple groups: {member_id}.")
            grouped_members.add(member_id)

    seen_locked: set[UUID] = set()
    for element_id in layout.locked_element_ids:
        if element_id in seen_locked:
            errors.append(f"Duplicate locked element id: {element_id}.")
        seen_locked.add(element_id)
        if kinds.get(element_id) not in {"entity", "relationship", "attribute"}:
            errors.append(f"Locked element reference is stale or ambiguous: {element_id}.")

    if errors:
        raise LayoutValidationError(errors)
