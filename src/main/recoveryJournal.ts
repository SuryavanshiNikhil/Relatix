import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type {
  ApiResponse,
  RecoveryInspection,
  RecoverySummary,
  RecoverySnapshot,
  RecoveryValidationSummary,
  RecoveryWriteInput,
} from '../preload/types'

const JOURNAL_VERSION = 1
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const CHECKSUM_PATTERN = /^[0-9a-f]{64}$/i
const RECOVERY_FILE_PATTERN = /^unsaved-(.+)\.json$/i

type RecoveryChecksumInput = Omit<RecoverySnapshot, 'checksum'>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isFiniteInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && Number.isFinite(value)
}

function isRecoveryValidationSummary(value: unknown): value is RecoveryValidationSummary | null {
  if (value === null) {
    return true
  }
  return (
    isRecord(value) &&
    typeof value.isValid === 'boolean' &&
    isFiniteInteger(value.errorCount) &&
    isFiniteInteger(value.warningCount)
  )
}

export function isProjectId(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value)
}

export function recoveryFileName(projectId: string): string {
  if (!isProjectId(projectId)) {
    throw new Error('Invalid recovery journal project ID.')
  }
  return `unsaved-${projectId}.json`
}

export function canonicalizeForChecksum(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value ?? null)
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeForChecksum(item)).join(',')}]`
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, item]) => item !== undefined)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, item]) => `${JSON.stringify(key)}:${canonicalizeForChecksum(item)}`)
  return `{${entries.join(',')}}`
}

export function checksumForRecoverySnapshot(input: RecoveryChecksumInput): string {
  return createHash('sha256').update(canonicalizeForChecksum(input)).digest('hex')
}

function failure<T>(status: number, code: string, message: string): ApiResponse<T> {
  return { ok: false, status, error: { code, message } }
}

function success<T>(status: number, data: T): ApiResponse<T> {
  return { ok: true, status, data }
}

function isRecoveryWriteInput(value: unknown): value is RecoveryWriteInput {
  if (!isRecord(value)) {
    return false
  }
  return (
    isProjectId(value.projectId) &&
    isFiniteInteger(value.journalSequence) &&
    value.journalSequence >= 0 &&
    typeof value.projectName === 'string' &&
    isFiniteInteger(value.baseRevision) &&
    value.baseRevision >= 0 &&
    isFiniteInteger(value.schemaVersion) &&
    isFiniteInteger(value.layoutVersion) &&
    isRecord(value.schema) &&
    isRecord(value.layout) &&
    isRecoveryValidationSummary(value.validation)
  )
}

function isRecoverySnapshot(value: unknown): value is RecoverySnapshot {
  if (!isRecord(value) || !isRecoveryWriteInput(value)) {
    return false
  }
  const candidate = value as unknown as RecoverySnapshot
  return (
    candidate.journalVersion === JOURNAL_VERSION &&
    typeof candidate.savedAt === 'string' &&
    typeof candidate.checksum === 'string' &&
    CHECKSUM_PATTERN.test(candidate.checksum)
  )
}

function checksumInputFromSnapshot(snapshot: RecoverySnapshot): RecoveryChecksumInput {
  return {
    journalVersion: snapshot.journalVersion,
    journalSequence: snapshot.journalSequence,
    projectId: snapshot.projectId,
    projectName: snapshot.projectName,
    baseRevision: snapshot.baseRevision,
    schemaVersion: snapshot.schemaVersion,
    layoutVersion: snapshot.layoutVersion,
    schema: snapshot.schema,
    layout: snapshot.layout,
    validation: snapshot.validation,
    savedAt: snapshot.savedAt,
  }
}

function summaryFromSnapshot(snapshot: unknown, fileName: string): RecoverySummary {
  const record = isRecord(snapshot) ? snapshot : {}
  const fileProjectId = /^unsaved-(.+)\.json$/.exec(fileName)?.[1] ?? fileName
  const projectId = isProjectId(record.projectId) ? record.projectId : fileProjectId
  const checksumValid =
    isRecoverySnapshot(snapshot) &&
    checksumForRecoverySnapshot(checksumInputFromSnapshot(snapshot)) === snapshot.checksum
  const recordValidation = isRecoveryValidationSummary(record.validation) ? record.validation : null
  return {
    journalSequence: isFiniteInteger(record.journalSequence) ? record.journalSequence : 0,
    projectId,
    projectName: typeof record.projectName === 'string' ? record.projectName : 'Recovered project',
    baseRevision: isFiniteInteger(record.baseRevision) ? record.baseRevision : 0,
    schemaVersion: isFiniteInteger(record.schemaVersion) ? record.schemaVersion : 0,
    layoutVersion: isFiniteInteger(record.layoutVersion) ? record.layoutVersion : 0,
    savedAt: typeof record.savedAt === 'string' ? record.savedAt : '',
    integrity: checksumValid ? 'valid' : 'corrupt',
    checksumValid,
    validation: checksumValid ? recordValidation : null,
    ...(checksumValid ? {} : { message: 'The recovery journal checksum did not verify.' }),
  }
}

export class RecoveryJournal {
  constructor(private readonly directory: string) {}

  private async readSequence(file: string): Promise<number> {
    try {
      const parsed: unknown = JSON.parse(await readFile(file, 'utf8'))
      if (!isRecoverySnapshot(parsed)) {
        return -1
      }
      return parsed.journalSequence
    } catch (error) {
      if (isRecord(error) && error.code === 'ENOENT') {
        return -1
      }
      return -1
    }
  }

  async write(input: RecoveryWriteInput): Promise<ApiResponse<RecoverySnapshot>> {
    if (!isRecoveryWriteInput(input)) {
      return failure(400, 'INVALID_RECOVERY_DATA', 'The recovery data is malformed.')
    }
    const payload: RecoveryChecksumInput = {
      journalVersion: JOURNAL_VERSION,
      ...input,
      savedAt: new Date().toISOString(),
    }
    const snapshot: RecoverySnapshot = {
      ...payload,
      checksum: checksumForRecoverySnapshot(payload),
    }
    try {
      await mkdir(this.directory, { recursive: true })
      const file = path.join(this.directory, recoveryFileName(input.projectId))
      const existingSequence = await this.readSequence(file)
      if (existingSequence > input.journalSequence) {
        return failure(
          409,
          'RECOVERY_STALE_SEQUENCE',
          'A newer recovery snapshot has already been written.',
        )
      }
      const temporary = `${file}.${randomUUID()}.tmp`
      await writeFile(temporary, JSON.stringify(snapshot, null, 2), 'utf8')
      await rename(temporary, file)
      return success(200, snapshot)
    } catch {
      return failure(500, 'RECOVERY_WRITE_FAILED', 'The recovery journal could not be written.')
    }
  }

  async list(): Promise<ApiResponse<RecoverySummary[]>> {
    try {
      await mkdir(this.directory, { recursive: true })
      const files = await readdir(this.directory)
      const candidates = files.flatMap((fileName) => {
        const projectId = RECOVERY_FILE_PATTERN.exec(fileName)?.[1]
        return projectId && isProjectId(projectId) ? [{ fileName, projectId }] : []
      })
      const summaries = await Promise.all(
        candidates.map(async ({ fileName }) => {
          try {
            const text = await readFile(path.join(this.directory, fileName), 'utf8')
            return summaryFromSnapshot(JSON.parse(text) as unknown, fileName)
          } catch {
            return summaryFromSnapshot(null, fileName)
          }
        }),
      )
      const byProject = new Map<string, RecoverySummary>()
      for (const summary of summaries) {
        const existing = byProject.get(summary.projectId)
        if (
          !existing ||
          summary.journalSequence > existing.journalSequence ||
          (summary.journalSequence === existing.journalSequence &&
            summary.savedAt.localeCompare(existing.savedAt) > 0)
        ) {
          byProject.set(summary.projectId, summary)
        }
      }
      const deduplicated = [...byProject.values()].sort((left, right) =>
        right.savedAt.localeCompare(left.savedAt),
      )
      return success(200, deduplicated)
    } catch {
      return failure(500, 'RECOVERY_READ_FAILED', 'The recovery journal could not be read.')
    }
  }

  async read(projectId: string): Promise<ApiResponse<RecoverySnapshot>> {
    if (!isProjectId(projectId)) {
      return failure(400, 'INVALID_RECOVERY_ID', 'The recovery entry ID is invalid.')
    }
    try {
      const text = await readFile(path.join(this.directory, recoveryFileName(projectId)), 'utf8')
      const snapshot = JSON.parse(text) as unknown
      if (
        !isRecoverySnapshot(snapshot) ||
        checksumForRecoverySnapshot(checksumInputFromSnapshot(snapshot)) !== snapshot.checksum
      ) {
        return failure(
          422,
          'RECOVERY_CORRUPT',
          'The recovery journal did not pass integrity verification.',
        )
      }
      return success(200, snapshot)
    } catch (error) {
      if (isRecord(error) && error.code === 'ENOENT') {
        return failure(404, 'RECOVERY_NOT_FOUND', 'No recovery entry exists for this project.')
      }
      return failure(500, 'RECOVERY_READ_FAILED', 'The recovery journal could not be read.')
    }
  }

  async inspect(projectId: string): Promise<ApiResponse<RecoveryInspection>> {
    if (!isProjectId(projectId)) {
      return failure(400, 'INVALID_RECOVERY_ID', 'The recovery entry ID is invalid.')
    }
    try {
      const text = await readFile(path.join(this.directory, recoveryFileName(projectId)), 'utf8')
      const snapshot = JSON.parse(text) as unknown
      if (!isRecoverySnapshot(snapshot)) {
        return failure(
          422,
          'RECOVERY_CORRUPT',
          'The recovery journal has an unsupported structure.',
        )
      }
      const checksumValid =
        checksumForRecoverySnapshot(checksumInputFromSnapshot(snapshot)) === snapshot.checksum
      return success(200, {
        snapshot,
        checksumValid,
        ...(checksumValid ? {} : { message: 'The recovery journal checksum did not verify.' }),
      })
    } catch (error) {
      if (isRecord(error) && error.code === 'ENOENT') {
        return failure(404, 'RECOVERY_NOT_FOUND', 'No recovery entry exists for this project.')
      }
      return failure(500, 'RECOVERY_READ_FAILED', 'The recovery journal could not be read.')
    }
  }

  async discard(projectId: string): Promise<ApiResponse<{ discarded: boolean }>> {
    if (!isProjectId(projectId)) {
      return failure(400, 'INVALID_RECOVERY_ID', 'The recovery entry ID is invalid.')
    }
    try {
      await unlink(path.join(this.directory, recoveryFileName(projectId)))
      return success(200, { discarded: true })
    } catch (error) {
      if (isRecord(error) && error.code === 'ENOENT') {
        return success(200, { discarded: false })
      }
      return failure(500, 'RECOVERY_DISCARD_FAILED', 'The recovery journal could not be cleared.')
    }
  }
}
