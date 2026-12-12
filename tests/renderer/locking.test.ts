import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiRequest, ApiResponse, ProjectRecord } from '../../src/preload/types'
import { syncChenLayout } from '../../src/renderer/domain/layout/chen'
import { schemaEditorStore } from '../../src/renderer/store/schemaEditorStore'

function resetStore() {
  schemaEditorStore.newProject('Lock Test')
}

function entityIdByName(name: string): string {
  const entity = schemaEditorStore
    .getState()
    .schema.entities?.find((candidate) => candidate.name === name)
  if (!entity) throw new Error(`Missing entity ${name}`)
  return entity.id
}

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
  } as typeof window.relatix
}

describe('P5-C Gate 4 lock/unlock', () => {
  beforeEach(() => {
    resetStore()
  })

  it('locks and unlocks elements and persists lock metadata in layout', () => {
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    const id = entityIdByName('Customer')

    expect(schemaEditorStore.isElementLocked(id)).toBe(false)
    expect(schemaEditorStore.setElementsLocked([id], true)).toBe(true)
    expect(schemaEditorStore.isElementLocked(id)).toBe(true)
    expect(schemaEditorStore.getState().layout.lockedElementIds).toContain(id)
    expect(schemaEditorStore.getState().dirty).toBe(true)

    expect(schemaEditorStore.setElementsLocked([id], false)).toBe(true)
    expect(schemaEditorStore.isElementLocked(id)).toBe(false)
    expect(schemaEditorStore.getState().layout.lockedElementIds ?? []).not.toContain(id)
  })

  it('preserves lock metadata through layout sync and cleans stale IDs', () => {
    expect(schemaEditorStore.addEntity({ name: 'A' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'B' })).toBe(true)
    const a = entityIdByName('A')
    const b = entityIdByName('B')
    expect(schemaEditorStore.setElementsLocked([a, b], true)).toBe(true)

    const state = schemaEditorStore.getState()
    const synced = syncChenLayout(state.schema, {
      ...state.layout,
      lockedElementIds: [...(state.layout.lockedElementIds ?? []), 'missing-id'],
    })

    expect(synced.lockedElementIds).toEqual(expect.arrayContaining([a, b]))
    expect(synced.lockedElementIds).not.toContain('missing-id')
  })

  it('blocks movement for locked elements', () => {
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    const id = entityIdByName('Customer')
    expect(schemaEditorStore.setElementsLocked([id], true)).toBe(true)

    const before = schemaEditorStore
      .getState()
      .layout.entities?.find((entry) => entry.elementId === id)?.bounds
    expect(schemaEditorStore.beginLayoutDrag()).toBe(true)
    expect(schemaEditorStore.previewLayoutDragMany([id], { x: 20, y: 10 })).toBe(false)
    expect(schemaEditorStore.getState().error?.code).toBe('ELEMENT_LOCKED')

    const after = schemaEditorStore
      .getState()
      .layout.entities?.find((entry) => entry.elementId === id)?.bounds
    expect(after).toEqual(before)
  })

  it('blocks editing and deletion of locked elements', () => {
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    const id = entityIdByName('Customer')
    expect(schemaEditorStore.setElementsLocked([id], true)).toBe(true)

    expect(schemaEditorStore.renameEntity(id, 'Client')).toBe(false)
    expect(schemaEditorStore.getState().error?.code).toBe('ELEMENT_LOCKED')
    expect(entityIdByName('Customer')).toBe(id)

    expect(schemaEditorStore.deleteEntity(id)).toBe(false)
    expect(schemaEditorStore.getState().error?.code).toBe('ELEMENT_LOCKED')
    expect(schemaEditorStore.getState().schema.entities?.some((e) => e.id === id)).toBe(true)
  })

  it('allows copy but blocks cut for locked elements and paste creates unlocked copies', () => {
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    const id = entityIdByName('Customer')
    expect(schemaEditorStore.setElementsLocked([id], true)).toBe(true)

    expect(schemaEditorStore.copySelection(new Set([id]))).toBe(true)
    expect(schemaEditorStore.cutSelection(new Set([id]))).toEqual([])
    expect(schemaEditorStore.getState().error?.code).toBe('ELEMENT_LOCKED')

    const createdIds = schemaEditorStore.pasteSelection()
    expect(createdIds.length).toBeGreaterThan(0)
    for (const createdId of createdIds) {
      expect(schemaEditorStore.isElementLocked(createdId)).toBe(false)
    }
  })

  it('preserves lock state through group and ungroup operations', () => {
    expect(schemaEditorStore.addEntity({ name: 'A' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'B' })).toBe(true)
    const a = entityIdByName('A')
    const b = entityIdByName('B')

    expect(schemaEditorStore.setElementsLocked([a], true)).toBe(true)
    const groupId = schemaEditorStore.groupSelection(new Set([a, b]))
    expect(groupId).toBeNull()
    expect(schemaEditorStore.getState().error?.code).toBe('ELEMENT_LOCKED')

    expect(schemaEditorStore.setElementsLocked([a], false)).toBe(true)
    const createdGroupId = schemaEditorStore.groupSelection(new Set([a, b]))
    expect(createdGroupId).toEqual(expect.any(String))
    expect(schemaEditorStore.setElementsLocked([a], true)).toBe(true)
    expect(schemaEditorStore.isElementLocked(a)).toBe(true)

    expect(schemaEditorStore.ungroupSelection(new Set([a, b]))).toEqual([])
    expect(schemaEditorStore.getState().error?.code).toBe('ELEMENT_LOCKED')

    expect(schemaEditorStore.setElementsLocked([a], false)).toBe(true)
    expect(schemaEditorStore.ungroupSelection(new Set([a, b])).length).toBeGreaterThan(0)
    expect(schemaEditorStore.isElementLocked(a)).toBe(false)
  })

  it('blocks cascade deletion when an affected element is locked', () => {
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    const entityId = entityIdByName('Customer')
    expect(
      schemaEditorStore.addAttribute(
        { kind: 'entity', id: entityId },
        { name: 'email', kind: 'simple', dataType: 'TEXT', keyStatus: 'none' },
      ),
    ).toBe(true)
    const attribute = schemaEditorStore
      .getState()
      .schema.entities?.find((e) => e.id === entityId)
      ?.attributes?.find((a) => a.name === 'email')
    if (!attribute) throw new Error('Missing attribute')

    expect(schemaEditorStore.setElementsLocked([attribute.id], true)).toBe(true)
    expect(schemaEditorStore.deleteEntity(entityId)).toBe(false)
    expect(schemaEditorStore.getState().error?.code).toBe('ELEMENT_LOCKED')
    expect(schemaEditorStore.getState().schema.entities?.some((e) => e.id === entityId)).toBe(true)
    expect(
      schemaEditorStore
        .getState()
        .schema.entities?.find((e) => e.id === entityId)
        ?.attributes?.some((a) => a.id === attribute.id),
    ).toBe(true)
  })

  it('keeps lock state correct through undo/redo', () => {
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    const id = entityIdByName('Customer')

    expect(schemaEditorStore.setElementsLocked([id], true)).toBe(true)
    expect(schemaEditorStore.getState().layout.lockedElementIds).toContain(id)

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(schemaEditorStore.getState().layout.lockedElementIds ?? []).not.toContain(id)

    expect(schemaEditorStore.redoLayout()).toBe(true)
    expect(schemaEditorStore.getState().layout.lockedElementIds).toContain(id)
  })

  it('persists lock indicators through save and reopen', async () => {
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    const id = entityIdByName('Customer')
    expect(schemaEditorStore.setElementsLocked([id], true)).toBe(true)

    const state = schemaEditorStore.getState()
    const record: ProjectRecord = {
      id: 'aaaaaaaa-3333-4333-8333-333333333333',
      name: state.name,
      description: state.description,
      revision: 1,
      createdAt: '2026-11-26T00:00:00Z',
      updatedAt: '2026-11-26T00:00:00Z',
      schema: state.schema,
      layout: state.layout,
    }
    mockBridge(record)

    expect(await schemaEditorStore.createProject()).toBe(true)
    schemaEditorStore.newProject('Other project')
    expect(await schemaEditorStore.openProject(record.id)).toBe(true)
    expect(schemaEditorStore.getState().layout.lockedElementIds).toContain(id)
  })
})
