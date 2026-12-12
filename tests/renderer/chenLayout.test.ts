import { describe, expect, it } from 'vitest'
import {
  ATTRIBUTE_WIDTH,
  CARDINALITY_LABEL_HEIGHT,
  ENTITY_HEIGHT,
  RELATIONSHIP_HEIGHT,
  buildChenDiagramModel,
  syncChenLayout,
} from '../../src/renderer/domain/layout/chen'
import { serializeChenSvg } from '../../src/renderer/domain/layout/serializeChenSvg'
import { offsetPoints, pointsValue } from '../../src/renderer/domain/layout/svgGeometry'
import { createLayout } from '../../src/renderer/domain/schema/operations'
import type {
  LayoutBounds,
  LayoutDocument,
  SchemaDocument,
} from '../../src/renderer/domain/schema/types'

const DOC = '11111111-1111-4111-8111-111111111111'
const CUSTOMER = '22222222-2222-4222-8222-222222222222'
const ORDER = '33333333-3333-4333-8333-333333333333'
const PLACES = '44444444-4444-4444-8444-444444444444'
const CUSTOMER_ID = '55555555-5555-4555-8555-555555555555'
const ORDER_ID = '66666666-6666-4666-8666-666666666666'
const PLACED_AT = '77777777-7777-4777-8777-777777777777'

function diagramSchema(): SchemaDocument {
  return {
    schemaVersion: 1,
    documentId: DOC,
    name: 'Diagram',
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
        ],
      },
      {
        id: ORDER,
        name: 'Order',
        kind: 'weak',
        attributes: [
          {
            id: ORDER_ID,
            name: 'order_no',
            kind: 'simple',
            dataType: 'TEXT',
            keyStatus: 'partial',
            parentId: null,
            derivationDescription: null,
          },
        ],
      },
    ],
    relationships: [
      {
        id: PLACES,
        name: 'Places',
        identifying: true,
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
            participation: 'mandatory',
            roleLabel: 'placed by',
          },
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

describe('Chen diagram layout', () => {
  it('creates canonical placements, connectors, and cardinality labels from the schema', () => {
    const schema = diagramSchema()
    const layout = syncChenLayout(schema, createLayout(schema))

    expect(layout.schemaDocumentId).toBe(DOC)
    expect(layout.entities?.map((item) => item.elementId)).toEqual([CUSTOMER, ORDER])
    expect(layout.relationships?.map((item) => item.elementId)).toEqual([PLACES])
    expect(layout.attributes?.map((item) => item.elementId)).toEqual([
      CUSTOMER_ID,
      ORDER_ID,
      PLACED_AT,
    ])
    expect(layout.cardinalityLabels).toHaveLength(2)
    expect(layout.cardinalityLabels?.map((item) => item.endpointIndex)).toEqual([0, 1])

    const endpointConnectors = (layout.connectors ?? []).filter(
      (connector) => connector.target.refKind === 'relationshipEndpoint',
    )
    expect(endpointConnectors).toHaveLength(2)
    expect(endpointConnectors[0]).toMatchObject({
      source: { refKind: 'element', elementId: CUSTOMER },
      target: { refKind: 'relationshipEndpoint', relationshipId: PLACES, endpointIndex: 0 },
    })
    expect(endpointConnectors[0]?.points).toHaveLength(2)

    const relationshipAttributeConnector = (layout.connectors ?? []).find(
      (connector) =>
        connector.source.refKind === 'element' && connector.source.elementId === PLACES,
    )
    expect(relationshipAttributeConnector?.target).toEqual({
      refKind: 'element',
      elementId: PLACED_AT,
    })
  })

  it('preserves stable layout bounds when schema names change', () => {
    const schema = diagramSchema()
    const initial = syncChenLayout(schema, createLayout(schema))
    const customBounds: LayoutBounds = {
      x: 900,
      y: 700,
      width: ENTITY_HEIGHT,
      height: ATTRIBUTE_WIDTH,
    }
    const layoutWithCustomBounds = {
      ...initial,
      entities: initial.entities?.map((item) =>
        item.elementId === CUSTOMER ? { ...item, bounds: customBounds } : item,
      ),
    }
    const renamed: SchemaDocument = {
      ...schema,
      entities: schema.entities?.map((entity) =>
        entity.id === CUSTOMER ? { ...entity, name: 'Client' } : entity,
      ),
    }

    const synced = syncChenLayout(renamed, layoutWithCustomBounds)

    expect(synced.entities?.find((item) => item.elementId === CUSTOMER)?.bounds).toEqual(
      customBounds,
    )
    expect(synced.schemaDocumentId).toBe(DOC)
  })

  it('keeps repeated synchronization idempotent', () => {
    const schema = diagramSchema()
    const initial = syncChenLayout(schema, createLayout(schema))
    const repeated = syncChenLayout(schema, initial)

    expect(repeated).toEqual(initial)
    expect(
      new Set((repeated.connectors ?? []).map((connector) => JSON.stringify(connector))).size,
    ).toBe(repeated.connectors?.length)
    expect(
      repeated.cardinalityLabels?.every(
        (label) => label.bounds.height === CARDINALITY_LABEL_HEIGHT,
      ),
    ).toBe(true)
  })

  it('builds a diagram model with exact Chen cardinality summaries and endpoint labels', () => {
    const schema = diagramSchema()
    const layout = syncChenLayout(schema, createLayout(schema))
    const model = buildChenDiagramModel(schema, layout)

    expect(model.shapes).toContainEqual(
      expect.objectContaining({
        id: PLACES,
        kind: 'relationship',
        cardinalitySummary: '1:M',
      }),
    )
    expect(model.cardinalityLabels.map((label) => label.text)).toEqual(['1', 'M'])
    expect(model.connectors.find((connector) => connector.participation)).toMatchObject({
      participation: 'mandatory',
      cardinality: '1',
    })
    expect(JSON.stringify(model)).not.toContain('M:N')
    expect(model.viewBox.width).toBeGreaterThan(RELATIONSHIP_HEIGHT)
  })

  it('uses a tight viewBox that contains visible content with padding', () => {
    const schema = diagramSchema()
    const layout = syncChenLayout(schema, createLayout(schema))
    const model = buildChenDiagramModel(schema, layout)
    const points = [
      ...model.shapes.flatMap((shape) => [
        { x: shape.bounds.x, y: shape.bounds.y },
        { x: shape.bounds.x + shape.bounds.width, y: shape.bounds.y + shape.bounds.height },
      ]),
      ...model.cardinalityLabels.flatMap((label) => [
        { x: label.bounds.x, y: label.bounds.y },
        { x: label.bounds.x + label.bounds.width, y: label.bounds.y + label.bounds.height },
      ]),
      ...model.connectors.flatMap((connector) => connector.points),
    ]
    const minX = Math.min(...points.map((point) => point.x))
    const minY = Math.min(...points.map((point) => point.y))
    const maxX = Math.max(...points.map((point) => point.x))
    const maxY = Math.max(...points.map((point) => point.y))

    expect(model.viewBox.x).toBeLessThanOrEqual(minX - 16)
    expect(model.viewBox.y).toBeLessThanOrEqual(minY - 16)
    expect(model.viewBox.x + model.viewBox.width).toBeGreaterThanOrEqual(maxX + 16)
    expect(model.viewBox.y + model.viewBox.height).toBeGreaterThanOrEqual(maxY + 16)
    expect(model.viewBox.width).toBeLessThan(maxX - minX + 80)
    expect(model.viewBox.height).toBeLessThan(maxY - minY + 80)
  })

  it('includes role label text in the viewBox', () => {
    const schema = diagramSchema()
    const layout = syncChenLayout(schema, createLayout(schema))
    const model = buildChenDiagramModel(schema, layout)
    const connector = model.connectors.find((item) => item.roleLabel)
    if (!connector || connector.points.length < 2) {
      throw new Error('Missing role-labeled connector.')
    }
    const first = connector.points[0]!
    const last = connector.points[connector.points.length - 1]!
    const middle = { x: (first.x + last.x) / 2, y: (first.y + last.y) / 2 }
    const width = Math.max(28, (connector.roleLabel ?? '').length * 7.2)

    expect(model.viewBox.x).toBeLessThanOrEqual(middle.x - width / 2 - 4)
    expect(model.viewBox.x + model.viewBox.width).toBeGreaterThanOrEqual(middle.x + width / 2 + 4)
    expect(model.viewBox.y).toBeLessThanOrEqual(middle.y - 26)
    expect(model.viewBox.y + model.viewBox.height).toBeGreaterThanOrEqual(middle.y - 4)
  })

  it('places cardinality labels on the side of their actual endpoint', () => {
    const base = diagramSchema()
    const schema: SchemaDocument = {
      ...base,
      entities: (base.entities ?? []).map((entity) => ({ ...entity, attributes: [] })),
      relationships: (base.relationships ?? []).map((relationship) => ({
        ...relationship,
        attributes: [],
      })),
    }
    const initial = syncChenLayout(schema, createLayout(schema))
    const relationship = initial.relationships?.find((item) => item.elementId === PLACES)
    if (!relationship) {
      throw new Error('Missing relationship layout.')
    }
    const layout: LayoutDocument = {
      ...initial,
      entities: initial.entities?.map((item) => {
        if (item.elementId === CUSTOMER) {
          return {
            ...item,
            bounds: { x: -260, y: 420, width: 180, height: 84 },
          }
        }
        if (item.elementId === ORDER) {
          return {
            ...item,
            bounds: { x: 125, y: 180, width: 180, height: 84 },
          }
        }
        return item
      }),
    }
    const labels = syncChenLayout(schema, layout).cardinalityLabels ?? []
    const sideOf = (labelBounds: LayoutBounds): string => {
      const labelCenter = {
        x: labelBounds.x + labelBounds.width / 2,
        y: labelBounds.y + labelBounds.height / 2,
      }
      const relationshipCenter = {
        x: relationship.bounds.x + relationship.bounds.width / 2,
        y: relationship.bounds.y + relationship.bounds.height / 2,
      }
      const dx = labelCenter.x - relationshipCenter.x
      const dy = labelCenter.y - relationshipCenter.y
      return Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'top' : 'bottom'
    }

    const firstLabel = labels[0]
    const secondLabel = labels[1]
    if (!firstLabel || !secondLabel) {
      throw new Error('Missing cardinality labels.')
    }
    const overlaps = (left: LayoutBounds, right: LayoutBounds): boolean =>
      left.x < right.x + right.width &&
      left.x + left.width > right.x &&
      left.y < right.y + right.height &&
      left.y + left.height > right.y
    const obstacles: LayoutBounds[] = [
      ...(layout.entities ?? []).flatMap((item) => (item.bounds ? [item.bounds] : [])),
      ...(relationship.bounds ? [relationship.bounds] : []),
    ]

    expect(labels).toHaveLength(2)
    expect(sideOf(firstLabel.bounds)).toBe('left')
    expect(sideOf(secondLabel.bounds)).toBe('top')
    for (const label of labels) {
      for (const obstacle of obstacles) {
        expect(overlaps(label.bounds, obstacle)).toBe(false)
      }
    }
  })

  it('serializes a standalone editable SVG scaffold with escaped text', () => {
    const schema = diagramSchema()
    const layout = syncChenLayout(schema, createLayout(schema))
    const svg = serializeChenSvg(schema, layout)

    expect(svg).toContain('<?xml version="1.0" encoding="UTF-8"?>')
    expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"')
    expect(svg).toContain('viewBox=')
    expect(svg).toContain('<rect')
    expect(svg).toContain('<ellipse')
    expect(svg).toContain('<polygon')
    expect(svg).toContain('<polyline')
    expect(svg).not.toContain('>1:M</text>')
    expect(svg).toContain('>1</text>')
    expect(svg).toContain('>M</text>')
    expect(svg).not.toContain('<foreignObject')
    expect(svg).not.toContain('<image')
    expect(svg).not.toMatch(/<rect[^>]*\srx=/)
    expect(svg).toBe(serializeChenSvg(schema, layout))

    const escapedSchema: SchemaDocument = {
      ...schema,
      entities: schema.entities?.map((entity) =>
        entity.id === CUSTOMER ? { ...entity, name: '<script>alert(1)</script>' } : entity,
      ),
    }
    const escapedSvg = serializeChenSvg(escapedSchema, createLayout(escapedSchema))
    expect(escapedSvg).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(escapedSvg).not.toContain('<script>')
  })

  it('routes attribute connectors to ellipse boundaries and recalculates on movement', () => {
    const schema = diagramSchema()
    const initial = syncChenLayout(schema, createLayout(schema))
    const customerAttributeConnector = (initial.connectors ?? []).find(
      (connector) =>
        connector.source.refKind === 'element' &&
        connector.source.elementId === CUSTOMER &&
        connector.target.refKind === 'element' &&
        connector.target.elementId === CUSTOMER_ID,
    )
    const attributeBounds = initial.attributes?.find(
      (item) => item.elementId === CUSTOMER_ID,
    )?.bounds
    if (!customerAttributeConnector || !attributeBounds) {
      throw new Error('Missing customer attribute connector.')
    }
    const attributeEnd =
      customerAttributeConnector.points[customerAttributeConnector.points.length - 1]
    if (!attributeEnd) {
      throw new Error('Missing attribute connector endpoint.')
    }
    const cx = attributeBounds.x + attributeBounds.width / 2
    const cy = attributeBounds.y + attributeBounds.height / 2
    const rx = attributeBounds.width / 2
    const ry = attributeBounds.height / 2
    const ellipseValue = ((attributeEnd.x - cx) / rx) ** 2 + ((attributeEnd.y - cy) / ry) ** 2
    expect(ellipseValue).toBeCloseTo(1, 4)
    expect(customerAttributeConnector.points).toHaveLength(2)

    const moved: LayoutDocument = {
      ...initial,
      entities: initial.entities?.map((item) => {
        if (item.elementId !== CUSTOMER || !item.bounds) {
          return item
        }
        return {
          ...item,
          bounds: {
            ...item.bounds,
            x: item.bounds.x + 80,
            y: item.bounds.y + 40,
          },
        }
      }),
      attributes: initial.attributes?.map((item) => {
        if (item.elementId !== CUSTOMER_ID || !item.bounds) {
          return item
        }
        return {
          ...item,
          bounds: {
            ...item.bounds,
            x: item.bounds.x + 80,
            y: item.bounds.y + 40,
          },
        }
      }),
    }
    const recalculated = syncChenLayout(schema, moved)
    const movedConnector = (recalculated.connectors ?? []).find(
      (connector) =>
        connector.source.refKind === 'element' &&
        connector.source.elementId === CUSTOMER &&
        connector.target.refKind === 'element' &&
        connector.target.elementId === CUSTOMER_ID,
    )
    const movedAttribute = recalculated.attributes?.find(
      (item) => item.elementId === CUSTOMER_ID,
    )?.bounds
    if (!movedConnector || !movedAttribute) {
      throw new Error('Missing recalculated customer attribute connector.')
    }
    const movedEnd = movedConnector.points[movedConnector.points.length - 1]
    if (!movedEnd) {
      throw new Error('Missing moved attribute connector endpoint.')
    }
    const mcx = movedAttribute.x + movedAttribute.width / 2
    const mcy = movedAttribute.y + movedAttribute.height / 2
    const mrx = movedAttribute.width / 2
    const mry = movedAttribute.height / 2
    const movedEllipseValue = ((movedEnd.x - mcx) / mrx) ** 2 + ((movedEnd.y - mcy) / mry) ** 2
    expect(movedEllipseValue).toBeCloseTo(1, 4)
    expect(movedConnector.points).toHaveLength(2)
  })

  it('distributes multiple entity-boundary anchors deterministically on the same side', () => {
    const entityA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const entityB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    const entityC = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
    const relAB = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
    const relAC = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
    const schema: SchemaDocument = {
      schemaVersion: 1,
      documentId: DOC,
      name: 'Distribution',
      description: '',
      entities: [
        { id: entityA, name: 'A', kind: 'strong', attributes: [] },
        { id: entityB, name: 'B', kind: 'strong', attributes: [] },
        { id: entityC, name: 'C', kind: 'strong', attributes: [] },
      ],
      relationships: [
        {
          id: relAB,
          name: 'R1',
          identifying: false,
          endpoints: [
            { entityId: entityA, cardinality: '1', participation: 'mandatory', roleLabel: null },
            { entityId: entityB, cardinality: 'M', participation: 'optional', roleLabel: null },
          ],
          attributes: [],
        },
        {
          id: relAC,
          name: 'R2',
          identifying: false,
          endpoints: [
            { entityId: entityA, cardinality: '1', participation: 'mandatory', roleLabel: null },
            { entityId: entityC, cardinality: 'M', participation: 'optional', roleLabel: null },
          ],
          attributes: [],
        },
      ],
    }
    const base = syncChenLayout(schema, createLayout(schema))
    const layout: LayoutDocument = {
      ...base,
      entities: base.entities?.map((item) => {
        if (item.elementId === entityA) {
          return { ...item, bounds: { x: 100, y: 200, width: 180, height: 84 } }
        }
        if (item.elementId === entityB) {
          return { ...item, bounds: { x: 560, y: 80, width: 180, height: 84 } }
        }
        if (item.elementId === entityC) {
          return { ...item, bounds: { x: 560, y: 320, width: 180, height: 84 } }
        }
        return item
      }),
      relationships: base.relationships?.map((item) => {
        if (item.elementId === relAB) {
          return { ...item, bounds: { x: 360, y: 150, width: 150, height: 96 } }
        }
        if (item.elementId === relAC) {
          return { ...item, bounds: { x: 360, y: 290, width: 150, height: 96 } }
        }
        return item
      }),
    }

    const first = syncChenLayout(schema, layout)
    const second = syncChenLayout(schema, layout)
    expect(second.connectors).toEqual(first.connectors)

    const entityAConnectors = (first.connectors ?? []).filter(
      (connector) =>
        connector.source.refKind === 'element' && connector.source.elementId === entityA,
    )
    expect(entityAConnectors).toHaveLength(2)
    const anchors = entityAConnectors
      .map((connector) => connector.sourceAnchor)
      .filter((anchor): anchor is NonNullable<typeof anchor> => Boolean(anchor))
    expect(anchors).toHaveLength(2)
    expect(new Set(anchors.map((anchor) => anchor.side))).toEqual(new Set(['right']))
    const offsets = anchors.map((anchor) => anchor.offset ?? 0.5).sort((a, b) => a - b)
    expect(offsets[0]).toBeLessThan(offsets[1] ?? 0)
    const points = entityAConnectors.map((connector) => connector.points[0]).filter(Boolean)
    expect(new Set(points.map((point) => `${point?.x},${point?.y}`)).size).toBe(2)
  })

  it('routes entity-to-attribute connectors as straight boundary-to-boundary lines in four directions', () => {
    const entityId = '11111111-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const topAttr = '22222222-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const bottomAttr = '33333333-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const leftAttr = '44444444-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const rightAttr = '55555555-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const schema: SchemaDocument = {
      schemaVersion: 1,
      documentId: DOC,
      name: 'Directions',
      description: '',
      entities: [
        {
          id: entityId,
          name: 'Materials',
          kind: 'strong',
          attributes: [
            {
              id: topAttr,
              name: 'top',
              kind: 'simple',
              dataType: 'TEXT',
              keyStatus: 'none',
              parentId: null,
              derivationDescription: null,
            },
            {
              id: bottomAttr,
              name: 'bottom',
              kind: 'simple',
              dataType: 'TEXT',
              keyStatus: 'none',
              parentId: null,
              derivationDescription: null,
            },
            {
              id: leftAttr,
              name: 'left',
              kind: 'simple',
              dataType: 'TEXT',
              keyStatus: 'none',
              parentId: null,
              derivationDescription: null,
            },
            {
              id: rightAttr,
              name: 'right',
              kind: 'simple',
              dataType: 'TEXT',
              keyStatus: 'none',
              parentId: null,
              derivationDescription: null,
            },
          ],
        },
      ],
      relationships: [],
    }
    const base = syncChenLayout(schema, createLayout(schema))
    const layout: LayoutDocument = {
      ...base,
      entities: base.entities?.map((item) =>
        item.elementId === entityId
          ? { ...item, bounds: { x: 300, y: 240, width: 180, height: 84 } }
          : item,
      ),
      attributes: base.attributes?.map((item) => {
        if (item.elementId === topAttr)
          return { ...item, bounds: { x: 320, y: 100, width: 140, height: 56 } }
        if (item.elementId === bottomAttr)
          return { ...item, bounds: { x: 320, y: 420, width: 140, height: 56 } }
        if (item.elementId === leftAttr)
          return { ...item, bounds: { x: 80, y: 254, width: 140, height: 56 } }
        if (item.elementId === rightAttr)
          return { ...item, bounds: { x: 560, y: 254, width: 140, height: 56 } }
        return item
      }),
    }

    const synced = syncChenLayout(schema, layout)
    const entityBounds = synced.entities?.find((item) => item.elementId === entityId)?.bounds
    if (!entityBounds) throw new Error('Missing entity bounds')

    for (const attrId of [topAttr, bottomAttr, leftAttr, rightAttr]) {
      const connector = (synced.connectors ?? []).find(
        (item) =>
          item.source.refKind === 'element' &&
          item.source.elementId === entityId &&
          item.target.refKind === 'element' &&
          item.target.elementId === attrId,
      )
      const attrBounds = synced.attributes?.find((item) => item.elementId === attrId)?.bounds
      if (!connector || !attrBounds) throw new Error(`Missing connector for ${attrId}`)
      expect(connector.points).toHaveLength(2)
      const [start, end] = connector.points
      if (!start || !end) throw new Error('Missing points')

      const onLeft = Math.abs(start.x - entityBounds.x) < 0.001
      const onRight = Math.abs(start.x - (entityBounds.x + entityBounds.width)) < 0.001
      const onTop = Math.abs(start.y - entityBounds.y) < 0.001
      const onBottom = Math.abs(start.y - (entityBounds.y + entityBounds.height)) < 0.001
      expect(onLeft || onRight || onTop || onBottom).toBe(true)

      const cx = attrBounds.x + attrBounds.width / 2
      const cy = attrBounds.y + attrBounds.height / 2
      const rx = attrBounds.width / 2
      const ry = attrBounds.height / 2
      const ellipseValue = ((end.x - cx) / rx) ** 2 + ((end.y - cy) / ry) ** 2
      expect(ellipseValue).toBeCloseTo(1, 4)
      expect(ellipseValue).toBeLessThanOrEqual(1.001)
    }

    const sideByAttr = new Map<string, string>()
    for (const [attrId] of [
      [topAttr, 'top'],
      [bottomAttr, 'bottom'],
      [leftAttr, 'left'],
      [rightAttr, 'right'],
    ] as const) {
      const connector = (synced.connectors ?? []).find(
        (item) => item.target.refKind === 'element' && item.target.elementId === attrId,
      )
      const start = connector?.points[0]
      if (!start) continue
      const onLeft = Math.abs(start.x - entityBounds.x) < 0.001
      const onRight = Math.abs(start.x - (entityBounds.x + entityBounds.width)) < 0.001
      const onTop = Math.abs(start.y - entityBounds.y) < 0.001
      const onBottom = Math.abs(start.y - (entityBounds.y + entityBounds.height)) < 0.001
      sideByAttr.set(
        attrId,
        onTop ? 'top' : onBottom ? 'bottom' : onLeft ? 'left' : onRight ? 'right' : 'none',
      )
    }
    expect(sideByAttr.get(topAttr)).toBe('top')
    expect(sideByAttr.get(bottomAttr)).toBe('bottom')
    expect(sideByAttr.get(leftAttr)).toBe('left')
    expect(sideByAttr.get(rightAttr)).toBe('right')
  })

  it('distributes multiple attribute connectors on the same entity side and recalculates on resize/move', () => {
    const entityId = 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa'
    const attrA = 'bbbbbbbb-1111-4bbb-8bbb-bbbbbbbbbbbb'
    const attrB = 'cccccccc-1111-4ccc-8ccc-cccccccccccc'
    const schema: SchemaDocument = {
      schemaVersion: 1,
      documentId: DOC,
      name: 'SameSide',
      description: '',
      entities: [
        {
          id: entityId,
          name: 'E',
          kind: 'strong',
          attributes: [
            {
              id: attrA,
              name: 'A1',
              kind: 'simple',
              dataType: 'TEXT',
              keyStatus: 'none',
              parentId: null,
              derivationDescription: null,
            },
            {
              id: attrB,
              name: 'A2',
              kind: 'simple',
              dataType: 'TEXT',
              keyStatus: 'none',
              parentId: null,
              derivationDescription: null,
            },
          ],
        },
      ],
      relationships: [],
    }
    const base = syncChenLayout(schema, createLayout(schema))
    const layout: LayoutDocument = {
      ...base,
      entities: base.entities?.map((item) =>
        item.elementId === entityId
          ? { ...item, bounds: { x: 200, y: 260, width: 180, height: 84 } }
          : item,
      ),
      attributes: base.attributes?.map((item) => {
        if (item.elementId === attrA)
          return { ...item, bounds: { x: 220, y: 120, width: 140, height: 56 } }
        if (item.elementId === attrB)
          return { ...item, bounds: { x: 220, y: 440, width: 140, height: 56 } }
        return item
      }),
    }
    // place both above
    const aboveLayout: LayoutDocument = {
      ...layout,
      attributes: layout.attributes?.map((item) => {
        if (item.elementId === attrA)
          return { ...item, bounds: { x: 150, y: 120, width: 140, height: 56 } }
        if (item.elementId === attrB)
          return { ...item, bounds: { x: 290, y: 120, width: 140, height: 56 } }
        return item
      }),
    }
    const synced = syncChenLayout(schema, aboveLayout)
    const connectors = (synced.connectors ?? []).filter(
      (c) => c.source.refKind === 'element' && c.source.elementId === entityId,
    )
    expect(connectors).toHaveLength(2)
    expect(connectors.every((c) => c.points.length === 2)).toBe(true)
    const starts = connectors.map((c) => c.points[0]).filter(Boolean) as Array<{
      x: number
      y: number
    }>
    expect(new Set(starts.map((p) => `${p.x},${p.y}`)).size).toBe(2)
    // both should anchor on top side
    const entityBounds = synced.entities?.find((i) => i.elementId === entityId)?.bounds
    if (!entityBounds) throw new Error('Missing entity')
    expect(starts.every((p) => Math.abs(p.y - entityBounds.y) < 0.001)).toBe(true)

    // resize entity and ensure recalculation
    const resized: LayoutDocument = {
      ...synced,
      entities: synced.entities?.map((item) =>
        item.elementId === entityId ? { ...item, bounds: { ...entityBounds, width: 260 } } : item,
      ),
    }
    const resizedSynced = syncChenLayout(schema, resized)
    const resizedConnectors = (resizedSynced.connectors ?? []).filter(
      (c) => c.source.refKind === 'element' && c.source.elementId === entityId,
    )
    expect(resizedConnectors).toHaveLength(2)
    expect(resizedConnectors.every((c) => c.points.length === 2)).toBe(true)
    const resizedStarts = resizedConnectors.map((c) => c.points[0]).filter(Boolean) as Array<{
      x: number
      y: number
    }>
    expect(new Set(resizedStarts.map((p) => `${p.x},${p.y}`)).size).toBe(2)
  })

  it('exports attribute connectors with straight boundary-to-boundary geometry', () => {
    const schema = diagramSchema()
    const layout = syncChenLayout(schema, createLayout(schema))
    const svg = serializeChenSvg(schema, layout)
    const model = buildChenDiagramModel(schema, layout)
    const attrConnector = model.connectors.find(
      (c) =>
        c.source.refKind === 'element' &&
        c.source.elementId === CUSTOMER &&
        c.target.refKind === 'element' &&
        c.target.elementId === CUSTOMER_ID,
    )
    if (!attrConnector) throw new Error('Missing attribute connector')
    expect(attrConnector.points).toHaveLength(2)
    const end = attrConnector.points[1]
    const attrBounds = model.shapes.find((s) => s.id === CUSTOMER_ID)?.bounds
    if (!end || !attrBounds) throw new Error('Missing endpoint')
    const cx = attrBounds.x + attrBounds.width / 2
    const cy = attrBounds.y + attrBounds.height / 2
    const rx = attrBounds.width / 2
    const ry = attrBounds.height / 2
    const value = ((end.x - cx) / rx) ** 2 + ((end.y - cy) / ry) ** 2
    expect(value).toBeCloseTo(1, 4)
    expect(svg).toContain('<polyline')
    expect(svg).toBe(serializeChenSvg(schema, layout))
  })

  it('keeps entity-to-attribute connectors straight with exactly two points even when connectors cross', () => {
    const entityId = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee1'
    const a1 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee2'
    const a2 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee3'
    const a3 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee4'
    const a4 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee5'
    const schema: SchemaDocument = {
      schemaVersion: 1,
      documentId: DOC,
      name: 'Crossing',
      description: '',
      entities: [
        {
          id: entityId,
          name: 'E',
          kind: 'strong',
          attributes: [
            {
              id: a1,
              name: 'A1',
              kind: 'simple',
              dataType: 'TEXT',
              keyStatus: 'none',
              parentId: null,
              derivationDescription: null,
            },
            {
              id: a2,
              name: 'A2',
              kind: 'simple',
              dataType: 'TEXT',
              keyStatus: 'none',
              parentId: null,
              derivationDescription: null,
            },
            {
              id: a3,
              name: 'A3',
              kind: 'simple',
              dataType: 'TEXT',
              keyStatus: 'none',
              parentId: null,
              derivationDescription: null,
            },
            {
              id: a4,
              name: 'A4',
              kind: 'simple',
              dataType: 'TEXT',
              keyStatus: 'none',
              parentId: null,
              derivationDescription: null,
            },
          ],
        },
      ],
      relationships: [],
    }
    const base = syncChenLayout(schema, createLayout(schema))
    // Force attributes into positions that create crossing straight lines to same/opposite sides.
    const layout: LayoutDocument = {
      ...base,
      entities: base.entities?.map((item) =>
        item.elementId === entityId
          ? { ...item, bounds: { x: 260, y: 220, width: 180, height: 84 } }
          : item,
      ),
      attributes: base.attributes?.map((item) => {
        if (item.elementId === a1)
          return { ...item, bounds: { x: 60, y: 120, width: 140, height: 56 } }
        if (item.elementId === a2)
          return { ...item, bounds: { x: 520, y: 360, width: 140, height: 56 } }
        if (item.elementId === a3)
          return { ...item, bounds: { x: 520, y: 120, width: 140, height: 56 } }
        if (item.elementId === a4)
          return { ...item, bounds: { x: 60, y: 360, width: 140, height: 56 } }
        return item
      }),
    }
    const synced = syncChenLayout(schema, layout)
    const entityBounds = synced.entities?.find((i) => i.elementId === entityId)?.bounds
    if (!entityBounds) throw new Error('Missing entity')
    const connectors = (synced.connectors ?? []).filter(
      (c) => c.source.refKind === 'element' && c.source.elementId === entityId,
    )
    expect(connectors).toHaveLength(4)
    for (const connector of connectors) {
      expect(connector.points).toHaveLength(2)
      const [start, end] = connector.points
      if (!start || !end) throw new Error('Missing points')
      const onLeft = Math.abs(start.x - entityBounds.x) < 0.001
      const onRight = Math.abs(start.x - (entityBounds.x + entityBounds.width)) < 0.001
      const onTop = Math.abs(start.y - entityBounds.y) < 0.001
      const onBottom = Math.abs(start.y - (entityBounds.y + entityBounds.height)) < 0.001
      expect(onLeft || onRight || onTop || onBottom).toBe(true)
      const attrId =
        connector.target.refKind === 'element'
          ? connector.target.elementId
          : connector.source.refKind === 'element'
            ? connector.source.elementId
            : null
      if (!attrId) throw new Error('Missing attr id')
      const attrBounds = synced.attributes?.find((a) => a.elementId === attrId)?.bounds
      if (!attrBounds) throw new Error('Missing attr bounds')
      const cx = attrBounds.x + attrBounds.width / 2
      const cy = attrBounds.y + attrBounds.height / 2
      const rx = attrBounds.width / 2
      const ry = attrBounds.height / 2
      const ellipseValue = ((end.x - cx) / rx) ** 2 + ((end.y - cy) / ry) ** 2
      expect(ellipseValue).toBeCloseTo(1, 4)
    }
  })

  it('recalculates straight attribute connector on attribute movement and keeps relationship connectors unchanged', () => {
    const schema = diagramSchema()
    const initial = syncChenLayout(schema, createLayout(schema))
    const initialModel = buildChenDiagramModel(schema, initial)
    const initialRelationship = initialModel.connectors.find((c) => c.cardinality !== null)
    if (!initialRelationship) throw new Error('Missing relationship connector')

    const moved: LayoutDocument = {
      ...initial,
      attributes: initial.attributes?.map((item) => {
        if (item.elementId !== CUSTOMER_ID || !item.bounds) return item
        return {
          ...item,
          bounds: { ...item.bounds, x: item.bounds.x - 120, y: item.bounds.y + 60 },
        }
      }),
    }
    const recalculated = syncChenLayout(schema, moved)
    const recalculatedModel = buildChenDiagramModel(schema, recalculated)
    const attrConnector = recalculatedModel.connectors.find(
      (c) =>
        c.source.refKind === 'element' &&
        c.source.elementId === CUSTOMER &&
        c.target.refKind === 'element' &&
        c.target.elementId === CUSTOMER_ID,
    )
    const attrBounds = recalculatedModel.shapes.find((s) => s.id === CUSTOMER_ID)?.bounds
    if (!attrConnector || !attrBounds) throw new Error('Missing moved attribute connector')
    expect(attrConnector.points).toHaveLength(2)
    const end = attrConnector.points[1]
    if (!end) throw new Error('Missing end')
    const cx = attrBounds.x + attrBounds.width / 2
    const cy = attrBounds.y + attrBounds.height / 2
    const rx = attrBounds.width / 2
    const ry = attrBounds.height / 2
    expect(((end.x - cx) / rx) ** 2 + ((end.y - cy) / ry) ** 2).toBeCloseTo(1, 4)

    const recalculatedRelationship = recalculatedModel.connectors.find(
      (c) => c.id === initialRelationship.id,
    )
    expect(recalculatedRelationship?.cardinality).toBe(initialRelationship.cardinality)
    expect(recalculatedRelationship?.participation).toBe(initialRelationship.participation)
    expect(recalculatedRelationship?.roleLabel).toBe(initialRelationship.roleLabel)
    expect((recalculatedRelationship?.points.length ?? 0) >= 2).toBe(true)
  })

  it('routes all connectors as straight 2-point boundary-to-boundary segments for entity, relationship, and attribute shapes', () => {
    const schema = diagramSchema()
    const layout = syncChenLayout(schema, createLayout(schema))
    const model = buildChenDiagramModel(schema, layout)

    for (const connector of model.connectors) {
      expect(connector.points).toHaveLength(2)
      const [start, end] = connector.points
      if (!start || !end) throw new Error('Missing connector points')

      const sourceShape = model.shapes.find((s) =>
        connector.source.refKind === 'element'
          ? s.id === connector.source.elementId
          : s.kind === 'relationship' && s.id === connector.source.relationshipId,
      )
      const targetShape = model.shapes.find((s) =>
        connector.target.refKind === 'element'
          ? s.id === connector.target.elementId
          : s.kind === 'relationship' && s.id === connector.target.relationshipId,
      )
      if (!sourceShape || !targetShape) throw new Error('Missing connector shapes')

      const onRectBoundary = (
        p: { x: number; y: number },
        b: { x: number; y: number; width: number; height: number },
      ) =>
        Math.abs(p.x - b.x) < 0.01 ||
        Math.abs(p.x - (b.x + b.width)) < 0.01 ||
        Math.abs(p.y - b.y) < 0.01 ||
        Math.abs(p.y - (b.y + b.height)) < 0.01
      const onEllipseBoundary = (
        p: { x: number; y: number },
        b: { x: number; y: number; width: number; height: number },
      ) => {
        const cx = b.x + b.width / 2
        const cy = b.y + b.height / 2
        const rx = b.width / 2
        const ry = b.height / 2
        const v = ((p.x - cx) / rx) ** 2 + ((p.y - cy) / ry) ** 2
        return Math.abs(v - 1) < 0.01
      }
      const onDiamondBoundary = (
        p: { x: number; y: number },
        b: { x: number; y: number; width: number; height: number },
      ) => {
        const cx = b.x + b.width / 2
        const cy = b.y + b.height / 2
        const hw = b.width / 2
        const hh = b.height / 2
        const v = Math.abs(p.x - cx) / hw + Math.abs(p.y - cy) / hh
        return Math.abs(v - 1) < 0.01
      }
      const onBoundary = (p: { x: number; y: number }, shape: typeof sourceShape) => {
        if (shape.kind === 'entity') return onRectBoundary(p, shape.bounds)
        if (shape.kind === 'attribute') return onEllipseBoundary(p, shape.bounds)
        return onDiamondBoundary(p, shape.bounds)
      }

      expect(onBoundary(start, sourceShape)).toBe(true)
      expect(onBoundary(end, targetShape)).toBe(true)
    }
  })

  it('recalculates relationship-to-entity straight connectors when relationship diamond moves', () => {
    const schema = diagramSchema()
    const initial = syncChenLayout(schema, createLayout(schema))
    const relId = schema.relationships?.[0]?.id
    if (!relId) throw new Error('Missing relationship')
    const moved: LayoutDocument = {
      ...initial,
      relationships: initial.relationships?.map((item) => {
        if (item.elementId !== relId || !item.bounds) return item
        return { ...item, bounds: { ...item.bounds, x: item.bounds.x + 70, y: item.bounds.y - 30 } }
      }),
    }
    const recalculated = syncChenLayout(schema, moved)
    const model = buildChenDiagramModel(schema, recalculated)
    const relShape = model.shapes.find((s) => s.kind === 'relationship' && s.id === relId)
    if (!relShape) throw new Error('Missing relationship shape')
    const relConnectors = model.connectors.filter(
      (c) =>
        (c.source.refKind === 'relationshipEndpoint' && c.source.relationshipId === relId) ||
        (c.target.refKind === 'relationshipEndpoint' && c.target.relationshipId === relId),
    )
    expect(relConnectors.length).toBeGreaterThan(0)
    for (const connector of relConnectors) {
      expect(connector.points).toHaveLength(2)
      const [start, end] = connector.points
      if (!start || !end) throw new Error('Missing points')
      const diamondPoint = connector.source.refKind === 'relationshipEndpoint' ? start : end
      const cx = relShape.bounds.x + relShape.bounds.width / 2
      const cy = relShape.bounds.y + relShape.bounds.height / 2
      const hw = relShape.bounds.width / 2
      const hh = relShape.bounds.height / 2
      const v = Math.abs(diamondPoint.x - cx) / hw + Math.abs(diamondPoint.y - cy) / hh
      expect(Math.abs(v - 1)).toBeLessThan(0.01)
    }
  })

  it('keeps crossing connectors straight with exactly two points', () => {
    const entityA = '11111111-1111-4111-8111-111111111111'
    const entityB = '22222222-2222-4222-8222-222222222222'
    const relId = '33333333-3333-4333-8333-333333333333'
    const schema: SchemaDocument = {
      schemaVersion: 1,
      documentId: DOC,
      name: 'Cross',
      description: '',
      entities: [
        { id: entityA, name: 'A', kind: 'strong', attributes: [] },
        { id: entityB, name: 'B', kind: 'strong', attributes: [] },
      ],
      relationships: [
        {
          id: relId,
          name: 'R',
          identifying: false,
          endpoints: [
            { entityId: entityA, cardinality: '1', participation: 'optional', roleLabel: null },
            { entityId: entityB, cardinality: 'M', participation: 'optional', roleLabel: null },
          ],
          attributes: [],
        },
      ],
    }
    const base = syncChenLayout(schema, createLayout(schema))
    const layout: LayoutDocument = {
      ...base,
      entities: base.entities?.map((item) => {
        if (item.elementId === entityA)
          return { ...item, bounds: { x: 80, y: 120, width: 160, height: 72 } }
        if (item.elementId === entityB)
          return { ...item, bounds: { x: 520, y: 320, width: 160, height: 72 } }
        return item
      }),
      relationships: base.relationships?.map((item) =>
        item.elementId === relId
          ? { ...item, bounds: { x: 300, y: 220, width: 140, height: 80 } }
          : item,
      ),
    }
    const synced = syncChenLayout(schema, layout)
    for (const connector of synced.connectors ?? []) {
      expect(connector.points).toHaveLength(2)
    }
  })

  it('preserves straight connector geometry in SVG export for relationship and attribute connectors', () => {
    const schema = diagramSchema()
    const layout = syncChenLayout(schema, createLayout(schema))
    const model = buildChenDiagramModel(schema, layout)
    const svg = serializeChenSvg(schema, layout)
    for (const connector of model.connectors) {
      expect(connector.points).toHaveLength(2)
      const expectedRoutes =
        connector.participation === 'mandatory'
          ? [offsetPoints(connector.points, -2), offsetPoints(connector.points, 2)]
          : [connector.points]
      for (const route of expectedRoutes) {
        expect(route).toHaveLength(2)
        expect(svg).toContain(pointsValue(route))
      }
    }
    expect(svg).toBe(serializeChenSvg(schema, layout))
  })
})
