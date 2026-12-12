import { describe, expect, it } from 'vitest'
import { createSchemaDocument } from '../../src/renderer/domain/schema/factories'
import {
  addAttribute,
  addEntity,
  addRelationship,
  createWeakEntityWithOwner,
} from '../../src/renderer/domain/schema/operations'

const DOC = '11111111-1111-4111-8111-111111111111'
const CUSTOMER = '22222222-2222-4222-8222-222222222222'
const ORDER = '33333333-3333-4333-8333-333333333333'
const CUSTOMER_ID = '55555555-5555-4555-8555-555555555555'
const ORDER_ID = '66666666-6666-4666-8666-666666666666'
const RELATIONSHIP = '77777777-7777-4777-8777-777777777777'

describe('schema input equivalence', () => {
  it('produces the same canonical schema from manual and wizard operation sequences', () => {
    let manual = createSchemaDocument({ id: DOC, name: 'Order entry' })
    manual = addEntity(manual, { id: CUSTOMER, name: 'Customer' })
    manual = addEntity(manual, { id: ORDER, name: 'Order' })
    manual = addAttribute(
      manual,
      { kind: 'entity', id: CUSTOMER },
      {
        id: CUSTOMER_ID,
        name: 'customer_id',
        keyStatus: 'primary',
      },
    )
    manual = addAttribute(
      manual,
      { kind: 'entity', id: ORDER },
      {
        id: ORDER_ID,
        name: 'order_id',
        keyStatus: 'primary',
      },
    )
    manual = addRelationship(manual, {
      id: RELATIONSHIP,
      name: 'Places',
      endpoints: [
        { entityId: CUSTOMER, cardinality: '1', participation: 'mandatory' },
        { entityId: ORDER, cardinality: 'M', participation: 'mandatory' },
      ],
    })

    let wizard = createSchemaDocument({ id: DOC, name: 'Order entry' })
    wizard = addEntity(wizard, { id: CUSTOMER, name: 'Customer' })
    wizard = addAttribute(
      wizard,
      { kind: 'entity', id: CUSTOMER },
      {
        id: CUSTOMER_ID,
        name: 'customer_id',
        keyStatus: 'primary',
      },
    )
    wizard = addEntity(wizard, { id: ORDER, name: 'Order' })
    wizard = addAttribute(
      wizard,
      { kind: 'entity', id: ORDER },
      {
        id: ORDER_ID,
        name: 'order_id',
        keyStatus: 'primary',
      },
    )
    wizard = addRelationship(wizard, {
      id: RELATIONSHIP,
      name: 'Places',
      endpoints: [
        { entityId: CUSTOMER, cardinality: '1', participation: 'mandatory' },
        { entityId: ORDER, cardinality: 'M', participation: 'mandatory' },
      ],
    })

    expect(wizard).toEqual(manual)
  })

  it('produces the same weak-entity schema from direct and guided operations', () => {
    let base = createSchemaDocument({ id: DOC, name: 'Dependents' })
    base = addEntity(base, { id: CUSTOMER, name: 'Employee' })

    const guided = createWeakEntityWithOwner(base, {
      id: ORDER,
      name: 'Dependent',
      ownerEntityId: CUSTOMER,
      relationshipId: RELATIONSHIP,
      relationshipName: 'Supports',
      partialKeyId: CUSTOMER_ID,
      partialKeyName: 'dependent_id',
    })

    let manual = addEntity(base, { id: ORDER, name: 'Dependent', kind: 'weak' })
    manual = addAttribute(
      manual,
      { kind: 'entity', id: ORDER },
      {
        id: CUSTOMER_ID,
        name: 'dependent_id',
        keyStatus: 'partial',
      },
    )
    manual = addRelationship(manual, {
      id: RELATIONSHIP,
      name: 'Supports',
      identifying: true,
      endpoints: [
        { entityId: CUSTOMER, cardinality: '1', participation: 'mandatory' },
        { entityId: ORDER, cardinality: 'M', participation: 'mandatory' },
      ],
    })

    expect(guided).toEqual(manual)
  })
})
