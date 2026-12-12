import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  ApiRequest,
  ApiResponse,
  ProjectRecord,
  RecoveryApi,
  RecoverySnapshot,
} from '../../src/preload/types'
import { createElkGraph, type ElkLayoutEngine } from '../../src/renderer/domain/layout/elk'
import { schemaEditorStore } from '../../src/renderer/store/schemaEditorStore'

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

function invalidReport(): ApiResponse<unknown> {
  return {
    ok: true,
    status: 200,
    data: {
      schemaVersion: 1,
      issues: [
        {
          severity: 'error',
          code: 'ENT001',
          message: 'A strong entity requires a primary key.',
          target: { kind: 'entity', id: 'entity-1', name: 'Customer' },
        },
      ],
      errorCount: 1,
      warningCount: 0,
      isValid: false,
    },
  }
}

function recoverySnapshot(
  project: ProjectRecord,
  schema: unknown,
  layout: unknown,
): RecoverySnapshot {
  return {
    journalVersion: 1,
    journalSequence: 1,
    projectId: project.id,
    projectName: project.name,
    baseRevision: project.revision,
    schemaVersion: 1,
    layoutVersion: 1,
    schema,
    layout,
    validation: { isValid: false, errorCount: 1, warningCount: 0 },
    savedAt: '2026-11-21T12:00:00Z',
    checksum: '0'.repeat(64),
  }
}

function mockRecovery() {
  const write = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    data: recoverySnapshot(
      {
        id: '123e4567-e89b-42d3-a456-426614174000',
        name: 'Test project',
        description: '',
        revision: 3,
        createdAt: '2026-11-21T00:00:00Z',
        updatedAt: '2026-11-21T00:00:00Z',
        schema: {},
        layout: {},
      },
      {},
      {},
    ),
  })
  const recovery: RecoveryApi = {
    write,
    list: vi.fn().mockResolvedValue({ ok: true, status: 200, data: [] }),
    read: vi.fn(),
    inspect: vi.fn(),
    discard: vi.fn().mockResolvedValue({ ok: true, status: 200, data: { discarded: true } }),
  }
  return { recovery, write }
}

function projectRecord(name: string): ProjectRecord {
  const state = schemaEditorStore.getState()
  return {
    id: '123e4567-e89b-42d3-a456-426614174000',
    name,
    description: '',
    revision: 3,
    createdAt: '2026-11-21T00:00:00Z',
    updatedAt: '2026-11-21T00:00:00Z',
    schema: state.schema,
    layout: state.layout,
  }
}

function mockBridge(
  handler: (request: ApiRequest) => ApiResponse<unknown> | Promise<ApiResponse<unknown>>,
  recovery?: RecoveryApi,
) {
  const request = vi.fn().mockImplementation(handler)
  window.relatix = { api: { request }, ...(recovery ? { recovery } : {}) }
  return request
}

describe('schemaEditorStore', () => {
  beforeEach(() => {
    schemaEditorStore.newProject('Test project')
  })

  afterEach(() => {
    schemaEditorStore.newProject()
  })

  it('surfaces canonical operation errors without mutating the schema', () => {
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'customer' })).toBe(false)
    expect(schemaEditorStore.getState().schema.entities).toHaveLength(1)
    expect(schemaEditorStore.getState().error?.code).toBe('DUPLICATE_NAME')
  })

  it('blocks create when validation reports an error', async () => {
    const request = mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return {
          ok: true,
          status: 200,
          data: {
            schemaVersion: 1,
            issues: [
              {
                severity: 'error',
                code: 'ENT001',
                message: 'A strong entity requires a primary key.',
                target: { kind: 'entity', id: 'entity-1', name: 'Customer' },
              },
            ],
            errorCount: 1,
            warningCount: 0,
            isValid: false,
          },
        }
      }
      throw new Error(`Unexpected request: ${apiRequest.path}`)
    })

    schemaEditorStore.addEntity({ name: 'Customer' })

    expect(await schemaEditorStore.createProject()).toBe(false)
    expect(schemaEditorStore.getState().saveStatus).toBe('invalid')
    expect(schemaEditorStore.getState().issues).toHaveLength(1)
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'POST', path: '/api/v1/validate' }),
    )
  })

  it('discards a validation response that was started before a schema edit', async () => {
    let resolveValidation: ((response: ApiResponse<unknown>) => void) | undefined
    const request = mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return new Promise<ApiResponse<unknown>>((resolve) => {
          resolveValidation = resolve
        })
      }
      throw new Error(`Unexpected request: ${apiRequest.path}`)
    })

    const pending = schemaEditorStore.validateNow()
    schemaEditorStore.addEntity({ name: 'Student' })
    resolveValidation?.(invalidReport())
    await pending

    const state = schemaEditorStore.getState()
    expect(state.schema.entities?.map((entity) => entity.name)).toEqual(['Student'])
    expect(state.validation).toBeNull()
    expect(state.issues).toEqual([])
    expect(request).toHaveBeenCalled()
  })

  it('creates a project only after successful validation', async () => {
    const created = projectRecord('Test project')
    const request = mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return validReport()
      }
      if (apiRequest.method === 'POST' && apiRequest.path === '/api/v1/projects') {
        return { ok: true, status: 201, data: created }
      }
      throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
    })

    expect(await schemaEditorStore.createProject()).toBe(true)

    const state = schemaEditorStore.getState()
    expect(state.project?.id).toBe(created.id)
    expect(state.saveStatus).toBe('saved')
    expect(state.dirty).toBe(false)
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        path: '/api/v1/projects',
        body: expect.objectContaining({ name: 'Test project' }),
      }),
    )
  })

  it('preserves local edits on conflict and reloads the saved project explicitly', async () => {
    const saved = projectRecord('Test project')
    let saveAttempts = 0
    const request = mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return validReport()
      }
      if (apiRequest.method === 'POST' && apiRequest.path === '/api/v1/projects') {
        return { ok: true, status: 201, data: saved }
      }
      if (apiRequest.method === 'PUT') {
        saveAttempts += 1
        return {
          ok: false,
          status: 409,
          error: { code: 'CONFLICT', message: 'The project was changed elsewhere.' },
        }
      }
      if (apiRequest.method === 'GET') {
        return { ok: true, status: 200, data: saved }
      }
      throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
    })

    expect(await schemaEditorStore.createProject()).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Local only' })).toBe(true)
    expect(await schemaEditorStore.saveProject()).toBe(false)

    let state = schemaEditorStore.getState()
    expect(saveAttempts).toBe(1)
    expect(state.saveStatus).toBe('conflict')
    expect(state.error?.code).toBe('CONFLICT')
    expect(state.schema.entities?.map((entity) => entity.name)).toEqual(['Local only'])

    expect(await schemaEditorStore.reloadAfterConflict()).toBe(true)
    state = schemaEditorStore.getState()
    expect(state.saveStatus).toBe('saved')
    expect(state.schema.entities).toHaveLength(0)
    expect(request).toHaveBeenCalledWith({
      method: 'GET',
      path: `/api/v1/projects/${saved.id}`,
    })
  })

  it('keeps a canonical diagram layout synchronized and persists it with the project', async () => {
    const request = mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return validReport()
      }
      if (apiRequest.method === 'POST' && apiRequest.path === '/api/v1/projects') {
        return { ok: true, status: 201, data: projectRecord('Diagram project') }
      }
      throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
    })

    schemaEditorStore.newProject('Diagram project')
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Order' })).toBe(true)
    const [customer, order] = schemaEditorStore.getState().schema.entities ?? []
    expect(customer).toBeDefined()
    expect(order).toBeDefined()
    if (!customer || !order) {
      throw new Error('Missing entities for relationship.')
    }

    expect(
      schemaEditorStore.addRelationship({
        name: 'Places',
        endpoints: [
          {
            entityId: customer.id,
            cardinality: '1',
            participation: 'mandatory',
          },
          {
            entityId: order.id,
            cardinality: 'M',
            participation: 'optional',
          },
        ],
      }),
    ).toBe(true)

    const state = schemaEditorStore.getState()
    expect(state.layout.entities).toHaveLength(2)
    expect(state.layout.relationships).toHaveLength(1)
    expect(state.layout.cardinalityLabels).toHaveLength(2)
    expect(
      (state.layout.connectors ?? []).filter(
        (connector) => connector.target.refKind === 'relationshipEndpoint',
      ),
    ).toHaveLength(2)

    expect(await schemaEditorStore.createProject()).toBe(true)
    expect(request).toHaveBeenCalledWith({
      method: 'POST',
      path: '/api/v1/projects',
      body: expect.objectContaining({
        layout: expect.objectContaining({
          schemaDocumentId: state.schema.documentId,
          relationships: expect.arrayContaining([
            expect.objectContaining({ elementId: state.schema.relationships?.[0]?.id }),
          ]),
          cardinalityLabels: expect.arrayContaining([
            expect.objectContaining({ endpointIndex: 0 }),
            expect.objectContaining({ endpointIndex: 1 }),
          ]),
        }),
      }),
    })
  })

  it('applies ELK layout, marks the project dirty, and persists positions across reopening', async () => {
    const savedProject: { record: ProjectRecord | null } = { record: null }
    const request = mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return validReport()
      }
      if (apiRequest.method === 'POST' && apiRequest.path === '/api/v1/projects') {
        savedProject.record = projectRecord('Layout project')
        return { ok: true, status: 201, data: savedProject.record }
      }
      if (apiRequest.method === 'GET' && apiRequest.path.startsWith('/api/v1/projects/')) {
        if (!savedProject.record) {
          throw new Error('Project was not saved.')
        }
        return { ok: true, status: 200, data: savedProject.record }
      }
      throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
    })

    schemaEditorStore.newProject('Layout project')
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Order' })).toBe(true)
    const [customer, order] = schemaEditorStore.getState().schema.entities ?? []
    if (!customer || !order) {
      throw new Error('Missing entities for relationship.')
    }
    expect(
      schemaEditorStore.addRelationship({
        name: 'Places',
        endpoints: [
          { entityId: customer.id, cardinality: '1', participation: 'mandatory' },
          { entityId: order.id, cardinality: 'M', participation: 'optional' },
        ],
      }),
    ).toBe(true)

    const initialLayout = schemaEditorStore.getState().layout
    expect(await schemaEditorStore.autoLayout()).toBe(true)
    const laidOut = schemaEditorStore.getState().layout
    expect(laidOut).not.toEqual(initialLayout)
    expect(schemaEditorStore.getState().layoutBusy).toBe(false)
    expect(schemaEditorStore.getState().dirty).toBe(true)
    expect(await schemaEditorStore.createProject()).toBe(true)

    schemaEditorStore.newProject('Other project')
    const saved = savedProject.record
    if (!saved) {
      throw new Error('Project was not saved.')
    }
    expect(await schemaEditorStore.openProject(saved.id)).toBe(true)
    expect(schemaEditorStore.getState().layout.entities).toEqual(laidOut.entities)
    expect(schemaEditorStore.getState().layout.relationships).toEqual(laidOut.relationships)
    expect(request).toHaveBeenCalledWith({
      method: 'GET',
      path: `/api/v1/projects/${saved.id}`,
    })
  })

  it('ignores a stale ELK result after the schema changes', async () => {
    mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return validReport()
      }
      throw new Error(`Unexpected request: ${apiRequest.path}`)
    })
    schemaEditorStore.newProject('Stale layout project')
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    let finishLayout: (() => void) | undefined
    const engine: ElkLayoutEngine = async (graph) => {
      await new Promise<void>((resolve) => {
        finishLayout = resolve
      })
      return graph
    }

    const pending = schemaEditorStore.autoLayout(engine)
    expect(schemaEditorStore.getState().layoutBusy).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Order' })).toBe(true)
    expect(schemaEditorStore.getState().layoutBusy).toBe(false)
    const afterEdit = schemaEditorStore.getState().layout

    finishLayout?.()
    expect(await pending).toBe(false)
    expect(schemaEditorStore.getState().layout).toEqual(afterEdit)
    const graph = createElkGraph(schemaEditorStore.getState().schema)
    expect(graph.children).toHaveLength(2)
  })

  it('preserves the existing layout and reports a fallback when ELK fails', async () => {
    mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return validReport()
      }
      throw new Error(`Unexpected request: ${apiRequest.path}`)
    })
    schemaEditorStore.newProject('Fallback project')
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    const before = schemaEditorStore.getState().layout

    expect(
      await schemaEditorStore.autoLayout(async () => {
        throw new Error('ELK unavailable')
      }),
    ).toBe(false)
    expect(schemaEditorStore.getState().layout).toEqual(before)
    expect(schemaEditorStore.getState().layoutBusy).toBe(false)
    expect(schemaEditorStore.getState().error?.code).toBe('LAYOUT_FALLBACK')
  })

  it('autosaves valid dirty changes after the debounce', async () => {
    vi.useFakeTimers()
    try {
      const saved = projectRecord('Autosave project')
      const request = mockBridge((apiRequest) => {
        if (apiRequest.path === '/api/v1/validate') {
          return validReport()
        }
        if (apiRequest.method === 'POST') {
          return { ok: true, status: 201, data: saved }
        }
        if (apiRequest.method === 'PUT') {
          const body = apiRequest.body as { schema: unknown; layout: unknown }
          return {
            ok: true,
            status: 200,
            data: { ...saved, revision: 4, schema: body.schema, layout: body.layout },
          }
        }
        throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
      })

      expect(await schemaEditorStore.createProject()).toBe(true)
      expect(schemaEditorStore.addEntity({ name: 'Vendor' })).toBe(true)
      expect(schemaEditorStore.getState().autosaveStatus).toBe('pending')

      await vi.advanceTimersByTimeAsync(2300)

      expect(request).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'PUT',
          path: `/api/v1/projects/${saved.id}`,
          body: expect.objectContaining({ expectedRevision: 3 }),
        }),
      )
      expect(schemaEditorStore.getState().autosaveStatus).toBe('saved')
      expect(schemaEditorStore.getState().dirty).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('blocks autosave for invalid edits and writes a recovery journal', async () => {
    vi.useFakeTimers()
    try {
      const saved = projectRecord('Invalid autosave project')
      const { recovery, write } = mockRecovery()
      let valid = true
      const request = mockBridge((apiRequest) => {
        if (apiRequest.path === '/api/v1/validate') {
          return valid ? validReport() : invalidReport()
        }
        if (apiRequest.method === 'POST') {
          return { ok: true, status: 201, data: saved }
        }
        throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
      }, recovery)

      expect(await schemaEditorStore.createProject()).toBe(true)
      valid = false
      expect(schemaEditorStore.addEntity({ name: 'Vendor' })).toBe(true)
      await vi.advanceTimersByTimeAsync(1200)

      expect(request.mock.calls.some(([apiRequest]) => apiRequest.method === 'PUT')).toBe(false)
      expect(schemaEditorStore.getState().autosaveStatus).toBe('invalid')
      expect(write).toHaveBeenCalledWith(
        expect.objectContaining({ projectId: saved.id, baseRevision: saved.revision }),
      )
    } finally {
      vi.useRealTimers()
    }
  })

  it('coalesces simultaneous save requests', async () => {
    const saved = projectRecord('Concurrent save project')
    let putCalls = 0
    let resolveSave: ((response: ApiResponse<unknown>) => void) | undefined
    mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return validReport()
      }
      if (apiRequest.method === 'POST') {
        return { ok: true, status: 201, data: saved }
      }
      if (apiRequest.method === 'PUT') {
        putCalls += 1
        return new Promise<ApiResponse<unknown>>((resolve) => {
          resolveSave = resolve
        })
      }
      throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
    })

    expect(await schemaEditorStore.createProject()).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Vendor' })).toBe(true)
    const first = schemaEditorStore.saveProject()
    const second = schemaEditorStore.saveProject()
    await vi.waitFor(() => expect(putCalls).toBe(1))

    resolveSave?.({ ok: true, status: 200, data: saved })
    await Promise.all([first, second])
    expect(putCalls).toBe(1)
  })

  it('preserves edits made while a save is in flight and schedules another save', async () => {
    const saved = projectRecord('Editing during save')
    let resolveSave: ((response: ApiResponse<unknown>) => void) | undefined
    const request = mockBridge((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return validReport()
      }
      if (apiRequest.method === 'POST') {
        return { ok: true, status: 201, data: saved }
      }
      if (apiRequest.method === 'PUT') {
        const body = apiRequest.body as { schema: unknown; layout: unknown }
        return new Promise<ApiResponse<unknown>>((resolve) => {
          resolveSave = (response) => resolve(response)
          void body
        })
      }
      throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
    })

    expect(await schemaEditorStore.createProject()).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'First' })).toBe(true)
    const pendingSave = schemaEditorStore.saveProject()
    await vi.waitFor(() => expect(resolveSave).toBeDefined())

    expect(schemaEditorStore.addEntity({ name: 'Second' })).toBe(true)
    resolveSave?.({ ok: true, status: 200, data: { ...saved, revision: 4 } })
    expect(await pendingSave).toBe(true)

    const state = schemaEditorStore.getState()
    expect(state.project?.revision).toBe(4)
    expect(state.schema.entities?.map((entity) => entity.name)).toEqual(['First', 'Second'])
    expect(state.dirty).toBe(true)
    expect(state.autosaveStatus).toBe('pending')
    expect(request.mock.calls.filter(([apiRequest]) => apiRequest.method === 'PUT')).toHaveLength(1)
  })

  it('requires an explicit save after reviewed recovery data is applied', async () => {
    vi.useFakeTimers()
    try {
      const saved = projectRecord('Recovery review')
      const { recovery } = mockRecovery()
      const request = mockBridge((apiRequest) => {
        if (apiRequest.path === '/api/v1/validate') {
          return validReport()
        }
        if (apiRequest.method === 'POST') {
          return { ok: true, status: 201, data: saved }
        }
        if (apiRequest.method === 'PUT') {
          return { ok: true, status: 200, data: { ...saved, revision: 4 } }
        }
        throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
      }, recovery)

      expect(await schemaEditorStore.createProject()).toBe(true)
      const recoveredSchema = {
        ...(saved.schema as Record<string, unknown>),
        name: 'Recovered name',
      }
      expect(
        schemaEditorStore.applyRecovery(recoverySnapshot(saved, recoveredSchema, saved.layout)),
      ).toBe(true)
      expect(schemaEditorStore.getState().recoveryPending).toBe(true)
      expect(schemaEditorStore.getState().dirty).toBe(true)

      await vi.advanceTimersByTimeAsync(2300)
      expect(request.mock.calls.some(([apiRequest]) => apiRequest.method === 'PUT')).toBe(false)

      expect(await schemaEditorStore.saveProject()).toBe(true)
      expect(schemaEditorStore.getState().recoveryPending).toBe(false)
      expect(recovery.discard).toHaveBeenCalledWith(saved.id)
    } finally {
      vi.useRealTimers()
    }
  })

  it('blocks cut when affected elements are locked', () => {
    schemaEditorStore.newProject('Lock hook')
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    const entity = schemaEditorStore.getState().schema.entities?.[0]
    expect(entity).toBeDefined()
    if (!entity) return

    expect(schemaEditorStore.setElementsLocked([entity.id], true)).toBe(true)
    const removed = schemaEditorStore.cutSelection(new Set([entity.id]))
    expect(removed).toEqual([])
    expect(schemaEditorStore.getState().error?.code).toBe('ELEMENT_LOCKED')
    expect(
      schemaEditorStore.getState().schema.entities?.some((item) => item.id === entity.id),
    ).toBe(true)
  })
})
