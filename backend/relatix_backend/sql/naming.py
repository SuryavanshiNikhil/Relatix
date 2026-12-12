def normalize_identifier(value: str) -> str:
    return (value.strip().strip("*").strip()) or "unnamed"


def quote_identifier(value: str) -> str:
    return '"' + value.replace('"', '""') + '"'


def unique_name(candidate: str, used: set[str]) -> tuple[str, bool]:
    normalized = candidate or "unnamed"
    existing = {value.casefold() for value in used}
    if normalized.casefold() not in existing:
        used.add(normalized)
        return normalized, False
    suffix = 2
    while f"{normalized}_{suffix}".casefold() in existing:
        suffix += 1
    resolved = f"{normalized}_{suffix}"
    used.add(resolved)
    return resolved, True
