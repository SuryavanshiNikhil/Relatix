from collections import defaultdict
from collections.abc import Iterable
from uuid import UUID

from ..domain.enums import AttributeKind, EntityKind, KeyStatus, Participation
from ..domain.issues import (
    IssueTarget,
    IssueTargetKind,
    ValidationIssue,
    ValidationReport,
)
from ..domain.models import Entity, Relationship, SchemaDocument
from ..domain.sqlite_affinity import attribute_sql_type
from ..rules.context import ElementOccurrence, RuleContext, build_rule_context
from .catalog import CATALOG


def _issue(
    code: str,
    target: IssueTarget,
    *,
    related_ids: Iterable[UUID] = (),
    detail: str | None = None,
) -> ValidationIssue:
    entry = CATALOG[code]
    message = entry.message if detail is None else f"{entry.message} {detail}"
    return ValidationIssue(
        code=code,
        severity=entry.severity,
        message=message,
        target=target,
        related_ids=sorted(set(related_ids), key=str),
    )


def _sql_type_key(attribute) -> str:
    return attribute_sql_type(attribute)


def _target(
    kind: IssueTargetKind,
    element_id: UUID | None = None,
    occurrence: ElementOccurrence | None = None,
    *,
    endpoint_index: int | None = None,
) -> IssueTarget:
    return IssueTarget(
        kind=kind,
        id=element_id,
        owner_kind=occurrence.owner_kind if occurrence else None,
        owner_id=occurrence.owner_id if occurrence else None,
        collection=occurrence.collection if occurrence else None,
        collection_index=occurrence.collection_index if occurrence else None,
        endpoint_index=endpoint_index,
    )


def _name_groups(items: Iterable[tuple[str, UUID]]) -> dict[str, list[UUID]]:
    groups: dict[str, list[UUID]] = defaultdict(list)
    for name, element_id in items:
        groups[name.casefold()].append(element_id)
    return {key: value for key, value in groups.items() if len(value) > 1}


def _schema_rules(schema: SchemaDocument, context: RuleContext) -> list[ValidationIssue]:
    issues: list[ValidationIssue] = []
    if not schema.entities:
        issues.append(_issue("SCH001", _target(IssueTargetKind.SCHEMA)))
    for group in _name_groups((entity.name, entity.id) for entity in schema.entities).values():
        for element_id in group:
            issues.append(
                _issue("SCH002", _target(IssueTargetKind.ENTITY, element_id), related_ids=group)
            )
    for occurrence_group in context.occurrences_by_id.values():
        if len(occurrence_group) > 1:
            for occurrence in occurrence_group:
                kind = (
                    IssueTargetKind.ATTRIBUTE
                    if occurrence.kind == "attribute"
                    else IssueTargetKind(occurrence.kind)
                )
                issues.append(
                    _issue(
                        "SCH008",
                        _target(kind, occurrence.id, occurrence),
                        related_ids=[
                            other.id for other in occurrence_group if other is not occurrence
                        ],
                    )
                )
    for entity in schema.entities:
        if not entity.attributes:
            issues.append(_issue("SCH006", _target(IssueTargetKind.ENTITY, entity.id)))
        if not entity.name or len(entity.name) > 100 or any(ord(char) < 32 for char in entity.name):
            issues.append(_issue("SCH007", _target(IssueTargetKind.ENTITY, entity.id)))
        for group in _name_groups(
            (attribute.name, attribute.id) for attribute in entity.attributes
        ).values():
            for attribute_id in group:
                issues.append(
                    _issue(
                        "SCH004",
                        _target(IssueTargetKind.ATTRIBUTE, attribute_id),
                        related_ids=group,
                    )
                )
    for relationship in schema.relationships:
        if (
            not relationship.name
            or len(relationship.name) > 100
            or any(ord(char) < 32 for char in relationship.name)
        ):
            issues.append(_issue("SCH007", _target(IssueTargetKind.RELATIONSHIP, relationship.id)))
        for group in _name_groups(
            (attribute.name, attribute.id) for attribute in relationship.attributes
        ).values():
            for attribute_id in group:
                issues.append(
                    _issue(
                        "SCH004",
                        _target(IssueTargetKind.ATTRIBUTE, attribute_id),
                        related_ids=group,
                    )
                )
    return issues


def _attribute_rules(schema: SchemaDocument, context: RuleContext) -> list[ValidationIssue]:
    issues: list[ValidationIssue] = []
    owners = [("entity", entity.id, entity.attributes) for entity in schema.entities] + [
        ("relationship", relationship.id, relationship.attributes)
        for relationship in schema.relationships
    ]
    for owner_kind, _owner_id, attributes in owners:
        local = {attribute.id: attribute for attribute in attributes}
        for attribute in attributes:
            target = _target(IssueTargetKind.ATTRIBUTE, attribute.id)
            if (
                not attribute.name
                or len(attribute.name) > 100
                or any(ord(char) < 32 for char in attribute.name)
            ):
                issues.append(_issue("SCH007", target))
            dt = attribute.data_type.value
            if dt == "VARCHAR" or dt == "CHAR":
                if not isinstance(attribute.length, int) or not (1 <= attribute.length <= 255):
                    issues.append(_issue("ATTR010", target))
                if attribute.precision is not None or attribute.scale is not None:
                    issues.append(_issue("ATTR010", target))
            elif dt == "DECIMAL":
                p, s = attribute.precision, attribute.scale
                if (
                    not isinstance(p, int)
                    or not (1 <= p <= 38)
                    or not isinstance(s, int)
                    or not (0 <= s <= p)
                ):
                    issues.append(_issue("ATTR010", target))
                if attribute.length is not None:
                    issues.append(_issue("ATTR010", target))
            else:
                if (
                    attribute.length is not None
                    or attribute.precision is not None
                    or attribute.scale is not None
                ):
                    issues.append(_issue("ATTR010", target))
            if attribute.parent_id is not None:
                parent = local.get(attribute.parent_id)
                if parent is None:
                    if attribute.parent_id in context.attribute_by_id and not context.is_ambiguous(
                        attribute.parent_id
                    ):
                        issues.append(_issue("ATTR002", target))
                    elif not context.is_ambiguous(attribute.parent_id):
                        issues.append(_issue("SCH005", target))
                elif parent.kind is not AttributeKind.COMPOSITE or parent.id == attribute.id:
                    issues.append(_issue("ATTR002", target))
            children = context.children_by_parent.get(attribute.id, ())
            if attribute.kind is AttributeKind.COMPOSITE and not children:
                issues.append(_issue("ATTR001", target))
            if children and attribute.kind is not AttributeKind.COMPOSITE:
                issues.append(_issue("ATTR004", target))
            if owner_kind == "relationship" and attribute.key_status is not KeyStatus.NONE:
                issues.append(_issue("ATTR007", target))
            elif attribute.key_status is not KeyStatus.NONE:
                if attribute.kind in {
                    AttributeKind.COMPOSITE,
                    AttributeKind.MULTIVALUED,
                    AttributeKind.DERIVED,
                }:
                    issues.append(_issue("ATTR006", target))
                elif children:
                    issues.append(_issue("ATTR005", target))
            if attribute.key_status is KeyStatus.FOREIGN:
                if owner_kind != "entity" or attribute.kind is not AttributeKind.SIMPLE or children:
                    issues.append(_issue("ATTR011", target))
                entity_id = attribute.foreign_key_entity_id
                referenced_id = attribute.foreign_key_attribute_id
                if entity_id is None or referenced_id is None:
                    issues.append(_issue("ATTR008", target))
                else:
                    referenced_entity = context.entity_by_id.get(entity_id)
                    if referenced_entity is None:
                        issues.append(_issue("ATTR008", target))
                    else:
                        referenced = next(
                            (
                                candidate
                                for candidate in referenced_entity.attributes
                                if candidate.id == referenced_id
                            ),
                            None,
                        )
                        if referenced is None:
                            issues.append(_issue("ATTR008", target))
                        else:
                            if referenced.key_status not in {KeyStatus.PRIMARY, KeyStatus.UNIQUE}:
                                issues.append(_issue("ATTR008", target))
                            if referenced.kind is not AttributeKind.SIMPLE:
                                issues.append(_issue("ATTR008", target))
                            if _sql_type_key(referenced) != _sql_type_key(attribute):
                                issues.append(_issue("ATTR009", target))
            elif (
                attribute.foreign_key_entity_id is not None
                or attribute.foreign_key_attribute_id is not None
            ):
                issues.append(_issue("ATTR008", target))
            seen: set[UUID] = set()
            current = attribute
            while current.parent_id is not None:
                if current.id in seen:
                    issues.append(_issue("ATTR003", target))
                    break
                seen.add(current.id)
                parent = local.get(current.parent_id)
                if parent is None:
                    break
                current = parent
    return issues


def _entity_rules(schema: SchemaDocument, context: RuleContext) -> list[ValidationIssue]:
    issues: list[ValidationIssue] = []
    identifying_by_weak: dict[UUID, list[Relationship]] = defaultdict(list)
    for relationship in schema.relationships:
        if not relationship.identifying or len(relationship.endpoints) != 2:
            continue
        resolved = [
            context.entity_by_id.get(endpoint.entity_id) for endpoint in relationship.endpoints
        ]
        if all(entity is not None for entity in resolved):
            for entity in resolved:
                if entity and entity.kind is EntityKind.WEAK:
                    identifying_by_weak[entity.id].append(relationship)
    for entity in schema.entities:
        target = _target(IssueTargetKind.ENTITY, entity.id)
        partial = context.partial_keys.get(entity.id, ())
        primary = context.primary_keys.get(entity.id, ())
        if entity.kind is EntityKind.STRONG and not primary:
            issues.append(_issue("ENT001", target))
        if entity.kind is EntityKind.WEAK and not partial:
            issues.append(_issue("ENT002", target))
        if entity.kind is EntityKind.STRONG:
            for attribute in partial:
                issues.append(_issue("ENT005", _target(IssueTargetKind.ATTRIBUTE, attribute.id)))
        if entity.kind is EntityKind.WEAK:
            for attribute in primary:
                issues.append(_issue("ENT006", _target(IssueTargetKind.ATTRIBUTE, attribute.id)))
            relationships = identifying_by_weak.get(entity.id, [])
            if len(relationships) != 1:
                issues.append(_issue("ENT003", target))
            elif not any(
                context.entity_by_id.get(endpoint.entity_id)
                and context.entity_by_id[endpoint.entity_id].kind is EntityKind.STRONG
                for endpoint in relationships[0].endpoints
            ):
                issues.append(_issue("ENT004", target))
    return issues


def _relationship_rules(schema: SchemaDocument, context: RuleContext) -> list[ValidationIssue]:
    issues: list[ValidationIssue] = []
    for relationship in schema.relationships:
        relationship_target = _target(IssueTargetKind.RELATIONSHIP, relationship.id)
        if len(relationship.endpoints) != 2:
            issues.append(_issue("REL001", relationship_target))
            continue
        resolved: list[Entity | None] = []
        for index, endpoint in enumerate(relationship.endpoints):
            entity = context.entity_by_id.get(endpoint.entity_id)
            resolved.append(entity)
            if entity is None and not context.is_ambiguous(endpoint.entity_id):
                issues.append(
                    _issue(
                        "REL002",
                        _target(IssueTargetKind.ENDPOINT, relationship.id, endpoint_index=index),
                    )
                )
        if any(entity is None for entity in resolved):
            continue
        first, second = resolved
        assert first is not None and second is not None
        if first.id == second.id:
            issues.append(_issue("REL005", relationship_target))
        if relationship.identifying:
            kinds = {first.kind, second.kind}
            if kinds != {EntityKind.WEAK, EntityKind.STRONG}:
                issues.append(_issue("REL003", relationship_target))
                issues.append(_issue("REL006", relationship_target))
            weak_index = (
                0
                if first.kind is EntityKind.WEAK
                else 1
                if second.kind is EntityKind.WEAK
                else None
            )
            if weak_index is not None:
                endpoint = relationship.endpoints[weak_index]
                if (
                    endpoint.cardinality.value != "M"
                    or endpoint.participation is not Participation.MANDATORY
                ):
                    issues.append(
                        _issue(
                            "REL004",
                            _target(
                                IssueTargetKind.ENDPOINT, relationship.id, endpoint_index=weak_index
                            ),
                        )
                    )
    return issues


def validate_schema(
    schema: SchemaDocument,
    *,
    include_sql_warnings: bool = True,
) -> ValidationReport:
    context = build_rule_context(schema)
    issues = _schema_rules(schema, context)
    issues.extend(_attribute_rules(schema, context))
    issues.extend(_entity_rules(schema, context))
    issues.extend(_relationship_rules(schema, context))
    if include_sql_warnings:
        from ..sql.generator import _mapping_warnings

        issues.extend(_mapping_warnings(schema, context))
    return ValidationReport.from_issues(schema.schema_version, issues)
