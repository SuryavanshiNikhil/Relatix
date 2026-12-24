import { describe, expect, it, vi } from 'vitest'
import { FileService } from '../../src/renderer/services/fileService'

describe('FileService', () => {
  it('reports unavailable native exports when the bridge is absent', async () => {
    window.relatix = { api: { request: vi.fn() } }

    const response = await new FileService().save({
      suggestedName: 'diagram.svg',
      filters: [{ name: 'SVG diagram', extensions: ['svg'] }],
      text: '<svg></svg>',
    })

    expect(response).toMatchObject({
      ok: false,
      error: { code: 'FILE_EXPORT_UNAVAILABLE' },
    })
  })

  it('delegates PDF exports to the native file bridge', async () => {
    const exportPdf = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      data: { canceled: false, filePath: 'C:\\exports\\diagram.pdf' },
    })
    window.relatix = {
      api: { request: vi.fn() },
      file: { save: vi.fn(), exportPdf, openJson: vi.fn() },
    }

    const response = await new FileService().exportPdf(
      'diagram.pdf',
      '<svg></svg>',
      'A4',
      'landscape',
    )

    expect(exportPdf).toHaveBeenCalledWith({
      suggestedName: 'diagram.pdf',
      svgMarkup: '<svg></svg>',
      pageSize: 'A4',
      orientation: 'landscape',
    })
    expect(response).toMatchObject({ ok: true })
  })
})
