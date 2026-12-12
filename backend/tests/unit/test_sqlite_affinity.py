from uuid import UUID

import pytest

from relatix_backend.domain.enums import DataType
from relatix_backend.domain.models import Attribute
from relatix_backend.domain.sqlite_affinity import (
    SQLITE_AFFINITY,
    attribute_sql_type,
    sqlite_affinity,
)

EXPECTED_AFFINITY = {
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


def test_affinity_table_covers_every_data_type() -> None:
    assert SQLITE_AFFINITY == EXPECTED_AFFINITY
    assert set(SQLITE_AFFINITY) == set(DataType)


@pytest.mark.parametrize(("data_type", "expected"), EXPECTED_AFFINITY.items())
def test_each_semantic_type_maps_to_the_sqlite_affinity(data_type: DataType, expected: str) -> None:
    assert sqlite_affinity(data_type) == expected


def test_length_precision_and_string_values_do_not_change_affinity() -> None:
    assert sqlite_affinity("VARCHAR") == "TEXT"
    assert sqlite_affinity("DECIMAL") == "NUMERIC"
    assert (
        attribute_sql_type(
            Attribute(
                id=UUID("00000000-0000-0000-0000-000000000001"),
                name="code",
                data_type=DataType.VARCHAR,
                length=36,
            )
        )
        == "TEXT"
    )
    assert (
        attribute_sql_type(
            Attribute(
                id=UUID("00000000-0000-0000-0000-000000000002"),
                name="price",
                data_type=DataType.DECIMAL,
                precision=12,
                scale=4,
            )
        )
        == "NUMERIC"
    )


def test_unknown_data_type_is_rejected() -> None:
    with pytest.raises(ValueError):
        sqlite_affinity("MONEY")
