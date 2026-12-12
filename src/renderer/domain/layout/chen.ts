import {
  attributesOfEntity,
  attributesOfRelationship,
  entitiesOf,
  getCardinalitySummary,
  getRelationship,
  relationshipsOf,
} from '../schema/selectors'
import type {
  Attribute,
  AttributeKind,
  Cardinality,
  CardinalityLabelLayout,
  CardinalitySummary,
  ConnectorRoute,
  ElementReference,
  Entity,
  EntityKind,
  KeyStatus,
  LayoutAnchor,
  LayoutBounds,
  LayoutDocument,
  LayoutPoint,
  LayoutViewport,
  Participation,
  Relationship,
  RelationshipEndpointReference,
  SchemaDocument,
  SchemaOwner,
  DataType,
} from '../schema/types'
import { midpoint } from './svgGeometry'

export const CHEN_LAYOUT_VERSION = 1
export const ENTITY_WIDTH = 180
export const ENTITY_HEIGHT = 84
export const WEAK_ENTITY_GAP = 8
export const ATTRIBUTE_WIDTH = 140
export const ATTRIBUTE_HEIGHT = 56
export const MULTIVALUED_ATTRIBUTE_GAP = 8
export const RELATIONSHIP_WIDTH = 150
export const RELATIONSHIP_HEIGHT = 96
export const IDENTIFYING_RELATIONSHIP_GAP = 8
export const CARDINALITY_LABEL_WIDTH = 36
export const CARDINALITY_LABEL_HEIGHT = 24

const COLUMN_SPACING = 300
const ROW_SPACING = 260
const COLUMN_LIMIT = 3
const DIAGRAM_PADDING = 16
const CARDINALITY_LABEL_GAP = 12
const CARDINALITY_LABEL_FALLBACK_GAP = 34
const SHAPE_VISUAL_MARGIN = 6
const LABEL_VISUAL_MARGIN = 4
const CONNECTOR_VISUAL_MARGIN = 4
const ROLE_LABEL_HEIGHT = 18

type ConnectorReference = ConnectorRoute['source']
type AnchorSide = LayoutAnchor['side']
type CardinalitySide = 'left' | 'right' | 'top' | 'bottom'

export interface EntityDiagramShape {
  id: string
  kind: 'entity'
  name: string
  entityKind: EntityKind
  bounds: LayoutBounds
}

export interface AttributeDiagramShape {
  id: string
  kind: 'attribute'
  name: string
  attributeKind: AttributeKind
  dataType: DataType
  keyStatus: KeyStatus
  ownerKind: SchemaOwner['kind']
  ownerId: string
  parentId: string | null
  bounds: LayoutBounds
}

export interface RelationshipDiagramShape {
  id: string
  kind: 'relationship'
  name: string
  identifying: boolean
  cardinalitySummary: CardinalitySummary | null
  bounds: LayoutBounds
}

export type DiagramShape = EntityDiagramShape | AttributeDiagramShape | RelationshipDiagramShape

export interface DiagramConnector {
  id: string
  source: ConnectorReference
  target: ConnectorReference
  points: LayoutPoint[]
  participation: Participation | null
  cardinality: Cardinality | null
  roleLabel: string | null
}

export interface DiagramCardinalityLabel {
  relationshipId: string
  endpointIndex: number
  text: Cardinality
  bounds: LayoutBounds
}

export interface ChenDiagramModel {
  shapes: DiagramShape[]
  connectors: DiagramConnector[]
  cardinalityLabels: DiagramCardinalityLabel[]
  viewBox: LayoutBounds
  viewport: LayoutViewport
}

interface AttributeEntry {
  attribute: Attribute
  owner: SchemaOwner
}

interface DesiredConnector {
  source: ConnectorReference
  target: ConnectorReference
  sourceBounds: LayoutBounds
  targetBounds: LayoutBounds
  sourceShapeKind: ShapeKind
  targetShapeKind: ShapeKind
  participation: Participation | null
  cardinality: Cardinality | null
  roleLabel: string | null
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

function validPoints(value: LayoutPoint[] | undefined): value is LayoutPoint[] {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    value.every((point) => finite(point?.x) && finite(point?.y))
  )
}

function validViewport(value: LayoutViewport | undefined): value is LayoutViewport {
  return (
    Boolean(value) &&
    finite(value?.zoom) &&
    finite(value?.panX) &&
    finite(value?.panY) &&
    value.zoom >= 0.1 &&
    value.zoom <= 4
  )
}

function indexBy<T>(items: readonly T[], key: (item: T) => string): Map<string, T> {
  const result = new Map<string, T>()
  for (const item of items) {
    result.set(key(item), item)
  }
  return result
}

function zIndexOr(value: number | undefined, fallback: number): number {
  return finite(value) && Number.isInteger(value) && Math.abs(value) <= 1_000_000 ? value : fallback
}

function elementRef(elementId: string): ElementReference {
  return { refKind: 'element', elementId }
}

function endpointRef(relationshipId: string, endpointIndex: number): RelationshipEndpointReference {
  return { refKind: 'relationshipEndpoint', relationshipId, endpointIndex }
}

function refKey(reference: ConnectorReference): string {
  if (reference.refKind === 'relationshipEndpoint') {
    return `relationshipEndpoint:${reference.relationshipId}:${reference.endpointIndex}`
  }
  return `element:${reference.elementId}`
}

function connectorId(source: ConnectorReference, target: ConnectorReference): string {
  return [refKey(source), refKey(target)].sort().join('|')
}

function center(bounds: LayoutBounds): LayoutPoint {
  return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }
}

type ShapeKind = 'entity' | 'relationship' | 'attribute'

interface RouteEndpoint {
  bounds: LayoutBounds
  shapeKind: ShapeKind
}

interface AnchorAssignment {
  side: AnchorSide
  offset: number
  point: LayoutPoint
}

function sideDirection(from: LayoutBounds, to: LayoutBounds): AnchorSide {
  const source = center(from)
  const target = center(to)
  const dx = target.x - source.x
  const dy = target.y - source.y
  if (dx === 0 && dy === 0) {
    return 'right'
  }
  if (Math.abs(dx) * from.height >= Math.abs(dy) * from.width) {
    return dx > 0 ? 'right' : 'left'
  }
  return dy > 0 ? 'bottom' : 'top'
}

function clampOffset(value: number): number {
  return Math.min(0.92, Math.max(0.08, value))
}

function distributedOffsets(count: number): number[] {
  if (count <= 0) {
    return []
  }
  if (count === 1) {
    return [0.5]
  }
  const margin = 0.18
  const span = 1 - margin * 2
  return Array.from({ length: count }, (_, index) => margin + (span * index) / (count - 1))
}

function rectAnchorPoint(bounds: LayoutBounds, side: AnchorSide, offset: number): LayoutPoint {
  const t = clampOffset(offset)
  switch (side) {
    case 'top':
      return { x: bounds.x + bounds.width * t, y: bounds.y }
    case 'bottom':
      return { x: bounds.x + bounds.width * t, y: bounds.y + bounds.height }
    case 'left':
      return { x: bounds.x, y: bounds.y + bounds.height * t }
    case 'right':
      return { x: bounds.x + bounds.width, y: bounds.y + bounds.height * t }
  }
}

function diamondAnchorPoint(bounds: LayoutBounds, side: AnchorSide, offset: number): LayoutPoint {
  const t = clampOffset(offset)
  const top = { x: bounds.x + bounds.width / 2, y: bounds.y }
  const right = { x: bounds.x + bounds.width, y: bounds.y + bounds.height / 2 }
  const bottom = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height }
  const left = { x: bounds.x, y: bounds.y + bounds.height / 2 }
  const lerp = (a: LayoutPoint, b: LayoutPoint, amount: number): LayoutPoint => ({
    x: a.x + (b.x - a.x) * amount,
    y: a.y + (b.y - a.y) * amount,
  })
  const along = (a: LayoutPoint, middle: LayoutPoint, b: LayoutPoint): LayoutPoint =>
    t <= 0.5 ? lerp(a, middle, t / 0.5) : lerp(middle, b, (t - 0.5) / 0.5)
  switch (side) {
    case 'top':
      return along(left, top, right)
    case 'bottom':
      return along(left, bottom, right)
    case 'left':
      return along(top, left, bottom)
    case 'right':
      return along(top, right, bottom)
  }
}

function ellipseBoundaryPoint(bounds: LayoutBounds, toward: LayoutPoint): LayoutPoint {
  const cx = bounds.x + bounds.width / 2
  const cy = bounds.y + bounds.height / 2
  const rx = Math.max(1, bounds.width / 2)
  const ry = Math.max(1, bounds.height / 2)
  const dx = toward.x - cx
  const dy = toward.y - cy
  const denom = Math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry))
  if (!Number.isFinite(denom) || denom === 0) {
    return { x: cx + rx, y: cy }
  }
  return { x: cx + dx / denom, y: cy + dy / denom }
}

function diamondBoundaryPoint(bounds: LayoutBounds, toward: LayoutPoint): LayoutPoint {
  const cx = bounds.x + bounds.width / 2
  const cy = bounds.y + bounds.height / 2
  const hw = Math.max(1, bounds.width / 2)
  const hh = Math.max(1, bounds.height / 2)
  const dx = toward.x - cx
  const dy = toward.y - cy
  const denom = Math.abs(dx) / hw + Math.abs(dy) / hh
  if (!Number.isFinite(denom) || denom === 0) {
    return { x: cx + hw, y: cy }
  }
  return { x: cx + dx / denom, y: cy + dy / denom }
}

function shapeAnchorPoint(endpoint: RouteEndpoint, side: AnchorSide, offset: number): LayoutPoint {
  if (endpoint.shapeKind === 'attribute') {
    return center(endpoint.bounds)
  }
  if (endpoint.shapeKind === 'relationship') {
    return diamondAnchorPoint(endpoint.bounds, side, offset)
  }
  return rectAnchorPoint(endpoint.bounds, side, offset)
}

function anchorSortKey(side: AnchorSide, point: LayoutPoint): number {
  if (side === 'left' || side === 'right') {
    return point.y
  }
  return point.x
}

function defaultEntityBounds(index: number): LayoutBounds {
  return {
    x: 60 + (index % COLUMN_LIMIT) * COLUMN_SPACING,
    y: 60 + Math.floor(index / COLUMN_LIMIT) * ROW_SPACING,
    width: ENTITY_WIDTH,
    height: ENTITY_HEIGHT,
  }
}

function defaultRelationshipBounds(index: number): LayoutBounds {
  return {
    x: 125 + (index % COLUMN_LIMIT) * COLUMN_SPACING,
    y: 420 + Math.floor(index / COLUMN_LIMIT) * ROW_SPACING,
    width: RELATIONSHIP_WIDTH,
    height: RELATIONSHIP_HEIGHT,
  }
}

function defaultAttributeBounds(owner: LayoutBounds, index: number): LayoutBounds {
  return {
    x: owner.x - 10 + (index % 2) * (ATTRIBUTE_WIDTH + 20),
    y: owner.y + owner.height + 40 + Math.floor(index / 2) * (ATTRIBUTE_HEIGHT + 16),
    width: ATTRIBUTE_WIDTH,
    height: ATTRIBUTE_HEIGHT,
  }
}

function oppositeSide(side: AnchorSide): AnchorSide {
  if (side === 'left') {
    return 'right'
  }
  if (side === 'right') {
    return 'left'
  }
  if (side === 'top') {
    return 'bottom'
  }
  return 'top'
}

function cardinalityLabelSide(relationship: LayoutBounds, endpoint: LayoutBounds): CardinalitySide {
  const relationshipCenter = center(relationship)
  const endpointCenter = center(endpoint)
  const dx = endpointCenter.x - relationshipCenter.x
  const dy = endpointCenter.y - relationshipCenter.y
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx < 0 ? 'left' : 'right'
  }
  return dy < 0 ? 'top' : 'bottom'
}

function cardinalityCandidate(
  relationship: LayoutBounds,
  side: CardinalitySide,
  gap: number,
): LayoutBounds {
  const relationshipCenter = center(relationship)
  if (side === 'left') {
    return {
      x: relationship.x - CARDINALITY_LABEL_WIDTH - gap,
      y: relationshipCenter.y - CARDINALITY_LABEL_HEIGHT / 2,
      width: CARDINALITY_LABEL_WIDTH,
      height: CARDINALITY_LABEL_HEIGHT,
    }
  }
  if (side === 'right') {
    return {
      x: relationship.x + relationship.width + gap,
      y: relationshipCenter.y - CARDINALITY_LABEL_HEIGHT / 2,
      width: CARDINALITY_LABEL_WIDTH,
      height: CARDINALITY_LABEL_HEIGHT,
    }
  }
  if (side === 'top') {
    return {
      x: relationshipCenter.x - CARDINALITY_LABEL_WIDTH / 2,
      y: relationship.y - CARDINALITY_LABEL_HEIGHT - gap,
      width: CARDINALITY_LABEL_WIDTH,
      height: CARDINALITY_LABEL_HEIGHT,
    }
  }
  return {
    x: relationshipCenter.x - CARDINALITY_LABEL_WIDTH / 2,
    y: relationship.y + relationship.height + gap,
    width: CARDINALITY_LABEL_WIDTH,
    height: CARDINALITY_LABEL_HEIGHT,
  }
}

function overlapArea(left: LayoutBounds, right: LayoutBounds): number {
  const width = Math.max(
    0,
    Math.min(left.x + left.width, right.x + right.width) - Math.max(left.x, right.x),
  )
  const height = Math.max(
    0,
    Math.min(left.y + left.height, right.y + right.height) - Math.max(left.y, right.y),
  )
  return width * height
}

function inflate(bounds: LayoutBounds, amount: number): LayoutBounds {
  return {
    x: bounds.x - amount,
    y: bounds.y - amount,
    width: bounds.width + amount * 2,
    height: bounds.height + amount * 2,
  }
}

export function cardinalityLabelBounds(
  relationship: LayoutBounds,
  endpoint: LayoutBounds,
  occupied: readonly LayoutBounds[] = [],
): LayoutBounds {
  const relationshipCenter = center(relationship)
  const endpointCenter = center(endpoint)
  const desiredSide = cardinalityLabelSide(relationship, endpoint)
  const secondarySide: CardinalitySide =
    desiredSide === 'left' || desiredSide === 'right'
      ? endpointCenter.y < relationshipCenter.y
        ? 'top'
        : 'bottom'
      : endpointCenter.x < relationshipCenter.x
        ? 'left'
        : 'right'
  const sides = [desiredSide, secondarySide, oppositeSide(secondarySide), oppositeSide(desiredSide)]
  let best = cardinalityCandidate(relationship, desiredSide, CARDINALITY_LABEL_GAP)
  let bestScore = Number.POSITIVE_INFINITY
  sides.forEach((side, sideIndex) => {
    for (const [gapIndex, gap] of [
      CARDINALITY_LABEL_GAP,
      CARDINALITY_LABEL_FALLBACK_GAP,
    ].entries()) {
      const candidate = cardinalityCandidate(relationship, side, gap)
      let score = sideIndex * 20 + gapIndex * 4
      for (const rect of occupied) {
        score += overlapArea(inflate(candidate, 4), rect) * 1000
      }
      if (score < bestScore) {
        best = candidate
        bestScore = score
      }
    }
  })
  return best
}

function labelSideFromPlacement(relationship: LayoutBounds, label: LayoutBounds): CardinalitySide {
  return cardinalityLabelSide(relationship, label)
}

function labelPlacementValid(
  relationship: LayoutBounds,
  endpoint: LayoutBounds,
  label: LayoutBounds,
  occupied: readonly LayoutBounds[],
): boolean {
  if (
    labelSideFromPlacement(relationship, label) !== cardinalityLabelSide(relationship, endpoint)
  ) {
    return false
  }
  const relationshipCenter = center(relationship)
  const labelCenter = center(label)
  if (
    Math.abs(labelCenter.x - relationshipCenter.x) >
      relationship.width / 2 + CARDINALITY_LABEL_WIDTH + 32 ||
    Math.abs(labelCenter.y - relationshipCenter.y) >
      relationship.height / 2 + CARDINALITY_LABEL_HEIGHT + 32
  ) {
    return false
  }
  return !occupied.some((rect) => overlapArea(inflate(label, 2), rect) > 0)
}

function attributeEntries(schema: SchemaDocument): AttributeEntry[] {
  const result: AttributeEntry[] = []
  for (const entity of entitiesOf(schema)) {
    for (const attribute of attributesOfEntity(entity)) {
      result.push({ attribute, owner: { kind: 'entity', id: entity.id } })
    }
  }
  for (const relationship of relationshipsOf(schema)) {
    for (const attribute of attributesOfRelationship(relationship)) {
      result.push({ attribute, owner: { kind: 'relationship', id: relationship.id } })
    }
  }
  return result
}

function ownerBoundsFor(
  owner: SchemaOwner,
  entityBounds: Map<string, LayoutBounds>,
  relationshipBounds: Map<string, LayoutBounds>,
): LayoutBounds {
  const bounds =
    owner.kind === 'entity' ? entityBounds.get(owner.id) : relationshipBounds.get(owner.id)
  return bounds ?? { x: 60, y: 60, width: ENTITY_WIDTH, height: ENTITY_HEIGHT }
}

function connectorMetadata(
  schema: SchemaDocument,
  connector: ConnectorRoute,
): Pick<DiagramConnector, 'participation' | 'cardinality' | 'roleLabel'> {
  const endpointReference =
    connector.target.refKind === 'relationshipEndpoint'
      ? connector.target
      : connector.source.refKind === 'relationshipEndpoint'
        ? connector.source
        : null
  if (!endpointReference) {
    return { participation: null, cardinality: null, roleLabel: null }
  }
  const relationship = getRelationship(schema, endpointReference.relationshipId)
  const endpoint = relationship?.endpoints?.[endpointReference.endpointIndex]
  return {
    participation: endpoint?.participation ?? null,
    cardinality: endpoint?.cardinality ?? null,
    roleLabel: endpoint?.roleLabel ?? null,
  }
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}

export function computeChenViewBox(
  shapes: readonly DiagramShape[],
  connectors: readonly DiagramConnector[],
  cardinalityLabels: readonly DiagramCardinalityLabel[],
  groupBounds: readonly LayoutBounds[] = [],
): LayoutBounds {
  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY
  const include = (candidate: LayoutBounds): void => {
    minX = Math.min(minX, candidate.x)
    minY = Math.min(minY, candidate.y)
    maxX = Math.max(maxX, candidate.x + candidate.width)
    maxY = Math.max(maxY, candidate.y + candidate.height)
  }
  for (const shape of shapes) {
    include(inflate(shape.bounds, SHAPE_VISUAL_MARGIN))
  }
  for (const label of cardinalityLabels) {
    include(inflate(label.bounds, LABEL_VISUAL_MARGIN))
  }
  for (const bounds of groupBounds) {
    include(inflate(bounds, SHAPE_VISUAL_MARGIN))
  }
  for (const connector of connectors) {
    for (const point of connector.points) {
      include(
        inflate(
          {
            x: point.x - 1,
            y: point.y - 1,
            width: 2,
            height: 2,
          },
          CONNECTOR_VISUAL_MARGIN,
        ),
      )
    }
    if (connector.roleLabel) {
      const labelPoint = midpoint(connector.points)
      const width = Math.max(28, connector.roleLabel.length * 7.2)
      include({
        x: labelPoint.x - width / 2 - CONNECTOR_VISUAL_MARGIN,
        y: labelPoint.y - 26,
        width: width + CONNECTOR_VISUAL_MARGIN * 2,
        height: ROLE_LABEL_HEIGHT + CONNECTOR_VISUAL_MARGIN * 2,
      })
    }
  }
  const hasContent = Number.isFinite(minX) && Number.isFinite(minY)
  return hasContent
    ? {
        x: round(minX - DIAGRAM_PADDING),
        y: round(minY - DIAGRAM_PADDING),
        width: round(Math.max(1, maxX - minX + DIAGRAM_PADDING * 2)),
        height: round(Math.max(1, maxY - minY + DIAGRAM_PADDING * 2)),
      }
    : { x: 0, y: 0, width: 800, height: 600 }
}

export function syncChenLayout(schema: SchemaDocument, layout: LayoutDocument): LayoutDocument {
  const sameDocument = layout.schemaDocumentId === schema.documentId
  const previousEntities = sameDocument
    ? indexBy(layout.entities ?? [], (item) => item.elementId)
    : new Map()
  const previousRelationships = sameDocument
    ? indexBy(layout.relationships ?? [], (item) => item.elementId)
    : new Map()
  const previousAttributes = sameDocument
    ? indexBy(layout.attributes ?? [], (item) => item.elementId)
    : new Map()
  const previousLabels = sameDocument
    ? indexBy(
        layout.cardinalityLabels ?? [],
        (item) => `${item.relationshipId}:${item.endpointIndex}`,
      )
    : new Map()

  const entities = entitiesOf(schema).map((entity, index) => {
    const previous = previousEntities.get(entity.id)
    return {
      elementId: entity.id,
      bounds:
        previous && validBounds(previous.bounds) ? previous.bounds : defaultEntityBounds(index),
      zIndex: zIndexOr(previous?.zIndex, 1),
    }
  })
  const entityBounds = new Map(entities.map((item) => [item.elementId, item.bounds]))

  const relationships = relationshipsOf(schema).map((relationship, index) => {
    const previous = previousRelationships.get(relationship.id)
    return {
      elementId: relationship.id,
      bounds:
        previous && validBounds(previous.bounds)
          ? previous.bounds
          : defaultRelationshipBounds(index),
      zIndex: zIndexOr(previous?.zIndex, 2),
    }
  })
  const relationshipBounds = new Map(relationships.map((item) => [item.elementId, item.bounds]))

  const entries = attributeEntries(schema)
  const entryById = new Map(entries.map((entry) => [entry.attribute.id, entry]))
  const ownerAttributeCounts = new Map<string, number>()
  const attributes = entries.map((entry) => {
    const ownerKey = `${entry.owner.kind}:${entry.owner.id}`
    const index = ownerAttributeCounts.get(ownerKey) ?? 0
    ownerAttributeCounts.set(ownerKey, index + 1)
    const previous = previousAttributes.get(entry.attribute.id)
    const fallback = defaultAttributeBounds(
      ownerBoundsFor(entry.owner, entityBounds, relationshipBounds),
      index,
    )
    return {
      elementId: entry.attribute.id,
      bounds: previous && validBounds(previous.bounds) ? previous.bounds : fallback,
      zIndex: zIndexOr(previous?.zIndex, 3),
    }
  })
  const attributeBounds = new Map(attributes.map((item) => [item.elementId, item.bounds]))

  const desiredConnectors: DesiredConnector[] = []
  for (const relationship of relationshipsOf(schema)) {
    const relationshipLayout = relationshipBounds.get(relationship.id)
    if (!relationshipLayout) {
      continue
    }
    for (const [endpointIndex, endpoint] of (relationship.endpoints ?? []).entries()) {
      const entityLayout = entityBounds.get(endpoint.entityId)
      if (!entityLayout) {
        continue
      }
      desiredConnectors.push({
        source: elementRef(endpoint.entityId),
        target: endpointRef(relationship.id, endpointIndex),
        sourceBounds: entityLayout,
        targetBounds: relationshipLayout,
        sourceShapeKind: 'entity',
        targetShapeKind: 'relationship',
        participation: endpoint.participation ?? null,
        cardinality: endpoint.cardinality ?? null,
        roleLabel: endpoint.roleLabel ?? null,
      })
    }
  }

  for (const entry of entries) {
    const attributeLayout = attributeBounds.get(entry.attribute.id)
    if (!attributeLayout) {
      continue
    }
    const parentEntry = entry.attribute.parentId
      ? entryById.get(entry.attribute.parentId)
      : undefined
    const useParent =
      parentEntry &&
      parentEntry.attribute.kind === 'composite' &&
      parentEntry.owner.kind === entry.owner.kind &&
      parentEntry.owner.id === entry.owner.id
    const sourceBounds = useParent
      ? attributeBounds.get(entry.attribute.parentId ?? '')
      : ownerBoundsFor(entry.owner, entityBounds, relationshipBounds)
    if (!sourceBounds) {
      continue
    }
    desiredConnectors.push({
      source: elementRef(useParent ? (entry.attribute.parentId ?? '') : entry.owner.id),
      target: elementRef(entry.attribute.id),
      sourceBounds,
      targetBounds: attributeLayout,
      sourceShapeKind: useParent ? 'attribute' : entry.owner.kind,
      targetShapeKind: 'attribute',
      participation: null,
      cardinality: null,
      roleLabel: null,
    })
  }

  interface EndpointPlacement {
    connectorIndex: number
    end: 'source' | 'target'
    elementId: string
    side: AnchorSide
    sortKey: number
    shapeKind: ShapeKind
  }

  const placements: EndpointPlacement[] = []
  const endpointSides: Array<{ source: AnchorSide; target: AnchorSide }> = desiredConnectors.map(
    (desired) => {
      const sourceSide = sideDirection(desired.sourceBounds, desired.targetBounds)
      const targetSide = sideDirection(desired.targetBounds, desired.sourceBounds)
      return { source: sourceSide, target: targetSide }
    },
  )

  desiredConnectors.forEach((desired, connectorIndex) => {
    const sides = endpointSides[connectorIndex]
    if (!sides) {
      return
    }
    const sourceElementId =
      desired.source.refKind === 'element'
        ? desired.source.elementId
        : desired.source.relationshipId
    const targetElementId =
      desired.target.refKind === 'element'
        ? desired.target.elementId
        : desired.target.relationshipId
    const sourceCenter = center(desired.targetBounds)
    const targetCenter = center(desired.sourceBounds)
    placements.push({
      connectorIndex,
      end: 'source',
      elementId: sourceElementId,
      side: sides.source,
      sortKey: anchorSortKey(sides.source, sourceCenter),
      shapeKind: desired.sourceShapeKind,
    })
    placements.push({
      connectorIndex,
      end: 'target',
      elementId: targetElementId,
      side: sides.target,
      sortKey: anchorSortKey(sides.target, targetCenter),
      shapeKind: desired.targetShapeKind,
    })
  })

  const grouped = new Map<string, EndpointPlacement[]>()
  for (const placement of placements) {
    if (placement.shapeKind === 'attribute') {
      continue
    }
    const key = `${placement.elementId}:${placement.side}`
    const group = grouped.get(key)
    if (group) {
      group.push(placement)
    } else {
      grouped.set(key, [placement])
    }
  }

  const anchorByEndpoint = new Map<string, AnchorAssignment>()
  for (const group of grouped.values()) {
    const sorted = [...group].sort((a, b) => {
      if (a.sortKey !== b.sortKey) {
        return a.sortKey - b.sortKey
      }
      if (a.connectorIndex !== b.connectorIndex) {
        return a.connectorIndex - b.connectorIndex
      }
      return a.end.localeCompare(b.end)
    })
    const offsets = distributedOffsets(sorted.length)
    sorted.forEach((placement, index) => {
      const offset = offsets[index] ?? 0.5
      const desired = desiredConnectors[placement.connectorIndex]
      if (!desired) {
        return
      }
      const endpoint: RouteEndpoint =
        placement.end === 'source'
          ? { bounds: desired.sourceBounds, shapeKind: desired.sourceShapeKind }
          : { bounds: desired.targetBounds, shapeKind: desired.targetShapeKind }
      anchorByEndpoint.set(`${placement.connectorIndex}:${placement.end}`, {
        side: placement.side,
        offset,
        point: shapeAnchorPoint(endpoint, placement.side, offset),
      })
    })
  }

  const connectors: ConnectorRoute[] = desiredConnectors.map((desired, connectorIndex) => {
    const sides = endpointSides[connectorIndex]
    const sourceSide = sides?.source ?? sideDirection(desired.sourceBounds, desired.targetBounds)
    const targetSide = sides?.target ?? sideDirection(desired.targetBounds, desired.sourceBounds)
    const sourceEndpoint: RouteEndpoint = {
      bounds: desired.sourceBounds,
      shapeKind: desired.sourceShapeKind,
    }
    const targetEndpoint: RouteEndpoint = {
      bounds: desired.targetBounds,
      shapeKind: desired.targetShapeKind,
    }
    const sourceBase =
      anchorByEndpoint.get(`${connectorIndex}:source`) ??
      ({
        side: sourceSide,
        offset: 0.5,
        point: shapeAnchorPoint(sourceEndpoint, sourceSide, 0.5),
      } satisfies AnchorAssignment)
    const targetBase =
      anchorByEndpoint.get(`${connectorIndex}:target`) ??
      ({
        side: targetSide,
        offset: 0.5,
        point: shapeAnchorPoint(targetEndpoint, targetSide, 0.5),
      } satisfies AnchorAssignment)

    const sourceToward =
      targetEndpoint.shapeKind === 'attribute' ? center(targetEndpoint.bounds) : targetBase.point
    const targetToward =
      sourceEndpoint.shapeKind === 'attribute' ? center(sourceEndpoint.bounds) : sourceBase.point

    const sourceAnchor: AnchorAssignment =
      sourceEndpoint.shapeKind === 'attribute'
        ? {
            side: sourceBase.side,
            offset: 0.5,
            point: ellipseBoundaryPoint(sourceEndpoint.bounds, sourceToward),
          }
        : sourceEndpoint.shapeKind === 'relationship'
          ? {
              side: sourceBase.side,
              offset: sourceBase.offset,
              point: diamondBoundaryPoint(sourceEndpoint.bounds, sourceToward),
            }
          : sourceBase
    const targetAnchor: AnchorAssignment =
      targetEndpoint.shapeKind === 'attribute'
        ? {
            side: targetBase.side,
            offset: 0.5,
            point: ellipseBoundaryPoint(targetEndpoint.bounds, targetToward),
          }
        : targetEndpoint.shapeKind === 'relationship'
          ? {
              side: targetBase.side,
              offset: targetBase.offset,
              point: diamondBoundaryPoint(targetEndpoint.bounds, targetToward),
            }
          : targetBase

    // Universal straight connector rule: every Chen connector is exactly two boundary points.
    // No bends, curves, elbows, orthogonal routing, or collision-avoidance detours.
    const start = sourceAnchor.point
    const end = targetAnchor.point
    const points =
      start.x === end.x && start.y === end.y
        ? [
            start,
            {
              x: end.x + (sourceAnchor.side === 'left' || sourceAnchor.side === 'right' ? 0 : 12),
              y: end.y + (sourceAnchor.side === 'left' || sourceAnchor.side === 'right' ? 12 : 0),
            },
          ]
        : [start, end]

    return {
      source: desired.source,
      target: desired.target,
      points,
      sourceAnchor: { side: sourceAnchor.side, offset: sourceAnchor.offset },
      targetAnchor: { side: targetAnchor.side, offset: targetAnchor.offset },
    }
  })

  const cardinalityLabels: CardinalityLabelLayout[] = []
  const labelObstacles: LayoutBounds[] = [
    ...entities.map((item) => item.bounds),
    ...relationships.map((item) => item.bounds),
    ...attributes.map((item) => item.bounds),
  ]
  for (const relationship of relationshipsOf(schema)) {
    const relationshipLayout = relationshipBounds.get(relationship.id)
    if (!relationshipLayout) {
      continue
    }
    for (const [endpointIndex, endpoint] of (relationship.endpoints ?? []).entries()) {
      const entityLayout = entityBounds.get(endpoint.entityId)
      if (!entityLayout) {
        continue
      }
      const key = `${relationship.id}:${endpointIndex}`
      const previous = previousLabels.get(key)
      const bounds =
        previous &&
        validBounds(previous.bounds) &&
        labelPlacementValid(relationshipLayout, entityLayout, previous.bounds, labelObstacles)
          ? previous.bounds
          : cardinalityLabelBounds(relationshipLayout, entityLayout, labelObstacles)
      cardinalityLabels.push({
        relationshipId: relationship.id,
        endpointIndex,
        bounds,
        zIndex: 4,
      })
      labelObstacles.push(bounds)
    }
  }

  const validElementIds = new Set<string>([
    ...entities.map((item) => item.elementId),
    ...relationships.map((item) => item.elementId),
    ...attributes.map((item) => item.elementId),
  ])
  const groups: LayoutDocument['groups'] = []
  const seenGroupIds = new Set<string>()
  const groupedMembers = new Set<string>()
  for (const group of sameDocument ? (layout.groups ?? []) : []) {
    if (!group || typeof group.groupId !== 'string' || seenGroupIds.has(group.groupId)) {
      continue
    }
    const memberIds = Array.from(
      new Set(
        (Array.isArray(group.memberIds) ? group.memberIds : []).filter(
          (memberId): memberId is string =>
            typeof memberId === 'string' &&
            validElementIds.has(memberId) &&
            !groupedMembers.has(memberId),
        ),
      ),
    )
    if (memberIds.length < 2) {
      continue
    }
    seenGroupIds.add(group.groupId)
    for (const memberId of memberIds) {
      groupedMembers.add(memberId)
    }
    groups.push({ groupId: group.groupId, memberIds })
  }

  const lockedElementIds = Array.from(
    new Set(
      (sameDocument ? (layout.lockedElementIds ?? []) : []).filter(
        (elementId): elementId is string =>
          typeof elementId === 'string' && validElementIds.has(elementId),
      ),
    ),
  )

  return {
    layoutVersion: CHEN_LAYOUT_VERSION,
    schemaDocumentId: schema.documentId,
    entities,
    relationships,
    attributes,
    connectors,
    cardinalityLabels,
    groups,
    lockedElementIds,
    viewport: validViewport(layout.viewport) ? layout.viewport : { zoom: 1, panX: 0, panY: 0 },
  }
}

export function buildChenDiagramModel(
  schema: SchemaDocument,
  layout: LayoutDocument,
): ChenDiagramModel {
  const synced = syncChenLayout(schema, layout)
  const entityById = new Map(entitiesOf(schema).map((entity) => [entity.id, entity]))
  const relationshipById = new Map(
    relationshipsOf(schema).map((relationship) => [relationship.id, relationship]),
  )
  const attributeById = new Map(
    attributeEntries(schema).map((entry) => [entry.attribute.id, entry]),
  )

  const shapes: DiagramShape[] = []
  for (const item of synced.entities ?? []) {
    const entity: Entity | undefined = entityById.get(item.elementId)
    if (!entity || !validBounds(item.bounds)) {
      continue
    }
    shapes.push({
      id: entity.id,
      kind: 'entity',
      name: entity.name,
      entityKind: entity.kind ?? 'strong',
      bounds: item.bounds,
    })
  }
  for (const item of synced.relationships ?? []) {
    const relationship: Relationship | undefined = relationshipById.get(item.elementId)
    if (!relationship || !validBounds(item.bounds)) {
      continue
    }
    shapes.push({
      id: relationship.id,
      kind: 'relationship',
      name: relationship.name,
      identifying: relationship.identifying === true,
      cardinalitySummary: getCardinalitySummary(relationship),
      bounds: item.bounds,
    })
  }
  for (const item of synced.attributes ?? []) {
    const entry = attributeById.get(item.elementId)
    if (!entry || !validBounds(item.bounds)) {
      continue
    }
    shapes.push({
      id: entry.attribute.id,
      kind: 'attribute',
      name: entry.attribute.name,
      attributeKind: entry.attribute.kind ?? 'simple',
      dataType: entry.attribute.dataType ?? 'VARCHAR',
      keyStatus: entry.attribute.keyStatus ?? 'none',
      ownerKind: entry.owner.kind,
      ownerId: entry.owner.id,
      parentId: entry.attribute.parentId ?? null,
      bounds: item.bounds,
    })
  }

  const connectors: DiagramConnector[] = []
  for (const connector of synced.connectors ?? []) {
    if (!validPoints(connector.points)) {
      continue
    }
    connectors.push({
      id: connectorId(connector.source, connector.target),
      source: connector.source,
      target: connector.target,
      points: connector.points,
      ...connectorMetadata(schema, connector),
    })
  }

  const cardinalityLabels: DiagramCardinalityLabel[] = []
  for (const label of synced.cardinalityLabels ?? []) {
    if (!validBounds(label.bounds)) {
      continue
    }
    const relationship = relationshipById.get(label.relationshipId)
    const endpoint = relationship?.endpoints?.[label.endpointIndex]
    if (!relationship || !endpoint || !endpoint.cardinality) {
      continue
    }
    cardinalityLabels.push({
      relationshipId: label.relationshipId,
      endpointIndex: label.endpointIndex,
      text: endpoint.cardinality,
      bounds: label.bounds,
    })
  }

  const shapeById = new Map(shapes.map((shape) => [shape.id, shape]))
  const groupBounds: LayoutBounds[] = []
  for (const group of synced.groups ?? []) {
    const members = (group.memberIds ?? [])
      .map((memberId) => shapeById.get(memberId))
      .filter((shape): shape is DiagramShape => Boolean(shape))
    if (members.length < 2) {
      continue
    }
    const padding = 12
    const minX = Math.min(...members.map((shape) => shape.bounds.x)) - padding
    const minY = Math.min(...members.map((shape) => shape.bounds.y)) - padding
    const maxX = Math.max(...members.map((shape) => shape.bounds.x + shape.bounds.width)) + padding
    const maxY = Math.max(...members.map((shape) => shape.bounds.y + shape.bounds.height)) + padding
    groupBounds.push({ x: minX, y: minY, width: maxX - minX, height: maxY - minY })
  }

  const viewBox = computeChenViewBox(shapes, connectors, cardinalityLabels, groupBounds)

  return {
    shapes,
    connectors,
    cardinalityLabels,
    viewBox,
    viewport: synced.viewport,
  }
}
