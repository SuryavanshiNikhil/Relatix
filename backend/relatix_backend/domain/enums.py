from enum import StrEnum


class EntityKind(StrEnum):
    STRONG = "strong"
    WEAK = "weak"


class AttributeKind(StrEnum):
    SIMPLE = "simple"
    COMPOSITE = "composite"
    MULTIVALUED = "multivalued"
    DERIVED = "derived"


class KeyStatus(StrEnum):
    NONE = "none"
    PRIMARY = "primary"
    PARTIAL = "partial"


class SQLiteAffinity(StrEnum):
    TEXT = "TEXT"
    INTEGER = "INTEGER"
    REAL = "REAL"
    BLOB = "BLOB"
    NUMERIC = "NUMERIC"


class Cardinality(StrEnum):
    ONE = "1"
    MANY = "M"


class Participation(StrEnum):
    OPTIONAL = "optional"
    MANDATORY = "mandatory"
