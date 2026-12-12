import { describe, expect, it, vi } from 'vitest'
import {
  applyElkGraphToLayout,
  createElkGraph,
  layoutSchemaWithElk,
  type ElkLayoutEngine,
} from '../../src/renderer/domain/layout/elk'
import { buildChenDiagramModel, syncChenLayout } from '../../src/renderer/domain/layout/chen'
import { isManuallyPinned, pinLayoutItem } from '../../src/renderer/domain/layout/pins'
import { createLayout } from '../../src/renderer/domain/schema/operations'
import type {
  LayoutBounds,
  LayoutDocument,
  LayoutPoint,
  SchemaDocument,
} from '../../src/renderer/domain/schema/types'

const DOC = 'aaaaaaaa-1111-4111-8111-111111111111'
const CUSTOMER = 'bbbbbbbb-1111-4111-8111-111111111111'
const ORDER = 'cccccccc-1111-4111-8111-111111111111'
const PRODUCT = 'dddddddd-1111-4111-8111-111111111111'
const INVOICE = '99999999-1111-4111-8111-111111111111'
const PLACES = 'eeeeeeee-1111-4111-8111-111111111111'
const SUPPLIES = 'ffffffff-1111-4111-8111-111111111111'
const CUSTOMER_ID = '11111111-2222-4222-8222-111111111111'
const CUSTOMER_ADDRESS = '22222222-2222-4222-8222-111111111111'
const CUSTOMER_CITY = '33333333-2222-4222-8222-111111111111'
const CUSTOMER_ZIP = '44444444-2222-4222-8222-111111111111'
const ORDER_ID = '55555555-2222-4222-8222-111111111111'
const PLACED_AT = '66666666-2222-4222-8222-111111111111'
const PRODUCT_ID = '77777777-2222-4222-8222-111111111111'
const INVOICE_ID = '88888888-2222-4222-8222-111111111111'

function attribute(
  id: string,
  name: string,
  keyStatus: 'primary' | 'partial' | 'none' = 'none',
  parentId: string | null = null,
  kind: 'simple' | 'composite' = 'simple',
) {
  return {
    id,
    name,
    kind,
    dataType: 'TEXT' as const,
    keyStatus,
    parentId,
    derivationDescription: null,
  }
}

function diagramSchema(): SchemaDocument {
  return {
    schemaVersion: 1,
    documentId: DOC,
    name: 'ELK diagram',
    description: '',
    entities: [
      {
        id: CUSTOMER,
        name: 'Customer',
        kind: 'strong',
        attributes: [
          attribute(CUSTOMER_ID, 'customer_id', 'primary'),
          attribute(CUSTOMER_ADDRESS, 'address', 'none', null, 'composite'),
          attribute(CUSTOMER_CITY, 'city', 'none', CUSTOMER_ADDRESS),
          attribute(CUSTOMER_ZIP, 'zip', 'none', CUSTOMER_ADDRESS),
        ],
      },
      {
        id: ORDER,
        name: 'Order',
        kind: 'strong',
        attributes: [attribute(ORDER_ID, 'order_id', 'primary')],
      },
      {
        id: PRODUCT,
        name: 'Product',
        kind: 'strong',
        attributes: [attribute(PRODUCT_ID, 'product_id', 'primary')],
      },
      {
        id: INVOICE,
        name: 'Invoice',
        kind: 'strong',
        attributes: [attribute(INVOICE_ID, 'invoice_id', 'primary')],
      },
    ],
    relationships: [
      {
        id: PLACES,
        name: 'Places',
        identifying: false,
        endpoints: [
          {
            entityId: CUSTOMER,
            cardinality: '1',
            participation: 'mandatory',
            roleLabel: null,
          },
          {
            entityId: ORDER,
            cardinality: 'M',
            participation: 'optional',
            roleLabel: null,
          },
        ],
        attributes: [attribute(PLACED_AT, 'placed_at')],
      },
      {
        id: SUPPLIES,
        name: 'Supplies',
        identifying: false,
        endpoints: [
          {
            entityId: CUSTOMER,
            cardinality: 'M',
            participation: 'optional',
            roleLabel: null,
          },
          {
            entityId: PRODUCT,
            cardinality: 'M',
            participation: 'optional',
            roleLabel: null,
          },
        ],
        attributes: [],
      },
    ],
  }
}

function positionedEngine(positions: Record<string, LayoutPoint>): ElkLayoutEngine {
  return async (graph) => ({
    ...graph,
    children: graph.children?.map((node) => ({
      ...node,
      x: positions[node.id]?.x ?? 0,
      y: positions[node.id]?.y ?? 0,
    })),
  })
}

function boundsOf(layout: LayoutDocument, id: string): LayoutBounds {
  const item =
    layout.entities?.find((entry) => entry.elementId === id) ??
    layout.relationships?.find((entry) => entry.elementId === id) ??
    layout.attributes?.find((entry) => entry.elementId === id)
  if (!item?.bounds) {
    throw new Error(`Missing layout bounds for ${id}`)
  }
  return item.bounds
}

function distance(left: LayoutBounds, right: LayoutBounds): number {
  return (
    Math.abs(left.x + left.width / 2 - (right.x + right.width / 2)) +
    Math.abs(left.y + left.height / 2 - (right.y + right.height / 2))
  )
}

function overlaps(left: LayoutBounds, right: LayoutBounds): boolean {
  return (
    left.x < right.x + right.width &&
    left.x + left.width > right.x &&
    left.y < right.y + right.height &&
    left.y + left.height > right.y
  )
}

describe('ELK layout adapter', () => {
  it('converts only entities and relationships plus their canonical endpoint edges', () => {
    const graph = createElkGraph(diagramSchema())

    expect(graph.layoutOptions?.['elk.algorithm']).toBe('layered')
    expect(graph.layoutOptions?.['elk.direction']).toBe('RIGHT')
    expect(graph.children?.map((node) => node.id)).toEqual([
      CUSTOMER,
      ORDER,
      PRODUCT,
      INVOICE,
      PLACES,
      SUPPLIES,
    ])
    expect(graph.edges?.map((edge) => edge.id)).toEqual([
      `edge:${PLACES}:0`,
      `edge:${PLACES}:1`,
      `edge:${SUPPLIES}:0`,
      `edge:${SUPPLIES}:1`,
    ])
    expect(graph.edges?.[0]).toMatchObject({
      sources: [CUSTOMER],
      targets: [PLACES],
    })
  })

  it('maps ELK positions into layout bounds and regenerates canonical connectors', async () => {
    const schema = diagramSchema()
    const result = await layoutSchemaWithElk(
      schema,
      createLayout(schema),
      positionedEngine({
        [CUSTOMER]: { x: 0, y: 0 },
        [ORDER]: { x: 600, y: 0 },
        [PRODUCT]: { x: 600, y: 400 },
        [INVOICE]: { x: 1000, y: 400 },
        [PLACES]: { x: 300, y: 0 },
        [SUPPLIES]: { x: 300, y: 400 },
      }),
    )

    expect(result.usedElk).toBe(true)
    expect(boundsOf(result.layout, CUSTOMER)).toMatchObject({ x: 0, y: 0 })
    expect(boundsOf(result.layout, PLACES)).toMatchObject({ x: 300, y: 0 })
    expect(
      (result.layout.connectors ?? []).filter(
        (connector) => connector.target.refKind === 'relationshipEndpoint',
      ),
    ).toHaveLength(4)
    expect(result.layout.cardinalityLabels).toHaveLength(4)
    expect(result.layout).toEqual(syncChenLayout(schema, result.layout))
    expect(schema).toEqual(diagramSchema())
  })

  it('places composite children outward from their parent without changing Chen notation', async () => {
    const schema = diagramSchema()
    const result = await layoutSchemaWithElk(
      schema,
      createLayout(schema),
      positionedEngine({
        [CUSTOMER]: { x: 0, y: 0 },
        [ORDER]: { x: 600, y: 0 },
        [PRODUCT]: { x: 600, y: 400 },
        [INVOICE]: { x: 1000, y: 400 },
        [PLACES]: { x: 300, y: 0 },
        [SUPPLIES]: { x: 300, y: 400 },
      }),
    )
    const customerBounds = boundsOf(result.layout, CUSTOMER)
    const parentBounds = boundsOf(result.layout, CUSTOMER_ADDRESS)
    const childBounds = boundsOf(result.layout, CUSTOMER_CITY)

    expect(distance(customerBounds, childBounds)).toBeGreaterThan(
      distance(customerBounds, parentBounds),
    )
    const model = buildChenDiagramModel(schema, result.layout)
    expect(model.shapes).toContainEqual(
      expect.objectContaining({ id: CUSTOMER_ADDRESS, attributeKind: 'composite' }),
    )
    expect(model.shapes).toContainEqual(
      expect.objectContaining({ id: CUSTOMER_ID, keyStatus: 'primary' }),
    )
    expect(model.cardinalityLabels.map((label) => label.text).sort()).toEqual(['1', 'M', 'M', 'M'])
    expect(model.shapes.find((shape) => shape.id === PLACES)).toMatchObject({
      cardinalitySummary: '1:M',
    })
    expect(JSON.stringify(model)).not.toContain('M:N')
  })

  it('lays out disconnected components with real ELK and repeats deterministically', async () => {
    const schema = diagramSchema()
    const first = await layoutSchemaWithElk(schema, createLayout(schema))
    const second = await layoutSchemaWithElk(schema, createLayout(schema))

    expect(first.usedElk).toBe(true)
    expect(second.usedElk).toBe(true)
    expect(first.layout.entities).toEqual(second.layout.entities)
    expect(first.layout.relationships).toEqual(second.layout.relationships)
    expect(first.layout.attributes).toEqual(second.layout.attributes)
    const product = boundsOf(first.layout, PRODUCT)
    const supplies = boundsOf(first.layout, SUPPLIES)
    const invoice = boundsOf(first.layout, INVOICE)
    const customer = boundsOf(first.layout, CUSTOMER)
    expect(Number.isFinite(product.x) && Number.isFinite(product.y)).toBe(true)
    expect(Number.isFinite(supplies.x) && Number.isFinite(supplies.y)).toBe(true)
    expect(Number.isFinite(invoice.x) && Number.isFinite(invoice.y)).toBe(true)
    expect(overlaps(invoice, customer)).toBe(false)
  })

  it('falls back to the existing layout when ELK rejects the graph', async () => {
    const schema = diagramSchema()
    const base = syncChenLayout(schema, createLayout(schema))
    const customBounds: LayoutBounds = { x: 900, y: 700, width: 180, height: 84 }
    const layoutWithCustomBounds = {
      ...base,
      entities: base.entities?.map((item) =>
        item.elementId === CUSTOMER ? { ...item, bounds: customBounds } : item,
      ),
    }
    const result = await layoutSchemaWithElk(schema, layoutWithCustomBounds, async () => {
      throw new Error('ELK unavailable')
    })

    expect(result.usedElk).toBe(false)
    expect(result.message).toContain('preserved')
    expect(boundsOf(result.layout, CUSTOMER)).toEqual(customBounds)
    expect(result.layout).toEqual(syncChenLayout(schema, layoutWithCustomBounds))
  })

  it('falls back when ELK returns invalid geometry', async () => {
    const schema = diagramSchema()
    const base = syncChenLayout(schema, createLayout(schema))
    const result = await layoutSchemaWithElk(schema, base, async (graph) => ({
      ...graph,
      children: graph.children?.map((node) =>
        node.id === CUSTOMER ? { ...node, x: Number.NaN } : node,
      ),
    }))

    expect(result.usedElk).toBe(false)
    expect(boundsOf(result.layout, CUSTOMER)).toEqual(boundsOf(base, CUSTOMER))
  })

  it('rejects missing ELK node positions when applying a graph directly', () => {
    const schema = diagramSchema()
    const graph = createElkGraph(schema)

    expect(() => applyElkGraphToLayout(schema, createLayout(schema), graph)).toThrow(
      'ELK did not return a valid entity position.',
    )
  })

  it('preserves pinned nodes during automatic layout and keeps unpinned nodes clear of them', async () => {
    const schema = diagramSchema()
    const base = syncChenLayout(schema, createLayout(schema))
    const pinnedBounds: LayoutBounds = { x: 900, y: 700, width: 180, height: 84 }
    const customerLayout = base.entities?.find((item) => item.elementId === CUSTOMER)
    if (!customerLayout) {
      throw new Error('Missing customer layout.')
    }
    const pinnedLayout = {
      ...base,
      entities: base.entities?.map((item) =>
        item.elementId === CUSTOMER ? pinLayoutItem({ ...item, bounds: pinnedBounds }) : item,
      ),
    }
    const result = await layoutSchemaWithElk(
      schema,
      pinnedLayout,
      positionedEngine({
        [CUSTOMER]: { x: 0, y: 0 },
        [ORDER]: { x: 0, y: 0 },
        [PRODUCT]: { x: 0, y: 0 },
        [INVOICE]: { x: 0, y: 0 },
        [PLACES]: { x: 0, y: 0 },
        [SUPPLIES]: { x: 0, y: 0 },
      }),
    )
    const customerAfter = result.layout.entities?.find((item) => item.elementId === CUSTOMER)

    expect(result.usedElk).toBe(true)
    expect(boundsOf(result.layout, CUSTOMER)).toEqual(pinnedBounds)
    expect(isManuallyPinned(customerAfter)).toBe(true)
    for (const id of [ORDER, PRODUCT, INVOICE, PLACES, SUPPLIES]) {
      expect(overlaps(pinnedBounds, boundsOf(result.layout, id))).toBe(false)
    }
  })

  it('returns the synchronized layout for an empty schema without invoking ELK', async () => {
    const schema: SchemaDocument = {
      ...diagramSchema(),
      entities: [],
      relationships: [],
    }
    const base = createLayout(schema)
    const engine = vi.fn<ElkLayoutEngine>(async (graph) => graph)
    const result = await layoutSchemaWithElk(schema, base, engine)

    expect(result.usedElk).toBe(false)
    expect(result.layout).toEqual(syncChenLayout(schema, base))
    expect(engine).not.toHaveBeenCalled()
  })
})
