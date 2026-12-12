import { describe, expect, it } from 'vitest'
import { createSchemaDocument } from '../../src/renderer/domain/schema/factories'
import { isSchemaOperationError } from '../../src/renderer/domain/schema/errors'
import {
  addAttribute,
  addEntity,
  addRelationship,
  addRelationshipAttribute,
  collectDeletedElementIds,
  configureCardinality,
  createWeakEntityWithOwner,
  deleteAttribute,
  deleteElements,
  deleteEntity,
  deleteRelationship,
  editAttribute,
  editRelationship,
  makeEntityWeak,
  renameEntity,
  setEndpointCardinality,
  setEndpointEntity,
  setEndpointParticipation,
  setKeyStatus,
} from '../../src/renderer/domain/schema/operations'
import { getCardinalitySummary } from '../../src/renderer/domain/schema/selectors'
import type { AttributeInput } from '../../src/renderer/domain/schema/factories'
import type { SchemaDocument } from '../../src/renderer/domain/schema/types'

const DOC = '11111111-1111-4111-8111-111111111111'
const CUSTOMER = '22222222-2222-4222-8222-222222222222'
const ORDER = '33333333-3333-4333-8333-333333333333'
const SHIPMENT = '44444444-4444-4444-8444-444444444444'
const CUSTOMER_ID = '55555555-5555-4555-8555-555555555555'
const ORDER_ID = '66666666-6666-4666-8666-666666666666'
const RELATIONSHIP = '77777777-7777-4777-8777-777777777777'
const REL_ATTR = '88888888-8888-4888-8888-888888888888'

function baseSchema(): SchemaDocument {
  return createSchemaDocument({ id: DOC, name: 'Test' })
}

function attribute(name: string, overrides: Partial<AttributeInput> = {}): AttributeInput {
  return { name, ...overrides }
}

function errorCode(action: () => unknown): string | undefined {
  try {
    action()
  } catch (error) {
    return isSchemaOperationError(error) ? error.code : 'UNKNOWN'
  }
  return undefined
}

function withCustomerAndOrder(): SchemaDocument {
  let schema = addEntity(baseSchema(), { id: CUSTOMER, name: 'Customer' })
  schema = addAttribute(
    schema,
    { kind: 'entity', id: CUSTOMER },
    attribute('customer_id', {
      id: CUSTOMER_ID,
      keyStatus: 'primary',
    }),
  )
  schema = addEntity(schema, { id: ORDER, name: 'Order' })
  schema = addAttribute(
    schema,
    { kind: 'entity', id: ORDER },
    attribute('order_id', {
      id: ORDER_ID,
      keyStatus: 'primary',
    }),
  )
  return schema
}

describe('renderer canonical schema operations', () => {
  it('creates, renames, and deletes entities without changing stable IDs', () => {
    const created = addEntity(baseSchema(), { id: CUSTOMER, name: 'Customer' })
    expect(created.entities?.[0]).toMatchObject({ id: CUSTOMER, name: 'Customer', kind: 'strong' })

    const renamed = renameEntity(created, CUSTOMER, 'Client')
    expect(renamed.entities?.[0]).toMatchObject({ id: CUSTOMER, name: 'Client' })

    const deleted = deleteEntity(renamed, CUSTOMER)
    expect(deleted.entities).toHaveLength(0)
  })

  it('rejects duplicate names and invalid names', () => {
    const schema = addEntity(baseSchema(), { id: CUSTOMER, name: 'Customer' })
    expect(errorCode(() => addEntity(schema, { name: 'customer' }))).toBe('DUPLICATE_NAME')
    expect(errorCode(() => addEntity(schema, { name: '  ' }))).toBe('INVALID_NAME')
    expect(errorCode(() => addEntity(schema, { id: CUSTOMER, name: 'Other' }))).toBe('DUPLICATE_ID')
  })

  it('adds, edits, and deletes attributes with key and parent guards', () => {
    let schema = addEntity(baseSchema(), { id: CUSTOMER, name: 'Customer' })
    schema = addAttribute(
      schema,
      { kind: 'entity', id: CUSTOMER },
      attribute('id', {
        id: CUSTOMER_ID,
        keyStatus: 'primary',
      }),
    )
    expect(schema.entities?.[0]?.attributes?.[0]?.keyStatus).toBe('primary')

    expect(
      errorCode(() =>
        addAttribute(
          schema,
          { kind: 'entity', id: CUSTOMER },
          attribute('bad', {
            kind: 'multivalued',
            keyStatus: 'primary',
          }),
        ),
      ),
    ).toBe('INVALID_KEY')

    schema = addAttribute(
      schema,
      { kind: 'entity', id: CUSTOMER },
      attribute('address', {
        kind: 'composite',
      }),
    )
    const parentId = schema.entities?.[0]?.attributes?.[1]?.id
    expect(parentId).toBeDefined()
    if (!parentId) {
      throw new Error('Missing composite parent ID.')
    }
    schema = addAttribute(
      schema,
      { kind: 'entity', id: CUSTOMER },
      attribute('city', {
        parentId,
      }),
    )
    expect(schema.entities?.[0]?.attributes?.[2]?.parentId).toBe(parentId)

    expect(
      errorCode(() =>
        editAttribute(schema, { kind: 'entity', id: CUSTOMER }, parentId, { parentId: parentId }),
      ),
    ).toBe('INVALID_PARENT')

    const deleted = deleteAttribute(schema, { kind: 'entity', id: CUSTOMER }, parentId)
    expect(deleted.entities?.[0]?.attributes?.map((item) => item.name)).toEqual(['id'])
  })

  it('enforces entity-kind key rules', () => {
    let schema = addEntity(baseSchema(), { id: CUSTOMER, name: 'Customer', kind: 'weak' })
    expect(
      errorCode(() =>
        addAttribute(
          schema,
          { kind: 'entity', id: CUSTOMER },
          attribute('id', {
            keyStatus: 'primary',
          }),
        ),
      ),
    ).toBe('INVALID_KEY')
    schema = addAttribute(
      schema,
      { kind: 'entity', id: CUSTOMER },
      attribute('id', {
        id: CUSTOMER_ID,
        keyStatus: 'partial',
      }),
    )
    expect(
      errorCode(() =>
        setKeyStatus(schema, { kind: 'entity', id: CUSTOMER }, CUSTOMER_ID, 'primary'),
      ),
    ).toBe('INVALID_KEY')
  })

  it('creates relationships, edits cardinality and participation, and validates endpoints', () => {
    let schema = withCustomerAndOrder()
    expect(
      errorCode(() =>
        addRelationship(schema, {
          id: RELATIONSHIP,
          name: 'Bad',
          endpoints: [{ entityId: CUSTOMER }, { entityId: SHIPMENT }],
        }),
      ),
    ).toBe('NOT_FOUND')

    schema = addRelationship(schema, {
      id: RELATIONSHIP,
      name: 'Places',
      endpoints: [
        { entityId: CUSTOMER, cardinality: '1', participation: 'mandatory' },
        { entityId: ORDER, cardinality: 'M', participation: 'optional' },
      ],
    })
    expect(
      getCardinalitySummary(schema.relationships?.[0] ?? { id: '', name: '', endpoints: [] }),
    ).toBe('1:M')

    schema = configureCardinality(schema, RELATIONSHIP, 'M:M')
    expect(schema.relationships?.[0]?.endpoints?.map((endpoint) => endpoint.cardinality)).toEqual([
      'M',
      'M',
    ])

    schema = configureCardinality(schema, RELATIONSHIP, '1:1')
    expect(
      getCardinalitySummary(schema.relationships?.[0] ?? { id: '', name: '', endpoints: [] }),
    ).toBe('1:1')

    schema = setEndpointParticipation(schema, RELATIONSHIP, 1, 'mandatory')
    expect(schema.relationships?.[0]?.endpoints?.[1]?.participation).toBe('mandatory')

    schema = setEndpointCardinality(schema, RELATIONSHIP, 0, 'M')
    expect(schema.relationships?.[0]?.endpoints?.[0]?.cardinality).toBe('M')

    schema = addEntity(schema, { id: SHIPMENT, name: 'Shipment' })
    schema = setEndpointEntity(schema, RELATIONSHIP, 1, SHIPMENT)
    expect(schema.relationships?.[0]?.endpoints?.[1]?.entityId).toBe(SHIPMENT)
    expect(
      errorCode(() =>
        setEndpointEntity(schema, RELATIONSHIP, 1, '99999999-9999-4999-8999-999999999999'),
      ),
    ).toBe('NOT_FOUND')

    const edited = editRelationship(schema, RELATIONSHIP, { name: 'Booked' })
    expect(edited.relationships?.[0]?.name).toBe('Booked')

    const deleted = deleteRelationship(edited, RELATIONSHIP)
    expect(deleted.relationships).toHaveLength(0)
  })

  it('allows duplicate relationship names while keeping IDs independent', () => {
    let schema = addEntity(baseSchema(), { id: CUSTOMER, name: 'Customer' })
    schema = addEntity(schema, { id: ORDER, name: 'Order' })
    schema = addEntity(schema, { id: SHIPMENT, name: 'Shipment' })
    schema = addRelationship(schema, {
      id: RELATIONSHIP,
      name: 'Has',
      endpoints: [
        { entityId: CUSTOMER, cardinality: '1' },
        { entityId: ORDER, cardinality: 'M' },
      ],
    })
    schema = addRelationship(schema, {
      id: '55555555-5555-4555-8555-555555555555',
      name: 'Has',
      endpoints: [
        { entityId: CUSTOMER, cardinality: '1' },
        { entityId: SHIPMENT, cardinality: 'M' },
      ],
    })

    expect(schema.relationships).toHaveLength(2)
    expect(schema.relationships?.map((relationship) => relationship.name)).toEqual(['Has', 'Has'])

    schema = addRelationship(schema, {
      id: '66666666-6666-4666-8666-666666666666',
      name: 'Has',
      endpoints: [
        { entityId: CUSTOMER, cardinality: '1' },
        { entityId: ORDER, cardinality: 'M' },
      ],
    })
    expect(schema.relationships).toHaveLength(3)

    const edited = editRelationship(schema, RELATIONSHIP, { name: 'Owns' })
    expect(
      edited.relationships?.find((relationship) => relationship.id === RELATIONSHIP)?.name,
    ).toBe('Owns')
    expect(
      edited.relationships?.find(
        (relationship) => relationship.id === '55555555-5555-4555-8555-555555555555',
      )?.name,
    ).toBe('Has')

    const deleted = deleteRelationship(edited, RELATIONSHIP)
    expect(deleted.relationships).toHaveLength(2)
    expect(deleted.relationships?.map((relationship) => relationship.id)).toEqual([
      '55555555-5555-4555-8555-555555555555',
      '66666666-6666-4666-8666-666666666666',
    ])
  })

  it('supports weak entities with identifying owners and relationship attributes', () => {
    const schema = addEntity(baseSchema(), { id: CUSTOMER, name: 'Customer' })
    const weak = createWeakEntityWithOwner(schema, {
      id: ORDER,
      name: 'Dependent',
      ownerEntityId: CUSTOMER,
      relationshipId: RELATIONSHIP,
      relationshipName: 'Depends on',
      partialKeyId: CUSTOMER_ID,
      partialKeyName: 'dependent_id',
    })
    expect(weak.entities?.[1]).toMatchObject({ id: ORDER, name: 'Dependent', kind: 'weak' })
    expect(weak.entities?.[1]?.attributes?.[0]?.keyStatus).toBe('partial')
    expect(weak.relationships?.[0]).toMatchObject({ identifying: true })
    expect(weak.relationships?.[0]?.endpoints?.map((endpoint) => endpoint.cardinality)).toEqual([
      '1',
      'M',
    ])

    expect(errorCode(() => configureCardinality(weak, RELATIONSHIP, '1:1'))).toBe(
      'INVALID_CARDINALITY',
    )
    expect(errorCode(() => setEndpointParticipation(weak, RELATIONSHIP, 1, 'optional'))).toBe(
      'INVALID_RELATIONSHIP',
    )

    const withAttribute = addRelationshipAttribute(
      weak,
      RELATIONSHIP,
      attribute('since', {
        id: REL_ATTR,
      }),
    )
    expect(withAttribute.relationships?.[0]?.attributes?.[0]?.id).toBe(REL_ATTR)
    expect(
      errorCode(() =>
        addRelationshipAttribute(withAttribute, RELATIONSHIP, attribute('since', { id: REL_ATTR })),
      ),
    ).toBe('DUPLICATE_ID')
  })

  it('converts a strong entity to weak with a primary key and blocks unsafe owner deletion', () => {
    const converted = makeEntityWeak(withCustomerAndOrder(), CUSTOMER, {
      ownerEntityId: ORDER,
      relationshipId: RELATIONSHIP,
      relationshipName: 'Owns orders',
    })
    expect(converted.entities?.[0]?.kind).toBe('weak')
    expect(converted.entities?.[0]?.attributes?.[0]?.keyStatus).toBe('partial')
    expect(errorCode(() => deleteEntity(converted, ORDER))).toBe('INVALID_RELATIONSHIP')
    expect(errorCode(() => deleteEntity(converted, CUSTOMER))).toBeUndefined()
  })

  it('blocks dangling relationship operations and invalid element references', () => {
    const schema = withCustomerAndOrder()
    expect(
      errorCode(() =>
        editRelationship(schema, RELATIONSHIP, {
          endpoints: [{ entityId: CUSTOMER }, { entityId: SHIPMENT }],
        }),
      ),
    ).toBe('NOT_FOUND')
    expect(errorCode(() => deleteEntity(schema, CUSTOMER))).toBeUndefined()
  })

  it('bulk delete removes selected elements with cascade and returns removed IDs', () => {
    let schema = withCustomerAndOrder()
    schema = addRelationship(schema, {
      id: RELATIONSHIP,
      name: 'Places',
      endpoints: [
        { entityId: CUSTOMER, cardinality: '1', participation: 'mandatory' },
        { entityId: ORDER, cardinality: 'M', participation: 'optional' },
      ],
    })
    schema = addRelationshipAttribute(schema, RELATIONSHIP, attribute('since', { id: REL_ATTR }))

    const result = deleteElements(schema, new Set([CUSTOMER]))
    expect(result.schema.entities?.some((entity) => entity.id === CUSTOMER)).toBe(false)
    expect(
      result.schema.relationships?.some((relationship) => relationship.id === RELATIONSHIP),
    ).toBe(false)
    expect(result.removedIds).toEqual(
      expect.arrayContaining([CUSTOMER, CUSTOMER_ID, RELATIONSHIP, REL_ATTR]),
    )
  })

  it('collectDeletedElementIds includes cascaded dependents', () => {
    let schema = withCustomerAndOrder()
    schema = addRelationship(schema, {
      id: RELATIONSHIP,
      name: 'Places',
      endpoints: [
        { entityId: CUSTOMER, cardinality: '1', participation: 'mandatory' },
        { entityId: ORDER, cardinality: 'M', participation: 'optional' },
      ],
    })
    const removed = collectDeletedElementIds(schema, new Set([CUSTOMER]))
    expect(removed.has(CUSTOMER)).toBe(true)
    expect(removed.has(CUSTOMER_ID)).toBe(true)
    expect(removed.has(RELATIONSHIP)).toBe(true)
  })

  it('blocks bulk delete of identifying relationship when weak entity remains', () => {
    const schema = makeEntityWeak(withCustomerAndOrder(), CUSTOMER, {
      ownerEntityId: ORDER,
      relationshipId: RELATIONSHIP,
      relationshipName: 'Owns orders',
    })
    expect(errorCode(() => deleteElements(schema, new Set([RELATIONSHIP])))).toBe(
      'INVALID_RELATIONSHIP',
    )
  })
})
