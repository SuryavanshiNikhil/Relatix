import type { ApiErrorPayload, ApiResponse } from '../../preload/types'
import type { ValidationIssue, ValidationReport } from '../domain/schema/types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export class ValidationService {
  validate(schema: unknown): Promise<ApiResponse<ValidationReport>> {
    return window.relatix.api.request<ValidationReport>({
      method: 'POST',
      path: '/api/v1/validate',
      body: schema,
    })
  }
}

export function issuesFromError(error: ApiErrorPayload | undefined): ValidationIssue[] {
  if (!error || !isRecord(error.details) || !Array.isArray(error.details.issues)) {
    return []
  }
  return error.details.issues.filter(isRecord) as unknown as ValidationIssue[]
}

export function reportFromIssues(issues: ValidationIssue[]): ValidationReport {
  const errorCount = issues.filter((issue) => issue.severity === 'error').length
  const warningCount = issues.filter((issue) => issue.severity === 'warning').length
  return {
    schemaVersion: 1,
    issues,
    errorCount,
    warningCount,
    isValid: errorCount === 0,
  }
}
