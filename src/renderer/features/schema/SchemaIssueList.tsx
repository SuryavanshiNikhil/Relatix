import type { JSX } from 'react'
import type { ValidationIssue } from '../../domain/schema/types'

interface SchemaIssueListProps {
  issues: ValidationIssue[]
  title?: string
}

export function SchemaIssueList({
  issues,
  title = 'Validation',
}: SchemaIssueListProps): JSX.Element {
  const errors = issues.filter((issue) => issue.severity === 'error').length
  const warnings = issues.filter((issue) => issue.severity === 'warning').length

  return (
    <section className="builder-card issue-list" aria-label="Validation issues">
      <h2>{title}</h2>
      <p className="builder-hint">
        {errors} error{errors === 1 ? '' : 's'} · {warnings} warning{warnings === 1 ? '' : 's'}
      </p>
      {issues.length === 0 ? (
        <p>No issues reported.</p>
      ) : (
        <ul>
          {issues.map((issue, index) => (
            <li key={`${issue.code}-${issue.target.id ?? 'schema'}-${index}`}>
              <strong>
                {issue.severity === 'error' ? 'Error' : 'Warning'} {issue.code}
              </strong>
              <span>{issue.message}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
