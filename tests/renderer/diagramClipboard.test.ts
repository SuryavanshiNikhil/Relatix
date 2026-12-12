import { describe, expect, it } from 'vitest'
import { createSchemaDocument } from '../../src/renderer/domain/schema/factories'
import { DiagramClipboard } from '../../src/renderer/domain/clipboard/diagramClipboard'
import { syncChenLayout } from '../../src/renderer/domain/layout/chen'
import {
  addAttribute,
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
const ATTR = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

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

describe('DiagramClipboard', () => {
  it('copies and pastes entities with fresh IDs, preserved properties, and offset layout', () => {
    let schema = addEntity(baseSchema(), { id: CUSTOMER, name: 'Customer' })
    schema = addAttribute(
      schema,
      { kind: 'entity', id: CUSTOMER },
      { id: ATTR, name: 'email', kind: 'simple', keyStatus: 'none', dataType: 'TEXT' },
    )
    const layout = layoutFor(schema)
    const clipboard = new DiagramClipboard()

    const copy = clipboard.copy(schema, layout, new Set([CUSTOMER]))
    expect(copy.ok).toBe(true)

    const paste = clipboard.paste(schema, layout)
    expect(paste.ok).toBe(true)
    if (!paste.ok) return

    expect(paste.result.schema.entities).toHaveLength(2)
    const original = paste.result.schema.entities?.find((entity) => entity.id === CUSTOMER)
    const created = paste.result.schema.entities?.find((entity) => entity.id !== CUSTOMER)
    expect(original?.name).toBe('Customer')
    expect(created?.name).toBe('Customer Copy')
    expect(created?.id).not.toBe(CUSTOMER)
    expect(created?.kind).toBe(original?.kind)
    expect(created?.attributes).toHaveLength(1)
    expect(created?.attributes?.[0]?.id).not.toBe(ATTR)
    expect(created?.attributes?.[0]?.name).toBe('email')

    const originalLayout = layout.entities?.find((item) => item.elementId === CUSTOMER)
    const createdLayout = paste.result.layout.entities?.find(
      (item) => item.elementId === created?.id,
    )
    expect(createdLayout?.bounds?.x).toBe((originalLayout?.bounds?.x ?? 0) + 24)
    expect(createdLayout?.bounds?.y).toBe((originalLayout?.bounds?.y ?? 0) + 24)
  })

  it('does not mutate original schema or layout on copy/paste', () => {
    const schema = addEntity(baseSchema(), { id: CUSTOMER, name: 'Customer' })
    const layout = layoutFor(schema)
    const schemaBefore = JSON.stringify(schema)
    const layoutBefore = JSON.stringify(layout)
    const clipboard = new DiagramClipboard()

    clipboard.copy(schema, layout, new Set([CUSTOMER]))
    const paste = clipboard.paste(schema, layout)
    expect(paste.ok).toBe(true)
    if (paste.ok) {
      ;(paste.result.schema.entities as unknown[]).push({
        id: 'x',
        name: 'Mutated',
        kind: 'strong',
        attributes: [],
      })
    }

    expect(JSON.stringify(schema)).toBe(schemaBefore)
    expect(JSON.stringify(layout)).toBe(layoutBefore)
  })

  it('supports repeated paste with increasing offsets', () => {
    const schema = addEntity(baseSchema(), { id: CUSTOMER, name: 'Customer' })
    const layout = layoutFor(schema)
    const clipboard = new DiagramClipboard()
    clipboard.copy(schema, layout, new Set([CUSTOMER]))

    const first = clipboard.paste(schema, layout)
    const second = clipboard.paste(schema, layout)
    expect(first.ok).toBe(true)
    expect(second.ok).toBe(true)
    if (!first.ok || !second.ok) return

    const firstId = first.result.createdIds.find((id) => id !== ATTR)
    const secondId = second.result.createdIds.find((id) => id !== ATTR)
    const base = layout.entities?.find((item) => item.elementId === CUSTOMER)?.bounds
    const firstBounds = first.result.layout.entities?.find(
      (item) => item.elementId === firstId,
    )?.bounds
    const secondBounds = second.result.layout.entities?.find(
      (item) => item.elementId === secondId,
    )?.bounds
    expect(firstBounds?.x).toBe((base?.x ?? 0) + 24)
    expect(secondBounds?.x).toBe((base?.x ?? 0) + 48)
  })

  it('blocks attribute-only copy without owner', () => {
    let schema = addEntity(baseSchema(), { id: CUSTOMER, name: 'Customer' })
    schema = addAttribute(
      schema,
      { kind: 'entity', id: CUSTOMER },
      { id: ATTR, name: 'email', kind: 'simple', keyStatus: 'none', dataType: 'TEXT' },
    )
    const layout = layoutFor(schema)
    const clipboard = new DiagramClipboard()

    const result = clipboard.copy(schema, layout, new Set([ATTR]))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.message).toMatch(/owner entity/i)
    }
  })

  it('preserves internal relationships only when both endpoints are copied', () => {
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
    const clipboard = new DiagramClipboard()

    const blocked = clipboard.copy(schema, layout, new Set([CUSTOMER, RELATIONSHIP]))
    expect(blocked.ok).toBe(false)

    clipboard.clear()
    const ok = clipboard.copy(schema, layout, new Set([CUSTOMER, ORDER, RELATIONSHIP]))
    expect(ok.ok).toBe(true)
    const paste = clipboard.paste(schema, layout)
    expect(paste.ok).toBe(true)
    if (!paste.ok) return
    expect(paste.result.schema.relationships).toHaveLength(2)
  })

  it('blocks weak entity copy without identifying relationship and owner', () => {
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
    const clipboard = new DiagramClipboard()

    const result = clipboard.copy(schema, layout, new Set([WEAK]))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.message).toMatch(/identifying relationship/i)
    }
  })
})
