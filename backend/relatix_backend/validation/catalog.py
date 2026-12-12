from dataclasses import dataclass

from ..domain.issues import IssueSeverity


@dataclass(frozen=True, slots=True)
class CatalogEntry:
    severity: IssueSeverity
    message: str


CATALOG: dict[str, CatalogEntry] = {
    "SCH001": CatalogEntry(IssueSeverity.ERROR, "Schema must contain at least one entity."),
    "SCH002": CatalogEntry(IssueSeverity.ERROR, "Entity names must be unique case-insensitively."),
    "SCH004": CatalogEntry(
        IssueSeverity.ERROR, "Attribute names must be unique case-insensitively within their owner."
    ),
    "SCH005": CatalogEntry(
        IssueSeverity.ERROR,
        "Every attribute parent and relationship endpoint must reference an existing element.",
    ),
    "SCH006": CatalogEntry(IssueSeverity.ERROR, "Entity has no attributes."),
    "SCH007": CatalogEntry(
        IssueSeverity.ERROR,
        "Names must be non-empty, at most 100 chars, without control characters.",
    ),
    "SCH008": CatalogEntry(IssueSeverity.ERROR, "Element IDs must be unique within the schema."),
    "ENT001": CatalogEntry(
        IssueSeverity.ERROR, "Strong entity must have at least one primary key attribute."
    ),
    "ENT002": CatalogEntry(
        IssueSeverity.ERROR, "Weak entity must have at least one partial key attribute."
    ),
    "ENT003": CatalogEntry(
        IssueSeverity.ERROR, "Weak entity must have exactly one identifying relationship."
    ),
    "ENT004": CatalogEntry(IssueSeverity.ERROR, "Weak entity has no strong owner."),
    "ENT005": CatalogEntry(IssueSeverity.ERROR, "Strong entity cannot use partial keys."),
    "ENT006": CatalogEntry(
        IssueSeverity.ERROR, "Weak entity cannot use primary keys; use partial keys."
    ),
    "ATTR001": CatalogEntry(
        IssueSeverity.ERROR, "Composite attribute must have at least one child."
    ),
    "ATTR002": CatalogEntry(
        IssueSeverity.ERROR, "Parent attribute must exist, be composite, and have the same owner."
    ),
    "ATTR003": CatalogEntry(
        IssueSeverity.ERROR, "Composite attribute hierarchy must not contain a cycle."
    ),
    "ATTR004": CatalogEntry(IssueSeverity.ERROR, "Only composite attributes may have children."),
    "ATTR005": CatalogEntry(
        IssueSeverity.ERROR, "Keys may only be assigned to simple leaf attributes."
    ),
    "ATTR006": CatalogEntry(
        IssueSeverity.ERROR, "Multivalued, derived, or composite attributes cannot be keys."
    ),
    "ATTR007": CatalogEntry(IssueSeverity.ERROR, "Relationship attributes cannot have key status."),
    "ATTR008": CatalogEntry(
        IssueSeverity.ERROR,
        "Foreign-key reference is missing, targets a missing element, or targets a non-key "
        "attribute.",
    ),
    "ATTR009": CatalogEntry(
        IssueSeverity.WARNING,
        "Foreign-key data type differs from referenced key; SQL uses referenced key type.",
    ),
    "ATTR010": CatalogEntry(
        IssueSeverity.ERROR, "Data-type configuration is invalid for the selected semantic type."
    ),
    "ATTR011": CatalogEntry(
        IssueSeverity.ERROR,
        "Foreign-key references are only valid on simple leaf entity attributes.",
    ),
    "REL001": CatalogEntry(IssueSeverity.ERROR, "Relationship must have exactly two endpoints."),
    "REL002": CatalogEntry(IssueSeverity.ERROR, "Endpoint entity must exist."),
    "REL003": CatalogEntry(
        IssueSeverity.ERROR,
        "Identifying relationship must have exactly one weak and one strong endpoint.",
    ),
    "REL004": CatalogEntry(
        IssueSeverity.ERROR,
        "Weak endpoint of an identifying relationship must use cardinality M "
        "and mandatory participation.",
    ),
    "REL005": CatalogEntry(IssueSeverity.WARNING, "Self-referencing relationship requires review."),
    "REL006": CatalogEntry(
        IssueSeverity.ERROR,
        "Identifying relationship cannot connect two strong entities or two weak entities.",
    ),
    "SQL001": CatalogEntry(
        IssueSeverity.WARNING, "Generated table name collision resolved deterministically."
    ),
    "SQL002": CatalogEntry(
        IssueSeverity.WARNING, "Generated column name collision resolved deterministically."
    ),
    "SQL003": CatalogEntry(IssueSeverity.WARNING, "Derived attribute omitted from SQL."),
    "SQL004": CatalogEntry(
        IssueSeverity.WARNING,
        "Mandatory participation is not enforceable by SQLite constraints for this mapping.",
    ),
}
