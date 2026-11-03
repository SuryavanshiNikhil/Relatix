from dataclasses import dataclass
from uuid import UUID

from ..domain.enums import AttributeKind, Cardinality, EntityKind, Participation
from ..domain.issues import IssueTarget, IssueTargetKind, ValidationIssue, ValidationReport
from ..domain.models import Attribute, Entity, Relationship, SchemaDocument
from ..rules.context import RuleContext, build_rule_context
from ..validation.catalog import CATALOG
from ..validation.engine import validate_schema
from .naming import quote_identifier, unique_name


@dataclass(frozen=True, slots=True)
class SqlGeneration:
    sql: str
    warnings: tuple[ValidationIssue, ...]


def _warning(code: str, target: IssueTarget, detail: str | None = None) -> ValidationIssue:
    entry = CATALOG[code]
    return ValidationIssue(
        code=code,
        severity=entry.severity,
        message=entry.message if detail is None else f"{entry.message} {detail}",
        target=target,
    )


def _owner_entity(entity: Entity, context: RuleContext) -> Entity | None:
    if entity.kind is not EntityKind.WEAK:
        return None
    for relationship in context.schema.relationships:
        if not relationship.identifying or len(relationship.endpoints) != 2:
            continue
        if not any(endpoint.entity_id == entity.id for endpoint in relationship.endpoints):
            continue
        owner_endpoint = next(
            (endpoint for endpoint in relationship.endpoints if endpoint.entity_id != entity.id),
            None,
        )
        if owner_endpoint:
            return context.entity_by_id.get(owner_endpoint.entity_id)
    return None


def _entity_key(entity: Entity, context: RuleContext) -> list[Attribute]:
    if entity.kind is EntityKind.WEAK:
        owner = _owner_entity(entity, context)
        return (_entity_key(owner, context) if owner else []) + list(
            context.partial_keys.get(entity.id, ())
        )
    return list(context.primary_keys.get(entity.id, ()))


def _columns(
    attributes: list[Attribute],
    context: RuleContext,
    warnings: list[ValidationIssue],
) -> list[tuple[str, Attribute]]:
    used: set[str] = set()
    result: list[tuple[str, Attribute]] = []
    for attribute in attributes:
        if attribute.kind is AttributeKind.DERIVED:
            warnings.append(
                _warning("SQL003", IssueTarget(kind=IssueTargetKind.ATTRIBUTE, id=attribute.id))
            )
            continue
        if attribute.kind is AttributeKind.MULTIVALUED or context.children_by_parent.get(
            attribute.id
        ):
            continue
        name, collision = unique_name(attribute.name, used)
        if collision:
            warnings.append(
                _warning(
                    "SQL002",
                    IssueTarget(kind=IssueTargetKind.ATTRIBUTE, id=attribute.id),
                    f"Column '{attribute.name}' was emitted as '{name}'.",
                )
            )
        result.append((name, attribute))
    return result


def _multivalued_attributes(attributes: list[Attribute]) -> list[Attribute]:
    return [attribute for attribute in attributes if attribute.kind is AttributeKind.MULTIVALUED]


def _identifying_relationship(entity: Entity, context: RuleContext) -> Relationship | None:
    for relationship in context.schema.relationships:
        if relationship.identifying and any(
            endpoint.entity_id == entity.id for endpoint in relationship.endpoints
        ):
            return relationship
    return None


def _mapping_warnings(schema: SchemaDocument, context: RuleContext) -> list[ValidationIssue]:
    warnings: list[ValidationIssue] = []
    used_tables: set[str] = set()
    for entity in schema.entities:
        _, collision = unique_name(entity.name, used_tables)
        if collision:
            warnings.append(
                _warning("SQL001", IssueTarget(kind=IssueTargetKind.ENTITY, id=entity.id))
            )
        _columns(entity.attributes, context, warnings)
        identifying = _identifying_relationship(entity, context)
        if identifying:
            _columns(identifying.attributes, context, warnings)
    for relationship in schema.relationships:
        if relationship.identifying:
            continue
        _, collision = unique_name(relationship.name, used_tables)
        if collision:
            warnings.append(
                _warning(
                    "SQL001", IssueTarget(kind=IssueTargetKind.RELATIONSHIP, id=relationship.id)
                )
            )
        _columns(relationship.attributes, context, warnings)
    for relationship in schema.relationships:
        if (
            any(
                endpoint.participation is Participation.MANDATORY
                for endpoint in relationship.endpoints
            )
            and context.cardinality_summaries.get(relationship.id) == "M:M"
        ):
            warnings.append(
                _warning(
                    "SQL004",
                    IssueTarget(kind=IssueTargetKind.RELATIONSHIP, id=relationship.id),
                )
            )
    return warnings


def _key_column_names(
    entity: Entity,
    columns: list[tuple[str, Attribute]],
    context: RuleContext,
    prefix: str = "",
) -> list[tuple[str, Attribute]]:
    key_ids = {attribute.id for attribute in _entity_key(entity, context)}
    return [
        (f"{prefix}{name}", attribute) for name, attribute in columns if attribute.id in key_ids
    ]


def _create_multivalued_table(
    statements: list[str],
    used_tables: set[str],
    owner_name: str,
    attributes: list[tuple[str, Attribute]],
    key_columns: list[tuple[str, Attribute]],
) -> None:
    for attribute_name, attribute in attributes:
        table_name, _ = unique_name(f"{owner_name}_{attribute_name}", used_tables)
        definitions = [
            f"{quote_identifier(name)} {key.data_type.value} NOT NULL" for name, key in key_columns
        ]
        definitions.append(f"{quote_identifier('value')} {attribute.data_type.value} NOT NULL")
        primary_key = ", ".join(
            [quote_identifier(name) for name, _ in key_columns] + [quote_identifier("value")]
        )
        definitions.append(f"PRIMARY KEY ({primary_key})")
        statements.append(
            f"CREATE TABLE {quote_identifier(table_name)} (\n  "
            + ",\n  ".join(definitions)
            + "\n);"
        )


def generate_sql(schema: SchemaDocument) -> SqlGeneration:
    report = validate_schema(schema, include_sql_warnings=False)
    if not report.is_valid:
        raise ValueError(report.model_dump(mode="json", by_alias=True))
    context = build_rule_context(schema)
    warnings = _mapping_warnings(schema, context)
    used_tables: set[str] = set()
    statements = ["PRAGMA foreign_keys = ON;"]
    table_names: dict[UUID, str] = {}
    entity_columns: dict[UUID, list[tuple[str, Attribute]]] = {}
    entity_keys: dict[UUID, list[tuple[str, Attribute]]] = {}

    for entity in schema.entities:
        table_name, _ = unique_name(entity.name, used_tables)
        table_names[entity.id] = table_name
        columns = _columns(entity.attributes, context, warnings)
        owner = _owner_entity(entity, context)
        if owner is not None:
            owner_columns = [
                (f"owner_{name}", attribute)
                for name, attribute in _columns(owner.attributes, context, warnings)
                if attribute.id in {key.id for key in _entity_key(owner, context)}
            ]
            columns = owner_columns + columns
        identifying = _identifying_relationship(entity, context)
        if identifying:
            columns += _columns(identifying.attributes, context, warnings)
        entity_columns[entity.id] = columns
        key_columns = _key_column_names(entity, columns, context)
        entity_keys[entity.id] = key_columns
        definitions = [
            f"{quote_identifier(name)} {attribute.data_type.value}"
            + (" NOT NULL" if attribute.id in {key.id for _, key in key_columns} else "")
            for name, attribute in columns
        ]
        if key_columns:
            definitions.append(
                "PRIMARY KEY (" + ", ".join(quote_identifier(name) for name, _ in key_columns) + ")"
            )
        owner_keys = entity_keys.get(owner.id) if owner is not None else None
        if owner_keys:
            owner_names = [f"owner_{name}" for name, _ in owner_keys]
            definitions.append(
                "FOREIGN KEY ("
                + ", ".join(quote_identifier(name) for name in owner_names)
                + ") REFERENCES "
                + quote_identifier(table_names[owner.id])
                + " ("
                + ", ".join(quote_identifier(name) for name, _ in owner_keys)
                + ")"
            )
        statements.append(
            f"CREATE TABLE {quote_identifier(table_name)} (\n  "
            + ",\n  ".join(definitions)
            + "\n);"
        )
        _create_multivalued_table(
            statements,
            used_tables,
            entity.name,
            [
                (attribute.name, attribute)
                for attribute in _multivalued_attributes(entity.attributes)
            ],
            key_columns,
        )

    for relationship in schema.relationships:
        if len(relationship.endpoints) != 2 or any(
            endpoint.entity_id not in table_names for endpoint in relationship.endpoints
        ):
            continue
        first, second = relationship.endpoints
        summary = context.cardinality_summaries.get(relationship.id)
        if relationship.identifying:
            continue
        if summary == "M:M":
            table_name, _ = unique_name(relationship.name, used_tables)
            first_name = table_names[first.entity_id]
            second_name = table_names[second.entity_id]
            first_key = entity_keys[first.entity_id]
            second_key = entity_keys[second.entity_id]
            definitions = [
                f"{quote_identifier(first_name + '_' + name)} {attribute.data_type.value} NOT NULL"
                for name, attribute in first_key
            ] + [
                f"{quote_identifier(second_name + '_' + name)} {attribute.data_type.value} NOT NULL"
                for name, attribute in second_key
            ]
            definitions += [
                f"{quote_identifier(name)} {attribute.data_type.value}"
                for name, attribute in _columns(relationship.attributes, context, warnings)
            ]
            junction_keys = [first_name + "_" + name for name, _ in first_key] + [
                second_name + "_" + name for name, _ in second_key
            ]
            definitions.append(
                "PRIMARY KEY (" + ", ".join(quote_identifier(name) for name in junction_keys) + ")"
            )
            statements.append(
                f"CREATE TABLE {quote_identifier(table_name)} (\n  "
                + ",\n  ".join(definitions)
                + "\n);"
            )
        else:
            many_index = 0 if second.cardinality is Cardinality.MANY else 1
            many = relationship.endpoints[many_index]
            one = relationship.endpoints[1 - many_index]
            target_table = table_names[many.entity_id]
            source_table = table_names[one.entity_id]
            source_keys = entity_keys[one.entity_id]
            for key_name, key_attribute in source_keys:
                column_name = f"{relationship.name}_{key_name}"
                statements.append(
                    f"ALTER TABLE {quote_identifier(target_table)} ADD COLUMN "
                    f"{quote_identifier(column_name)} {key_attribute.data_type.value} "
                    f"REFERENCES {quote_identifier(source_table)}({quote_identifier(key_name)});"
                )
            for name, attribute in _columns(relationship.attributes, context, warnings):
                statements.append(
                    f"ALTER TABLE {quote_identifier(target_table)} ADD COLUMN "
                    f"{quote_identifier(name)} {attribute.data_type.value};"
                )

    warning_report = ValidationReport.from_issues(schema.schema_version, warnings)
    return SqlGeneration("\n\n".join(statements) + "\n", tuple(warning_report.issues))
