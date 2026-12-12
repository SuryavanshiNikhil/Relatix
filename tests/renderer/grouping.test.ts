import { describe, expect, it } from 'vitest'
import { syncChenLayout } from '../../src/renderer/domain/layout/chen'
import { schemaEditorStore } from '../../src/renderer/store/schemaEditorStore'
import type { LayoutDocument, SchemaDocument } from '../../src/renderer/domain/schema/types'

function baseSchema(): SchemaDocument {
  return {
    schemaVersion: 1,
    documentId: '123e4567-e89b-42d3-a456-426614174000',
    name: 'Grouping',
    description: '',
    entities: [
      { id: '11111111-1111-4111-8111-111111111111', name: 'A', kind: 'strong', attributes: [] },
      { id: '22222222-2222-4222-8222-222222222222', name: 'B', kind: 'strong', attributes: [] },
      { id: '33333333-3333-4333-8333-333333333333', name: 'C', kind: 'strong', attributes: [] },
    ],
    relationships: [],
  } as SchemaDocument
}

function baseLayout(schema: SchemaDocument): LayoutDocument {
  return syncChenLayout(schema, {
    layoutVersion: 1,
    schemaDocumentId: schema.documentId,
    entities: [],
    relationships: [],
    attributes: [],
    connectors: [],
    cardinalityLabels: [],
    viewport: { zoom: 1, panX: 0, panY: 0 },
  } as LayoutDocument)
}

describe('group layout metadata', () => {
  it('preserves valid groups and cleans stale/duplicate/singleton members', () => {
    const schema = baseSchema()
    const layout = baseLayout(schema)
    const synced = syncChenLayout(schema, {
      ...layout,
      groups: [
        {
          groupId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          memberIds: [
            '11111111-1111-4111-8111-111111111111',
            '22222222-2222-4222-8222-222222222222',
            '22222222-2222-4222-8222-222222222222',
            '99999999-9999-4999-8999-999999999999',
          ],
        },
        {
          groupId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          memberIds: ['33333333-3333-4333-8333-333333333333'],
        },
        {
          groupId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          memberIds: [
            '11111111-1111-4111-8111-111111111111',
            '33333333-3333-4333-8333-333333333333',
          ],
        },
      ],
    } as LayoutDocument)

    expect(synced.groups).toEqual([
      {
        groupId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        memberIds: ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'],
      },
    ])
  })

  it('keeps backward compatibility when groups are missing', () => {
    const schema = baseSchema()
    const layout = {
      layoutVersion: 1,
      schemaDocumentId: schema.documentId,
      entities: [],
      relationships: [],
      attributes: [],
      connectors: [],
      cardinalityLabels: [],
      viewport: { zoom: 1, panX: 0, panY: 0 },
    } as LayoutDocument

    const synced = syncChenLayout(schema, layout)
    expect(synced.groups).toEqual([])
  })
})

describe('schemaEditorStore grouping', () => {
  it('groups and ungroups selected elements as layout-only undoable changes', () => {
    schemaEditorStore.newProject('Grouping project')
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Order' })).toBe(true)
    const [customer, order] = schemaEditorStore.getState().schema.entities ?? []
    expect(customer).toBeDefined()
    expect(order).toBeDefined()
    if (!customer || !order) return

    const schemaBefore = schemaEditorStore.getState().schema
    const groupId = schemaEditorStore.groupSelection(new Set([customer.id, order.id]))
    expect(groupId).toBeTruthy()
    expect(schemaEditorStore.getState().schema).toBe(schemaBefore)
    expect(schemaEditorStore.getState().layout.groups).toHaveLength(1)
    expect(schemaEditorStore.getState().dirty).toBe(true)
    expect(schemaEditorStore.getState().canUndoLayout).toBe(true)

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(schemaEditorStore.getState().layout.groups ?? []).toHaveLength(0)

    expect(schemaEditorStore.redoLayout()).toBe(true)
    expect(schemaEditorStore.getState().layout.groups).toHaveLength(1)

    expect(schemaEditorStore.ungroupSelection(new Set([customer.id]))).toEqual([customer.id])
    expect(schemaEditorStore.getState().layout.groups ?? []).toHaveLength(0)
  })

  it('cleans group membership when a member is deleted and removes one-member remainder', () => {
    schemaEditorStore.newProject('Grouping delete project')
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Order' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Invoice' })).toBe(true)
    const [customer, order, invoice] = schemaEditorStore.getState().schema.entities ?? []
    if (!customer || !order || !invoice) return

    expect(
      schemaEditorStore.groupSelection(new Set([customer.id, order.id, invoice.id])),
    ).toBeTruthy()
    expect(schemaEditorStore.deleteEntity(invoice.id)).toBe(true)

    const groups = schemaEditorStore.getState().layout.groups ?? []
    expect(groups).toHaveLength(1)
    expect(groups[0]?.memberIds).toEqual([customer.id, order.id])

    expect(schemaEditorStore.deleteEntity(order.id)).toBe(true)
    expect(schemaEditorStore.getState().layout.groups ?? []).toHaveLength(0)
  })

  it('deletes all members of a selected group and cleans group metadata', () => {
    schemaEditorStore.newProject('Group delete project')
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Order' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Invoice' })).toBe(true)
    const [customer, order, invoice] = schemaEditorStore.getState().schema.entities ?? []
    if (!customer || !order || !invoice) return

    const groupId = schemaEditorStore.groupSelection(new Set([customer.id, order.id]))
    expect(groupId).toBeTruthy()
    if (!groupId) return

    expect(schemaEditorStore.deleteGroups([groupId])).toBe(true)

    const state = schemaEditorStore.getState()
    expect(state.schema.entities?.map((entity) => entity.id)).toEqual([invoice.id])
    expect(state.layout.groups ?? []).toHaveLength(0)
    expect((state.layout.entities ?? []).map((item) => item.elementId)).toEqual([invoice.id])
  })

  it('individual member deletion does not delete remaining group members', () => {
    schemaEditorStore.newProject('Group member delete project')
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Order' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Invoice' })).toBe(true)
    const [customer, order, invoice] = schemaEditorStore.getState().schema.entities ?? []
    if (!customer || !order || !invoice) return

    expect(
      schemaEditorStore.groupSelection(new Set([customer.id, order.id, invoice.id])),
    ).toBeTruthy()
    expect(schemaEditorStore.deleteEntity(order.id)).toBe(true)

    const state = schemaEditorStore.getState()
    expect(state.schema.entities?.map((entity) => entity.id).sort()).toEqual(
      [customer.id, invoice.id].sort(),
    )
    expect(state.layout.groups ?? []).toHaveLength(1)
    expect(state.layout.groups?.[0]?.memberIds.sort()).toEqual([customer.id, invoice.id].sort())
  })

  it('group delete respects cascade rules and removes cascaded elements', () => {
    schemaEditorStore.newProject('Group cascade delete project')
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Order' })).toBe(true)
    const [customer, order] = schemaEditorStore.getState().schema.entities ?? []
    if (!customer || !order) return

    expect(
      schemaEditorStore.addRelationship({
        name: 'places',
        endpoints: [
          { entityId: customer.id, cardinality: '1', participation: 'optional' },
          { entityId: order.id, cardinality: 'M', participation: 'optional' },
        ],
      }),
    ).toBe(true)
    const relationship = schemaEditorStore.getState().schema.relationships?.[0]
    expect(relationship).toBeDefined()
    if (!relationship) return

    const groupId = schemaEditorStore.groupSelection(new Set([customer.id, order.id]))
    expect(groupId).toBeTruthy()
    if (!groupId) return

    expect(schemaEditorStore.deleteGroups([groupId])).toBe(true)

    const state = schemaEditorStore.getState()
    expect(state.schema.entities ?? []).toHaveLength(0)
    expect(state.schema.relationships ?? []).toHaveLength(0)
    expect(state.layout.groups ?? []).toHaveLength(0)
    expect(state.layout.entities).toHaveLength(0)
    expect(state.layout.relationships).toHaveLength(0)
  })

  it('blocks unsafe group delete with a clear error and preserves state', () => {
    schemaEditorStore.newProject('Group unsafe delete project')
    expect(schemaEditorStore.addEntity({ name: 'Owner' })).toBe(true)
    const owner = schemaEditorStore.getState().schema.entities?.[0]
    expect(owner).toBeDefined()
    if (!owner) return

    expect(
      schemaEditorStore.createWeakEntity({
        name: 'Weak',
        ownerEntityId: owner.id,
        relationshipName: 'identifies',
        partialKeyName: 'weakId',
      }),
    ).toBe(true)

    const stateAfterCreate = schemaEditorStore.getState()
    const relationship = stateAfterCreate.schema.relationships?.[0]
    expect(relationship).toBeDefined()
    if (!relationship) return

    const groupId = schemaEditorStore.groupSelection(new Set([relationship.id, owner.id]))
    expect(groupId).toBeTruthy()
    if (!groupId) return

    const before = schemaEditorStore.getState()
    expect(schemaEditorStore.deleteGroups([groupId])).toBe(false)
    const after = schemaEditorStore.getState()

    expect(after.schema).toEqual(before.schema)
    expect(after.layout.groups).toEqual(before.layout.groups)
    expect(after.error?.message).toContain(
      'Cannot delete this identifying relationship because it is required by a weak entity',
    )
  })
})
