"""Deterministic mapping from semantic data types to SQLite storage affinity.

Every generated column type passes through this table so the SQL generator and
validation agree on what SQLite considers compatible. The mapping is
intentionally independent of column length/precision: SQLite affinity is
category-based, so ``VARCHAR(36)`` and ``TEXT`` both become ``TEXT``.
"""

from .enums import DataType
from .models import Attribute

SQLITE_AFFINITY: dict[DataType, str] = {
    DataType.VARCHAR: "TEXT",
    DataType.CHAR: "TEXT",
    DataType.TEXT: "TEXT",
    DataType.EMAIL: "TEXT",
    DataType.INT: "INTEGER",
    DataType.BIGINT: "INTEGER",
    DataType.SMALLINT: "INTEGER",
    DataType.INTEGER: "INTEGER",
    DataType.REAL: "REAL",
    DataType.FLOAT: "REAL",
    DataType.DOUBLE: "REAL",
    DataType.DECIMAL: "NUMERIC",
    DataType.NUMERIC: "NUMERIC",
    DataType.DATE: "NUMERIC",
    DataType.DATETIME: "NUMERIC",
    DataType.TIME: "NUMERIC",
    DataType.TIMESTAMP: "NUMERIC",
    DataType.BOOLEAN: "NUMERIC",
    DataType.BLOB: "BLOB",
}


def sqlite_affinity(data_type: DataType | str) -> str:
    """Return the SQLite affinity keyword for a semantic data type."""

    return SQLITE_AFFINITY[DataType(data_type)]


def attribute_sql_type(attribute: Attribute) -> str:
    """Return the SQLite column type emitted for an attribute."""

    return sqlite_affinity(attribute.data_type)
