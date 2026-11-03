import { createWriteStream, mkdirSync, type WriteStream } from 'node:fs'
import path from 'node:path'

export function openBackendLog(logPath: string): WriteStream {
  mkdirSync(path.dirname(logPath), { recursive: true })
  return createWriteStream(logPath, { flags: 'a' })
}
