import { randomUUID } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { IPC_CHANNELS } from '../shared/ipc'
import type {
  ApiResponse,
  ExportFileFilter,
  ExportOrientation,
  ExportPageSize,
  FileOpenResult,
  FileSaveResult,
  SaveExportInput,
} from '../preload/types'
import type { IpcMainLike } from './lifecycle'

const MAX_EXPORT_BYTES = 40 * 1024 * 1024
const MAX_IMPORT_BYTES = 10 * 1024 * 1024
const FORBIDDEN_NAME_PATTERN = /[<>:"/\\|?*\u0000-\u001F]/
const FORBIDDEN_SVG_PATTERN = /<script|javascript:|on[a-z]+\s*=|foreignObject|<image/i

export interface SaveDialogLike {
  showSaveDialog(options: {
    title: string
    defaultPath: string
    filters: ExportFileFilter[]
    properties: Array<'createDirectory' | 'showOverwriteConfirmation'>
  }): Promise<{ canceled: boolean; filePath?: string }>
}

export interface PrintToPdfOptions {
  pageSize: ExportPageSize
  landscape: boolean
  printBackground: boolean
  marginsType: number
  preferCSSPageSize: boolean
}

export interface PrintWindowLike {
  setContent(html: string): Promise<void> | void
  once(event: 'did-finish-load', listener: () => void): void
  printToPDF(options: PrintToPdfOptions): Promise<Uint8Array>
  close(): void
  isDestroyed(): boolean
}

export interface OpenDialogLike {
  showOpenDialog(options: {
    title: string
    filters: ExportFileFilter[]
    properties: Array<'openFile'>
  }): Promise<{ canceled: boolean; filePaths: string[] }>
}

export interface ExportManagerDependencies {
  ipcMain: IpcMainLike
  dialog: SaveDialogLike
  openDialog?: OpenDialogLike
  createPrintWindow: () => PrintWindowLike
  pdfTimeoutMs?: number
}

export interface ExportManager {
  registerIpc(): void
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function failure(status: number, code: string, message: string): ApiResponse<never> {
  return { ok: false, status, error: { code, message } }
}

function success<T>(data: T): ApiResponse<T> {
  return { ok: true, status: 200, data }
}

function normalizeName(value: unknown): string {
  if (typeof value !== 'string') {
    throw new Error('A file name is required.')
  }
  const name = value.trim()
  if (!name || name.length > 255 || FORBIDDEN_NAME_PATTERN.test(name)) {
    throw new Error('The suggested file name is not valid for Windows.')
  }
  return name
}

function normalizeFilters(value: unknown): ExportFileFilter[] {
  if (value === undefined) {
    return [{ name: 'All files', extensions: ['*'] }]
  }
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error('The export filters are malformed.')
  }
  return value.map((entry) => {
    if (
      !isRecord(entry) ||
      typeof entry.name !== 'string' ||
      !entry.name.trim() ||
      !Array.isArray(entry.extensions) ||
      entry.extensions.length === 0 ||
      entry.extensions.some((extension) => typeof extension !== 'string' || !extension)
    ) {
      throw new Error('The export filters are malformed.')
    }
    return { name: entry.name, extensions: entry.extensions as string[] }
  })
}

export function normalizeSaveExportInput(value: unknown): {
  suggestedName: string
  filters: ExportFileFilter[]
  content: Uint8Array
} {
  if (!isRecord(value)) {
    throw new Error('The export request is malformed.')
  }
  const suggestedName = normalizeName(value.suggestedName)
  const filters = normalizeFilters(value.filters)
  const hasText = typeof value.text === 'string'
  const hasBytes = value.bytes instanceof Uint8Array
  if (hasText === hasBytes) {
    throw new Error('Provide either text or bytes for the export.')
  }
  const content = hasText
    ? Buffer.from(value.text as string, 'utf8')
    : Buffer.from(value.bytes as Uint8Array)
  if (content.byteLength === 0) {
    throw new Error('The export content is empty.')
  }
  if (content.byteLength > MAX_EXPORT_BYTES) {
    throw new Error('The export is too large to write safely.')
  }
  return { suggestedName, filters, content }
}

export function createPdfPrintHtml(
  svgMarkup: string,
  pageSize: ExportPageSize,
  orientation: ExportOrientation,
): string {
  if (typeof svgMarkup !== 'string' || !svgMarkup.includes('<svg')) {
    throw new Error('The PDF print surface is empty or invalid.')
  }
  if (FORBIDDEN_SVG_PATTERN.test(svgMarkup)) {
    throw new Error('The PDF print surface contains unsupported markup.')
  }
  const svg = svgMarkup.replace(/^\s*<\?xml[^>]*\?>\s*/i, '')
  return [
    '<!doctype html>',
    '<html><head><meta charset="utf-8">',
    `<style>@page { size: ${pageSize} ${orientation}; margin: 0; } html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #fff; } svg { display: block; width: 100%; height: 100%; max-width: 100%; max-height: 100%; }</style>`,
    '</head><body>',
    svg,
    '</body></html>',
  ].join('')
}

function normalizePdfExportInput(value: unknown): {
  suggestedName: string
  html: string
  pageSize: ExportPageSize
  orientation: ExportOrientation
} {
  if (!isRecord(value)) {
    throw new Error('The PDF export request is malformed.')
  }
  const suggestedName = normalizeName(value.suggestedName)
  if (typeof value.svgMarkup !== 'string') {
    throw new Error('The PDF print surface is empty or invalid.')
  }
  if (value.pageSize !== 'A4' && value.pageSize !== 'Letter') {
    throw new Error('Choose A4 or Letter for the PDF page size.')
  }
  if (value.orientation !== 'portrait' && value.orientation !== 'landscape') {
    throw new Error('Choose portrait or landscape for the PDF orientation.')
  }
  return {
    suggestedName,
    html: createPdfPrintHtml(value.svgMarkup, value.pageSize, value.orientation),
    pageSize: value.pageSize,
    orientation: value.orientation,
  }
}

async function writeAtomically(target: string, content: Uint8Array): Promise<void> {
  const tempPath = path.join(path.dirname(target), `.${path.basename(target)}.${randomUUID()}.tmp`)
  try {
    await fs.writeFile(tempPath, content, { flag: 'wx' })
    await fs.rename(tempPath, target)
  } catch (error) {
    await fs.rm(tempPath, { force: true })
    throw error
  }
}

function e2eExportDirectory(): string | null {
  const configured = process.env.RELATIX_E2E_EXPORT_DIR
  return configured ? path.resolve(configured) : null
}

function e2eImportTarget(): string | null {
  if (process.env.RELATIX_E2E !== '1') {
    return null
  }
  const directory = e2eExportDirectory()
  return directory ? path.join(directory, 'import-target.json') : null
}

export function createExportManager(dependencies: ExportManagerDependencies): ExportManager {
  const { dialog, ipcMain, openDialog } = dependencies
  let registered = false

  const writeWithDialog = async (
    suggestedName: string,
    filters: ExportFileFilter[],
    content: Uint8Array,
  ): Promise<ApiResponse<FileSaveResult>> => {
    const e2eDirectory = e2eExportDirectory()
    if (e2eDirectory) {
      try {
        await fs.mkdir(e2eDirectory, { recursive: true })
        const target = path.join(e2eDirectory, suggestedName)
        await fs.rm(target, { force: true })
        await writeAtomically(target, content)
        return success({ canceled: false, filePath: target })
      } catch (error) {
        return failure(500, 'EXPORT_WRITE_FAILED', errorFromUnknown(error))
      }
    }
    try {
      const result = await dialog.showSaveDialog({
        title: 'Save Relatix export',
        defaultPath: suggestedName,
        filters,
        properties: ['createDirectory', 'showOverwriteConfirmation'],
      })
      if (result.canceled || !result.filePath) {
        return success({ canceled: true })
      }
      await writeAtomically(result.filePath, content)
      return success({ canceled: false, filePath: result.filePath })
    } catch (error) {
      return failure(500, 'EXPORT_WRITE_FAILED', errorFromUnknown(error))
    }
  }

  const save = async (input: SaveExportInput): Promise<ApiResponse<FileSaveResult>> => {
    let normalized: ReturnType<typeof normalizeSaveExportInput>
    try {
      normalized = normalizeSaveExportInput(input)
    } catch (error) {
      return failure(400, 'EXPORT_INVALID_REQUEST', errorFromUnknown(error))
    }
    return writeWithDialog(normalized.suggestedName, normalized.filters, normalized.content)
  }

  const exportPdf = async (input: unknown): Promise<ApiResponse<FileSaveResult>> => {
    let normalized: ReturnType<typeof normalizePdfExportInput>
    try {
      normalized = normalizePdfExportInput(input)
    } catch (error) {
      return failure(400, 'EXPORT_INVALID_REQUEST', errorFromUnknown(error))
    }

    const printWindow = dependencies.createPrintWindow()
    try {
      const bytes = await printPdf(
        printWindow,
        normalized.html,
        normalized.pageSize,
        normalized.orientation,
        dependencies.pdfTimeoutMs ?? 15000,
      )
      return await writeWithDialog(
        normalized.suggestedName,
        [{ name: 'PDF document', extensions: ['pdf'] }],
        bytes,
      )
    } catch (error) {
      return failure(500, 'EXPORT_PDF_FAILED', errorFromUnknown(error))
    } finally {
      if (!printWindow.isDestroyed()) {
        printWindow.close()
      }
    }
  }

  const openJson = async (): Promise<ApiResponse<FileOpenResult>> => {
    const e2eTarget = e2eImportTarget()
    let selectedPath: string | undefined
    if (e2eTarget) {
      try {
        const text = await fs.readFile(e2eTarget, 'utf8')
        return success({ canceled: false, filePath: e2eTarget, text })
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          return success({ canceled: true })
        }
        return failure(500, 'IMPORT_READ_FAILED', errorFromUnknown(error))
      }
    }
    if (!openDialog) {
      return failure(501, 'IMPORT_DIALOG_UNAVAILABLE', 'Native file import is unavailable.')
    }
    try {
      const result = await openDialog.showOpenDialog({
        title: 'Import Relatix project',
        filters: [{ name: 'Relatix project export', extensions: ['json'] }],
        properties: ['openFile'],
      })
      if (result.canceled) {
        return success({ canceled: true })
      }
      selectedPath = result.filePaths[0]
    } catch (error) {
      return failure(500, 'IMPORT_DIALOG_FAILED', errorFromUnknown(error))
    }
    if (!selectedPath || path.extname(selectedPath).toLowerCase() !== '.json') {
      return failure(400, 'IMPORT_INVALID_FILE', 'Select a Relatix JSON project export (.json).')
    }
    try {
      const bytes = await fs.readFile(selectedPath)
      if (bytes.byteLength === 0) {
        return success({ canceled: false, filePath: selectedPath, text: '' })
      }
      if (bytes.byteLength > MAX_IMPORT_BYTES) {
        return failure(400, 'IMPORT_FILE_TOO_LARGE', 'The selected file is too large to import.')
      }
      return success({ canceled: false, filePath: selectedPath, text: bytes.toString('utf8') })
    } catch (error) {
      return failure(500, 'IMPORT_READ_FAILED', errorFromUnknown(error))
    }
  }

  const registerIpc = (): void => {
    if (registered) {
      return
    }
    ipcMain.handle(IPC_CHANNELS.fileSave, (_event, input: unknown) =>
      save(input as SaveExportInput),
    )
    ipcMain.handle(IPC_CHANNELS.fileExportPdf, (_event, input: unknown) => exportPdf(input))
    ipcMain.handle(IPC_CHANNELS.fileOpenJson, () => openJson())
    registered = true
  }

  return { registerIpc }
}

async function printPdf(
  printWindow: PrintWindowLike,
  html: string,
  pageSize: ExportPageSize,
  orientation: ExportOrientation,
  timeoutMs: number,
): Promise<Uint8Array> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const ready = new Promise<void>((resolve, reject) => {
      timer = setTimeout(
        () => reject(new Error('The PDF print surface did not load in time.')),
        timeoutMs,
      )
      printWindow.once('did-finish-load', () => {
        if (timer !== undefined) {
          clearTimeout(timer)
        }
        resolve()
      })
    })
    await printWindow.setContent(html)
    await ready
    const bytes = await printWindow.printToPDF({
      pageSize,
      landscape: orientation === 'landscape',
      printBackground: true,
      marginsType: 0,
      preferCSSPageSize: true,
    })
    if (bytes.byteLength === 0) {
      throw new Error('The PDF print surface produced an empty document.')
    }
    return bytes
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer)
    }
  }
}

function errorFromUnknown(value: unknown): string {
  return value instanceof Error ? value.message : 'The export could not be completed.'
}
