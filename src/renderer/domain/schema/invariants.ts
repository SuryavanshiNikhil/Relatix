import { SchemaOperationError } from './errors'
import { normalizeName } from './factories'
import { allElementIds, attributesOfOwner, identifyingRelationshipForWeak } from './selectors'
import type {
  Attribute,
  AttributeKind,
  Entity,
  KeyStatus,
  Relationship,
  RelationshipEndpoint,
  SchemaDocument,
  SchemaOwner,
} from './types'

interface NamedElement {
  id: string
  name: string
}

function namedElements(items: Attribute[] | Entity[] | Relationship[]): NamedElement[] {
  return items as NamedElement[]
}

export function assertNewElementId(schema: SchemaDocument, id: string): void {
  if (id === schema.documentId || allElementIds(schema).has(id)) {
    throw new SchemaOperationError('DUPLICATE_ID', `Element ID ${id} is already in use.`)
  }
}

export function assertUniqueName(
  items: Attribute[] | Entity[] | Relationship[],
  value: string,
  ignoredId?: string,
): string {
  const name = normalizeName(value)
  const duplicate = namedElements(items).some(
    (item) => item.id !== ignoredId && item.name.toLowerCase() === name.toLowerCase(),
  )
  if (duplicate) {
    throw new SchemaOperationError('DUPLICATE_NAME', `The name ${name} is already in use.`)
  }
  return name
}

export function requireEntity(schema: SchemaDocument, id: string): Entity {
  const entity = (schema.entities ?? []).find((item) => item.id === id)
  if (!entity) {
    throw new SchemaOperationError('NOT_FOUND', `Entity ${id} does not exist.`)
  }
  return entity
}

export function requireRelationship(schema: SchemaDocument, id: string): Relationship {
  const relationship = (schema.relationships ?? []).find((item) => item.id === id)
  if (!relationship) {
    throw new SchemaOperationError('NOT_FOUND', `Relationship ${id} does not exist.`)
  }
  return relationship
}

export function requireOwner(schema: SchemaDocument, owner: SchemaOwner): void {
  if (owner.kind === 'entity') {
    requireEntity(schema, owner.id)
    return
  }
  requireRelationship(schema, owner.id)
}

export function requireAttribute(
  schema: SchemaDocument,
  owner: SchemaOwner,
  id: string,
): Attribute {
  const attribute = attributesOfOwner(schema, owner).find((item) => item.id === id)
  if (!attribute) {
    throw new SchemaOperationError('NOT_FOUND', `Attribute ${id} does not exist in this owner.`)
  }
  return attribute
}

export function assertKeyStatus(input: {
  ownerKind: SchemaOwner['kind']
  entityKind?: Entity['kind']
  attributeKind: AttributeKind
  keyStatus: KeyStatus
}): void {
  if (input.keyStatus === 'none') {
    return
  }
  if (input.ownerKind === 'relationship') {
    throw new SchemaOperationError('INVALID_KEY', 'Relationship attributes cannot be keys.')
  }
  if (input.attributeKind !== 'simple') {
    throw new SchemaOperationError('INVALID_KEY', 'Only simple leaf attributes can be keys.')
  }
  if (input.entityKind === 'weak' && input.keyStatus === 'primary') {
    throw new SchemaOperationError('INVALID_KEY', 'Weak entities cannot use primary keys.')
  }
  if (input.entityKind !== 'weak' && input.keyStatus === 'partial') {
    throw new SchemaOperationError('INVALID_KEY', 'Partial keys are valid only on weak entities.')
  }
}

export function assertForeignKeyReference(
  schema: SchemaDocument,
  attribute: Attribute & {
    foreignKeyEntityId?: string | null
    foreignKeyAttributeId?: string | null
  },
): void {
  if ((attribute.keyStatus ?? 'none') !== 'foreign') {
    if (attribute.foreignKeyEntityId || attribute.foreignKeyAttributeId) {
      throw new SchemaOperationError(
        'INVALID_KEY',
        'Foreign-key reference fields are only valid for foreign key attributes.',
      )
    }
    return
  }
  const entityId = attribute.foreignKeyEntityId
  const referencedAttributeId = attribute.foreignKeyAttributeId
  if (!entityId || !referencedAttributeId) {
    throw new SchemaOperationError(
      'INVALID_KEY',
      'A foreign key must reference an existing entity attribute.',
    )
  }
  const entity = (schema.entities ?? []).find((item) => item.id === entityId)
  if (!entity) {
    throw new SchemaOperationError('INVALID_KEY', 'Foreign key reference targets a missing entity.')
  }
  const referenced = (entity.attributes ?? []).find((item) => item.id === referencedAttributeId)
  if (!referenced) {
    throw new SchemaOperationError(
      'INVALID_KEY',
      'Foreign key reference targets a missing attribute.',
    )
  }
  const referencedKey = referenced.keyStatus ?? 'none'
  if (referencedKey !== 'primary' && referencedKey !== 'unique') {
    throw new SchemaOperationError(
      'INVALID_KEY',
      'Foreign keys must reference a primary or unique key attribute.',
    )
  }
  if ((referenced.kind ?? 'simple') !== 'simple') {
    throw new SchemaOperationError(
      'INVALID_KEY',
      'Foreign keys must reference a simple leaf attribute.',
    )
  }
  if ((referenced.dataType ?? 'TEXT') !== (attribute.dataType ?? 'TEXT')) {
    throw new SchemaOperationError(
      'INVALID_KEY',
      'Foreign key data type must match the referenced key data type.',
    )
  }
}

export function assertParent(
  attributes: Attribute[],
  attributeId: string,
  parentId: string | null | undefined,
): void {
  if (parentId === null || parentId === undefined) {
    return
  }
  if (parentId === attributeId) {
    throw new SchemaOperationError('INVALID_PARENT', 'An attribute cannot be its own parent.')
  }
  const parent = attributes.find((item) => item.id === parentId)
  if (!parent || parent.kind !== 'composite') {
    throw new SchemaOperationError(
      'INVALID_PARENT',
      'A parent must be a composite attribute in the same owner.',
    )
  }
  const visited = new Set<string>([attributeId])
  let cursor: string | null | undefined = parentId
  while (cursor) {
    if (visited.has(cursor)) {
      throw new SchemaOperationError(
        'INVALID_PARENT',
        'Composite attribute parents cannot form a cycle.',
      )
    }
    visited.add(cursor)
    cursor = attributes.find((item) => item.id === cursor)?.parentId ?? null
  }
}

export function assertEndpointList(
  schema: SchemaDocument,
  endpoints: RelationshipEndpoint[],
): void {
  if (endpoints.length !== 2) {
    throw new SchemaOperationError(
      'INVALID_ENDPOINT',
      'A relationship must have exactly two endpoints.',
    )
  }
  for (const endpoint of endpoints) {
    requireEntity(schema, endpoint.entityId)
    if (endpoint.cardinality !== '1' && endpoint.cardinality !== 'M') {
      throw new SchemaOperationError('INVALID_CARDINALITY', 'Endpoint cardinality must be 1 or M.')
    }
    if (endpoint.participation !== 'optional' && endpoint.participation !== 'mandatory') {
      throw new SchemaOperationError(
        'INVALID_RELATIONSHIP',
        'Endpoint participation must be optional or mandatory.',
      )
    }
  }
}

export function assertIdentifyingEndpoints(
  schema: SchemaDocument,
  endpoints: RelationshipEndpoint[],
  ignoredRelationshipId?: string,
): void {
  assertEndpointList(schema, endpoints)
  const weakEndpoints = endpoints.filter(
    (endpoint) => requireEntity(schema, endpoint.entityId).kind === 'weak',
  )
  const strongEndpoints = endpoints.filter(
    (endpoint) => requireEntity(schema, endpoint.entityId).kind !== 'weak',
  )
  if (weakEndpoints.length !== 1 || strongEndpoints.length !== 1) {
    throw new SchemaOperationError(
      'INVALID_RELATIONSHIP',
      'An identifying relationship must connect one weak entity to one strong entity.',
    )
  }
  const weak = weakEndpoints[0]
  const strong = strongEndpoints[0]
  if (!weak || !strong) {
    throw new SchemaOperationError('INVALID_RELATIONSHIP', 'Identifying endpoints are incomplete.')
  }
  if (weak.cardinality !== 'M' || weak.participation !== 'mandatory') {
    throw new SchemaOperationError(
      'INVALID_RELATIONSHIP',
      'The weak endpoint of an identifying relationship must be M and mandatory.',
    )
  }
  if (strong.cardinality !== '1') {
    throw new SchemaOperationError(
      'INVALID_CARDINALITY',
      'The strong endpoint of an identifying relationship must be 1.',
    )
  }
  if (identifyingRelationshipForWeak(schema, weak.entityId, ignoredRelationshipId)) {
    throw new SchemaOperationError(
      'INVALID_RELATIONSHIP',
      'A weak entity can have only one identifying relationship.',
    )
  }
}
