export type ApiMethod = 'GET' | 'POST' | 'PUT' | 'DELETE'

export interface ApiRequest {
  method: ApiMethod
  path: string
  body?: unknown
  requestId?: string
}

export interface ApiErrorPayload {
  code: string
  message: string
  details?: unknown
}

export interface ApiSuccess<T> {
  ok: true
  status: number
  data: T
}

export interface ApiFailure {
  ok: false
  status: number
  error: ApiErrorPayload
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure

export interface RecoveryValidationSummary {
  isValid: boolean
  errorCount: number
  warningCount: number
}

export interface RecoverySnapshot {
  journalVersion: 1
  journalSequence: number
  projectId: string
  projectName: string
  baseRevision: number
  schemaVersion: number
  layoutVersion: number
  schema: unknown
  layout: unknown
  validation: RecoveryValidationSummary | null
  savedAt: string
  checksum: string
}

export type RecoveryWriteInput = Omit<RecoverySnapshot, 'journalVersion' | 'savedAt' | 'checksum'>

export interface RecoverySummary {
  journalSequence: number
  projectId: string
  projectName: string
  baseRevision: number
  schemaVersion: number
  layoutVersion: number
  savedAt: string
  integrity: 'valid' | 'corrupt'
  checksumValid: boolean
  validation: RecoveryValidationSummary | null
  message?: string
}

export interface RecoveryInspection {
  snapshot: RecoverySnapshot
  checksumValid: boolean
  message?: string
}

export interface RecoveryApi {
  write(input: RecoveryWriteInput): Promise<ApiResponse<RecoverySnapshot>>
  list(): Promise<ApiResponse<RecoverySummary[]>>
  read(projectId: string): Promise<ApiResponse<RecoverySnapshot>>
  inspect(projectId: string): Promise<ApiResponse<RecoveryInspection>>
  discard(projectId: string): Promise<ApiResponse<{ discarded: boolean }>>
}

export interface AppDocumentState {
  projectName: string
  dirty: boolean
  invalidUnsaved: boolean
  canSave: boolean
  validationErrorCount: number
  saving: boolean
  pending: boolean
}

export interface LifecycleResult {
  ok: boolean
  message?: string
}

export interface AppLifecycleApi {
  reportDocumentState(state: AppDocumentState): Promise<ApiResponse<{ accepted: true }>>
  onSave(handler: () => Promise<LifecycleResult>): () => void
  onDiscard(handler: () => Promise<void>): () => void
}

export type ExportPageSize = 'A4' | 'Letter'
export type ExportOrientation = 'portrait' | 'landscape'

export interface ExportFileFilter {
  name: string
  extensions: string[]
}

export interface SaveExportInput {
  suggestedName: string
  filters?: ExportFileFilter[]
  text?: string
  bytes?: Uint8Array
}

export interface ExportPdfInput {
  suggestedName: string
  svgMarkup: string
  pageSize: ExportPageSize
  orientation: ExportOrientation
}

export interface FileSaveResult {
  canceled: boolean
  filePath?: string
}

export interface FileOpenResult {
  canceled: boolean
  filePath?: string
  text?: string
}

export interface FileApi {
  save(input: SaveExportInput): Promise<ApiResponse<FileSaveResult>>
  exportPdf(input: ExportPdfInput): Promise<ApiResponse<FileSaveResult>>
  openJson(): Promise<ApiResponse<FileOpenResult>>
}

export interface RelatixApi {
  api: {
    request<T = unknown>(request: ApiRequest): Promise<ApiResponse<T>>
  }
  app?: AppLifecycleApi
  recovery?: RecoveryApi
  file?: FileApi
}

export interface ProjectSummary {
  id: string
  name: string
  description: string
  revision: number
  createdAt: string
  updatedAt: string
}

export interface ProjectRecord extends ProjectSummary {
  schema: unknown
  layout: unknown
}
