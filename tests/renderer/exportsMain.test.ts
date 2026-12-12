import { promises as fs } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SaveExportInput } from '../../src/preload/types'
import { IPC_CHANNELS } from '../../src/shared/ipc'
import {
  createExportManager,
  type PrintWindowLike,
  type PrintToPdfOptions,
} from '../../src/main/exports'
import type { IpcMainLike } from '../../src/main/lifecycle'

type Handler = (event: unknown, ...args: unknown[]) => unknown

let tempDirectory: string

beforeEach(async () => {
  tempDirectory = await fs.mkdtemp(path.join(tmpdir(), 'relatix-export-'))
})

afterEach(async () => {
  await fs.rm(tempDirectory, { recursive: true, force: true })
})

function harness(
  options: { canceled?: boolean; printWindow?: PrintWindowLike; pdfTimeoutMs?: number } = {},
) {
  const handlers = new Map<string, Handler>()
  const ipcMain = {
    handle: vi.fn((channel: string, listener: Handler) => {
      handlers.set(channel, listener)
    }),
    on: vi.fn(),
    removeListener: vi.fn(),
  } as unknown as IpcMainLike
  const dialog = {
    showSaveDialog: vi
      .fn()
      .mockResolvedValue(
        options.canceled
          ? { canceled: true }
          : { canceled: false, filePath: path.join(tempDirectory, 'export.svg') },
      ),
  }
  const createPrintWindow = vi.fn(() => options.printWindow ?? createFakePrintWindow())
  const manager = createExportManager({
    ipcMain,
    dialog,
    createPrintWindow,
    pdfTimeoutMs: options.pdfTimeoutMs ?? 1000,
  })
  manager.registerIpc()

  return {
    dialog,
    createPrintWindow,
    invoke: async (channel: string, input: unknown) =>
      (await handlers.get(channel)?.({}, input)) as {
        ok: boolean
        data?: unknown
        error?: { code: string; message: string }
      },
  }
}

function createFakePrintWindow() {
  const listeners: Array<() => void> = []
  return {
    setContent: vi.fn().mockImplementation(() => {
      listeners.splice(0).forEach((listener) => listener())
    }),
    once: vi.fn((_event: string, listener: () => void) => {
      listeners.push(listener)
    }),
    printToPDF: vi.fn().mockResolvedValue(Buffer.from('%PDF-1.4 test')),
    close: vi.fn(),
    isDestroyed: vi.fn().mockReturnValue(false),
  }
}

describe('main-process exports', () => {
  it('writes validated text exports atomically through the native IPC handler', async () => {
    const target = path.join(tempDirectory, 'diagram.svg')
    const app = harness()
    app.dialog.showSaveDialog.mockResolvedValue({ canceled: false, filePath: target })

    const response = await app.invoke(IPC_CHANNELS.fileSave, {
      suggestedName: 'diagram.svg',
      filters: [{ name: 'SVG diagram', extensions: ['svg'] }],
      text: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
    } satisfies SaveExportInput)

    expect(response).toMatchObject({ ok: true, data: { canceled: false, filePath: target } })
    expect(await fs.readFile(target, 'utf8')).toContain('<svg')
    expect(await fs.readdir(tempDirectory)).toEqual(['diagram.svg'])
  })

  it('does not write when the native save dialog is canceled', async () => {
    const app = harness({ canceled: true })

    const response = await app.invoke(IPC_CHANNELS.fileSave, {
      suggestedName: 'diagram.svg',
      filters: [{ name: 'SVG diagram', extensions: ['svg'] }],
      text: '<svg></svg>',
    } satisfies SaveExportInput)

    expect(response).toMatchObject({ ok: true, data: { canceled: true } })
    expect(await fs.readdir(tempDirectory)).toEqual([])
  })

  it('rejects malformed export requests before opening a dialog', async () => {
    const app = harness()

    const response = await app.invoke(IPC_CHANNELS.fileSave, {
      suggestedName: '../unsafe.svg',
      filters: [{ name: 'SVG diagram', extensions: ['svg'] }],
      text: '<svg></svg>',
    })

    expect(response).toMatchObject({ ok: false, error: { code: 'EXPORT_INVALID_REQUEST' } })
    expect(app.dialog.showSaveDialog).not.toHaveBeenCalled()
  })

  it('prints a sanitized vector surface to PDF and writes the resulting bytes', async () => {
    const printWindow = createFakePrintWindow()
    const app = harness({ printWindow })
    const target = path.join(tempDirectory, 'diagram.pdf')
    app.dialog.showSaveDialog.mockResolvedValue({ canceled: false, filePath: target })

    const response = await app.invoke(IPC_CHANNELS.fileExportPdf, {
      suggestedName: 'diagram.pdf',
      svgMarkup: '<?xml version="1.0"?><svg><rect/></svg>',
      pageSize: 'Letter',
      orientation: 'portrait',
    })

    expect(response).toMatchObject({ ok: true, data: { canceled: false, filePath: target } })
    expect(printWindow.setContent).toHaveBeenCalledWith(
      expect.stringContaining('@page { size: Letter portrait; margin: 0; }'),
    )
    expect(printWindow.printToPDF).toHaveBeenCalledWith({
      pageSize: 'Letter',
      landscape: false,
      printBackground: true,
      marginsType: 0,
      preferCSSPageSize: true,
    } satisfies PrintToPdfOptions)
    expect(printWindow.close).toHaveBeenCalled()
    expect(await fs.readFile(target, 'utf8')).toContain('%PDF-1.4')
  })

  it('reports PDF print failures without leaving the load timer pending', async () => {
    const printWindow = createFakePrintWindow()
    printWindow.setContent.mockRejectedValueOnce(new Error('print surface unavailable'))
    const app = harness({ printWindow, pdfTimeoutMs: 20 })

    const response = await app.invoke(IPC_CHANNELS.fileExportPdf, {
      suggestedName: 'diagram.pdf',
      svgMarkup: '<svg><rect/></svg>',
      pageSize: 'A4',
      orientation: 'landscape',
    })

    expect(response).toMatchObject({ ok: false, error: { code: 'EXPORT_PDF_FAILED' } })
    expect(printWindow.close).toHaveBeenCalled()
  })

  it('rejects unsafe PDF markup before creating a print window', async () => {
    const app = harness()

    const response = await app.invoke(IPC_CHANNELS.fileExportPdf, {
      suggestedName: 'diagram.pdf',
      svgMarkup: '<svg><foreignObject /></svg>',
      pageSize: 'A4',
      orientation: 'landscape',
    })

    expect(response).toMatchObject({ ok: false, error: { code: 'EXPORT_INVALID_REQUEST' } })
    expect(app.createPrintWindow).not.toHaveBeenCalled()
    expect(app.dialog.showSaveDialog).not.toHaveBeenCalled()
  })
})
