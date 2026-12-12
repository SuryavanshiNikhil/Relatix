import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiResponse, FileSaveResult, SaveExportInput } from '../../src/preload/types'
import { ExportService, type ExportDocumentState } from '../../src/renderer/services/exportService'
import type { FileService } from '../../src/renderer/services/fileService'
import type { SqlGenerationResult, SqlService } from '../../src/renderer/services/sqlService'
import { createExportFixture } from './exportFixtures'

const rasterizeSvgToPng = vi.hoisted(() => vi.fn())

vi.mock('../../src/renderer/domain/export/pngRasterizer', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../src/renderer/domain/export/pngRasterizer')>()
  return { ...actual, rasterizeSvgToPng }
})

function saved(filePath: string): ApiResponse<FileSaveResult> {
  return { ok: true, status: 200, data: { canceled: false, filePath } }
}

function fileServiceStub() {
  return {
    save: vi.fn().mockResolvedValue(saved('C:\\exports\\out')),
    exportPdf: vi.fn().mockResolvedValue(saved('C:\\exports\\out.pdf')),
  }
}

function sqlServiceStub(result: ApiResponse<SqlGenerationResult>) {
  return { generate: vi.fn().mockResolvedValue(result) }
}

function sqlResult(sql = 'SELECT 1;'): ApiResponse<SqlGenerationResult> {
  return {
    ok: true,
    status: 200,
    data: {
      sql,
      warnings: [
        {
          code: 'SQL003',
          message: 'SQLite cannot enforce mandatory participation on M:M relationships.',
          severity: 'warning',
          target: { kind: 'relationship', id: 'relationship-1' },
        },
      ],
      validation: null,
    },
  }
}

describe('ExportService', () => {
  beforeEach(() => {
    rasterizeSvgToPng.mockReset()
    rasterizeSvgToPng.mockResolvedValue(new Uint8Array([137, 80, 78, 71]))
  })

  it('exports the current diagram as standalone SVG text', async () => {
    const file = fileServiceStub()
    const service = new ExportService({ fileService: file as unknown as FileService })
    const fixture = createExportFixture()

    const outcome = await service.export({ format: 'svg' }, fixture)

    expect(outcome).toMatchObject({ ok: true, filePath: 'C:\\exports\\out' })
    const input = file.save.mock.calls[0]![0] as SaveExportInput
    expect(input.suggestedName).toBe('University_export.svg')
    expect(input.filters?.[0]?.extensions).toEqual(['svg'])
    expect(input.text ?? '').toContain('<svg xmlns="http://www.w3.org/2000/svg"')
    expect(input.text ?? '').not.toContain('>1:M</text>')
    expect(input.text ?? '').toContain('>1</text>')
    expect(input.text ?? '').toContain('>M</text>')
  })

  it('applies diagram options to SVG export', async () => {
    const file = fileServiceStub()
    const service = new ExportService({ fileService: file as unknown as FileService })

    await service.export(
      { format: 'svg', diagramOptions: { includeCardinality: false } },
      createExportFixture(),
    )

    const input = file.save.mock.calls[0]![0] as SaveExportInput
    expect(input.text ?? '').not.toContain('>M</text>')
    expect(input.text ?? '').toContain('>Places</text>')
  })

  it('exports PNG at the selected scale', async () => {
    const file = fileServiceStub()
    const service = new ExportService({ fileService: file as unknown as FileService })
    const fixture = createExportFixture()

    const outcome = await service.export({ format: 'png', pngScale: 3 }, fixture)

    expect(outcome.ok).toBe(true)
    expect(rasterizeSvgToPng).toHaveBeenCalledTimes(1)
    expect(rasterizeSvgToPng.mock.calls[0]![1]).toBe(3)
    const input = file.save.mock.calls[0]![0] as SaveExportInput
    expect(input.suggestedName).toBe('University_export.png')
    expect(input.bytes).toEqual(new Uint8Array([137, 80, 78, 71]))
  })

  it('applies diagram options to the SVG rasterized for PNG', async () => {
    const file = fileServiceStub()
    const service = new ExportService({ fileService: file as unknown as FileService })

    await service.export(
      { format: 'png', pngScale: 2, diagramOptions: { includeCardinality: false } },
      createExportFixture(),
    )

    const svg = rasterizeSvgToPng.mock.calls[0]![0] as string
    expect(svg).not.toContain('>M</text>')
    expect(svg).toContain('>Places</text>')
  })

  it('rejects an invalid PNG scale before rasterizing', async () => {
    const file = fileServiceStub()
    const service = new ExportService({ fileService: file as unknown as FileService })

    const outcome = await service.export({ format: 'png', pngScale: 4 as 2 }, createExportFixture())

    expect(outcome).toMatchObject({ ok: false, code: 'EXPORT_INVALID_SCALE' })
    expect(rasterizeSvgToPng).not.toHaveBeenCalled()
    expect(file.save).not.toHaveBeenCalled()
  })

  it('sends the vector SVG print surface and PDF options to Electron main', async () => {
    const file = fileServiceStub()
    const service = new ExportService({ fileService: file as unknown as FileService })
    const fixture = createExportFixture()

    const outcome = await service.export(
      { format: 'pdf', pdfPageSize: 'Letter', pdfOrientation: 'portrait' },
      fixture,
    )

    expect(outcome.ok).toBe(true)
    expect(file.exportPdf).toHaveBeenCalledWith(
      'University_export.pdf',
      expect.stringContaining('<svg'),
      'Letter',
      'portrait',
    )
  })

  it('applies diagram options to the vector PDF print surface', async () => {
    const file = fileServiceStub()
    const service = new ExportService({ fileService: file as unknown as FileService })

    await service.export(
      { format: 'pdf', diagramOptions: { includeCardinality: false } },
      createExportFixture(),
    )

    const svg = file.exportPdf.mock.calls[0]![1] as string
    expect(svg).not.toContain('>M</text>')
    expect(svg).toContain('>Places</text>')
  })

  it('rasterizes the same PNG bytes for the same diagram at any editor zoom or pan', async () => {
    const file = fileServiceStub()
    const service = new ExportService({ fileService: file as unknown as FileService })
    const fixture = createExportFixture()

    await service.export({ format: 'png', pngScale: 2 }, fixture)
    await service.export(
      { format: 'png', pngScale: 2 },
      {
        ...fixture,
        layout: { ...fixture.layout, viewport: { zoom: 3.5, panX: -1200, panY: 900 } },
      },
    )

    const baseline = rasterizeSvgToPng.mock.calls[0]![0] as string
    const transformed = rasterizeSvgToPng.mock.calls[1]![0] as string
    expect(transformed).toBe(baseline)
    expect(transformed).not.toContain('transform="translate')
  })

  it('sends the same vector PDF print surface at any editor zoom or pan', async () => {
    const file = fileServiceStub()
    const service = new ExportService({ fileService: file as unknown as FileService })
    const fixture = createExportFixture()

    await service.export({ format: 'pdf' }, fixture)
    await service.export(
      { format: 'pdf' },
      {
        ...fixture,
        layout: { ...fixture.layout, viewport: { zoom: 0.5, panX: 400, panY: -250 } },
      },
    )

    const baseline = file.exportPdf.mock.calls[0]![1] as string
    const transformed = file.exportPdf.mock.calls[1]![1] as string
    expect(transformed).toBe(baseline)
    expect(transformed).not.toContain('transform="translate')
  })

  it('exports schema and layout versions as JSON', async () => {
    const file = fileServiceStub()
    const service = new ExportService({ fileService: file as unknown as FileService })
    const fixture = createExportFixture()

    await service.export({ format: 'json' }, fixture)

    const input = file.save.mock.calls[0]![0] as SaveExportInput
    expect(input.suggestedName).toBe('University_export.json')
    expect(JSON.parse(input.text ?? '')).toMatchObject({
      exportKind: 'relatix-project',
      exportVersion: 1,
      schema: { schemaVersion: 1 },
      layout: { layoutVersion: 1 },
    })
  })

  it('exports backend SQL and surfaces SQL warnings', async () => {
    const file = fileServiceStub()
    const sql = sqlServiceStub(sqlResult())
    const service = new ExportService({
      fileService: file as unknown as FileService,
      sqlService: sql as unknown as SqlService,
    })

    const outcome = await service.export({ format: 'sql' }, createExportFixture())

    expect(outcome).toMatchObject({ ok: true, warnings: [{ code: 'SQL003' }] })
    expect(sql.generate).toHaveBeenCalledTimes(1)
    const input = file.save.mock.calls[0]![0] as SaveExportInput
    expect(input.suggestedName).toBe('University_export.sql')
    expect(input.text ?? '').toBe('SELECT 1;')
  })

  it('blocks SQL export when validation errors are present', async () => {
    const file = fileServiceStub()
    const sql = sqlServiceStub(sqlResult())
    const service = new ExportService({
      fileService: file as unknown as FileService,
      sqlService: sql as unknown as SqlService,
    })
    const fixture = createExportFixture({
      validation: {
        schemaVersion: 1,
        issues: [],
        errorCount: 1,
        warningCount: 0,
        isValid: false,
      },
    })

    const outcome = await service.export({ format: 'sql' }, fixture)

    expect(outcome).toMatchObject({ ok: false, code: 'VALIDATION_FAILED' })
    expect(sql.generate).not.toHaveBeenCalled()
    expect(file.save).not.toHaveBeenCalled()
  })

  it('maps validation errors from the SQL endpoint into the outcome', async () => {
    const file = fileServiceStub()
    const issue = {
      code: 'SCHEMA001',
      message: 'Schema is invalid.',
      severity: 'error' as const,
      target: { kind: 'schema' as const },
    }
    const sql = sqlServiceStub({
      ok: false,
      status: 422,
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Schema is invalid.',
        details: { issues: [issue] },
      },
    })
    const service = new ExportService({
      fileService: file as unknown as FileService,
      sqlService: sql as unknown as SqlService,
    })

    const outcome = await service.export({ format: 'sql' }, createExportFixture())

    expect(outcome).toMatchObject({ ok: false, code: 'VALIDATION_FAILED', issues: [issue] })
    expect(file.save).not.toHaveBeenCalled()
  })

  it('reports canceled native writes without treating them as failures', async () => {
    const file = fileServiceStub()
    file.save.mockResolvedValue({ ok: true, status: 200, data: { canceled: true } })
    const service = new ExportService({ fileService: file as unknown as FileService })

    const outcome = await service.export({ format: 'svg' }, createExportFixture())

    expect(outcome).toEqual({ ok: true, canceled: true, filePath: undefined })
  })

  it('uses the draft project name when no saved project exists', async () => {
    const file = fileServiceStub()
    const service = new ExportService({ fileService: file as unknown as FileService })
    const fixture: ExportDocumentState = {
      ...createExportFixture(),
      project: null,
      projectName: 'Draft: Diagram',
    }

    await service.export({ format: 'svg' }, fixture)

    expect((file.save.mock.calls[0]![0] as SaveExportInput).suggestedName).toBe('Draft_Diagram.svg')
  })
})
