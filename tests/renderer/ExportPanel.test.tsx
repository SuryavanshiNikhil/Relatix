import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ExportPanel } from '../../src/renderer/features/export/ExportPanel'
import { schemaEditorStore } from '../../src/renderer/store/schemaEditorStore'
import { preferencesStore } from '../../src/renderer/store/preferencesStore'
import type { ExportRequest } from '../../src/renderer/services/exportService'

const exportMock = vi.hoisted(() => vi.fn())

vi.mock('../../src/renderer/services/exportService', () => {
  class ExportServiceMock {
    export = exportMock
  }
  return { ExportService: ExportServiceMock }
})

describe('ExportPanel', () => {
  beforeEach(() => {
    preferencesStore.reset()
    exportMock.mockReset()
    exportMock.mockResolvedValue({
      ok: true,
      filePath: 'C:\\exports\\diagram.svg',
    })
    schemaEditorStore.newProject('Panel project')
  })

  it('exports the current editor state from the SVG button', async () => {
    const user = userEvent.setup()
    render(<ExportPanel />)

    await user.click(screen.getByRole('button', { name: 'Export SVG' }))

    expect(exportMock).toHaveBeenCalledTimes(1)
    const [request, state] = exportMock.mock.calls[0]! as [ExportRequest, unknown]
    expect(request).toEqual({
      format: 'svg',
      pngScale: undefined,
      pdfPageSize: undefined,
      pdfOrientation: undefined,
      diagramOptions: {
        includeAttributes: true,
        includeCardinality: true,
        includeDataTypes: false,
        includeKeys: true,
      },
    })
    expect(state).toMatchObject({
      projectName: 'Panel project',
      schema: schemaEditorStore.getState().schema,
      layout: schemaEditorStore.getState().layout,
      validation: schemaEditorStore.getState().validation,
    })
    expect(await screen.findByTestId('export-status')).toHaveTextContent('C:\\exports\\diagram.svg')
  })

  it('uses the selected PNG and PDF options', async () => {
    const user = userEvent.setup()
    render(<ExportPanel />)

    await user.selectOptions(screen.getByLabelText('PNG scale'), '3')
    await user.click(screen.getByRole('button', { name: 'Export PNG' }))
    await user.selectOptions(screen.getByLabelText('PDF page size'), 'Letter')
    await user.selectOptions(screen.getByLabelText('PDF orientation'), 'portrait')
    await user.click(screen.getByRole('button', { name: 'Export PDF' }))

    const pngRequest = exportMock.mock.calls[0]![0] as ExportRequest
    const pdfRequest = exportMock.mock.calls[1]![0] as ExportRequest
    expect(pngRequest).toMatchObject({ format: 'png', pngScale: 3 })
    expect(pdfRequest).toMatchObject({
      format: 'pdf',
      pdfPageSize: 'Letter',
      pdfOrientation: 'portrait',
    })
  })

  it('applies workspace content options to visual exports', async () => {
    const user = userEvent.setup()
    render(<ExportPanel variant="workspace" />)

    expect(screen.getByRole('region', { name: 'Export workspace' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Include attributes' }))
    await user.click(screen.getByRole('button', { name: 'Include data types' }))
    await user.click(screen.getByRole('button', { name: 'Export SVG' }))

    const request = exportMock.mock.calls[0]![0] as ExportRequest
    expect(request.diagramOptions).toEqual({
      includeAttributes: false,
      includeCardinality: true,
      includeDataTypes: true,
      includeKeys: true,
    })
    expect(screen.getAllByRole('button', { name: 'Export SVG' })).toHaveLength(1)
  })

  it('shows validation failures from SQL export as an alert', async () => {
    const user = userEvent.setup()
    exportMock.mockResolvedValue({
      ok: false,
      code: 'VALIDATION_FAILED',
      message: 'Fix validation errors before exporting SQL.',
      issues: [{ code: 'SCHEMA001' }],
    })
    render(<ExportPanel />)

    await user.click(screen.getByRole('button', { name: 'Export SQL' }))

    const alert = await screen.findByRole('alert')
    await waitFor(() => expect(alert).toHaveTextContent('VALIDATION_FAILED'))
    expect(alert).toHaveTextContent('1 validation issue remain')
  })
})
