import type { ApiResponse } from '../../preload/types'
import type { ValidationIssue, ValidationReport } from '../domain/schema/types'
import type { SchemaDocument } from '../domain/schema/types'

export interface SqlGenerationResult {
  sql: string
  warnings: ValidationIssue[]
  validation: ValidationReport | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export class SqlService {
  async generate(schema: SchemaDocument): Promise<ApiResponse<SqlGenerationResult>> {
    const response = await window.relatix.api.request<unknown>({
      method: 'POST',
      path: '/api/v1/sql/generate',
      body: schema,
    })
    if (!response.ok) {
      return response
    }
    if (!isRecord(response.data) || typeof response.data.sql !== 'string') {
      return {
        ok: false,
        status: 502,
        error: {
          code: 'INVALID_SQL_RESPONSE',
          message: 'The backend returned an invalid SQL generation response.',
        },
      }
    }
    return {
      ok: true,
      status: response.status,
      data: {
        sql: response.data.sql,
        warnings: Array.isArray(response.data.warnings)
          ? (response.data.warnings as ValidationIssue[])
          : [],
        validation: isRecord(response.data.validation)
          ? (response.data.validation as unknown as ValidationReport)
          : null,
      },
    }
  }
}
