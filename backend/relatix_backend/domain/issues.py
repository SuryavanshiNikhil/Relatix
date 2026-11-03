from enum import StrEnum
from uuid import UUID

from pydantic import Field

from .models import DomainModel


class IssueSeverity(StrEnum):
    ERROR = "error"
    WARNING = "warning"


class IssueTargetKind(StrEnum):
    SCHEMA = "schema"
    ENTITY = "entity"
    ATTRIBUTE = "attribute"
    RELATIONSHIP = "relationship"
    ENDPOINT = "endpoint"


class IssueTarget(DomainModel):
    kind: IssueTargetKind
    id: UUID | None = None
    owner_kind: str | None = None
    owner_id: UUID | None = None
    collection: str | None = None
    collection_index: int | None = None
    endpoint_index: int | None = None


class ValidationIssue(DomainModel):
    code: str
    severity: IssueSeverity
    message: str
    target: IssueTarget
    related_ids: list[UUID] = Field(default_factory=list)
    hint: str | None = None

    def identity(self) -> tuple[object, ...]:
        return (
            self.code,
            self.severity,
            self.target.kind,
            self.target.id,
            self.target.owner_kind,
            self.target.owner_id,
            self.target.collection,
            self.target.collection_index,
            self.target.endpoint_index,
            tuple(sorted(self.related_ids, key=str)),
        )


class ValidationReport(DomainModel):
    schema_version: int
    issues: list[ValidationIssue] = Field(default_factory=list)
    error_count: int = 0
    warning_count: int = 0
    is_valid: bool = True

    @classmethod
    def from_issues(cls, schema_version: int, issues: list[ValidationIssue]) -> "ValidationReport":
        unique: dict[tuple[object, ...], ValidationIssue] = {}
        for issue in issues:
            unique.setdefault(issue.identity(), issue)
        ordered = sorted(
            unique.values(),
            key=lambda issue: (
                issue.code,
                issue.severity,
                issue.target.kind,
                str(issue.target.id or ""),
                str(issue.target.owner_kind or ""),
                str(issue.target.owner_id or ""),
                issue.target.collection or "",
                issue.target.collection_index if issue.target.collection_index is not None else -1,
                issue.target.endpoint_index if issue.target.endpoint_index is not None else -1,
                tuple(str(value) for value in sorted(issue.related_ids, key=str)),
            ),
        )
        errors = sum(issue.severity is IssueSeverity.ERROR for issue in ordered)
        warnings = len(ordered) - errors
        return cls(
            schema_version=schema_version,
            issues=ordered,
            error_count=errors,
            warning_count=warnings,
            is_valid=errors == 0,
        )
