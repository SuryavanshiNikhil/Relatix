import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '../shared/ipc'
import type {
  ApiRequest,
  ApiResponse,
  AppDocumentState,
  AppLifecycleApi,
  ExportPdfInput,
  FileApi,
  FileOpenResult,
  FileSaveResult,
  LifecycleResult,
  RecoveryApi,
  RecoveryInspection,
  RecoverySummary,
  RecoverySnapshot,
  RecoveryWriteInput,
  RelatixApi,
  SaveExportInput,
} from './types'

function unavailableResult(message: string): LifecycleResult {
  return { ok: false, message }
}

function registerLifecycleHandler(
  channel: string,
  resultChannel: string,
  handler: () => Promise<LifecycleResult | void>,
): () => void {
  const listener = async (_event: unknown, requestId: string) => {
    let result: LifecycleResult
    try {
      const value = await handler()
      result = value ?? { ok: true }
    } catch (error) {
      result = unavailableResult(
        error instanceof Error ? error.message : 'The requested operation could not be completed.',
      )
    }
    ipcRenderer.send(resultChannel, requestId, result)
  }
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const app: AppLifecycleApi = {
  reportDocumentState: (state: AppDocumentState) =>
    ipcRenderer.invoke(IPC_CHANNELS.documentStateChanged, state) as Promise<
      ApiResponse<{ accepted: true }>
    >,
  onSave: (handler) =>
    registerLifecycleHandler(IPC_CHANNELS.flushSave, IPC_CHANNELS.flushSaveResult, handler),
  onDiscard: (handler) =>
    registerLifecycleHandler(
      IPC_CHANNELS.discardDocument,
      IPC_CHANNELS.discardDocumentResult,
      handler,
    ),
}

const recovery: RecoveryApi = {
  write: (input: RecoveryWriteInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.recoveryWrite, input) as Promise<ApiResponse<RecoverySnapshot>>,
  list: () =>
    ipcRenderer.invoke(IPC_CHANNELS.recoveryList) as Promise<ApiResponse<RecoverySummary[]>>,
  read: (projectId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.recoveryRead, projectId) as Promise<
      ApiResponse<RecoverySnapshot>
    >,
  inspect: (projectId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.recoveryInspect, projectId) as Promise<
      ApiResponse<RecoveryInspection>
    >,
  discard: (projectId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.recoveryDiscard, projectId) as Promise<
      ApiResponse<{ discarded: boolean }>
    >,
}

const file: FileApi = {
  save: (input: SaveExportInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.fileSave, input) as Promise<ApiResponse<FileSaveResult>>,
  exportPdf: (input: ExportPdfInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.fileExportPdf, input) as Promise<ApiResponse<FileSaveResult>>,
  openJson: () =>
    ipcRenderer.invoke(IPC_CHANNELS.fileOpenJson) as Promise<ApiResponse<FileOpenResult>>,
}

const relatixApi: RelatixApi = {
  api: {
    request: (request: ApiRequest) => ipcRenderer.invoke(IPC_CHANNELS.apiRequest, request),
  },
  app,
  recovery,
  file,
}

contextBridge.exposeInMainWorld('relatix', relatixApi)
