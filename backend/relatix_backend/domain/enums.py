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
    FOREIGN = "foreign"
    UNIQUE = "unique"


class DataType(StrEnum):
    VARCHAR = "VARCHAR"
    CHAR = "CHAR"
    INT = "INT"
    BIGINT = "BIGINT"
    SMALLINT = "SMALLINT"
    DECIMAL = "DECIMAL"
    FLOAT = "FLOAT"
    DOUBLE = "DOUBLE"
    DATE = "DATE"
    TIME = "TIME"
    DATETIME = "DATETIME"
    TIMESTAMP = "TIMESTAMP"
    BOOLEAN = "BOOLEAN"
    EMAIL = "EMAIL"
    TEXT = "TEXT"
    # Legacy compatibility for schemas created before D-18.
    INTEGER = "INTEGER"
    REAL = "REAL"
    BLOB = "BLOB"
    NUMERIC = "NUMERIC"


# Backward-compatible alias; generated OpenAPI name will follow DataType.
SQLiteAffinity = DataType


class Cardinality(StrEnum):
    ONE = "1"
    MANY = "M"


class Participation(StrEnum):
    OPTIONAL = "optional"
    MANDATORY = "mandatory"
