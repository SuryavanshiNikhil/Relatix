import { describe, expect, it } from 'vitest'
import { createSchemaDocument } from '../../src/renderer/domain/schema/factories'
import { duplicateSelection } from '../../src/renderer/domain/schema/duplicate'
import { syncChenLayout } from '../../src/renderer/domain/layout/chen'
import {
  addEntity,
  addRelationship,
  createWeakEntityWithOwner,
} from '../../src/renderer/domain/schema/operations'
import type { LayoutDocument, SchemaDocument } from '../../src/renderer/domain/schema/types'

const DOC = '11111111-1111-4111-8111-111111111111'
const CUSTOMER = '22222222-2222-4222-8222-222222222222'
const ORDER = '33333333-3333-4333-8333-333333333333'
const RELATIONSHIP = '77777777-7777-4777-8777-777777777777'
const WEAK = '88888888-8888-4888-8888-888888888888'
const WEAK_PK = '99999999-9999-4999-8999-999999999999'
const IDENTIFYING = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

function baseSchema(): SchemaDocument {
  return createSchemaDocument({ id: DOC, name: 'Test' })
}

function layoutFor(schema: SchemaDocument): LayoutDocument {
  return syncChenLayout(schema, {
    schemaDocumentId: schema.documentId,
    layoutVersion: 1,
    viewport: { zoom: 1, panX: 0, panY: 0 },
  } as LayoutDocument)
}

describe('duplicateSelection', () => {
  it('duplicates entities with new IDs, preserved properties, and offset layout', () => {
    const schema = addEntity(baseSchema(), { id: CUSTOMER, name: 'Customer' })
    const layout = layoutFor(schema)
    const result = duplicateSelection(schema, layout, new Set([CUSTOMER]))

    expect(result).not.toBeNull()
    expect(result?.schema.entities).toHaveLength(2)
    const original = result?.schema.entities?.find((entity) => entity.id === CUSTOMER)
    const copy = result?.schema.entities?.find((entity) => entity.id !== CUSTOMER)
    expect(original?.name).toBe('Customer')
    expect(copy?.name).toBe('Customer Copy')
    expect(copy?.id).not.toBe(CUSTOMER)
    expect(copy?.kind).toBe(original?.kind)

    const originalLayout = layout.entities?.find((item) => item.elementId === CUSTOMER)
    const copyLayout = result?.layout.entities?.find((item) => item.elementId === copy?.id)
    expect(originalLayout?.bounds).toBeDefined()
    expect(copyLayout?.bounds).toBeDefined()
    expect(copyLayout?.bounds?.x).toBe((originalLayout?.bounds?.x ?? 0) + 24)
    expect(copyLayout?.bounds?.y).toBe((originalLayout?.bounds?.y ?? 0) + 24)
  })

  it('preserves internal relationships only when both endpoints are duplicated', () => {
    let schema = baseSchema()
    schema = addEntity(schema, { id: CUSTOMER, name: 'Customer' })
    schema = addEntity(schema, { id: ORDER, name: 'Order' })
    schema = addRelationship(schema, {
      id: RELATIONSHIP,
      name: 'places',
      endpoints: [
        { entityId: CUSTOMER, cardinality: '1', participation: 'mandatory' },
        { entityId: ORDER, cardinality: 'M', participation: 'optional' },
      ],
    })
    const layout = layoutFor(schema)

    const onlyCustomer = duplicateSelection(schema, layout, new Set([CUSTOMER]))
    expect(onlyCustomer?.schema.relationships).toHaveLength(1)

    const both = duplicateSelection(schema, layout, new Set([CUSTOMER, ORDER]))
    expect(both?.schema.relationships).toHaveLength(2)
    const duplicatedRelationship = both?.schema.relationships?.find(
      (relationship) => relationship.id !== RELATIONSHIP,
    )
    expect(duplicatedRelationship).toBeDefined()
    expect(duplicatedRelationship?.name).toBe('places')
    const endpointIds = (duplicatedRelationship?.endpoints ?? []).map(
      (endpoint) => endpoint.entityId,
    )
    expect(endpointIds).not.toContain(CUSTOMER)
    expect(endpointIds).not.toContain(ORDER)
    expect(new Set(endpointIds).size).toBe(2)
  })

  it('does not duplicate a weak entity alone when its identifying relationship would be invalid', () => {
    let schema = baseSchema()
    schema = addEntity(schema, { id: CUSTOMER, name: 'Customer' })
    schema = createWeakEntityWithOwner(schema, {
      id: WEAK,
      name: 'Payment',
      ownerEntityId: CUSTOMER,
      partialKeyId: WEAK_PK,
      partialKeyName: 'payment_no',
      relationshipId: IDENTIFYING,
      relationshipName: 'has_payment',
    })
    const layout = layoutFor(schema)

    const result = duplicateSelection(schema, layout, new Set([WEAK]))
    expect(result).toBeNull()
  })
})
