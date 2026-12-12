from dataclasses import dataclass
from uuid import UUID

from ..domain.enums import AttributeKind, Cardinality, EntityKind, Participation
from ..domain.issues import IssueTarget, IssueTargetKind, ValidationIssue, ValidationReport
from ..domain.models import Attribute, Entity, Relationship, SchemaDocument
from ..domain.sqlite_affinity import attribute_sql_type
from ..rules.context import RuleContext, build_rule_context
from ..validation.catalog import CATALOG
from ..validation.engine import validate_schema
from .naming import normalize_identifier, quote_identifier, unique_name


@dataclass(frozen=True, slots=True)
class SqlGeneration:
    sql: str
    warnings: tuple[ValidationIssue, ...]


def _warning(
    code: str,
    target: IssueTarget,
    detail: str | None = None,
    hint: str | None = None,
) -> ValidationIssue:
    entry = CATALOG[code]
    return ValidationIssue(
        code=code,
        severity=entry.severity,
        message=entry.message if detail is None else f"{entry.message} {detail}",
        target=target,
        hint=hint,
    )


def _sql_name(
    candidate: str,
    used: set[str],
    warnings: list[ValidationIssue],
    target: IssueTarget,
    code: str,
) -> str:
    normalized = normalize_identifier(candidate)
    name, collision = unique_name(normalized, used)
    if normalized != candidate or collision:
        warnings.append(_warning(code, target, f"Name '{candidate}' was emitted as '{name}'."))
    return name


def _relationship_entity_names(relationship: Relationship, context: RuleContext) -> list[str]:
    names: list[str] = []
    for endpoint in relationship.endpoints:
        entity = context.entity_by_id.get(endpoint.entity_id)
        names.append(entity.name if entity else "unknown")
    return names


def _relationship_table_name(
    relationship: Relationship,
    context: RuleContext,
    used: set[str],
    warnings: list[ValidationIssue],
) -> str:
    """Allocate a table name for an M:M relationship and warn when it changes.

    Only relationships that actually produce a junction table call this helper, so
    SQL001 always describes a real generated table. The original relationship name is
    never modified; the resolved name is returned for SQL emission only.
    """
    normalized = normalize_identifier(relationship.name)
    name, collision = unique_name(normalized, used)
    if normalized == relationship.name and not collision:
        return name

    entity_names = _relationship_entity_names(relationship, context)
    if len(entity_names) == 2:
        label = (
            f"Relationship '{relationship.name}' between "
            f"'{entity_names[0]}' and '{entity_names[1]}'"
        )
    else:
        label = f"Relationship '{relationship.name}'"

    if collision and normalized != relationship.name:
        detail = f"{label} was normalized and emitted as table '{name}' to avoid a name collision."
    elif collision:
        detail = f"{label} was emitted as table '{name}' to avoid a name collision."
    else:
        detail = f"{label} was emitted as table '{name}'."

    if len(entity_names) == 2:
        mapping = (
            f"Original relationship '{relationship.name}' "
            f"({entity_names[0]} to {entity_names[1]}, id: {relationship.id}) "
            f"maps to table '{name}'."
        )
    else:
        mapping = (
            f"Original relationship '{relationship.name}' (id: {relationship.id}) "
            f"maps to table '{name}'."
        )
    warnings.append(
        _warning(
            "SQL001",
            IssueTarget(kind=IssueTargetKind.RELATIONSHIP, id=relationship.id),
            detail,
            hint=mapping,
        )
    )
    return name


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
    used: set[str] | None = None,
) -> list[tuple[str, Attribute]]:
    used = used if used is not None else set()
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
        name = _sql_name(
            attribute.name,
            used,
            warnings,
            IssueTarget(kind=IssueTargetKind.ATTRIBUTE, id=attribute.id),
            "SQL002",
        )
        result.append((name, attribute))
    return result


def _multivalued_attributes(attributes: list[Attribute]) -> list[Attribute]:
    return [attribute for attribute in attributes if attribute.kind is AttributeKind.MULTIVALUED]


def _identifying_relationship(entity: Entity, context: RuleContext) -> Relationship | None:
    if entity.kind is not EntityKind.WEAK:
        return None
    for relationship in context.schema.relationships:
        if relationship.identifying and any(
            endpoint.entity_id == entity.id for endpoint in relationship.endpoints
        ):
            return relationship
    return None


def _relationship_mapping_warning(
    relationship: Relationship, context: RuleContext
) -> ValidationIssue | None:
    if len(relationship.endpoints) != 2:
        return None
    target = IssueTarget(kind=IssueTargetKind.RELATIONSHIP, id=relationship.id)
    summary = context.cardinality_summaries.get(relationship.id)
    if summary == "M:M":
        if any(
            endpoint.participation is Participation.MANDATORY for endpoint in relationship.endpoints
        ):
            return _warning("SQL004", target)
    elif summary == "1:1":
        mandatory_indexes = [
            index
            for index, endpoint in enumerate(relationship.endpoints)
            if endpoint.participation is Participation.MANDATORY
        ]
        holder_index = mandatory_indexes[0] if len(mandatory_indexes) == 1 else 1
        non_holder_index = 1 - holder_index
        if relationship.endpoints[non_holder_index].participation is Participation.MANDATORY:
            return _warning("SQL004", target)
    return None


def _mapping_warnings(schema: SchemaDocument, context: RuleContext) -> list[ValidationIssue]:
    warnings: list[ValidationIssue] = []
    used_tables: set[str] = set()
    for entity in schema.entities:
        entity_table = _sql_name(
            entity.name,
            used_tables,
            warnings,
            IssueTarget(kind=IssueTargetKind.ENTITY, id=entity.id),
            "SQL001",
        )
        _columns(entity.attributes, context, warnings)
        identifying = _identifying_relationship(entity, context)
        if identifying:
            _columns(identifying.attributes, context, warnings)
        # Multivalued helper tables share the table namespace with entity and
        # relationship tables, so reserve them in the same order as generation.
        for attribute in _multivalued_attributes(entity.attributes):
            attribute_target = IssueTarget(kind=IssueTargetKind.ATTRIBUTE, id=attribute.id)
            attribute_name = _sql_name(
                attribute.name, set(), warnings, attribute_target, "SQL002"
            )
            _sql_name(
                f"{entity_table}_{attribute_name}",
                used_tables,
                warnings,
                attribute_target,
                "SQL001",
            )
    for relationship in schema.relationships:
        if relationship.identifying:
            continue
        if context.cardinality_summaries.get(relationship.id) == "M:M":
            _relationship_table_name(relationship, context, used_tables, warnings)
        _columns(relationship.attributes, context, warnings)
        warning = _relationship_mapping_warning(relationship, context)
        if warning:
            warnings.append(warning)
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
    owner_table: str,
    attributes: list[tuple[str, Attribute]],
    key_columns: list[tuple[str, Attribute]],
    warnings: list[ValidationIssue],
) -> None:
    for attribute_name, attribute in attributes:
        target = IssueTarget(kind=IssueTargetKind.ATTRIBUTE, id=attribute.id)
        table_name = _sql_name(
            f"{owner_table}_{attribute_name}", used_tables, warnings, target, "SQL001"
        )
        used_columns = {name for name, _ in key_columns}
        value_name = _sql_name("value", used_columns, warnings, target, "SQL002")
        definitions = [
            f"{quote_identifier(name)} {attribute_sql_type(key)} NOT NULL"
            for name, key in key_columns
        ]
        definitions.append(
            f"{quote_identifier(value_name)} {attribute_sql_type(attribute)} NOT NULL"
        )
        primary_key = ", ".join(
            [quote_identifier(name) for name, _ in key_columns] + [quote_identifier(value_name)]
        )
        definitions.append(f"PRIMARY KEY ({primary_key})")
        if key_columns:
            definitions.append(
                "FOREIGN KEY ("
                + ", ".join(quote_identifier(name) for name, _ in key_columns)
                + ") REFERENCES "
                + quote_identifier(owner_table)
                + " ("
                + ", ".join(quote_identifier(name) for name, _ in key_columns)
                + ")"
            )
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
    warnings: list[ValidationIssue] = []
    used_tables: set[str] = set()
    used_indexes: set[str] = set()
    used_columns: dict[UUID, set[str]] = {}
    table_names: dict[UUID, str] = {}
    relationship_names: dict[UUID, str] = {}
    entity_columns: dict[UUID, list[tuple[str, Attribute]]] = {}
    entity_keys: dict[UUID, list[tuple[str, Attribute]]] = {}
    weak_owner_columns: dict[UUID, dict[UUID, str]] = {}
    statements = ["PRAGMA foreign_keys = ON;"]

    for entity in schema.entities:
        table_name = _sql_name(
            entity.name,
            used_tables,
            warnings,
            IssueTarget(kind=IssueTargetKind.ENTITY, id=entity.id),
            "SQL001",
        )
        table_names[entity.id] = table_name
        used_columns[entity.id] = set()
        columns: list[tuple[str, Attribute]] = []
        owner = _owner_entity(entity, context)
        owner_columns: dict[UUID, str] = {}
        if owner is not None:
            owner_keys = {key.id for key in _entity_key(owner, context)}
            for name, attribute in _columns(owner.attributes, context, warnings):
                if attribute.id not in owner_keys:
                    continue
                emitted = _sql_name(
                    f"owner_{name}",
                    used_columns[entity.id],
                    warnings,
                    IssueTarget(kind=IssueTargetKind.ATTRIBUTE, id=attribute.id),
                    "SQL002",
                )
                owner_columns[attribute.id] = emitted
                columns.append((emitted, attribute))
        weak_owner_columns[entity.id] = owner_columns
        columns += _columns(entity.attributes, context, warnings, used_columns[entity.id])
        identifying = _identifying_relationship(entity, context)
        if identifying:
            columns += _columns(identifying.attributes, context, warnings, used_columns[entity.id])
        entity_columns[entity.id] = columns
        entity_keys[entity.id] = _key_column_names(entity, columns, context)

    mandatory_fk_attributes: set[UUID] = set()
    for relationship in schema.relationships:
        if len(relationship.endpoints) != 2 or relationship.identifying:
            continue
        summary = context.cardinality_summaries.get(relationship.id)
        if summary == "1:M":
            many_indexes = [
                index
                for index, endpoint in enumerate(relationship.endpoints)
                if endpoint.cardinality is Cardinality.MANY
            ]
            many_index = many_indexes[0] if many_indexes else 1
            many = relationship.endpoints[many_index]
            one = relationship.endpoints[1 - many_index]
            if many.participation is Participation.MANDATORY:
                one_key_ids = {key.id for _, key in entity_keys.get(one.entity_id, [])}
                many_entity = context.entity_by_id.get(many.entity_id)
                for attribute in many_entity.attributes if many_entity else []:
                    if (
                        getattr(attribute, "key_status", None) == "foreign"
                        and getattr(attribute, "foreign_key_entity_id", None) == one.entity_id
                        and getattr(attribute, "foreign_key_attribute_id", None) in one_key_ids
                    ):
                        mandatory_fk_attributes.add(attribute.id)
        elif summary == "1:1":
            mandatory_indexes = [
                index
                for index, endpoint in enumerate(relationship.endpoints)
                if endpoint.participation is Participation.MANDATORY
            ]
            holder_index = mandatory_indexes[0] if len(mandatory_indexes) == 1 else 1
            holder = relationship.endpoints[holder_index]
            source = relationship.endpoints[1 - holder_index]
            if holder.participation is Participation.MANDATORY:
                source_key_ids = {key.id for _, key in entity_keys.get(source.entity_id, [])}
                holder_entity = context.entity_by_id.get(holder.entity_id)
                for attribute in holder_entity.attributes if holder_entity else []:
                    if (
                        getattr(attribute, "key_status", None) == "foreign"
                        and getattr(attribute, "foreign_key_entity_id", None) == source.entity_id
                        and getattr(attribute, "foreign_key_attribute_id", None) in source_key_ids
                    ):
                        mandatory_fk_attributes.add(attribute.id)

    def _effective_data_type(attribute: Attribute) -> str:
        if getattr(attribute, "key_status", None) == "foreign":
            ref_entity_id = getattr(attribute, "foreign_key_entity_id", None)
            ref_attribute_id = getattr(attribute, "foreign_key_attribute_id", None)
            if ref_entity_id is not None and ref_attribute_id is not None:
                ref_attr = next(
                    (
                        ref
                        for _, ref in entity_columns.get(ref_entity_id, [])
                        if ref.id == ref_attribute_id
                    ),
                    None,
                )
                if ref_attr is not None:
                    return attribute_sql_type(ref_attr)
        return attribute_sql_type(attribute)

    for entity in schema.entities:
        columns = entity_columns[entity.id]
        key_columns = entity_keys[entity.id]
        key_ids = {key.id for _, key in key_columns}
        definitions = [
            f"{quote_identifier(name)} {_effective_data_type(attribute)}"
            + (
                " NOT NULL"
                if attribute.id in key_ids or attribute.id in mandatory_fk_attributes
                else ""
            )
            for name, attribute in columns
        ]
        if key_columns:
            definitions.append(
                "PRIMARY KEY (" + ", ".join(quote_identifier(name) for name, _ in key_columns) + ")"
            )
        owner = _owner_entity(entity, context)
        if owner is not None:
            owner_key_columns = [
                weak_owner_columns[entity.id][key.id]
                for _, key in entity_keys[owner.id]
                if key.id in weak_owner_columns[entity.id]
            ]
            if owner_key_columns and len(owner_key_columns) == len(entity_keys[owner.id]):
                definitions.append(
                    "FOREIGN KEY ("
                    + ", ".join(quote_identifier(name) for name in owner_key_columns)
                    + ") REFERENCES "
                    + quote_identifier(table_names[owner.id])
                    + " ("
                    + ", ".join(quote_identifier(name) for name, _ in entity_keys[owner.id])
                    + ")"
                )
        for column_name, attribute in columns:
            if getattr(attribute, "key_status", None) == "unique":
                definitions.append(f"UNIQUE ({quote_identifier(column_name)})")
            if getattr(attribute, "key_status", None) != "foreign":
                continue
            ref_entity_id = getattr(attribute, "foreign_key_entity_id", None)
            ref_attribute_id = getattr(attribute, "foreign_key_attribute_id", None)
            if ref_entity_id not in table_names or ref_attribute_id is None:
                continue
            ref_name = next(
                (
                    name
                    for name, ref_attr in entity_columns.get(ref_entity_id, [])
                    if ref_attr.id == ref_attribute_id
                ),
                None,
            )
            if ref_name is None:
                continue
            definitions.append(
                "FOREIGN KEY ("
                + quote_identifier(column_name)
                + ") REFERENCES "
                + quote_identifier(table_names[ref_entity_id])
                + " ("
                + quote_identifier(ref_name)
                + ")"
            )
        statements.append(
            f"CREATE TABLE {quote_identifier(table_names[entity.id])} (\n  "
            + ",\n  ".join(definitions)
            + "\n);"
        )
        multivalued = [
            (
                _sql_name(
                    attribute.name,
                    set(),
                    warnings,
                    IssueTarget(kind=IssueTargetKind.ATTRIBUTE, id=attribute.id),
                    "SQL002",
                ),
                attribute,
            )
            for attribute in _multivalued_attributes(entity.attributes)
        ]
        _create_multivalued_table(
            statements,
            used_tables,
            table_names[entity.id],
            multivalued,
            key_columns,
            warnings,
        )

    for relationship in schema.relationships:
        if len(relationship.endpoints) != 2 or any(
            endpoint.entity_id not in table_names for endpoint in relationship.endpoints
        ):
            continue
        warning = _relationship_mapping_warning(relationship, context)
        if warning:
            warnings.append(warning)
        if relationship.identifying:
            continue
        first, second = relationship.endpoints
        summary = context.cardinality_summaries.get(relationship.id)
        target = IssueTarget(kind=IssueTargetKind.RELATIONSHIP, id=relationship.id)
        # Only M:M relationships generate a table, so only they participate in the
        # table-name namespace and emit SQL001 table-collision warnings.
        if summary == "M:M":
            relationship_name = _relationship_table_name(
                relationship, context, used_tables, warnings
            )
        else:
            relationship_name = normalize_identifier(relationship.name)
        relationship_names[relationship.id] = relationship_name

        if summary == "M:M":
            first_name = table_names[first.entity_id]
            second_name = table_names[second.entity_id]
            first_key = entity_keys[first.entity_id]
            second_key = entity_keys[second.entity_id]
            junction_columns: set[str] = set()
            first_fk_names = [
                _sql_name(
                    f"{first_name}_{name}",
                    junction_columns,
                    warnings,
                    target,
                    "SQL002",
                )
                for name, _ in first_key
            ]
            second_fk_names = [
                _sql_name(
                    f"{second_name}_{name}",
                    junction_columns,
                    warnings,
                    target,
                    "SQL002",
                )
                for name, _ in second_key
            ]
            definitions = [
                f"{quote_identifier(name)} {attribute_sql_type(attribute)} NOT NULL"
                for name, attribute in zip(
                    first_fk_names, [key for _, key in first_key], strict=True
                )
            ] + [
                f"{quote_identifier(name)} {attribute_sql_type(attribute)} NOT NULL"
                for name, attribute in zip(
                    second_fk_names, [key for _, key in second_key], strict=True
                )
            ]
            definitions += [
                f"{quote_identifier(name)} {attribute_sql_type(attribute)}"
                for name, attribute in _columns(
                    relationship.attributes, context, warnings, junction_columns
                )
            ]
            junction_keys = first_fk_names + second_fk_names
            definitions.append(
                "PRIMARY KEY (" + ", ".join(quote_identifier(name) for name in junction_keys) + ")"
            )
            definitions.append(
                "FOREIGN KEY ("
                + ", ".join(quote_identifier(name) for name in first_fk_names)
                + ") REFERENCES "
                + quote_identifier(first_name)
                + " ("
                + ", ".join(quote_identifier(name) for name, _ in first_key)
                + ")"
            )
            definitions.append(
                "FOREIGN KEY ("
                + ", ".join(quote_identifier(name) for name in second_fk_names)
                + ") REFERENCES "
                + quote_identifier(second_name)
                + " ("
                + ", ".join(quote_identifier(name) for name, _ in second_key)
                + ")"
            )
            statements.append(
                f"CREATE TABLE {quote_identifier(relationship_name)} (\n  "
                + ",\n  ".join(definitions)
                + "\n);"
            )
        elif summary == "1:1":
            mandatory_indexes = [
                index
                for index, endpoint in enumerate(relationship.endpoints)
                if endpoint.participation is Participation.MANDATORY
            ]
            holder_index = mandatory_indexes[0] if len(mandatory_indexes) == 1 else 1
            holder = relationship.endpoints[holder_index]
            source = relationship.endpoints[1 - holder_index]
            holder_table = table_names[holder.entity_id]
            source_table = table_names[source.entity_id]
            source_keys = entity_keys[source.entity_id]
            holder_mandatory = holder.participation is Participation.MANDATORY
            foreign_columns: list[str] = []
            holder_entity = context.entity_by_id.get(holder.entity_id)
            for key_name, key_attribute in source_keys:
                explicit_fk = None
                if holder_entity is not None:
                    explicit_fk = next(
                        (
                            attribute
                            for attribute in holder_entity.attributes
                            if getattr(attribute, "key_status", None) == "foreign"
                            and getattr(attribute, "foreign_key_entity_id", None)
                            == source.entity_id
                            and getattr(attribute, "foreign_key_attribute_id", None)
                            == key_attribute.id
                        ),
                        None,
                    )
                if explicit_fk is not None:
                    existing_name = next(
                        (
                            name
                            for name, attr in entity_columns.get(holder.entity_id, [])
                            if attr.id == explicit_fk.id
                        ),
                        None,
                    )
                    if existing_name is not None:
                        foreign_columns.append(existing_name)
                        continue
                preferred_name = (
                    key_name
                    if key_name.casefold()
                    not in {name.casefold() for name in used_columns[holder.entity_id]}
                    else f"{relationship_name}_{key_name}"
                )
                column_name = _sql_name(
                    preferred_name,
                    used_columns[holder.entity_id],
                    warnings,
                    target,
                    "SQL002",
                )
                foreign_columns.append(column_name)
                nullability = " NOT NULL" if holder_mandatory else ""
                statements.append(
                    f"ALTER TABLE {quote_identifier(holder_table)} ADD COLUMN "
                    f"{quote_identifier(column_name)} {attribute_sql_type(key_attribute)}"
                    + nullability
                    + f" REFERENCES {quote_identifier(source_table)} "
                    + f"({quote_identifier(key_name)});"
                )
            for name, attribute in _columns(
                relationship.attributes,
                context,
                warnings,
                used_columns[holder.entity_id],
            ):
                statements.append(
                    f"ALTER TABLE {quote_identifier(holder_table)} ADD COLUMN "
                    f"{quote_identifier(name)} {attribute_sql_type(attribute)};"
                )
            if foreign_columns:
                index_name = _sql_name(
                    f"{relationship_name}_unique_fk", used_indexes, warnings, target, "SQL002"
                )
                statements.append(
                    f"CREATE UNIQUE INDEX {quote_identifier(index_name)} "
                    f"ON {quote_identifier(holder_table)} "
                    "(" + ", ".join(quote_identifier(name) for name in foreign_columns) + ");"
                )
        else:
            many_indexes = [
                index
                for index, endpoint in enumerate(relationship.endpoints)
                if endpoint.cardinality is Cardinality.MANY
            ]
            many_index = many_indexes[0] if many_indexes else 1
            many = relationship.endpoints[many_index]
            one = relationship.endpoints[1 - many_index]
            target_table = table_names[many.entity_id]
            source_table = table_names[one.entity_id]
            source_keys = entity_keys[one.entity_id]
            many_mandatory = many.participation is Participation.MANDATORY
            many_entity = context.entity_by_id.get(many.entity_id)
            one_entity = context.entity_by_id.get(one.entity_id)
            one_key_ids = {key.id for _, key in entity_keys.get(one.entity_id, [])}
            many_key_ids = {key.id for _, key in entity_keys.get(many.entity_id, [])}
            forward_explicit = any(
                getattr(attribute, "key_status", None) == "foreign"
                and getattr(attribute, "foreign_key_entity_id", None) == one.entity_id
                and getattr(attribute, "foreign_key_attribute_id", None) in one_key_ids
                for attribute in (many_entity.attributes if many_entity else [])
            )
            reverse_explicit = any(
                getattr(attribute, "key_status", None) == "foreign"
                and getattr(attribute, "foreign_key_entity_id", None) == many.entity_id
                and getattr(attribute, "foreign_key_attribute_id", None) in many_key_ids
                for attribute in (one_entity.attributes if one_entity else [])
            )
            skip_derived_fk = reverse_explicit and not forward_explicit
            for key_name, key_attribute in source_keys:
                explicit_fk = None
                if many_entity is not None:
                    explicit_fk = next(
                        (
                            attribute
                            for attribute in many_entity.attributes
                            if getattr(attribute, "key_status", None) == "foreign"
                            and getattr(attribute, "foreign_key_entity_id", None) == one.entity_id
                            and getattr(attribute, "foreign_key_attribute_id", None)
                            == key_attribute.id
                        ),
                        None,
                    )
                if explicit_fk is not None or skip_derived_fk:
                    continue
                preferred_name = (
                    key_name
                    if key_name.casefold()
                    not in {name.casefold() for name in used_columns[many.entity_id]}
                    else f"{relationship_name}_{key_name}"
                )
                column_name = _sql_name(
                    preferred_name,
                    used_columns[many.entity_id],
                    warnings,
                    target,
                    "SQL002",
                )
                nullability = " NOT NULL" if many_mandatory else ""
                statements.append(
                    f"ALTER TABLE {quote_identifier(target_table)} ADD COLUMN "
                    f"{quote_identifier(column_name)} {attribute_sql_type(key_attribute)}"
                    + nullability
                    + f" REFERENCES {quote_identifier(source_table)} "
                    + f"({quote_identifier(key_name)});"
                )
            for name, attribute in _columns(
                relationship.attributes,
                context,
                warnings,
                used_columns[many.entity_id],
            ):
                statements.append(
                    f"ALTER TABLE {quote_identifier(target_table)} ADD COLUMN "
                    f"{quote_identifier(name)} {attribute_sql_type(attribute)};"
                )

    warning_report = ValidationReport.from_issues(schema.schema_version, warnings)
    return SqlGeneration("\n\n".join(statements) + "\n", tuple(warning_report.issues))
