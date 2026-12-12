import ELK, { type ElkExtendedEdge, type ElkNode } from 'elkjs/lib/elk.bundled.js'
import {
  attributesOfEntity,
  attributesOfRelationship,
  entitiesOf,
  relationshipsOf,
} from '../schema/selectors'
import type {
  Attribute,
  LayoutBounds,
  LayoutDocument,
  LayoutPoint,
  SchemaDocument,
  SchemaOwner,
} from '../schema/types'
import {
  ATTRIBUTE_HEIGHT,
  ATTRIBUTE_WIDTH,
  ENTITY_HEIGHT,
  ENTITY_WIDTH,
  RELATIONSHIP_HEIGHT,
  RELATIONSHIP_WIDTH,
  cardinalityLabelBounds,
  syncChenLayout,
} from './chen'
import { ATTRIBUTE_Z_INDEX, ENTITY_Z_INDEX, RELATIONSHIP_Z_INDEX, isManuallyPinned } from './pins'

export type ElkLayoutGraph = ElkNode
export type ElkLayoutEngine = (graph: ElkLayoutGraph) => Promise<ElkLayoutGraph>

export interface ElkLayoutResult {
  layout: LayoutDocument
  usedElk: boolean
  message: string | null
}

type Branch = 'top' | 'bottom' | 'left' | 'right'

interface AttributeEntry {
  attribute: Attribute
  owner: SchemaOwner
}

interface CoreBounds {
  entities: Map<string, LayoutBounds>
  relationships: Map<string, LayoutBounds>
}

interface ConnectorCorridor {
  ownerKeys: string[]
  from: LayoutPoint
  to: LayoutPoint
}

const ATTRIBUTE_GAP = 44
const ATTRIBUTE_COLUMN_GAP = 20
const OVERLAP_MARGIN = 12
const CORRIDOR_MARGIN = 4
const MAX_CANDIDATE_RING = 5
const CORE_LAYOUT_PADDING = 40
const COMPONENT_SPACING = 140
const LAYER_SPACING = 280
const NODE_SPACING = 180
const PINNED_NODE_MARGIN = 24
const PINNED_NODE_SHIFT = 40

const elk = new ELK()

const defaultElkEngine: ElkLayoutEngine = async (graph) =>
  (await elk.layout(graph)) as ElkLayoutGraph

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

function center(bounds: LayoutBounds): LayoutPoint {
  return {
    x: bounds.x + bounds.width / 2,
    y: bounds.y + bounds.height / 2,
  }
}

function ownerKey(owner: SchemaOwner): string {
  return `${owner.kind}:${owner.id}`
}

function bounds(x: number, y: number, width: number, height: number): LayoutBounds {
  return { x: round(x), y: round(y), width, height }
}

function offsetsForRing(ring: number): number[] {
  if (ring === 0) {
    return [0]
  }
  const result = [0]
  for (let offset = 1; offset <= ring; offset += 1) {
    result.push(-offset, offset)
  }
  return result
}

function candidatePositions(anchor: LayoutBounds, branches: readonly Branch[]): LayoutBounds[] {
  const result: LayoutBounds[] = []
  for (const branch of branches) {
    for (let ring = 0; ring <= MAX_CANDIDATE_RING; ring += 1) {
      for (const offset of offsetsForRing(ring)) {
        const anchorCenter = center(anchor)
        if (branch === 'top' || branch === 'bottom') {
          const x =
            anchorCenter.x - ATTRIBUTE_WIDTH / 2 + offset * (ATTRIBUTE_WIDTH + ATTRIBUTE_COLUMN_GAP)
          const y =
            branch === 'top'
              ? anchor.y - ATTRIBUTE_GAP - ATTRIBUTE_HEIGHT - ring * (ATTRIBUTE_HEIGHT + 16)
              : anchor.y + anchor.height + ATTRIBUTE_GAP + ring * (ATTRIBUTE_HEIGHT + 16)
          result.push(bounds(x, y, ATTRIBUTE_WIDTH, ATTRIBUTE_HEIGHT))
        } else {
          const x =
            branch === 'left'
              ? anchor.x -
                ATTRIBUTE_GAP -
                ATTRIBUTE_WIDTH -
                ring * (ATTRIBUTE_WIDTH + ATTRIBUTE_COLUMN_GAP)
              : anchor.x +
                anchor.width +
                ATTRIBUTE_GAP +
                ring * (ATTRIBUTE_WIDTH + ATTRIBUTE_COLUMN_GAP)
          const y = anchorCenter.y - ATTRIBUTE_HEIGHT / 2 + offset * (ATTRIBUTE_HEIGHT + 16)
          result.push(bounds(x, y, ATTRIBUTE_WIDTH, ATTRIBUTE_HEIGHT))
        }
      }
    }
  }
  return result
}

function branchFromCenter(owner: LayoutBounds, anchor: LayoutBounds): Branch {
  const ownerCenter = center(owner)
  const anchorCenter = center(anchor)
  const dx = anchorCenter.x - ownerCenter.x
  const dy = anchorCenter.y - ownerCenter.y
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'right' : 'left'
  }
  return dy >= 0 ? 'bottom' : 'top'
}

function otherBranches(branch: Branch): Branch[] {
  const all: Branch[] = ['bottom', 'top', 'left', 'right']
  return all.filter((item) => item !== branch)
}

function inflate(value: LayoutBounds, amount: number): LayoutBounds {
  return {
    x: value.x - amount,
    y: value.y - amount,
    width: value.width + amount * 2,
    height: value.height + amount * 2,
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

function segmentIntersectsRect(from: LayoutPoint, to: LayoutPoint, rect: LayoutBounds): boolean {
  const expanded = inflate(rect, CORRIDOR_MARGIN)
  let lower = 0
  let upper = 1
  const deltas = [
    { origin: from.x, delta: to.x - from.x, min: expanded.x, max: expanded.x + expanded.width },
    { origin: from.y, delta: to.y - from.y, min: expanded.y, max: expanded.y + expanded.height },
  ]
  for (const axis of deltas) {
    if (axis.delta === 0) {
      if (axis.origin < axis.min || axis.origin > axis.max) {
        return false
      }
      continue
    }
    const first = (axis.min - axis.origin) / axis.delta
    const second = (axis.max - axis.origin) / axis.delta
    const entry = Math.min(first, second)
    const exit = Math.max(first, second)
    lower = Math.max(lower, entry)
    upper = Math.min(upper, exit)
    if (lower > upper) {
      return false
    }
  }
  return true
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

function cardinalitySlots(schema: SchemaDocument, core: CoreBounds): LayoutBounds[] {
  const result: LayoutBounds[] = []
  const obstacles = [...core.entities.values(), ...core.relationships.values()]
  for (const relationship of relationshipsOf(schema)) {
    const relationshipBounds = core.relationships.get(relationship.id)
    if (!relationshipBounds) {
      continue
    }
    for (const endpoint of relationship.endpoints ?? []) {
      const entityBounds = core.entities.get(endpoint.entityId)
      if (!entityBounds) {
        continue
      }
      const slot = cardinalityLabelBounds(relationshipBounds, entityBounds, obstacles)
      result.push(slot)
      obstacles.push(slot)
    }
  }
  return result
}

function chooseBounds(
  candidates: LayoutBounds[],
  anchor: LayoutBounds,
  owner: SchemaOwner,
  occupied: LayoutBounds[],
  corridors: ConnectorCorridor[],
): LayoutBounds {
  const anchorCenter = center(anchor)
  let best = candidates[0]
  let bestScore = Number.POSITIVE_INFINITY
  const key = ownerKey(owner)
  for (const candidate of candidates) {
    const candidateCenter = center(candidate)
    let overlap = 0
    for (const rect of occupied) {
      overlap += overlapArea(inflate(candidate, OVERLAP_MARGIN), rect)
    }
    let corridorHits = 0
    for (const corridor of corridors) {
      if (corridor.ownerKeys.includes(key)) {
        continue
      }
      if (segmentIntersectsRect(corridor.from, corridor.to, candidate)) {
        corridorHits += 1
      }
    }
    const distance =
      Math.abs(candidateCenter.x - anchorCenter.x) + Math.abs(candidateCenter.y - anchorCenter.y)
    const score = overlap * 1000 + corridorHits * 100 + distance * 0.05
    if (score < bestScore) {
      best = candidate
      bestScore = score
    }
  }
  return best ?? anchor
}

function connectorCorridors(schema: SchemaDocument, core: CoreBounds): ConnectorCorridor[] {
  const result: ConnectorCorridor[] = []
  for (const relationship of relationshipsOf(schema)) {
    const relationshipBounds = core.relationships.get(relationship.id)
    if (!relationshipBounds) {
      continue
    }
    for (const endpoint of relationship.endpoints ?? []) {
      const entityBounds = core.entities.get(endpoint.entityId)
      if (!entityBounds) {
        continue
      }
      result.push({
        ownerKeys: [`entity:${endpoint.entityId}`, `relationship:${relationship.id}`],
        from: center(entityBounds),
        to: center(relationshipBounds),
      })
    }
  }
  return result
}

function readPinnedCore(layout: LayoutDocument): CoreBounds {
  const entities = new Map<string, LayoutBounds>()
  for (const item of layout.entities ?? []) {
    if (isManuallyPinned(item) && validBounds(item.bounds)) {
      entities.set(item.elementId, item.bounds)
    }
  }
  const relationships = new Map<string, LayoutBounds>()
  for (const item of layout.relationships ?? []) {
    if (isManuallyPinned(item) && validBounds(item.bounds)) {
      relationships.set(item.elementId, item.bounds)
    }
  }
  return { entities, relationships }
}

function readPinnedAttributes(layout: LayoutDocument): Map<string, LayoutBounds> {
  const result = new Map<string, LayoutBounds>()
  for (const item of layout.attributes ?? []) {
    if (isManuallyPinned(item) && validBounds(item.bounds)) {
      result.set(item.elementId, item.bounds)
    }
  }
  return result
}

function resolveCoreBounds(candidate: LayoutBounds, obstacles: LayoutBounds[]): LayoutBounds {
  let result = candidate
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const hit = obstacles.find(
      (obstacle) => overlapArea(inflate(obstacle, PINNED_NODE_MARGIN), result) > 0,
    )
    if (!hit) {
      break
    }
    const currentCenter = center(result)
    const obstacleCenter = center(hit)
    const dx = currentCenter.x - obstacleCenter.x
    const dy = currentCenter.y - obstacleCenter.y
    const step = PINNED_NODE_SHIFT * (attempt + 1)
    result =
      Math.abs(dx) >= Math.abs(dy)
        ? bounds(result.x + (dx >= 0 ? step : -step), result.y, result.width, result.height)
        : bounds(result.x, result.y + (dy >= 0 ? step : -step), result.width, result.height)
  }
  return result
}

function placeAttributes(
  schema: SchemaDocument,
  core: CoreBounds,
  pinned: Map<string, LayoutBounds>,
): Map<string, LayoutBounds> {
  const entries = attributeEntries(schema)
  const entriesById = new Map(entries.map((entry) => [entry.attribute.id, entry]))
  const ownerBounds = new Map<string, LayoutBounds>()
  for (const [id, value] of core.entities) {
    ownerBounds.set(`entity:${id}`, value)
  }
  for (const [id, value] of core.relationships) {
    ownerBounds.set(`relationship:${id}`, value)
  }

  const occupied = [
    ...core.entities.values(),
    ...core.relationships.values(),
    ...cardinalitySlots(schema, core),
    ...pinned.values(),
  ]
  const corridors = connectorCorridors(schema, core)
  const assigned = new Map<string, LayoutBounds>(pinned)

  const roots = entries.filter((entry) => {
    if (assigned.has(entry.attribute.id)) {
      return false
    }
    const parent = entry.attribute.parentId ? entriesById.get(entry.attribute.parentId) : undefined
    return !parent || ownerKey(parent.owner) !== ownerKey(entry.owner)
  })
  for (const entry of roots) {
    const owner = ownerBounds.get(ownerKey(entry.owner))
    if (!owner) {
      continue
    }
    const branches =
      entry.owner.kind === 'entity'
        ? (['bottom', 'top', 'left', 'right'] as const)
        : (['top', 'bottom', 'left', 'right'] as const)
    const chosen = chooseBounds(
      candidatePositions(owner, branches),
      owner,
      entry.owner,
      occupied,
      corridors,
    )
    assigned.set(entry.attribute.id, chosen)
    occupied.push(chosen)
  }

  const childrenByParent = new Map<string, AttributeEntry[]>()
  for (const entry of entries) {
    const parentId = entry.attribute.parentId
    if (!parentId || assigned.has(entry.attribute.id)) {
      continue
    }
    const parent = entriesById.get(parentId)
    if (!parent || ownerKey(parent.owner) !== ownerKey(entry.owner)) {
      continue
    }
    const children = childrenByParent.get(parentId) ?? []
    children.push(entry)
    childrenByParent.set(parentId, children)
  }

  for (const [parentId, children] of childrenByParent) {
    const parentBounds = assigned.get(parentId)
    const parentEntry = entriesById.get(parentId)
    if (!parentBounds || !parentEntry) {
      continue
    }
    const ownerBoundsForParent = ownerBounds.get(ownerKey(parentEntry.owner))
    if (!ownerBoundsForParent) {
      continue
    }
    const primary = branchFromCenter(ownerBoundsForParent, parentBounds)
    const branches = [primary, ...otherBranches(primary)]
    for (const child of children) {
      const chosen = chooseBounds(
        candidatePositions(parentBounds, branches),
        parentBounds,
        child.owner,
        occupied,
        corridors,
      )
      assigned.set(child.attribute.id, chosen)
      occupied.push(chosen)
    }
  }

  return assigned
}

export function createElkGraph(schema: SchemaDocument): ElkLayoutGraph {
  const children: ElkNode[] = [
    ...entitiesOf(schema).map((entity) => ({
      id: entity.id,
      width: ENTITY_WIDTH,
      height: ENTITY_HEIGHT,
    })),
    ...relationshipsOf(schema).map((relationship) => ({
      id: relationship.id,
      width: RELATIONSHIP_WIDTH,
      height: RELATIONSHIP_HEIGHT,
    })),
  ]
  const edges: ElkExtendedEdge[] = []
  for (const relationship of relationshipsOf(schema)) {
    for (const [index, endpoint] of (relationship.endpoints ?? []).entries()) {
      edges.push({
        id: `edge:${relationship.id}:${index}`,
        sources: [endpoint.entityId],
        targets: [relationship.id],
      })
    }
  }
  return {
    id: `root:${schema.documentId}`,
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.randomSeed': '1',
      'elk.padding': `[top=${CORE_LAYOUT_PADDING},left=${CORE_LAYOUT_PADDING},bottom=${CORE_LAYOUT_PADDING},right=${CORE_LAYOUT_PADDING}]`,
      'elk.spacing.nodeNode': String(NODE_SPACING),
      'elk.spacing.componentComponent': String(COMPONENT_SPACING),
      'elk.layered.spacing.nodeNodeBetweenLayers': String(LAYER_SPACING),
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      'elk.layered.cycleBreaking.strategy': 'GREEDY',
      'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
    },
    children,
    edges,
  }
}

function readCoreBounds(schema: SchemaDocument, graph: ElkLayoutGraph): CoreBounds {
  const nodes = new Map(
    (graph.children ?? [])
      .filter((node) => finite(node.x) && finite(node.y))
      .map((node) => [node.id, node]),
  )
  const entities = new Map<string, LayoutBounds>()
  for (const entity of entitiesOf(schema)) {
    const node = nodes.get(entity.id)
    if (!node || !finite(node.x) || !finite(node.y)) {
      throw new Error('ELK did not return a valid entity position.')
    }
    entities.set(entity.id, bounds(node.x, node.y, ENTITY_WIDTH, ENTITY_HEIGHT))
  }
  const relationships = new Map<string, LayoutBounds>()
  for (const relationship of relationshipsOf(schema)) {
    const node = nodes.get(relationship.id)
    if (!node || !finite(node.x) || !finite(node.y)) {
      throw new Error('ELK did not return a valid relationship position.')
    }
    relationships.set(
      relationship.id,
      bounds(node.x, node.y, RELATIONSHIP_WIDTH, RELATIONSHIP_HEIGHT),
    )
  }
  return { entities, relationships }
}

export function applyElkGraphToLayout(
  schema: SchemaDocument,
  baseLayout: LayoutDocument,
  graph: ElkLayoutGraph,
): LayoutDocument {
  const synced = syncChenLayout(schema, baseLayout)
  const elkCore = readCoreBounds(schema, graph)
  const pinnedCore = readPinnedCore(synced)
  const pinnedAttributes = readPinnedAttributes(synced)
  const obstacles = [...pinnedCore.entities.values(), ...pinnedCore.relationships.values()]
  const core: CoreBounds = { entities: new Map(), relationships: new Map() }
  for (const [id, candidate] of elkCore.entities) {
    const pinned = pinnedCore.entities.get(id)
    const next = pinned ?? resolveCoreBounds(candidate, obstacles)
    core.entities.set(id, next)
    obstacles.push(next)
  }
  for (const [id, candidate] of elkCore.relationships) {
    const pinned = pinnedCore.relationships.get(id)
    const next = pinned ?? resolveCoreBounds(candidate, obstacles)
    core.relationships.set(id, next)
    obstacles.push(next)
  }
  const attributes = placeAttributes(schema, core, pinnedAttributes)

  const entities = (synced.entities ?? []).map((item) => {
    if (pinnedCore.entities.has(item.elementId)) {
      return item
    }
    const next = core.entities.get(item.elementId)
    return next ? { ...item, bounds: next, zIndex: ENTITY_Z_INDEX } : item
  })
  const relationships = (synced.relationships ?? []).map((item) => {
    if (pinnedCore.relationships.has(item.elementId)) {
      return item
    }
    const next = core.relationships.get(item.elementId)
    return next ? { ...item, bounds: next, zIndex: RELATIONSHIP_Z_INDEX } : item
  })
  const attributeLayouts = (synced.attributes ?? []).map((item) => {
    if (pinnedAttributes.has(item.elementId)) {
      return item
    }
    const next = attributes.get(item.elementId)
    return next ? { ...item, bounds: next, zIndex: ATTRIBUTE_Z_INDEX } : item
  })

  return syncChenLayout(schema, {
    ...synced,
    schemaDocumentId: schema.documentId,
    entities,
    relationships,
    attributes: attributeLayouts,
    connectors: [],
    cardinalityLabels: [],
  })
}

export async function layoutSchemaWithElk(
  schema: SchemaDocument,
  baseLayout: LayoutDocument,
  engine: ElkLayoutEngine = defaultElkEngine,
): Promise<ElkLayoutResult> {
  const fallback = syncChenLayout(schema, baseLayout)
  const hasCoreElements = entitiesOf(schema).length > 0 || relationshipsOf(schema).length > 0
  if (!hasCoreElements) {
    return { layout: fallback, usedElk: false, message: null }
  }
  try {
    const graph = createElkGraph(schema)
    const result = await engine(graph)
    return {
      layout: applyElkGraphToLayout(schema, fallback, result),
      usedElk: true,
      message: null,
    }
  } catch {
    return {
      layout: fallback,
      usedElk: false,
      message: 'Automatic layout could not be completed. The existing layout was preserved.',
    }
  }
}
