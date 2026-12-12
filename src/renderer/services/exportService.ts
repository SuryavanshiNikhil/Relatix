import type {
  ApiResponse,
  ExportOrientation,
  ExportPageSize,
  FileSaveResult,
  ProjectRecord,
} from '../../preload/types'
import { buildPdfPrintHtml } from '../domain/export/pdfPrintSurface'
import { sanitizeExportBaseName } from '../domain/export/names'
import { isPngScale, rasterizeSvgToPng, type PngScale } from '../domain/export/pngRasterizer'
import { serializeProjectExport } from '../domain/export/projectExport'
import { serializeChenSvg, type ChenSvgOptions } from '../domain/layout/serializeChenSvg'
import type {
  LayoutDocument,
  SchemaDocument,
  ValidationIssue,
  ValidationReport,
} from '../domain/schema/types'
import { FileService } from './fileService'
import { SqlService } from './sqlService'
import { issuesFromError } from './validationService'

export type ExportFormat = 'svg' | 'png' | 'pdf' | 'json' | 'sql'

export interface ExportRequest {
  format: ExportFormat
  pngScale?: PngScale
  pdfPageSize?: ExportPageSize
  pdfOrientation?: ExportOrientation
  diagramOptions?: ChenSvgOptions
}

export interface ExportDocumentState {
  project: ProjectRecord | null
  projectName: string
  schema: SchemaDocument
  layout: LayoutDocument
  validation: ValidationReport | null
}

export interface ExportOutcome {
  ok: boolean
  canceled?: boolean
  filePath?: string
  code?: string
  message?: string
  issues?: ValidationIssue[]
  warnings?: ValidationIssue[]
}

export interface ExportServiceDependencies {
  fileService?: FileService
  sqlService?: SqlService
}

const SVG_FILTER = [{ name: 'SVG diagram', extensions: ['svg'] }]
const PNG_FILTER = [{ name: 'PNG image', extensions: ['png'] }]
const JSON_FILTER = [{ name: 'JSON document', extensions: ['json'] }]
const SQL_FILTER = [{ name: 'SQL script', extensions: ['sql'] }]

export class ExportService {
  private readonly fileService: FileService
  private readonly sqlService: SqlService

  constructor(dependencies: ExportServiceDependencies = {}) {
    this.fileService = dependencies.fileService ?? new FileService()
    this.sqlService = dependencies.sqlService ?? new SqlService()
  }

  async export(request: ExportRequest, state: ExportDocumentState): Promise<ExportOutcome> {
    try {
      switch (request.format) {
        case 'svg':
          return await this.exportSvg(state, request.diagramOptions)
        case 'png':
          return await this.exportPng(request.pngScale ?? 2, state, request.diagramOptions)
        case 'pdf':
          return await this.exportPdf(
            request.pdfPageSize ?? 'A4',
            request.pdfOrientation ?? 'landscape',
            state,
            request.diagramOptions,
          )
        case 'json':
          return await this.exportJson(state)
        case 'sql':
          return await this.exportSql(state)
      }
    } catch (error) {
      return {
        ok: false,
        code: 'EXPORT_FAILED',
        message: error instanceof Error ? error.message : 'The export could not be completed.',
      }
    }
  }

  private async exportSvg(
    state: ExportDocumentState,
    options?: ChenSvgOptions,
  ): Promise<ExportOutcome> {
    const svg = serializeChenSvg(state.schema, state.layout, options)
    return this.saveText(`${this.baseName(state)}.svg`, svg, SVG_FILTER)
  }

  private async exportPng(
    scale: PngScale,
    state: ExportDocumentState,
    options?: ChenSvgOptions,
  ): Promise<ExportOutcome> {
    if (!isPngScale(scale)) {
      return { ok: false, code: 'EXPORT_INVALID_SCALE', message: 'Choose 1x, 2x, or 3x.' }
    }
    const svg = serializeChenSvg(state.schema, state.layout, options)
    const bytes = await rasterizeSvgToPng(svg, scale)
    return this.saveBytes(`${this.baseName(state)}.png`, bytes, PNG_FILTER)
  }

  private async exportPdf(
    pageSize: ExportPageSize,
    orientation: ExportOrientation,
    state: ExportDocumentState,
    options?: ChenSvgOptions,
  ): Promise<ExportOutcome> {
    const svg = serializeChenSvg(state.schema, state.layout, options)
    buildPdfPrintHtml(svg, pageSize, orientation)
    return this.fromResponse(
      await this.fileService.exportPdf(`${this.baseName(state)}.pdf`, svg, pageSize, orientation),
    )
  }

  private async exportJson(state: ExportDocumentState): Promise<ExportOutcome> {
    const json = serializeProjectExport(state.project, state.schema, state.layout)
    return this.saveText(`${this.baseName(state)}.json`, json, JSON_FILTER)
  }

  private async exportSql(state: ExportDocumentState): Promise<ExportOutcome> {
    if (state.validation && !state.validation.isValid) {
      return {
        ok: false,
        code: 'VALIDATION_FAILED',
        message: 'Fix validation errors before exporting SQL.',
        issues: state.validation.issues,
      }
    }
    const response = await this.sqlService.generate(state.schema)
    if (!response.ok) {
      return {
        ok: false,
        code: response.error.code,
        message: response.error.message,
        issues: issuesFromError(response.error),
      }
    }
    const outcome = await this.saveText(
      `${this.baseName(state)}.sql`,
      response.data.sql,
      SQL_FILTER,
    )
    return { ...outcome, warnings: response.data.warnings }
  }

  private async saveText(
    suggestedName: string,
    text: string,
    filters: Array<{ name: string; extensions: string[] }>,
  ): Promise<ExportOutcome> {
    return this.fromResponse(await this.fileService.save({ suggestedName, filters, text }))
  }

  private async saveBytes(
    suggestedName: string,
    bytes: Uint8Array,
    filters: Array<{ name: string; extensions: string[] }>,
  ): Promise<ExportOutcome> {
    return this.fromResponse(await this.fileService.save({ suggestedName, filters, bytes }))
  }

  private fromResponse(response: ApiResponse<FileSaveResult>): ExportOutcome {
    if (!response.ok) {
      return {
        ok: false,
        code: response.error.code,
        message: response.error.message,
        issues: issuesFromError(response.error),
      }
    }
    return {
      ok: true,
      canceled: response.data.canceled,
      filePath: response.data.filePath,
    }
  }

  private baseName(state: ExportDocumentState): string {
    return sanitizeExportBaseName(state.projectName || state.project?.name || 'relatix-export')
  }
}
