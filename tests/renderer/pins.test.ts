import { describe, expect, it } from 'vitest'
import { buildChenDiagramModel, syncChenLayout } from '../../src/renderer/domain/layout/chen'
import {
  clearLayoutPins,
  isManuallyPinned,
  moveLayoutElement,
  pinLayoutItem,
} from '../../src/renderer/domain/layout/pins'
import { createLayout } from '../../src/renderer/domain/schema/operations'
import type { LayoutBounds, SchemaDocument } from '../../src/renderer/domain/schema/types'

const DOC = 'aaaaaaaa-1111-4111-8111-111111111111'
const CUSTOMER = 'bbbbbbbb-1111-4111-8111-111111111111'
const ORDER = 'cccccccc-1111-4111-8111-111111111111'
const PLACES = 'eeeeeeee-1111-4111-8111-111111111111'
const CUSTOMER_ID = '11111111-2222-4222-8222-111111111111'
const ADDRESS = '22222222-2222-4222-8222-111111111111'
const CITY = '33333333-2222-4222-8222-111111111111'
const POSTCODE = '44444444-2222-4222-8222-111111111111'
const PLACED_AT = '66666666-2222-4222-8222-111111111111'

function schemaDocument(): SchemaDocument {
  return {
    schemaVersion: 1,
    documentId: DOC,
    name: 'Pin fixture',
    description: '',
    entities: [
      {
        id: CUSTOMER,
        name: 'Customer',
        kind: 'strong',
        attributes: [
          {
            id: CUSTOMER_ID,
            name: 'customer_id',
            kind: 'simple',
            dataType: 'TEXT',
            keyStatus: 'primary',
            parentId: null,
            derivationDescription: null,
          },
          {
            id: ADDRESS,
            name: 'address',
            kind: 'composite',
            dataType: 'TEXT',
            keyStatus: 'none',
            parentId: null,
            derivationDescription: null,
          },
          {
            id: CITY,
            name: 'city',
            kind: 'simple',
            dataType: 'TEXT',
            keyStatus: 'none',
            parentId: ADDRESS,
            derivationDescription: null,
          },
          {
            id: POSTCODE,
            name: 'postcode',
            kind: 'simple',
            dataType: 'TEXT',
            keyStatus: 'none',
            parentId: ADDRESS,
            derivationDescription: null,
          },
        ],
      },
      { id: ORDER, name: 'Order', kind: 'strong', attributes: [] },
    ],
    relationships: [
      {
        id: PLACES,
        name: 'Places',
        identifying: false,
        endpoints: [
          { entityId: CUSTOMER, cardinality: '1', participation: 'mandatory', roleLabel: null },
          { entityId: ORDER, cardinality: 'M', participation: 'optional', roleLabel: null },
        ],
        attributes: [
          {
            id: PLACED_AT,
            name: 'placed_at',
            kind: 'simple',
            dataType: 'TEXT',
            keyStatus: 'none',
            parentId: null,
            derivationDescription: null,
          },
        ],
      },
    ],
  }
}

function boundsOf(layout: ReturnType<typeof syncChenLayout>, id: string): LayoutBounds {
  const item =
    layout.entities?.find((entry) => entry.elementId === id) ??
    layout.relationships?.find((entry) => entry.elementId === id) ??
    layout.attributes?.find((entry) => entry.elementId === id)
  if (!item?.bounds) {
    throw new Error(`Missing layout bounds for ${id}`)
  }
  return item.bounds
}

describe('layout pinning', () => {
  it('moves an entity with its attributes and recomputes connectors without touching the schema', () => {
    const schema = schemaDocument()
    const originalSchema = JSON.stringify(schema)
    const base = syncChenLayout(schema, createLayout(schema))
    const beforeEntity = boundsOf(base, CUSTOMER)
    const beforeAttribute = boundsOf(base, CUSTOMER_ID)
    const beforeConnector = JSON.stringify(base.connectors)
    const beforeLabel = JSON.stringify(base.cardinalityLabels)

    const moved = moveLayoutElement(schema, base, CUSTOMER, { x: 120, y: -40 })
    expect(moved).not.toBeNull()
    const movedLayout = moved as NonNullable<typeof moved>

    expect(boundsOf(movedLayout, CUSTOMER)).toMatchObject({
      x: beforeEntity.x + 120,
      y: beforeEntity.y - 40,
    })
    expect(boundsOf(movedLayout, CUSTOMER_ID)).toMatchObject({
      x: beforeAttribute.x + 120,
      y: beforeAttribute.y - 40,
    })
    expect(JSON.stringify(movedLayout.connectors)).not.toBe(beforeConnector)
    expect(JSON.stringify(movedLayout.cardinalityLabels)).toBe(beforeLabel)
    expect(
      isManuallyPinned(movedLayout.entities?.find((item) => item.elementId === CUSTOMER)),
    ).toBe(true)
    expect(
      isManuallyPinned(movedLayout.attributes?.find((item) => item.elementId === CUSTOMER_ID)),
    ).toBe(true)
    expect(JSON.stringify(schema)).toBe(originalSchema)
    expect(buildChenDiagramModel(schema, movedLayout).cardinalityLabels).toHaveLength(2)
  })

  it('moves a relationship with its own attributes and leaves entity bounds unchanged', () => {
    const schema = schemaDocument()
    const base = syncChenLayout(schema, createLayout(schema))
    const beforeCustomer = boundsOf(base, CUSTOMER)
    const beforeRelationshipAttribute = boundsOf(base, PLACED_AT)
    const beforeLabel = JSON.stringify(base.cardinalityLabels)

    const moved = moveLayoutElement(schema, base, PLACES, { x: -60, y: 80 })
    expect(moved).not.toBeNull()
    const movedLayout = moved as NonNullable<typeof moved>

    expect(boundsOf(movedLayout, CUSTOMER)).toEqual(beforeCustomer)
    expect(boundsOf(movedLayout, PLACED_AT)).toMatchObject({
      x: beforeRelationshipAttribute.x - 60,
      y: beforeRelationshipAttribute.y + 80,
    })
    expect(JSON.stringify(movedLayout.cardinalityLabels)).not.toBe(beforeLabel)
  })

  it('moves composite attributes with descendants and allows child drags independently', () => {
    const schema = schemaDocument()
    const base = syncChenLayout(schema, createLayout(schema))
    const beforeCustomer = boundsOf(base, CUSTOMER)
    const beforeAddress = boundsOf(base, ADDRESS)
    const beforeCity = boundsOf(base, CITY)
    const beforePostcode = boundsOf(base, POSTCODE)

    const parentMoved = moveLayoutElement(schema, base, ADDRESS, { x: 44, y: 26 })
    expect(parentMoved).not.toBeNull()
    const parentLayout = parentMoved as NonNullable<typeof parentMoved>
    expect(boundsOf(parentLayout, ADDRESS)).toMatchObject({
      x: beforeAddress.x + 44,
      y: beforeAddress.y + 26,
    })
    expect(boundsOf(parentLayout, CITY)).toMatchObject({
      x: beforeCity.x + 44,
      y: beforeCity.y + 26,
    })
    expect(boundsOf(parentLayout, POSTCODE)).toMatchObject({
      x: beforePostcode.x + 44,
      y: beforePostcode.y + 26,
    })
    expect(boundsOf(parentLayout, CUSTOMER)).toEqual(beforeCustomer)

    const childMoved = moveLayoutElement(schema, base, CITY, { x: -18, y: 12 })
    expect(childMoved).not.toBeNull()
    const childLayout = childMoved as NonNullable<typeof childMoved>
    expect(boundsOf(childLayout, CITY)).toMatchObject({
      x: beforeCity.x - 18,
      y: beforeCity.y + 12,
    })
    expect(boundsOf(childLayout, ADDRESS)).toEqual(beforeAddress)
    expect(boundsOf(childLayout, POSTCODE)).toEqual(beforePostcode)
  })

  it('rejects invalid drags and clears pins explicitly', () => {
    const schema = schemaDocument()
    const base = syncChenLayout(schema, createLayout(schema))
    const pinned = pinLayoutItem(
      base.entities?.find((item) => item.elementId === CUSTOMER) as NonNullable<
        typeof base.entities
      >[number],
    )
    const pinnedLayout = {
      ...base,
      entities: base.entities?.map((item) => (item.elementId === CUSTOMER ? pinned : item)),
    }

    expect(moveLayoutElement(schema, base, 'missing', { x: 1, y: 1 })).toBeNull()
    expect(moveLayoutElement(schema, base, CUSTOMER, { x: Number.NaN, y: 1 })).toBeNull()
    expect(isManuallyPinned(pinned)).toBe(true)
    expect(
      clearLayoutPins(pinnedLayout).entities?.find((item) => item.elementId === CUSTOMER)?.zIndex,
    ).toBe(1)
  })
})
