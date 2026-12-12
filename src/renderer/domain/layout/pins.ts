import {
  attributesOfEntity,
  attributesOfRelationship,
  findAttributeDescendants,
  findAttributeOwner,
  getEntity,
  getRelationship,
} from '../schema/selectors'
import type { LayoutBounds, LayoutDocument, LayoutPoint, SchemaDocument } from '../schema/types'
import { syncChenLayout } from './chen'

export const MANUAL_PIN_Z_INDEX = 10
export const ENTITY_Z_INDEX = 1
export const RELATIONSHIP_Z_INDEX = 2
export const ATTRIBUTE_Z_INDEX = 3
export const CARDINALITY_LABEL_Z_INDEX = 4
export const MAX_LAYOUT_COORDINATE = 1_000_000

interface PinMarker {
  bounds?: LayoutBounds | null
  zIndex?: number
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function validBounds(value: LayoutBounds | null | undefined): value is LayoutBounds {
  return (
    Boolean(value) &&
    finite(value?.x) &&
    finite(value?.y) &&
    finite(value?.width) &&
    finite(value?.height) &&
    value.width > 0 &&
    value.height > 0
  )
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}

function clampCoordinate(value: number): number {
  return Math.max(-MAX_LAYOUT_COORDINATE, Math.min(MAX_LAYOUT_COORDINATE, value))
}

export function isManuallyPinned(item: PinMarker | null | undefined): boolean {
  return item?.zIndex === MANUAL_PIN_Z_INDEX
}

export function pinLayoutItem<T extends PinMarker>(item: T): T {
  return { ...item, zIndex: MANUAL_PIN_Z_INDEX }
}

export function unpinLayoutItem<T extends PinMarker>(item: T, zIndex: number): T {
  return { ...item, zIndex }
}

export function clearLayoutPins(layout: LayoutDocument): LayoutDocument {
  return {
    ...layout,
    entities: layout.entities?.map((item) => unpinLayoutItem(item, ENTITY_Z_INDEX)),
    relationships: layout.relationships?.map((item) => unpinLayoutItem(item, RELATIONSHIP_Z_INDEX)),
    attributes: layout.attributes?.map((item) => unpinLayoutItem(item, ATTRIBUTE_Z_INDEX)),
    cardinalityLabels: layout.cardinalityLabels?.map((item) =>
      unpinLayoutItem(item, CARDINALITY_LABEL_Z_INDEX),
    ),
  }
}

function shifted(bounds: LayoutBounds, delta: LayoutPoint): LayoutBounds {
  return {
    ...bounds,
    x: round(clampCoordinate(bounds.x + delta.x)),
    y: round(clampCoordinate(bounds.y + delta.y)),
  }
}

function movedIdsForElement(schema: SchemaDocument, elementId: string): Set<string> | null {
  const attribute = findAttributeOwner(schema, elementId)
  const entity = attribute ? undefined : getEntity(schema, elementId)
  const relationship = attribute ? undefined : getRelationship(schema, elementId)
  if (!attribute && !entity && !relationship) {
    return null
  }
  const movedIds = new Set<string>([elementId])
  if (attribute) {
    for (const descendant of findAttributeDescendants(schema, elementId)) {
      movedIds.add(descendant.id)
    }
  } else {
    const ownedAttributes = entity
      ? attributesOfEntity(entity)
      : attributesOfRelationship(relationship as NonNullable<typeof relationship>)
    for (const owned of ownedAttributes) {
      movedIds.add(owned.id)
    }
  }
  return movedIds
}

export function moveLayoutElements(
  schema: SchemaDocument,
  layout: LayoutDocument,
  elementIds: readonly string[],
  delta: LayoutPoint,
): LayoutDocument | null {
  if (!finite(delta.x) || !finite(delta.y) || (delta.x === 0 && delta.y === 0)) {
    return null
  }
  const movedIds = new Set<string>()
  for (const elementId of elementIds) {
    const ids = movedIdsForElement(schema, elementId)
    if (!ids) {
      continue
    }
    for (const id of ids) {
      movedIds.add(id)
    }
  }
  if (movedIds.size === 0) {
    return null
  }
  let movedCore = false
  let movedAttribute = false
  const entities = (layout.entities ?? []).map((item) => {
    if (!movedIds.has(item.elementId) || !validBounds(item.bounds)) {
      return item
    }
    movedCore = true
    return pinLayoutItem({ ...item, bounds: shifted(item.bounds, delta) })
  })
  const relationships = (layout.relationships ?? []).map((item) => {
    if (!movedIds.has(item.elementId) || !validBounds(item.bounds)) {
      return item
    }
    movedCore = true
    return pinLayoutItem({ ...item, bounds: shifted(item.bounds, delta) })
  })
  const attributes = (layout.attributes ?? []).map((item) => {
    if (!movedIds.has(item.elementId) || !validBounds(item.bounds)) {
      return item
    }
    movedAttribute = true
    return pinLayoutItem({ ...item, bounds: shifted(item.bounds, delta) })
  })
  if (!movedCore && !movedAttribute) {
    return null
  }
  return syncChenLayout(schema, {
    ...layout,
    entities,
    relationships,
    attributes,
    connectors: [],
    cardinalityLabels: movedCore ? [] : layout.cardinalityLabels,
  })
}

export function moveLayoutElement(
  schema: SchemaDocument,
  layout: LayoutDocument,
  elementId: string,
  delta: LayoutPoint,
): LayoutDocument | null {
  return moveLayoutElements(schema, layout, [elementId], delta)
}
