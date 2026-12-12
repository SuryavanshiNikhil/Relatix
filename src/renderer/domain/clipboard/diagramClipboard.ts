import { createId } from '../schema/factories'
import {
  attributesOfEntity,
  attributesOfRelationship,
  entitiesOf,
  identifyingRelationshipForWeak,
  relationshipsOf,
} from '../schema/selectors'
import type {
  Attribute,
  Entity,
  LayoutBounds,
  LayoutDocument,
  Relationship,
  SchemaDocument,
} from '../schema/types'

export interface ClipboardPasteResult {
  schema: SchemaDocument
  layout: LayoutDocument
  createdIds: string[]
}

export interface DiagramClipboardSnapshot {
  version: 1
  entities: Entity[]
  relationships: Relationship[]
  entityLayouts: Array<{ elementId: string; bounds: LayoutBounds | null | undefined }>
  relationshipLayouts: Array<{ elementId: string; bounds: LayoutBounds | null | undefined }>
  attributeLayouts: Array<{ elementId: string; bounds: LayoutBounds | null | undefined }>
  pasteCount: number
}

const PASTE_OFFSET = { x: 24, y: 24 }

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function uniqueEntityName(schema: SchemaDocument, base: string, extraTaken: Set<string>): string {
  const taken = new Set(
    entitiesOf(schema)
      .map((entity) => entity.name.toLowerCase())
      .concat([...extraTaken].map((name) => name.toLowerCase())),
  )
  let candidate = `${base} Copy`
  if (!taken.has(candidate.toLowerCase())) return candidate
  for (let index = 2; index < 1000; index += 1) {
    candidate = `${base} Copy ${index}`
    if (!taken.has(candidate.toLowerCase())) return candidate
  }
  return `${base} ${createId().slice(0, 8)}`
}

function fkEntityIdOf(attribute: Attribute): string | null {
  return (
    (attribute as Attribute & { foreignKeyEntityId?: string | null }).foreignKeyEntityId ?? null
  )
}

function fkAttributeIdOf(attribute: Attribute): string | null {
  return (
    (attribute as Attribute & { foreignKeyAttributeId?: string | null }).foreignKeyAttributeId ??
    null
  )
}

function withFk(
  attribute: Attribute,
  foreignKeyEntityId: string | null,
  foreignKeyAttributeId: string | null,
): Attribute {
  return {
    ...attribute,
    foreignKeyEntityId,
    foreignKeyAttributeId,
  } as Attribute
}

function cloneBounds(bounds: LayoutBounds, offset: { x: number; y: number }): LayoutBounds {
  return { ...bounds, x: bounds.x + offset.x, y: bounds.y + offset.y }
}

function collectSelectedAttributeIds(
  schema: SchemaDocument,
  selectedIds: ReadonlySet<string>,
): Set<string> {
  const selectedAttributeIds = new Set<string>()
  for (const entity of entitiesOf(schema)) {
    for (const attribute of attributesOfEntity(entity)) {
      if (selectedIds.has(attribute.id)) selectedAttributeIds.add(attribute.id)
    }
  }
  for (const relationship of relationshipsOf(schema)) {
    for (const attribute of attributesOfRelationship(relationship)) {
      if (selectedIds.has(attribute.id)) selectedAttributeIds.add(attribute.id)
    }
  }
  return selectedAttributeIds
}

function remapAttributeIds(attributes: Attribute[], idMap: Map<string, string>): Attribute[] {
  const localIdMap = new Map<string, string>()
  for (const attribute of attributes) {
    localIdMap.set(attribute.id, createId())
  }
  return attributes.map((attribute) => {
    const newId = localIdMap.get(attribute.id) ?? createId()
    idMap.set(attribute.id, newId)
    const parentId =
      attribute.parentId && localIdMap.has(attribute.parentId)
        ? (localIdMap.get(attribute.parentId) ?? null)
        : null
    return withFk(
      { ...attribute, id: newId, parentId } as Attribute,
      fkEntityIdOf(attribute),
      fkAttributeIdOf(attribute),
    )
  })
}

function schemaHasEntity(schema: SchemaDocument, entityId: string): boolean {
  return entitiesOf(schema).some((entity) => entity.id === entityId)
}

function schemaHasAttribute(schema: SchemaDocument, attributeId: string): boolean {
  for (const entity of entitiesOf(schema)) {
    if (attributesOfEntity(entity).some((attribute) => attribute.id === attributeId)) return true
  }
  for (const relationship of relationshipsOf(schema)) {
    if (attributesOfRelationship(relationship).some((attribute) => attribute.id === attributeId)) {
      return true
    }
  }
  return false
}

function sanitizeFk(
  attribute: Attribute,
  idMap: Map<string, string>,
  destinationSchema: SchemaDocument,
): Attribute {
  const fkEntityId = fkEntityIdOf(attribute)
  const fkAttributeId = fkAttributeIdOf(attribute)
  if (!fkEntityId && !fkAttributeId) {
    return attribute
  }

  const mappedEntity = fkEntityId ? idMap.get(fkEntityId) : undefined
  const mappedAttribute = fkAttributeId ? idMap.get(fkAttributeId) : undefined
  const nextEntityId =
    mappedEntity ??
    (fkEntityId && schemaHasEntity(destinationSchema, fkEntityId) ? fkEntityId : null)
  const nextAttributeId =
    mappedAttribute ??
    (fkAttributeId && schemaHasAttribute(destinationSchema, fkAttributeId) ? fkAttributeId : null)

  if (!nextEntityId || !nextAttributeId) {
    return withFk(attribute, null, null)
  }
  return withFk(attribute, nextEntityId, nextAttributeId)
}

function layoutBoundsFor(
  items: Array<{ elementId: string; bounds?: LayoutBounds | null }> | undefined,
  elementId: string,
): LayoutBounds | null | undefined {
  return (items ?? []).find((item) => item.elementId === elementId)?.bounds
}

export class DiagramClipboard {
  private snapshot: DiagramClipboardSnapshot | null = null

  clear(): void {
    this.snapshot = null
  }

  hasContent(): boolean {
    return this.snapshot !== null
  }

  copy(
    schema: SchemaDocument,
    layout: LayoutDocument,
    selectedIds: ReadonlySet<string>,
  ): { ok: true } | { ok: false; message: string } {
    if (selectedIds.size === 0) {
      return { ok: false, message: 'Select at least one diagram element to copy.' }
    }

    const selectedEntityIds = new Set(
      entitiesOf(schema)
        .filter((entity) => selectedIds.has(entity.id))
        .map((entity) => entity.id),
    )
    const selectedRelationshipIds = new Set(
      relationshipsOf(schema)
        .filter((relationship) => selectedIds.has(relationship.id))
        .map((relationship) => relationship.id),
    )
    const selectedAttributeIds = collectSelectedAttributeIds(schema, selectedIds)

    for (const entity of entitiesOf(schema)) {
      for (const attribute of attributesOfEntity(entity)) {
        if (selectedAttributeIds.has(attribute.id) && !selectedEntityIds.has(entity.id)) {
          return {
            ok: false,
            message:
              'Attribute-only copy is not allowed without its owner entity. Select the owner entity or copy the entity.',
          }
        }
      }
    }
    for (const relationship of relationshipsOf(schema)) {
      for (const attribute of attributesOfRelationship(relationship)) {
        if (
          selectedAttributeIds.has(attribute.id) &&
          !selectedRelationshipIds.has(relationship.id)
        ) {
          return {
            ok: false,
            message:
              'Attribute-only copy is not allowed without its owner relationship. Select the owner relationship or copy the relationship.',
          }
        }
      }
    }

    for (const relationship of relationshipsOf(schema)) {
      if (!selectedRelationshipIds.has(relationship.id)) continue
      const endpointEntityIds = (relationship.endpoints ?? []).map((endpoint) => endpoint.entityId)
      if (endpointEntityIds.some((id) => !selectedEntityIds.has(id))) {
        return {
          ok: false,
          message:
            'Cannot copy a relationship unless both connected entities are included in the selection.',
        }
      }
    }

    for (const entity of entitiesOf(schema)) {
      if (!selectedEntityIds.has(entity.id) || entity.kind !== 'weak') continue
      const identifying = identifyingRelationshipForWeak(schema, entity.id)
      if (!identifying || !selectedRelationshipIds.has(identifying.id)) {
        return {
          ok: false,
          message:
            'Cannot copy a weak entity unless its identifying relationship and owner entity are included.',
        }
      }
      const ownerIncluded = (identifying.endpoints ?? []).some(
        (endpoint) => endpoint.entityId !== entity.id && selectedEntityIds.has(endpoint.entityId),
      )
      if (!ownerIncluded) {
        return {
          ok: false,
          message:
            'Cannot copy a weak entity unless its identifying relationship and owner entity are included.',
        }
      }
    }

    const entities = entitiesOf(schema)
      .filter((entity) => selectedEntityIds.has(entity.id))
      .map((entity) => deepClone({ ...entity, attributes: attributesOfEntity(entity) }))

    const relationships = relationshipsOf(schema)
      .filter((relationship) => selectedRelationshipIds.has(relationship.id))
      .map((relationship) =>
        deepClone({ ...relationship, attributes: attributesOfRelationship(relationship) }),
      )

    if (entities.length === 0 && relationships.length === 0) {
      return { ok: false, message: 'The current selection cannot be copied safely.' }
    }

    this.snapshot = {
      version: 1,
      entities,
      relationships,
      entityLayouts: entities.map((entity) => ({
        elementId: entity.id,
        bounds: deepClone(layoutBoundsFor(layout.entities, entity.id)),
      })),
      relationshipLayouts: relationships.map((relationship) => ({
        elementId: relationship.id,
        bounds: deepClone(layoutBoundsFor(layout.relationships, relationship.id)),
      })),
      attributeLayouts: [],
      pasteCount: 0,
    }
    const attrLayouts: Array<{ elementId: string; bounds: LayoutBounds | null | undefined }> = []
    for (const entity of entities) {
      for (const attribute of attributesOfEntity(entity)) {
        attrLayouts.push({
          elementId: attribute.id,
          bounds: deepClone(layoutBoundsFor(layout.attributes, attribute.id)),
        })
      }
    }
    for (const relationship of relationships) {
      for (const attribute of attributesOfRelationship(relationship)) {
        attrLayouts.push({
          elementId: attribute.id,
          bounds: deepClone(layoutBoundsFor(layout.attributes, attribute.id)),
        })
      }
    }
    this.snapshot.attributeLayouts = attrLayouts

    return { ok: true }
  }

  paste(
    schema: SchemaDocument,
    layout: LayoutDocument,
  ): { ok: true; result: ClipboardPasteResult } | { ok: false; message: string } {
    if (!this.snapshot) {
      return { ok: false, message: 'Nothing to paste. Copy diagram elements first.' }
    }

    const snapshot = deepClone(this.snapshot)
    snapshot.pasteCount += 1
    this.snapshot.pasteCount = snapshot.pasteCount
    const offset = {
      x: PASTE_OFFSET.x * snapshot.pasteCount,
      y: PASTE_OFFSET.y * snapshot.pasteCount,
    }

    const idMap = new Map<string, string>()
    const createdIds: string[] = []
    const extraEntityNames = new Set<string>()

    const clonedEntities: Entity[] = snapshot.entities.map((entity) => {
      const newId = createId()
      idMap.set(entity.id, newId)
      const attributes = remapAttributeIds(attributesOfEntity(entity), idMap)
      const name = uniqueEntityName(schema, entity.name, extraEntityNames)
      extraEntityNames.add(name)
      createdIds.push(newId)
      for (const attribute of attributes) createdIds.push(attribute.id)
      return { ...entity, id: newId, name, attributes }
    })

    const clonedRelationships: Relationship[] = []
    for (const relationship of snapshot.relationships) {
      const endpoints = (relationship.endpoints ?? []).map((endpoint) => {
        const mappedEntityId = idMap.get(endpoint.entityId)
        if (!mappedEntityId) return null
        return { ...endpoint, entityId: mappedEntityId }
      })
      if (endpoints.some((endpoint) => endpoint === null)) {
        return {
          ok: false,
          message: 'Cannot paste relationship because a connected entity reference is invalid.',
        }
      }
      const newId = createId()
      idMap.set(relationship.id, newId)
      const attributes = remapAttributeIds(attributesOfRelationship(relationship), idMap)
      createdIds.push(newId)
      for (const attribute of attributes) createdIds.push(attribute.id)
      clonedRelationships.push({
        ...relationship,
        id: newId,
        endpoints: endpoints as Relationship['endpoints'],
        attributes,
      })
    }

    const nextEntities = [
      ...entitiesOf(schema),
      ...clonedEntities.map((entity) => ({
        ...entity,
        attributes: attributesOfEntity(entity).map((attribute) =>
          sanitizeFk(attribute, idMap, schema),
        ),
      })),
    ]
    const nextRelationships = [
      ...relationshipsOf(schema),
      ...clonedRelationships.map((relationship) => ({
        ...relationship,
        attributes: attributesOfRelationship(relationship).map((attribute) =>
          sanitizeFk(attribute, idMap, schema),
        ),
      })),
    ]

    const nextLayout: LayoutDocument = {
      ...layout,
      entities: [...(layout.entities ?? [])],
      relationships: [...(layout.relationships ?? [])],
      attributes: [...(layout.attributes ?? [])],
    }

    const entityLayoutBySource = new Map(
      snapshot.entityLayouts.map((item) => [item.elementId, item.bounds]),
    )
    const relationshipLayoutBySource = new Map(
      snapshot.relationshipLayouts.map((item) => [item.elementId, item.bounds]),
    )
    const attributeLayoutBySource = new Map(
      snapshot.attributeLayouts.map((item) => [item.elementId, item.bounds]),
    )

    for (const entity of clonedEntities) {
      const sourceId = [...idMap.entries()].find(([, mapped]) => mapped === entity.id)?.[0]
      const bounds = sourceId ? entityLayoutBySource.get(sourceId) : undefined
      if (bounds) {
        nextLayout.entities = [
          ...(nextLayout.entities ?? []),
          { elementId: entity.id, bounds: cloneBounds(bounds, offset), zIndex: 10 },
        ]
      }
      for (const attribute of attributesOfEntity(entity)) {
        const attrSourceId = [...idMap.entries()].find(([, mapped]) => mapped === attribute.id)?.[0]
        const attrBounds = attrSourceId ? attributeLayoutBySource.get(attrSourceId) : undefined
        if (attrBounds) {
          nextLayout.attributes = [
            ...(nextLayout.attributes ?? []),
            { elementId: attribute.id, bounds: cloneBounds(attrBounds, offset), zIndex: 10 },
          ]
        }
      }
    }

    for (const relationship of clonedRelationships) {
      const sourceId = [...idMap.entries()].find(([, mapped]) => mapped === relationship.id)?.[0]
      const bounds = sourceId ? relationshipLayoutBySource.get(sourceId) : undefined
      if (bounds) {
        nextLayout.relationships = [
          ...(nextLayout.relationships ?? []),
          { elementId: relationship.id, bounds: cloneBounds(bounds, offset), zIndex: 10 },
        ]
      }
      for (const attribute of attributesOfRelationship(relationship)) {
        const attrSourceId = [...idMap.entries()].find(([, mapped]) => mapped === attribute.id)?.[0]
        const attrBounds = attrSourceId ? attributeLayoutBySource.get(attrSourceId) : undefined
        if (attrBounds) {
          nextLayout.attributes = [
            ...(nextLayout.attributes ?? []),
            { elementId: attribute.id, bounds: cloneBounds(attrBounds, offset), zIndex: 10 },
          ]
        }
      }
    }

    return {
      ok: true,
      result: {
        schema: { ...schema, entities: nextEntities, relationships: nextRelationships },
        layout: nextLayout,
        createdIds,
      },
    }
  }
}
