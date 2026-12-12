import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiRequest, ApiResponse, ProjectRecord } from '../../src/preload/types'
import type { ElkLayoutEngine } from '../../src/renderer/domain/layout/elk'
import type { LayoutBounds, LayoutDocument } from '../../src/renderer/domain/schema/types'
import { schemaEditorStore } from '../../src/renderer/store/schemaEditorStore'

const LAYOUT_HISTORY_LIMIT = 100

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

function mockBridge(record?: ProjectRecord) {
  window.relatix = {
    api: {
      request: vi.fn().mockImplementation((request: ApiRequest) => {
        if (request.path === '/api/v1/validate') {
          return validReport()
        }
        if (request.method === 'POST' && request.path === '/api/v1/projects' && record) {
          return { ok: true, status: 201, data: record }
        }
        if (request.method === 'GET' && request.path === `/api/v1/projects/${record?.id}`) {
          return { ok: true, status: 200, data: record }
        }
        throw new Error(`Unexpected request: ${request.method} ${request.path}`)
      }),
    },
  }
}

function seedEntity(): string {
  schemaEditorStore.newProject('History project')
  expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
  const entity = schemaEditorStore.getState().schema.entities?.[0]
  if (!entity) {
    throw new Error('Missing customer entity.')
  }
  return entity.id
}

function boundsOf(layout: LayoutDocument, id: string): LayoutBounds {
  const item = layout.entities?.find((entry) => entry.elementId === id)
  if (!item?.bounds) {
    throw new Error(`Missing layout bounds for ${id}`)
  }
  return item.bounds
}

function drag(id: string, delta: { x: number; y: number }): boolean {
  if (!schemaEditorStore.beginLayoutDrag()) {
    return false
  }
  if (!schemaEditorStore.previewLayoutDrag(id, delta)) {
    schemaEditorStore.cancelLayoutDrag()
    return false
  }
  return schemaEditorStore.commitLayoutDrag()
}

describe('layout history and persistence', () => {
  beforeEach(() => {
    mockBridge()
  })

  afterEach(() => {
    schemaEditorStore.newProject()
  })

  it('bounds undo history and keeps schema edits undoable', () => {
    const id = seedEntity()
    for (let index = 0; index < LAYOUT_HISTORY_LIMIT + 5; index += 1) {
      expect(drag(id, { x: 1, y: 1 })).toBe(true)
    }
    for (let index = 0; index < LAYOUT_HISTORY_LIMIT; index += 1) {
      expect(schemaEditorStore.undoLayout()).toBe(true)
    }
    expect(schemaEditorStore.undoLayout()).toBe(false)
    expect(schemaEditorStore.getState().canRedoLayout).toBe(true)

    expect(schemaEditorStore.addEntity({ name: 'Order' })).toBe(true)
    expect(schemaEditorStore.getState().canUndoLayout).toBe(true)
    expect(schemaEditorStore.getState().canRedoLayout).toBe(false)

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(schemaEditorStore.getState().schema.entities?.map((entity) => entity.name)).toEqual([
      'Customer',
    ])
  })

  it('persists manually positioned elements through save and reopen', async () => {
    const id = seedEntity()
    expect(drag(id, { x: 140, y: -60 })).toBe(true)
    const draggedLayout = schemaEditorStore.getState().layout
    const state = schemaEditorStore.getState()
    const record: ProjectRecord = {
      id: 'aaaaaaaa-2222-4222-8222-222222222222',
      name: state.name,
      description: state.description,
      revision: 1,
      createdAt: '2026-11-21T00:00:00Z',
      updatedAt: '2026-11-21T00:00:00Z',
      schema: state.schema,
      layout: draggedLayout,
    }
    mockBridge(record)

    expect(await schemaEditorStore.createProject()).toBe(true)
    schemaEditorStore.newProject('Other project')
    expect(await schemaEditorStore.openProject(record.id)).toBe(true)

    expect(schemaEditorStore.getState().layout.entities).toEqual(draggedLayout.entities)
    expect(schemaEditorStore.getState().layout.attributes).toEqual(draggedLayout.attributes)
    expect(schemaEditorStore.getState().canUndoLayout).toBe(false)
  })

  it('clears pins on Reset Layout and records it as one undoable change', async () => {
    const id = seedEntity()
    expect(drag(id, { x: 200, y: 120 })).toBe(true)
    const pinnedLayout = schemaEditorStore.getState().layout
    const engine: ElkLayoutEngine = async (graph) => ({
      ...graph,
      children: graph.children?.map((node) => ({ ...node, x: 320, y: 240 })),
    })

    expect(await schemaEditorStore.resetLayout(engine)).toBe(true)
    const reset = schemaEditorStore.getState().layout
    expect(boundsOf(reset, id)).toMatchObject({ x: 320, y: 240 })
    expect(reset.entities?.find((item) => item.elementId === id)?.zIndex).toBe(1)
    expect(schemaEditorStore.getState().canUndoLayout).toBe(true)

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(schemaEditorStore.getState().layout.entities).toEqual(pinnedLayout.entities)
  })

  it('does not add history entries for viewport changes', () => {
    seedEntity()
    schemaEditorStore.newProject('Viewport project')
    expect(schemaEditorStore.getState().canUndoLayout).toBe(false)
    expect(schemaEditorStore.setViewport({ zoom: 2, panX: 40, panY: -20 })).toBe(true)
    expect(schemaEditorStore.getState().layout.viewport).toEqual({ zoom: 2, panX: 40, panY: -20 })
    expect(schemaEditorStore.getState().canUndoLayout).toBe(false)
    expect(schemaEditorStore.setViewport({ zoom: 99, panX: 0, panY: 0 })).toBe(true)
    expect(schemaEditorStore.getState().layout.viewport.zoom).toBe(4)
  })
})
