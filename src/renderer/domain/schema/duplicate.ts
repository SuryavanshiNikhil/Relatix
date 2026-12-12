import { createId } from './factories'
import {
  attributesOfEntity,
  attributesOfRelationship,
  entitiesOf,
  identifyingRelationshipForWeak,
  relationshipsOf,
} from './selectors'
import type {
  Attribute,
  Entity,
  LayoutBounds,
  LayoutDocument,
  Relationship,
  SchemaDocument,
} from './types'

export interface DuplicateSelectionResult {
  schema: SchemaDocument
  layout: LayoutDocument
  createdIds: string[]
}

const DUPLICATE_OFFSET = { x: 24, y: 24 }

function cloneBounds(bounds: LayoutBounds | null | undefined): LayoutBounds | null | undefined {
  if (!bounds) return bounds
  return { ...bounds, x: bounds.x + DUPLICATE_OFFSET.x, y: bounds.y + DUPLICATE_OFFSET.y }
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

function uniqueAttributeName(existing: Attribute[], base: string, extraTaken: Set<string>): string {
  const taken = new Set(
    existing
      .map((attribute) => attribute.name.toLowerCase())
      .concat([...extraTaken].map((name) => name.toLowerCase())),
  )
  if (!taken.has(base.toLowerCase())) return base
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

function remapFk(attribute: Attribute, idMap: Map<string, string>): Attribute {
  const fkEntityId = fkEntityIdOf(attribute)
  const fkAttributeId = fkAttributeIdOf(attribute)
  const nextEntityId =
    fkEntityId && idMap.has(fkEntityId) ? (idMap.get(fkEntityId) ?? fkEntityId) : fkEntityId
  const nextAttributeId =
    fkAttributeId && idMap.has(fkAttributeId)
      ? (idMap.get(fkAttributeId) ?? fkAttributeId)
      : fkAttributeId
  if (nextEntityId === fkEntityId && nextAttributeId === fkAttributeId) {
    return attribute
  }
  return withFk(attribute, nextEntityId, nextAttributeId)
}

function cloneAttributesForOwner(
  attributes: Attribute[],
  idMap: Map<string, string>,
  existingOwnerAttrs: Attribute[],
  rename: boolean,
): Attribute[] {
  const localIdMap = new Map<string, string>()
  for (const attribute of attributes) {
    localIdMap.set(attribute.id, createId())
  }
  const extraNames = new Set<string>()
  return attributes.map((attribute) => {
    const newId = localIdMap.get(attribute.id) ?? createId()
    idMap.set(attribute.id, newId)
    const parentId =
      attribute.parentId && localIdMap.has(attribute.parentId)
        ? (localIdMap.get(attribute.parentId) ?? null)
        : null
    const name = rename
      ? uniqueAttributeName(existingOwnerAttrs, attribute.name, extraNames)
      : attribute.name
    if (rename) extraNames.add(name)
    return withFk(
      {
        ...attribute,
        id: newId,
        name,
        parentId,
      } as Attribute,
      fkEntityIdOf(attribute),
      fkAttributeIdOf(attribute),
    )
  })
}

function cloneEntity(entity: Entity, idMap: Map<string, string>, name: string): Entity {
  const newId = createId()
  idMap.set(entity.id, newId)
  return {
    ...entity,
    id: newId,
    name,
    attributes: cloneAttributesForOwner(attributesOfEntity(entity), idMap, [], false),
  }
}

function cloneRelationship(
  relationship: Relationship,
  idMap: Map<string, string>,
): Relationship | null {
  const endpoints = (relationship.endpoints ?? []).map((endpoint) => {
    const mappedEntityId = idMap.get(endpoint.entityId)
    if (!mappedEntityId) return null
    return { ...endpoint, entityId: mappedEntityId }
  })
  if (endpoints.some((endpoint) => endpoint === null)) {
    return null
  }
  const newId = createId()
  idMap.set(relationship.id, newId)
  return {
    ...relationship,
    id: newId,
    endpoints: endpoints as Relationship['endpoints'],
    attributes: cloneAttributesForOwner(attributesOfRelationship(relationship), idMap, [], false),
  }
}

function offsetLayoutItem<T extends { elementId: string; bounds?: LayoutBounds | null }>(
  item: T,
): T {
  return { ...item, bounds: cloneBounds(item.bounds) }
}

function sourceIdForCreated(idMap: Map<string, string>, createdId: string): string | undefined {
  for (const [sourceId, mappedId] of idMap.entries()) {
    if (mappedId === createdId) return sourceId
  }
  return undefined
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

function includeDescendantAttributes(attributes: Attribute[], selected: Set<string>): Set<string> {
  const included = new Set(selected)
  let changed = true
  while (changed) {
    changed = false
    for (const attribute of attributes) {
      if (!included.has(attribute.id) && attribute.parentId && included.has(attribute.parentId)) {
        included.add(attribute.id)
        changed = true
      }
    }
  }
  return included
}

export function duplicateSelection(
  schema: SchemaDocument,
  layout: LayoutDocument,
  selectedIds: ReadonlySet<string>,
): DuplicateSelectionResult | null {
  if (selectedIds.size === 0) return null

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

  // Weak entities can only be duplicated when their identifying relationship and owner are duplicated.
  const duplicableEntityIds = new Set<string>()
  for (const entity of entitiesOf(schema)) {
    if (!selectedEntityIds.has(entity.id)) continue
    if (entity.kind !== 'weak') {
      duplicableEntityIds.add(entity.id)
      continue
    }
    const identifying = identifyingRelationshipForWeak(schema, entity.id)
    if (!identifying) continue
    const endpoints = identifying.endpoints ?? []
    if (endpoints.length !== 2) continue
    const endpointEntityIds = endpoints.map((endpoint) => endpoint.entityId)
    if (
      endpointEntityIds.includes(entity.id) &&
      endpointEntityIds.every((id) => selectedEntityIds.has(id))
    ) {
      duplicableEntityIds.add(entity.id)
    }
  }

  // Relationships are duplicated only when both endpoints are duplicated entities.
  // Internal connections between duplicated entities are preserved.
  const duplicableRelationshipIds = new Set<string>()
  for (const relationship of relationshipsOf(schema)) {
    const endpointEntityIds = (relationship.endpoints ?? []).map((endpoint) => endpoint.entityId)
    const bothDuplicable =
      endpointEntityIds.length === 2 && endpointEntityIds.every((id) => duplicableEntityIds.has(id))
    if (!bothDuplicable) continue
    if (
      selectedRelationshipIds.has(relationship.id) ||
      endpointEntityIds.every((id) => selectedEntityIds.has(id))
    ) {
      duplicableRelationshipIds.add(relationship.id)
      continue
    }
    if (relationship.identifying === true) {
      const weakEndpoint = endpointEntityIds.find((id) => {
        const entity = entitiesOf(schema).find((candidate) => candidate.id === id)
        return entity?.kind === 'weak' && duplicableEntityIds.has(id)
      })
      if (weakEndpoint) {
        duplicableRelationshipIds.add(relationship.id)
      }
    }
  }

  const selectedAttributeIds = collectSelectedAttributeIds(schema, selectedIds)
  const idMap = new Map<string, string>()
  const createdIds: string[] = []
  const extraEntityNames = new Set<string>()

  const clonedEntities: Entity[] = []
  for (const entity of entitiesOf(schema)) {
    if (!duplicableEntityIds.has(entity.id)) continue
    const name = uniqueEntityName(schema, entity.name, extraEntityNames)
    extraEntityNames.add(name)
    const cloned = cloneEntity(entity, idMap, name)
    clonedEntities.push(cloned)
    createdIds.push(cloned.id)
    for (const attribute of attributesOfEntity(cloned)) createdIds.push(attribute.id)
  }

  const clonedRelationships: Relationship[] = []
  for (const relationship of relationshipsOf(schema)) {
    if (!duplicableRelationshipIds.has(relationship.id)) continue
    const cloned = cloneRelationship(relationship, idMap)
    if (!cloned) continue
    clonedRelationships.push(cloned)
    createdIds.push(cloned.id)
    for (const attribute of attributesOfRelationship(cloned)) createdIds.push(attribute.id)
  }

  const entityAttributeAdditions = new Map<string, Attribute[]>()
  for (const entity of entitiesOf(schema)) {
    if (duplicableEntityIds.has(entity.id)) continue
    const ownerAttributes = attributesOfEntity(entity)
    const selectedInOwner = ownerAttributes.filter((attribute) =>
      selectedAttributeIds.has(attribute.id),
    )
    if (selectedInOwner.length === 0) continue
    const included = includeDescendantAttributes(
      ownerAttributes,
      new Set(selectedInOwner.map((a) => a.id)),
    )
    const attrsToClone = ownerAttributes.filter((attribute) => included.has(attribute.id))
    const localIdMap = new Map<string, string>()
    for (const attribute of attrsToClone) localIdMap.set(attribute.id, createId())
    const extraNames = new Set<string>()
    const additions = attrsToClone.map((attribute) => {
      const newId = localIdMap.get(attribute.id) ?? createId()
      idMap.set(attribute.id, newId)
      const parentId =
        attribute.parentId && localIdMap.has(attribute.parentId)
          ? (localIdMap.get(attribute.parentId) ?? null)
          : (attribute.parentId ?? null)
      const name = uniqueAttributeName(ownerAttributes, attribute.name, extraNames)
      extraNames.add(name)
      createdIds.push(newId)
      return withFk(
        { ...attribute, id: newId, name, parentId } as Attribute,
        fkEntityIdOf(attribute),
        fkAttributeIdOf(attribute),
      )
    })
    entityAttributeAdditions.set(entity.id, additions)
  }

  const relationshipAttributeAdditions = new Map<string, Attribute[]>()
  for (const relationship of relationshipsOf(schema)) {
    if (duplicableRelationshipIds.has(relationship.id)) continue
    const ownerAttributes = attributesOfRelationship(relationship)
    const selectedInOwner = ownerAttributes.filter((attribute) =>
      selectedAttributeIds.has(attribute.id),
    )
    if (selectedInOwner.length === 0) continue
    const included = includeDescendantAttributes(
      ownerAttributes,
      new Set(selectedInOwner.map((a) => a.id)),
    )
    const attrsToClone = ownerAttributes.filter((attribute) => included.has(attribute.id))
    const localIdMap = new Map<string, string>()
    for (const attribute of attrsToClone) localIdMap.set(attribute.id, createId())
    const extraNames = new Set<string>()
    const additions = attrsToClone.map((attribute) => {
      const newId = localIdMap.get(attribute.id) ?? createId()
      idMap.set(attribute.id, newId)
      const parentId =
        attribute.parentId && localIdMap.has(attribute.parentId)
          ? (localIdMap.get(attribute.parentId) ?? null)
          : (attribute.parentId ?? null)
      const name = uniqueAttributeName(ownerAttributes, attribute.name, extraNames)
      extraNames.add(name)
      createdIds.push(newId)
      return withFk(
        { ...attribute, id: newId, name, parentId } as Attribute,
        fkEntityIdOf(attribute),
        fkAttributeIdOf(attribute),
      )
    })
    relationshipAttributeAdditions.set(relationship.id, additions)
  }

  if (
    clonedEntities.length === 0 &&
    clonedRelationships.length === 0 &&
    entityAttributeAdditions.size === 0 &&
    relationshipAttributeAdditions.size === 0
  ) {
    return null
  }

  const nextEntities = entitiesOf(schema).map((entity) => {
    const additions = entityAttributeAdditions.get(entity.id)
    const attributes = additions
      ? [...attributesOfEntity(entity), ...additions]
      : attributesOfEntity(entity)
    return additions ? { ...entity, attributes } : entity
  })
  const nextRelationships = relationshipsOf(schema).map((relationship) => {
    const additions = relationshipAttributeAdditions.get(relationship.id)
    const attributes = additions
      ? [...attributesOfRelationship(relationship), ...additions]
      : attributesOfRelationship(relationship)
    return additions ? { ...relationship, attributes } : relationship
  })

  const remappedClonedEntities = clonedEntities.map((entity) => ({
    ...entity,
    attributes: attributesOfEntity(entity).map((attribute) => remapFk(attribute, idMap)),
  }))
  const remappedClonedRelationships = clonedRelationships.map((relationship) => ({
    ...relationship,
    attributes: attributesOfRelationship(relationship).map((attribute) =>
      remapFk(attribute, idMap),
    ),
  }))

  const finalEntities = nextEntities.map((entity) => {
    if (!entityAttributeAdditions.has(entity.id)) return entity
    return {
      ...entity,
      attributes: attributesOfEntity(entity).map((attribute) => remapFk(attribute, idMap)),
    }
  })
  const finalRelationships = nextRelationships.map((relationship) => {
    if (!relationshipAttributeAdditions.has(relationship.id)) return relationship
    return {
      ...relationship,
      attributes: attributesOfRelationship(relationship).map((attribute) =>
        remapFk(attribute, idMap),
      ),
    }
  })

  const nextSchema: SchemaDocument = {
    ...schema,
    entities: [...finalEntities, ...remappedClonedEntities],
    relationships: [...finalRelationships, ...remappedClonedRelationships],
  }

  const nextLayout: LayoutDocument = {
    ...layout,
    entities: [...(layout.entities ?? [])],
    relationships: [...(layout.relationships ?? [])],
    attributes: [...(layout.attributes ?? [])],
  }

  const appendLayoutItem = <T extends { elementId: string; bounds?: LayoutBounds | null }>(
    sourceItems: T[] | undefined,
    createdId: string,
    append: (item: T) => void,
  ) => {
    const sourceId = sourceIdForCreated(idMap, createdId)
    if (!sourceId) return
    const source = (sourceItems ?? []).find((item) => item.elementId === sourceId)
    if (!source) return
    append({ ...offsetLayoutItem(source), elementId: createdId })
  }

  for (const entity of remappedClonedEntities) {
    appendLayoutItem(layout.entities, entity.id, (item) => {
      nextLayout.entities = [...(nextLayout.entities ?? []), item]
    })
    for (const attribute of attributesOfEntity(entity)) {
      appendLayoutItem(layout.attributes, attribute.id, (item) => {
        nextLayout.attributes = [...(nextLayout.attributes ?? []), item]
      })
    }
  }
  for (const relationship of remappedClonedRelationships) {
    appendLayoutItem(layout.relationships, relationship.id, (item) => {
      nextLayout.relationships = [...(nextLayout.relationships ?? []), item]
    })
    for (const attribute of attributesOfRelationship(relationship)) {
      appendLayoutItem(layout.attributes, attribute.id, (item) => {
        nextLayout.attributes = [...(nextLayout.attributes ?? []), item]
      })
    }
  }
  for (const additions of entityAttributeAdditions.values()) {
    for (const attribute of additions) {
      appendLayoutItem(layout.attributes, attribute.id, (item) => {
        nextLayout.attributes = [...(nextLayout.attributes ?? []), item]
      })
    }
  }
  for (const additions of relationshipAttributeAdditions.values()) {
    for (const attribute of additions) {
      appendLayoutItem(layout.attributes, attribute.id, (item) => {
        nextLayout.attributes = [...(nextLayout.attributes ?? []), item]
      })
    }
  }

  return { schema: nextSchema, layout: nextLayout, createdIds }
}
