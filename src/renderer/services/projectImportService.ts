import type { ApiFailure, ApiResponse, ProjectRecord, ProjectSummary } from '../../preload/types'
import {
  analyzeImportConflicts,
  buildFallbackLayout,
  parseProjectExportDocument,
  proposeImportName,
  type ImportConflict,
  type ParsedProjectImport,
} from '../domain/import/projectImport'
import type { LayoutDocument } from '../domain/schema/types'
import { projectStore } from '../store/projectStore'

export type ImportPreparation =
  | { ok: false; code: string; message: string }
  | {
      ok: true
      parsed: ParsedProjectImport
      conflict: ImportConflict
      proposedName: string
    }

export type ImportCommitResult =
  | { ok: false; code: string; message: string }
  | {
      ok: true
      project: ProjectRecord
      layoutFallbackReason: string | null
      renamed: boolean
    }

function firstMessages(details: unknown, key: string, limit = 3): string[] {
  if (typeof details !== 'object' || details === null) {
    return []
  }
  const collection = (details as Record<string, unknown>)[key]
  if (!Array.isArray(collection)) {
    return []
  }
  return collection
    .map((entry) => {
      if (typeof entry === 'string') {
        return entry
      }
      if (typeof entry === 'object' && entry !== null && 'message' in entry) {
        return String((entry as Record<string, unknown>).message)
      }
      return ''
    })
    .filter(Boolean)
    .slice(0, limit)
}

function describeFailure(failure: ApiFailure): {
  code: string
  message: string
  invalidLayout: boolean
} {
  const { code, message, details } = failure.error
  if (code === 'VALIDATION_FAILED') {
    const issues = firstMessages(details, 'issues')
    return {
      code,
      message: issues.length
        ? `The imported project has validation errors: ${issues.join(' ')}`
        : 'The imported project has validation errors.',
      invalidLayout: false,
    }
  }
  if (code === 'INVALID_LAYOUT') {
    const errors = firstMessages(details, 'errors')
    return {
      code,
      message: errors.length ? errors.join(' ') : 'Diagram layout is invalid.',
      invalidLayout: true,
    }
  }
  if (failure.status === 422) {
    return {
      code,
      message:
        'The imported file contains unsupported or invalid canonical schema fields. Export the project again from this Relatix version and retry.',
      invalidLayout: false,
    }
  }
  return { code, message, invalidLayout: false }
}

export class ProjectImportService {
  prepare(text: string, projects: readonly ProjectSummary[]): ImportPreparation {
    const parsed = parseProjectExportDocument(text)
    if (!parsed.ok) {
      return parsed
    }
    return {
      ok: true,
      parsed,
      conflict: analyzeImportConflicts(parsed.document, projects),
      proposedName: proposeImportName(parsed.name, projects),
    }
  }

  async commit(
    parsed: ParsedProjectImport,
    name: string,
    priorLayoutFallbackReason: string | null = null,
  ): Promise<ImportCommitResult> {
    const renamed = name !== parsed.name
    const attempt = async (
      layout: LayoutDocument,
      layoutReason: string | null = null,
    ): Promise<{ response: ApiResponse<ProjectRecord>; layoutReason: string | null }> => {
      const response = await projectStore.createUnadopted({
        name,
        description: parsed.description,
        schema: parsed.document.schema,
        layout,
      })
      return { response, layoutReason }
    }

    const { response, layoutReason } = await attempt(
      parsed.document.layout,
      priorLayoutFallbackReason,
    )
    if (response.ok) {
      return {
        ok: true,
        project: response.data,
        layoutFallbackReason: layoutReason,
        renamed,
      }
    }

    const failure = describeFailure(response)
    if (failure.invalidLayout) {
      const fallback = buildFallbackLayout(parsed.document.schema)
      const reason = `The exported diagram layout was invalid (${failure.message}); a fresh layout was generated from the schema.`
      const retry = await attempt(fallback, reason)
      if (retry.response.ok) {
        return {
          ok: true,
          project: retry.response.data,
          layoutFallbackReason: retry.layoutReason,
          renamed,
        }
      }
    }

    projectStore.clearError()
    return { ok: false, code: failure.code, message: failure.message }
  }
}
