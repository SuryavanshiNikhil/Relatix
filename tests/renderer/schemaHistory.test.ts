import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiRequest, ApiResponse } from '../../src/preload/types'
import type { Attribute, Entity } from '../../src/renderer/domain/schema/types'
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

function mockBridge(): { request: ReturnType<typeof vi.fn> } {
  const request = vi.fn().mockImplementation((apiRequest: ApiRequest) => {
    if (apiRequest.path === '/api/v1/validate') {
      return Promise.resolve(validReport())
    }
    throw new Error(`Unexpected request: ${apiRequest.method} ${apiRequest.path}`)
  })
  window.relatix = { api: { request } }
  return { request }
}

function state() {
  return schemaEditorStore.getState()
}

function entityByName(name: string): Entity {
  const entity = state().schema.entities?.find((item) => item.name === name)
  if (!entity) {
    throw new Error(`Missing entity ${name}`)
  }
  return entity
}

function attributeIn(entityId: string, name: string): Attribute {
  const entity = state().schema.entities?.find((item) => item.id === entityId)
  const attribute = entity?.attributes?.find((item) => item.name === name)
  if (!attribute) {
    throw new Error(`Missing attribute ${name}`)
  }
  return attribute
}

function owner(entityId: string): { kind: 'entity'; id: string } {
  return { kind: 'entity', id: entityId }
}

describe('schema-wide undo and redo', () => {
  beforeEach(() => {
    mockBridge()
    schemaEditorStore.newProject('History project')
  })

  afterEach(() => {
    schemaEditorStore.newProject()
  })

  it('undoes and redoes entity, attribute, edit, and key mutations in order', () => {
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    const customer = entityByName('Customer')
    expect(schemaEditorStore.addAttribute(owner(customer.id), { name: 'customer_id' })).toBe(true)
    const attribute = attributeIn(customer.id, 'customer_id')
    expect(
      schemaEditorStore.editAttribute(owner(customer.id), attribute.id, {
        name: 'cust_id',
      }),
    ).toBe(true)
    expect(schemaEditorStore.setKeyStatus(owner(customer.id), attribute.id, 'primary')).toBe(true)
    expect(schemaEditorStore.renameEntity(customer.id, 'Client')).toBe(true)

    const finalSchema = state().schema

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(state().schema.entities?.[0]?.name).toBe('Customer')

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(attributeIn(customer.id, 'cust_id').keyStatus).not.toBe('primary')

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(attributeIn(customer.id, 'customer_id')).toBeDefined()

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(state().schema.entities?.[0]?.attributes ?? []).toHaveLength(0)

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(state().schema.entities ?? []).toHaveLength(0)
    expect(schemaEditorStore.undoLayout()).toBe(false)

    for (let index = 0; index < 5; index += 1) {
      expect(schemaEditorStore.redoLayout()).toBe(true)
    }
    expect(state().schema).toEqual(finalSchema)
    expect(schemaEditorStore.redoLayout()).toBe(false)
  })

  it('undoes and redoes relationship creation, endpoints, cardinality, and participation', () => {
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Order' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Product' })).toBe(true)
    const customer = entityByName('Customer')
    const order = entityByName('Order')
    const product = entityByName('Product')
    expect(
      schemaEditorStore.addRelationship({
        name: 'Places',
        endpoints: [
          { entityId: customer.id, cardinality: '1', participation: 'mandatory' },
          { entityId: order.id, cardinality: 'M', participation: 'optional' },
        ],
      }),
    ).toBe(true)
    const relationship = state().schema.relationships?.[0]
    if (!relationship) {
      throw new Error('Missing relationship')
    }

    expect(schemaEditorStore.setEndpointCardinality(relationship.id, 0, 'M')).toBe(true)
    expect(schemaEditorStore.setEndpointParticipation(relationship.id, 1, 'mandatory')).toBe(true)
    expect(schemaEditorStore.setEndpointEntity(relationship.id, 1, product.id)).toBe(true)
    expect(schemaEditorStore.setEndpointRoleLabel(relationship.id, 0, 'places')).toBe(true)

    const finalSchema = state().schema

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(state().schema.relationships?.[0]?.endpoints?.[0]?.roleLabel ?? null).toBeNull()

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(state().schema.relationships?.[0]?.endpoints?.[1]?.entityId).toBe(order.id)

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(state().schema.relationships?.[0]?.endpoints?.[1]?.participation).toBe('optional')

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(state().schema.relationships?.[0]?.endpoints?.[0]?.cardinality).toBe('1')

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(state().schema.relationships ?? []).toHaveLength(0)

    for (let index = 0; index < 5; index += 1) {
      expect(schemaEditorStore.redoLayout()).toBe(true)
    }
    expect(state().schema).toEqual(finalSchema)
  })

  it('undoes and redoes weak entity creation with an identifying relationship', () => {
    expect(schemaEditorStore.addEntity({ name: 'Employee' })).toBe(true)
    const employee = entityByName('Employee')
    expect(
      schemaEditorStore.addAttribute(owner(employee.id), {
        name: 'employee_id',
        keyStatus: 'primary',
      }),
    ).toBe(true)
    expect(
      schemaEditorStore.createWeakEntity({
        name: 'Dependent',
        ownerEntityId: employee.id,
        relationshipName: 'Has',
        partialKeyName: 'dependent_name',
      }),
    ).toBe(true)

    expect(entityByName('Dependent').kind).toBe('weak')
    expect(state().schema.relationships?.[0]?.identifying).toBe(true)

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(state().schema.entities?.some((item) => item.name === 'Dependent')).toBe(false)
    expect(state().schema.relationships ?? []).toHaveLength(0)

    expect(schemaEditorStore.redoLayout()).toBe(true)
    expect(entityByName('Dependent').kind).toBe('weak')
    expect(state().schema.relationships?.[0]?.identifying).toBe(true)
  })

  it('restores cascaded deletions together with the saved layout', () => {
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    const customer = entityByName('Customer')
    expect(
      schemaEditorStore.addAttribute(owner(customer.id), {
        name: 'customer_id',
        keyStatus: 'primary',
      }),
    ).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Order' })).toBe(true)
    const order = entityByName('Order')
    expect(
      schemaEditorStore.addRelationship({
        name: 'Places',
        endpoints: [
          { entityId: customer.id, cardinality: '1', participation: 'mandatory' },
          { entityId: order.id, cardinality: 'M', participation: 'optional' },
        ],
      }),
    ).toBe(true)
    const beforeLayout = state().layout
    const customerLayout = beforeLayout.entities?.find((item) => item.elementId === customer.id)

    expect(schemaEditorStore.deleteEntity(customer.id)).toBe(true)
    expect(state().schema.entities?.map((item) => item.name)).toEqual(['Order'])
    expect(state().schema.relationships ?? []).toHaveLength(0)

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(state().schema.entities?.map((item) => item.name)).toEqual(['Customer', 'Order'])
    expect(state().schema.relationships ?? []).toHaveLength(1)
    expect(state().layout).toEqual(beforeLayout)
    expect(state().layout.entities?.find((item) => item.elementId === customer.id)).toEqual(
      customerLayout,
    )
  })

  it('records a layout drag as exactly one history entry', () => {
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    const customer = entityByName('Customer')
    const before = state().layout

    expect(schemaEditorStore.beginLayoutDrag()).toBe(true)
    expect(schemaEditorStore.previewLayoutDrag(customer.id, { x: 10, y: 0 })).toBe(true)
    expect(schemaEditorStore.previewLayoutDrag(customer.id, { x: 20, y: 5 })).toBe(true)
    expect(schemaEditorStore.previewLayoutDrag(customer.id, { x: 30, y: 10 })).toBe(true)
    expect(schemaEditorStore.commitLayoutDrag()).toBe(true)

    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(state().layout).toEqual(before)
    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(state().schema.entities ?? []).toHaveLength(0)
    expect(schemaEditorStore.undoLayout()).toBe(false)
  })

  it('validates the restored canonical schema after undo', async () => {
    const { request } = mockBridge()
    schemaEditorStore.newProject('History project')
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Order' })).toBe(true)

    expect(schemaEditorStore.undoLayout()).toBe(true)
    await schemaEditorStore.validateNow()

    const validateCall = request.mock.calls
      .filter(([input]) => input.path === '/api/v1/validate')
      .at(-1)
    expect(validateCall).toBeDefined()
    const body = validateCall?.[0].body as { entities?: unknown[] }
    expect(body.entities).toHaveLength(1)
  })
})
