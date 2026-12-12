import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { RecoveryJournal, recoveryFileName } from '../../src/main/recoveryJournal'
import type { RecoveryWriteInput } from '../../src/preload/types'

const PROJECT_ID = '123e4567-e89b-42d3-a456-426614174000'

function recoveryInput(): RecoveryWriteInput {
  return {
    journalSequence: 1,
    projectId: PROJECT_ID,
    projectName: 'University',
    baseRevision: 4,
    schemaVersion: 1,
    layoutVersion: 1,
    schema: { schemaVersion: 1, entities: [], relationships: [] },
    layout: { layoutVersion: 1, viewport: {} },
    validation: { isValid: false, errorCount: 1, warningCount: 0 },
  }
}

describe('RecoveryJournal', () => {
  let directory: string
  let journal: RecoveryJournal

  beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), 'relatix-recovery-'))
    journal = new RecoveryJournal(directory)
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('writes, lists, reads, and discards an intact recovery entry', async () => {
    const written = await journal.write(recoveryInput())
    expect(written.ok).toBe(true)
    if (!written.ok) {
      return
    }
    expect(written.data.checksum).toMatch(/^[0-9a-f]{64}$/)

    const listed = await journal.list()
    expect(listed.ok).toBe(true)
    if (!listed.ok) {
      return
    }
    expect(listed.data).toHaveLength(1)
    expect(listed.data[0]).toMatchObject({
      projectId: PROJECT_ID,
      integrity: 'valid',
      checksumValid: true,
      baseRevision: 4,
    })

    const read = await journal.read(PROJECT_ID)
    expect(read.ok).toBe(true)
    if (read.ok) {
      expect(read.data.schema).toEqual(recoveryInput().schema)
    }

    expect((await journal.discard(PROJECT_ID)).ok).toBe(true)
    expect((await journal.read(PROJECT_ID)).ok).toBe(false)
  })

  it('reports corrupted entries without reading them as recoverable data', async () => {
    const written = await journal.write(recoveryInput())
    if (!written.ok) {
      throw new Error('Expected recovery write to succeed.')
    }
    const file = path.join(directory, recoveryFileName(PROJECT_ID))
    const data = JSON.parse(await readFile(file, 'utf8')) as Record<string, unknown>
    data.projectName = 'Tampered'
    await writeFile(file, JSON.stringify(data), 'utf8')

    const listed = await journal.list()
    expect(listed.ok).toBe(true)
    if (listed.ok) {
      expect(listed.data[0]).toMatchObject({ integrity: 'corrupt', checksumValid: false })
    }
    expect((await journal.read(PROJECT_ID)).ok).toBe(false)
    const inspected = await journal.inspect(PROJECT_ID)
    expect(inspected.ok).toBe(true)
    if (inspected.ok) {
      expect(inspected.data.checksumValid).toBe(false)
      expect(inspected.data.snapshot.projectName).toBe('Tampered')
    }
  })

  it('rejects a stale sequence so an older write cannot replace newer recovery data', async () => {
    const newer = await journal.write({ ...recoveryInput(), journalSequence: 5 })
    expect(newer.ok).toBe(true)

    const stale = await journal.write({ ...recoveryInput(), journalSequence: 4 })
    expect(stale).toMatchObject({ ok: false, error: { code: 'RECOVERY_STALE_SEQUENCE' } })

    const read = await journal.read(PROJECT_ID)
    expect(read.ok).toBe(true)
    if (read.ok) {
      expect(read.data.journalSequence).toBe(5)
    }
  })

  it('ignores unrelated json files and keeps the newest duplicate by project ID', async () => {
    const first = await journal.write(recoveryInput())
    if (!first.ok) {
      throw new Error('Expected recovery write to succeed.')
    }
    const secondProjectId = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'
    const duplicate = {
      ...first.data,
      projectId: PROJECT_ID,
      journalSequence: 9,
      savedAt: '2026-11-22T00:00:00.000Z',
    }
    await writeFile(path.join(directory, 'notes.json'), '{"projectId":"not-a-recovery"}', 'utf8')
    await writeFile(
      path.join(directory, recoveryFileName(secondProjectId)),
      JSON.stringify(duplicate),
      'utf8',
    )

    const listed = await journal.list()
    expect(listed.ok).toBe(true)
    if (listed.ok) {
      expect(listed.data).toHaveLength(1)
      expect(listed.data[0]).toMatchObject({ projectId: PROJECT_ID, journalSequence: 9 })
    }
  })

  it('rejects project IDs that could escape the recovery directory', async () => {
    const result = await journal.read('../secrets')
    expect(result).toMatchObject({ ok: false, error: { code: 'INVALID_RECOVERY_ID' } })
  })
})
