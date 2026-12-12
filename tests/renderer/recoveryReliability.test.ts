import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  ApiRequest,
  ApiResponse,
  ProjectRecord,
  RecoveryApi,
  RecoverySnapshot,
  RecoveryWriteInput,
} from '../../src/preload/types'
import { schemaEditorStore } from '../../src/renderer/store/schemaEditorStore'

const PROJECT_ID = '123e4567-e89b-42d3-a456-426614174000'

function validReport(): ApiResponse<unknown> {
  return {
    ok: true,
    status: 200,
    data: {
      schemaVersion: 1,
      issues: [],
      errorCount: 0,
      warningCount: 0,
      isValid: true,
    },
  }
}

function projectRecord(): ProjectRecord {
  const state = schemaEditorStore.getState()
  return {
    id: PROJECT_ID,
    name: 'Recovery project',
    description: '',
    revision: 3,
    createdAt: '2026-11-21T00:00:00Z',
    updatedAt: '2026-11-21T00:00:00Z',
    schema: state.schema,
    layout: state.layout,
  }
}

function recoveryResponse(input: RecoveryWriteInput): ApiResponse<RecoverySnapshot> {
  return {
    ok: true,
    status: 200,
    data: {
      ...input,
      journalVersion: 1,
      savedAt: '2026-11-21T12:00:00Z',
      checksum: '0'.repeat(64),
    },
  }
}

function snapshotFromInput(input: RecoveryWriteInput): RecoverySnapshot {
  const response = recoveryResponse(input)
  if (!response.ok) {
    throw new Error('Expected recovery response.')
  }
  return response.data
}

function at<T>(items: T[], index: number): T {
  const item = items[index]
  if (!item) {
    throw new Error(`Expected item ${index} to exist.`)
  }
  return item
}

function entityNames(value: unknown): string[] {
  if (typeof value !== 'object' || value === null || !('entities' in value)) {
    return []
  }
  const entities = (value as { entities?: unknown }).entities
  if (!Array.isArray(entities)) {
    return []
  }
  return entities.flatMap((entity) => {
    if (typeof entity !== 'object' || entity === null || !('name' in entity)) {
      return []
    }
    return typeof entity.name === 'string' ? [entity.name] : []
  })
}

function mockRecovery(write: RecoveryApi['write']) {
  const recovery: RecoveryApi = {
    write: (input) => write(input),
    list: vi.fn().mockResolvedValue({ ok: true, status: 200, data: [] }),
    read: vi.fn(),
    inspect: vi.fn(),
    discard: vi.fn().mockResolvedValue({ ok: true, status: 200, data: { discarded: true } }),
  }
  return recovery
}

function mockBridge(
  handler: (request: ApiRequest) => ApiResponse<unknown> | Promise<ApiResponse<unknown>>,
  recovery?: RecoveryApi,
) {
  const request = vi.fn().mockImplementation(handler)
  window.relatix = { api: { request }, ...(recovery ? { recovery } : {}) }
  return request
}

describe('recovery reliability', () => {
  beforeEach(() => {
    schemaEditorStore.newProject('Recovery test')
  })

  afterEach(() => {
    schemaEditorStore.newProject()
    vi.useRealTimers()
  })

  it('protects valid dirty changes during the autosave debounce and restores them after restart', async () => {
    vi.useFakeTimers()
    const writes: RecoveryWriteInput[] = []
    const write = vi.fn().mockImplementation((input: RecoveryWriteInput) => {
      writes.push(input)
      return Promise.resolve(recoveryResponse(input))
    })
    const request = mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return validReport()
      }
      if (apiRequest.method === 'POST') {
        return { ok: true, status: 201, data: projectRecord() }
      }
      throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
    }, mockRecovery(write))

    expect(await schemaEditorStore.createProject()).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Vendor' })).toBe(true)
    await vi.advanceTimersByTimeAsync(1000)

    expect(request.mock.calls.some(([apiRequest]) => apiRequest.method === 'PUT')).toBe(false)
    expect(writes).toHaveLength(1)
    expect(at(writes, 0).validation).toEqual({ isValid: true, errorCount: 0, warningCount: 0 })
    expect(entityNames(at(writes, 0).schema)).toEqual(['Vendor'])

    schemaEditorStore.newProject('Restarted')
    expect(schemaEditorStore.applyRecovery(snapshotFromInput(at(writes, 0)))).toBe(true)
    expect(entityNames(schemaEditorStore.getState().schema)).toEqual(['Vendor'])
    expect(schemaEditorStore.getState().recoveryPending).toBe(true)
  })

  it('protects valid dirty changes in an unsaved draft project', async () => {
    vi.useFakeTimers()
    const writes: RecoveryWriteInput[] = []
    const write = vi.fn().mockImplementation((input: RecoveryWriteInput) => {
      writes.push(input)
      return Promise.resolve(recoveryResponse(input))
    })
    const draftId = schemaEditorStore.getState().schema.documentId
    mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return validReport()
      }
      throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
    }, mockRecovery(write))

    expect(schemaEditorStore.addEntity({ name: 'Vendor' })).toBe(true)
    await vi.advanceTimersByTimeAsync(900)

    expect(writes).toHaveLength(1)
    expect(at(writes, 0).projectId).toBe(draftId)
    expect(at(writes, 0).baseRevision).toBe(0)
    expect(at(writes, 0).validation).toEqual({ isValid: true, errorCount: 0, warningCount: 0 })

    schemaEditorStore.newProject('Restarted draft')
    expect(schemaEditorStore.applyRecovery(snapshotFromInput(at(writes, 0)))).toBe(true)
    expect(entityNames(schemaEditorStore.getState().schema)).toEqual(['Vendor'])
  })

  it('waits for an in-flight draft journal write before discarding it after project creation', async () => {
    vi.useFakeTimers()
    let resolveWrite: (() => void) | undefined
    const write = vi.fn().mockImplementation(
      (input: RecoveryWriteInput) =>
        new Promise<ApiResponse<RecoverySnapshot>>((resolve) => {
          resolveWrite = () => resolve(recoveryResponse(input))
        }),
    )
    const discard = vi.fn().mockResolvedValue({ ok: true, status: 200, data: { discarded: true } })
    mockBridge(
      (apiRequest) => {
        if (apiRequest.path === '/api/v1/validate') {
          return validReport()
        }
        if (apiRequest.method === 'POST') {
          return { ok: true, status: 201, data: projectRecord() }
        }
        throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
      },
      { ...mockRecovery(write), discard },
    )

    const draftId = schemaEditorStore.getState().schema.documentId
    expect(schemaEditorStore.addEntity({ name: 'Vendor' })).toBe(true)
    await vi.advanceTimersByTimeAsync(900)
    expect(resolveWrite).toBeDefined()

    let created: boolean | null = null
    const pendingCreate = schemaEditorStore.createProject().then((result) => {
      created = result
      return result
    })
    for (let index = 0; index < 8; index += 1) {
      await Promise.resolve()
    }
    expect(created).toBeNull()
    expect(discard).not.toHaveBeenCalled()

    resolveWrite?.()
    expect(await pendingCreate).toBe(true)
    expect(discard).toHaveBeenCalledWith(draftId)
    expect(write).toHaveBeenCalledTimes(1)
  })

  it('keeps only the latest snapshot after multiple rapid edits', async () => {
    vi.useFakeTimers()
    const writes: RecoveryWriteInput[] = []
    const write = vi.fn().mockImplementation((input: RecoveryWriteInput) => {
      writes.push(input)
      return Promise.resolve(recoveryResponse(input))
    })
    mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return validReport()
      }
      if (apiRequest.method === 'POST') {
        return { ok: true, status: 201, data: projectRecord() }
      }
      throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
    }, mockRecovery(write))

    expect(await schemaEditorStore.createProject()).toBe(true)
    schemaEditorStore.setAutosaveEnabled(false)
    expect(schemaEditorStore.addEntity({ name: 'First' })).toBe(true)
    await vi.advanceTimersByTimeAsync(900)
    expect(schemaEditorStore.addEntity({ name: 'Second' })).toBe(true)
    await vi.advanceTimersByTimeAsync(900)

    expect(writes).toHaveLength(2)
    expect(entityNames(at(writes, 1).schema)).toEqual(['First', 'Second'])
    expect(at(writes, 1).journalSequence).toBeGreaterThan(at(writes, 0).journalSequence)
  })

  it('writes the newest recovery snapshot when edits occur during an active journal write', async () => {
    vi.useFakeTimers()
    const writes: RecoveryWriteInput[] = []
    let resolveWrite: ((response: ApiResponse<RecoverySnapshot>) => void) | undefined
    const write = vi.fn().mockImplementation((input: RecoveryWriteInput) => {
      const index = writes.push(input)
      if (index > 1) {
        return Promise.resolve(recoveryResponse(input))
      }
      return new Promise<ApiResponse<RecoverySnapshot>>((resolve) => {
        resolveWrite = (response) => resolve(response)
      })
    })
    mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return validReport()
      }
      if (apiRequest.method === 'POST') {
        return { ok: true, status: 201, data: projectRecord() }
      }
      throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
    }, mockRecovery(write))

    expect(await schemaEditorStore.createProject()).toBe(true)
    schemaEditorStore.setAutosaveEnabled(false)
    expect(schemaEditorStore.addEntity({ name: 'First' })).toBe(true)
    await vi.advanceTimersByTimeAsync(900)
    expect(resolveWrite).toBeDefined()

    expect(schemaEditorStore.addEntity({ name: 'Second' })).toBe(true)
    resolveWrite?.(recoveryResponse(at(writes, 0)))
    await vi.advanceTimersByTimeAsync(0)
    for (let index = 0; index < 8; index += 1) {
      await Promise.resolve()
    }

    expect(writes).toHaveLength(2)
    expect(entityNames(at(writes, 0).schema)).toEqual(['First'])
    expect(entityNames(at(writes, 1).schema)).toEqual(['First', 'Second'])
    expect(at(writes, 1).journalSequence).toBeGreaterThan(at(writes, 0).journalSequence)
  })

  it('awaits an in-flight save before a project switch is allowed to continue', async () => {
    const saved = projectRecord()
    let resolveSave: ((response: ApiResponse<unknown>) => void) | undefined
    mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return validReport()
      }
      if (apiRequest.method === 'POST') {
        return { ok: true, status: 201, data: saved }
      }
      if (apiRequest.method === 'PUT') {
        return new Promise<ApiResponse<unknown>>((resolve) => {
          resolveSave = resolve
        })
      }
      throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
    })

    expect(await schemaEditorStore.createProject()).toBe(true)
    schemaEditorStore.setAutosaveEnabled(false)
    expect(schemaEditorStore.addEntity({ name: 'Vendor' })).toBe(true)
    const pendingSave = schemaEditorStore.saveProject()
    await vi.waitFor(() => expect(resolveSave).toBeDefined())

    let flushed = false
    const pendingFlush = schemaEditorStore.flushPendingWork().then((result) => {
      flushed = true
      return result
    })
    await Promise.resolve()
    expect(flushed).toBe(false)
    expect(schemaEditorStore.getDocumentState().saving).toBe(true)

    resolveSave?.({ ok: true, status: 200, data: { ...saved, revision: 4 } })
    expect(await pendingFlush).toBe(true)
    expect(await pendingSave).toBe(true)
    expect(schemaEditorStore.getState().dirty).toBe(false)
  })

  it('awaits an in-flight recovery write before discard/close completes', async () => {
    vi.useFakeTimers()
    let writeCount = 0
    let resolveWrite: ((response: ApiResponse<RecoverySnapshot>) => void) | undefined
    const write = vi.fn().mockImplementation((input: RecoveryWriteInput) => {
      writeCount += 1
      if (writeCount > 1) {
        return Promise.resolve(recoveryResponse(input))
      }
      return new Promise<ApiResponse<RecoverySnapshot>>((resolve) => {
        resolveWrite = (response) => resolve(response)
      })
    })
    mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return validReport()
      }
      if (apiRequest.method === 'POST') {
        return { ok: true, status: 201, data: projectRecord() }
      }
      throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
    }, mockRecovery(write))

    expect(await schemaEditorStore.createProject()).toBe(true)
    schemaEditorStore.setAutosaveEnabled(false)
    expect(schemaEditorStore.addEntity({ name: 'Vendor' })).toBe(true)
    await vi.advanceTimersByTimeAsync(900)
    expect(resolveWrite).toBeDefined()

    let discarded = false
    const pendingDiscard = schemaEditorStore.discardPendingWork().then(() => {
      discarded = true
    })
    await Promise.resolve()
    expect(discarded).toBe(false)
    expect(schemaEditorStore.getDocumentState().pending).toBe(true)

    resolveWrite?.({
      ok: true,
      status: 200,
      data: snapshotFromInput({
        journalSequence: 1,
        projectId: PROJECT_ID,
        projectName: 'Recovery project',
        baseRevision: 3,
        schemaVersion: 1,
        layoutVersion: 1,
        schema: schemaEditorStore.getState().schema,
        layout: schemaEditorStore.getState().layout,
        validation: { isValid: true, errorCount: 0, warningCount: 0 },
      }),
    })
    await pendingDiscard
    expect(discarded).toBe(true)
    expect(write).toHaveBeenCalledTimes(2)
  })

  it('keeps invalid data dirty and journaled when save fails', async () => {
    vi.useFakeTimers()
    const writes: RecoveryWriteInput[] = []
    const write = vi.fn().mockImplementation((input: RecoveryWriteInput) => {
      writes.push(input)
      return Promise.resolve(recoveryResponse(input))
    })
    mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return validReport()
      }
      if (apiRequest.method === 'POST') {
        return { ok: true, status: 201, data: projectRecord() }
      }
      if (apiRequest.method === 'PUT') {
        return {
          ok: false,
          status: 500,
          error: { code: 'SAVE_FAILED', message: 'The local database is unavailable.' },
        }
      }
      throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
    }, mockRecovery(write))

    expect(await schemaEditorStore.createProject()).toBe(true)
    schemaEditorStore.setAutosaveEnabled(false)
    expect(schemaEditorStore.addEntity({ name: 'Vendor' })).toBe(true)
    expect(await schemaEditorStore.saveProject()).toBe(false)
    await vi.advanceTimersByTimeAsync(900)

    expect(schemaEditorStore.getState().dirty).toBe(true)
    expect(schemaEditorStore.getState().error?.code).toBe('SAVE_FAILED')
    expect(writes).toHaveLength(1)
    expect(entityNames(at(writes, 0).schema)).toEqual(['Vendor'])
  })

  it('journals the local snapshot and preserves it on an optimistic revision conflict', async () => {
    vi.useFakeTimers()
    const writes: RecoveryWriteInput[] = []
    const write = vi.fn().mockImplementation((input: RecoveryWriteInput) => {
      writes.push(input)
      return Promise.resolve(recoveryResponse(input))
    })
    mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return validReport()
      }
      if (apiRequest.method === 'POST') {
        return { ok: true, status: 201, data: projectRecord() }
      }
      if (apiRequest.method === 'PUT') {
        return {
          ok: false,
          status: 409,
          error: { code: 'CONFLICT', message: 'The project changed elsewhere.' },
        }
      }
      throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
    }, mockRecovery(write))

    expect(await schemaEditorStore.createProject()).toBe(true)
    schemaEditorStore.setAutosaveEnabled(false)
    expect(schemaEditorStore.addEntity({ name: 'Vendor' })).toBe(true)
    expect(await schemaEditorStore.saveProject()).toBe(false)
    await vi.advanceTimersByTimeAsync(900)

    expect(schemaEditorStore.getState().saveStatus).toBe('conflict')
    expect(entityNames(schemaEditorStore.getState().schema)).toEqual(['Vendor'])
    expect(writes).toHaveLength(1)
    expect(at(writes, 0).baseRevision).toBe(3)
    expect(entityNames(at(writes, 0).schema)).toEqual(['Vendor'])
  })

  it('adopts the recovered project ID and sequence so later writes target the same journal', async () => {
    const snapshot = snapshotFromInput({
      journalSequence: 42,
      projectId: PROJECT_ID,
      projectName: 'Recovered name',
      baseRevision: 0,
      schemaVersion: 1,
      layoutVersion: 1,
      schema: schemaEditorStore.getState().schema,
      layout: schemaEditorStore.getState().layout,
      validation: { isValid: true, errorCount: 0, warningCount: 0 },
    })
    mockBridge(
      (apiRequest) => {
        if (apiRequest.path === '/api/v1/validate') {
          return validReport()
        }
        throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
      },
      mockRecovery(
        vi.fn().mockResolvedValue(
          recoveryResponse({
            journalSequence: 43,
            projectId: PROJECT_ID,
            projectName: 'Recovered name',
            baseRevision: 0,
            schemaVersion: 1,
            layoutVersion: 1,
            schema: schemaEditorStore.getState().schema,
            layout: schemaEditorStore.getState().layout,
            validation: { isValid: true, errorCount: 0, warningCount: 0 },
          }),
        ),
      ),
    )

    expect(schemaEditorStore.applyRecovery(snapshot)).toBe(true)
    expect(schemaEditorStore.getState().draftProjectId).toBe(PROJECT_ID)
    expect(schemaEditorStore.getState().name).toBe('Recovered name')

    vi.useFakeTimers()
    expect(schemaEditorStore.addEntity({ name: 'Recovered entity' })).toBe(true)
    await vi.advanceTimersByTimeAsync(900)
    expect(schemaEditorStore.getState().draftProjectId).toBe(PROJECT_ID)
  })

  it('discards the recovery journal on exit and stops journaling later edits', async () => {
    vi.useFakeTimers()
    const writes: RecoveryWriteInput[] = []
    const write = vi.fn().mockImplementation((input: RecoveryWriteInput) => {
      writes.push(input)
      return Promise.resolve(recoveryResponse(input))
    })
    const discard = vi.fn().mockResolvedValue({ ok: true, status: 200, data: { discarded: true } })
    mockBridge(
      (apiRequest) => {
        if (apiRequest.path === '/api/v1/validate') {
          return validReport()
        }
        if (apiRequest.method === 'POST') {
          return { ok: true, status: 201, data: projectRecord() }
        }
        throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
      },
      { ...mockRecovery(write), discard },
    )

    expect(await schemaEditorStore.createProject()).toBe(true)
    schemaEditorStore.setAutosaveEnabled(false)
    expect(schemaEditorStore.addEntity({ name: 'Vendor' })).toBe(true)
    await vi.advanceTimersByTimeAsync(900)
    expect(writes).toHaveLength(1)

    await schemaEditorStore.discardForExit()
    expect(discard).toHaveBeenCalledWith(PROJECT_ID)

    expect(schemaEditorStore.addEntity({ name: 'Late edit' })).toBe(true)
    await vi.advanceTimersByTimeAsync(10000)
    expect(writes).toHaveLength(1)
  })

  it('waits for an in-flight recovery write before exit discard removes the journal', async () => {
    vi.useFakeTimers()
    const writes: RecoveryWriteInput[] = []
    let resolveWrite: ((response: ApiResponse<RecoverySnapshot>) => void) | undefined
    const write = vi.fn().mockImplementation((input: RecoveryWriteInput) => {
      writes.push(input)
      return new Promise<ApiResponse<RecoverySnapshot>>((resolve) => {
        resolveWrite = resolve
      })
    })
    const discard = vi.fn().mockResolvedValue({ ok: true, status: 200, data: { discarded: true } })
    mockBridge(
      (apiRequest) => {
        if (apiRequest.path === '/api/v1/validate') {
          return validReport()
        }
        if (apiRequest.method === 'POST') {
          return { ok: true, status: 201, data: projectRecord() }
        }
        throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
      },
      { ...mockRecovery(write), discard },
    )

    expect(await schemaEditorStore.createProject()).toBe(true)
    schemaEditorStore.setAutosaveEnabled(false)
    expect(schemaEditorStore.addEntity({ name: 'Vendor' })).toBe(true)
    await vi.advanceTimersByTimeAsync(900)
    expect(resolveWrite).toBeDefined()

    let exited = false
    const pendingExit = schemaEditorStore.discardForExit().then(() => {
      exited = true
    })
    await Promise.resolve()
    expect(exited).toBe(false)
    expect(discard.mock.calls.filter(([id]) => id === PROJECT_ID)).toHaveLength(0)

    resolveWrite?.(recoveryResponse(at(writes, 0)))
    await pendingExit
    expect(exited).toBe(true)
    expect(discard).toHaveBeenCalledWith(PROJECT_ID)
    expect(writes).toHaveLength(1)
  })

  it('waits for an in-flight save before exit discard removes the journal', async () => {
    const saved = projectRecord()
    let resolveSave: ((response: ApiResponse<unknown>) => void) | undefined
    const discard = vi.fn().mockResolvedValue({ ok: true, status: 200, data: { discarded: true } })
    mockBridge(
      (apiRequest) => {
        if (apiRequest.path === '/api/v1/validate') {
          return validReport()
        }
        if (apiRequest.method === 'POST') {
          return { ok: true, status: 201, data: saved }
        }
        if (apiRequest.method === 'PUT') {
          return new Promise<ApiResponse<unknown>>((resolve) => {
            resolveSave = resolve
          })
        }
        throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
      },
      {
        ...mockRecovery(
          vi
            .fn()
            .mockImplementation((input: RecoveryWriteInput) =>
              Promise.resolve(recoveryResponse(input)),
            ),
        ),
        discard,
      },
    )

    expect(await schemaEditorStore.createProject()).toBe(true)
    schemaEditorStore.setAutosaveEnabled(false)
    expect(schemaEditorStore.addEntity({ name: 'Vendor' })).toBe(true)
    const pendingSave = schemaEditorStore.saveProject()
    await vi.waitFor(() => expect(resolveSave).toBeDefined())

    let exited = false
    const pendingExit = schemaEditorStore.discardForExit().then(() => {
      exited = true
    })
    await Promise.resolve()
    expect(exited).toBe(false)
    expect(discard.mock.calls.filter(([id]) => id === PROJECT_ID)).toHaveLength(0)

    resolveSave?.({ ok: true, status: 200, data: { ...saved, revision: 4 } })
    await pendingSave
    await pendingExit
    expect(exited).toBe(true)
    expect(discard).toHaveBeenCalledWith(PROJECT_ID)
  })

  it('clears debounced exit timers so discarded edits are never journaled', async () => {
    vi.useFakeTimers()
    const draftId = schemaEditorStore.getState().schema.documentId
    const write = vi.fn()
    const discard = vi.fn().mockResolvedValue({ ok: true, status: 200, data: { discarded: true } })
    mockBridge(
      (apiRequest) => {
        if (apiRequest.path === '/api/v1/validate') {
          return validReport()
        }
        throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
      },
      { ...mockRecovery(write), discard },
    )

    expect(schemaEditorStore.addEntity({ name: 'Unsaved draft' })).toBe(true)
    await schemaEditorStore.discardForExit()
    expect(discard).toHaveBeenCalledWith(draftId)

    await vi.advanceTimersByTimeAsync(10000)
    expect(write).not.toHaveBeenCalled()
  })

  it('throws when exit discard cannot remove the journal so close can be cancelled', async () => {
    vi.useFakeTimers()
    const write = vi
      .fn()
      .mockImplementation((input: RecoveryWriteInput) => Promise.resolve(recoveryResponse(input)))
    const discard = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      error: { code: 'RECOVERY_DISCARD_FAILED', message: 'The journal could not be removed.' },
    })
    mockBridge(
      (apiRequest) => {
        if (apiRequest.path === '/api/v1/validate') {
          return validReport()
        }
        throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
      },
      { ...mockRecovery(write), discard },
    )

    expect(schemaEditorStore.addEntity({ name: 'Vendor' })).toBe(true)
    await expect(schemaEditorStore.discardForExit()).rejects.toThrow(
      'The journal could not be removed.',
    )
    expect(schemaEditorStore.getState().error?.code).toBe('RECOVERY_DISCARD_FAILED')
  })
})
