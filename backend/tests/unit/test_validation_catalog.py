from relatix_backend.domain.issues import IssueSeverity
from relatix_backend.validation.catalog import CATALOG


def test_approved_catalog_is_complete_and_sql_codes_are_warnings() -> None:
    expected = [
        "SCH001",
        "SCH002",
        "SCH004",
        "SCH005",
        "SCH006",
        "SCH007",
        "SCH008",
        "ENT001",
        "ENT002",
        "ENT003",
        "ENT004",
        "ENT005",
        "ENT006",
        "ATTR001",
        "ATTR002",
        "ATTR003",
        "ATTR004",
        "ATTR005",
        "ATTR006",
        "ATTR007",
        "ATTR008",
        "ATTR009",
        "ATTR010",
        "ATTR011",
        "REL001",
        "REL002",
        "REL003",
        "REL004",
        "REL005",
        "REL006",
        "SQL001",
        "SQL002",
        "SQL003",
        "SQL004",
    ]
    assert list(CATALOG) == expected
    assert CATALOG["REL005"].severity is IssueSeverity.WARNING
    assert CATALOG["ATTR009"].severity is IssueSeverity.WARNING
    assert all(CATALOG[code].severity is IssueSeverity.WARNING for code in expected[-4:])
    assert all(
        CATALOG[code].severity is IssueSeverity.ERROR
        for code in expected[:-4]
        if code not in {"REL005", "ATTR009"}
    )
