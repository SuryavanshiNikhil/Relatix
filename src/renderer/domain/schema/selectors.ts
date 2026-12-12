import type {
  Attribute,
  CardinalitySummary,
  Entity,
  Relationship,
  SchemaDocument,
  SchemaOwner,
} from './types'

export function entitiesOf(schema: SchemaDocument): Entity[] {
  return schema.entities ?? []
}

export function relationshipsOf(schema: SchemaDocument): Relationship[] {
  return schema.relationships ?? []
}

export function attributesOfEntity(entity: Entity): Attribute[] {
  return entity.attributes ?? []
}

export function attributesOfRelationship(relationship: Relationship): Attribute[] {
  return relationship.attributes ?? []
}

export function attributesOfOwner(schema: SchemaDocument, owner: SchemaOwner): Attribute[] {
  if (owner.kind === 'entity') {
    const entity = getEntity(schema, owner.id)
    return entity ? attributesOfEntity(entity) : []
  }
  const relationship = getRelationship(schema, owner.id)
  return relationship ? attributesOfRelationship(relationship) : []
}

export function getEntity(schema: SchemaDocument, id: string): Entity | undefined {
  return entitiesOf(schema).find((entity) => entity.id === id)
}

export function getRelationship(schema: SchemaDocument, id: string): Relationship | undefined {
  return relationshipsOf(schema).find((relationship) => relationship.id === id)
}

export function getAttribute(
  schema: SchemaDocument,
  owner: SchemaOwner,
  id: string,
): Attribute | undefined {
  return attributesOfOwner(schema, owner).find((attribute) => attribute.id === id)
}

export function findAttributeOwner(
  schema: SchemaDocument,
  id: string,
): { owner: SchemaOwner; attribute: Attribute } | undefined {
  for (const entity of entitiesOf(schema)) {
    const attribute = attributesOfEntity(entity).find((entry) => entry.id === id)
    if (attribute) {
      return { owner: { kind: 'entity', id: entity.id }, attribute }
    }
  }
  for (const relationship of relationshipsOf(schema)) {
    const attribute = attributesOfRelationship(relationship).find((entry) => entry.id === id)
    if (attribute) {
      return { owner: { kind: 'relationship', id: relationship.id }, attribute }
    }
  }
  return undefined
}

export function findAttributeDescendants(schema: SchemaDocument, id: string): Attribute[] {
  const all = [
    ...entitiesOf(schema).flatMap((entity) => attributesOfEntity(entity)),
    ...relationshipsOf(schema).flatMap((relationship) => attributesOfRelationship(relationship)),
  ]
  const byParent = new Map<string, Attribute[]>()
  for (const attribute of all) {
    if (!attribute.parentId) {
      continue
    }
    const children = byParent.get(attribute.parentId) ?? []
    children.push(attribute)
    byParent.set(attribute.parentId, children)
  }
  const result: Attribute[] = []
  const seen = new Set<string>([id])
  const visit = (parentId: string): void => {
    for (const child of byParent.get(parentId) ?? []) {
      if (seen.has(child.id)) {
        continue
      }
      seen.add(child.id)
      result.push(child)
      visit(child.id)
    }
  }
  visit(id)
  return result
}

export function getCardinalitySummary(relationship: Relationship): CardinalitySummary | null {
  const [first, second] = relationship.endpoints ?? []
  if (!first || !second) {
    return null
  }
  if (first.cardinality === 'M' && second.cardinality === 'M') {
    return 'M:M'
  }
  if (first.cardinality === '1' && second.cardinality === '1') {
    return '1:1'
  }
  return '1:M'
}

export function identifyingRelationshipForWeak(
  schema: SchemaDocument,
  weakEntityId: string,
  ignoredRelationshipId?: string,
): Relationship | undefined {
  return relationshipsOf(schema).find(
    (relationship) =>
      relationship.id !== ignoredRelationshipId &&
      relationship.identifying === true &&
      (relationship.endpoints ?? []).some((endpoint) => endpoint.entityId === weakEntityId),
  )
}

export function relationshipUsesEntity(relationship: Relationship, entityId: string): boolean {
  return (relationship.endpoints ?? []).some((endpoint) => endpoint.entityId === entityId)
}

export function allElementIds(schema: SchemaDocument): Set<string> {
  const ids = new Set<string>()
  for (const entity of entitiesOf(schema)) {
    ids.add(entity.id)
    for (const attribute of attributesOfEntity(entity)) {
      ids.add(attribute.id)
    }
  }
  for (const relationship of relationshipsOf(schema)) {
    ids.add(relationship.id)
    for (const attribute of attributesOfRelationship(relationship)) {
      ids.add(attribute.id)
    }
  }
  return ids
}
