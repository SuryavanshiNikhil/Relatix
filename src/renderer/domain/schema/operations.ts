import { SchemaOperationError } from './errors'
import {
  createId,
  makeAttribute,
  makeEndpoint,
  makeEntity,
  makeRelationship,
  normalizeName,
  type AttributeInput,
  type EndpointInput,
} from './factories'
import {
  assertEndpointList,
  assertForeignKeyReference,
  assertIdentifyingEndpoints,
  assertKeyStatus,
  assertNewElementId,
  assertParent,
  assertUniqueName,
  requireAttribute,
  requireEntity,
  requireOwner,
  requireRelationship,
} from './invariants'
import {
  attributesOfEntity,
  attributesOfOwner,
  attributesOfRelationship,
  entitiesOf,
  getEntity,
  identifyingRelationshipForWeak,
  relationshipUsesEntity,
  relationshipsOf,
} from './selectors'
import type {
  Attribute,
  AttributeKind,
  Cardinality,
  CardinalitySummary,
  Entity,
  KeyStatus,
  LayoutDocument,
  Participation,
  Relationship,
  RelationshipEndpoint,
  SchemaDocument,
  SchemaOwner,
  DataType,
} from './types'
import { normalizeDataTypeConfig } from './factories'

export interface AddEntityInput {
  id?: string
  name: string
  kind?: Entity['kind']
}

export interface CreateWeakEntityInput {
  id?: string
  name: string
  ownerEntityId: string
  relationshipId?: string
  relationshipName: string
  partialKeyId?: string
  partialKeyName: string
}

export interface AttributeChanges {
  name?: string
  kind?: AttributeKind
  dataType?: DataType
  length?: number | null
  precision?: number | null
  scale?: number | null
  keyStatus?: KeyStatus
  parentId?: string | null
  derivationDescription?: string | null
  foreignKeyEntityId?: string | null
  foreignKeyAttributeId?: string | null
}

export interface RelationshipChanges {
  name?: string
  identifying?: boolean
  endpoints?: EndpointInput[]
}

interface AddAttributeInput extends Omit<AttributeInput, 'id'> {
  id?: string
}

function updateEntity(
  schema: SchemaDocument,
  id: string,
  updater: (entity: Entity) => Entity,
): SchemaDocument {
  return {
    ...schema,
    entities: entitiesOf(schema).map((entity) => (entity.id === id ? updater(entity) : entity)),
  }
}

function updateRelationship(
  schema: SchemaDocument,
  id: string,
  updater: (relationship: Relationship) => Relationship,
): SchemaDocument {
  return {
    ...schema,
    relationships: relationshipsOf(schema).map((relationship) =>
      relationship.id === id ? updater(relationship) : relationship,
    ),
  }
}

function replaceAttributesForOwner(
  schema: SchemaDocument,
  owner: SchemaOwner,
  attributes: Attribute[],
): SchemaDocument {
  if (owner.kind === 'entity') {
    return updateEntity(schema, owner.id, (entity) => ({ ...entity, attributes }))
  }
  return updateRelationship(schema, owner.id, (relationship) => ({ ...relationship, attributes }))
}

function entityKindForOwner(
  schema: SchemaDocument,
  owner: SchemaOwner,
): Entity['kind'] | undefined {
  return owner.kind === 'entity' ? requireEntity(schema, owner.id).kind : undefined
}

function descendants(attributes: Attribute[], rootId: string): string[] {
  const result: string[] = []
  const pending = [rootId]
  const visited = new Set<string>()
  while (pending.length > 0) {
    const current = pending.shift()
    if (!current || visited.has(current)) {
      continue
    }
    visited.add(current)
    for (const attribute of attributes) {
      if (attribute.parentId === current && !visited.has(attribute.id)) {
        result.push(attribute.id)
        pending.push(attribute.id)
      }
    }
  }
  return result
}

function scrubForeignKeyReferences(
  schema: SchemaDocument,
  deletedEntityIds: Set<string>,
  deletedAttributeIds: Set<string>,
): SchemaDocument {
  const scrubAttributes = (attributes: Attribute[] | undefined): Attribute[] =>
    (attributes ?? []).map((attribute) => {
      const fkEntityId = (attribute as Attribute & { foreignKeyEntityId?: string | null })
        .foreignKeyEntityId
      const fkAttributeId = (attribute as Attribute & { foreignKeyAttributeId?: string | null })
        .foreignKeyAttributeId
      if ((attribute.keyStatus ?? 'none') !== 'foreign' && !fkEntityId && !fkAttributeId) {
        return attribute
      }
      const broken =
        (fkEntityId ? deletedEntityIds.has(fkEntityId) : false) ||
        (fkAttributeId ? deletedAttributeIds.has(fkAttributeId) : false)
      if (!broken) {
        return attribute
      }
      return {
        ...attribute,
        keyStatus: 'none',
        foreignKeyEntityId: null,
        foreignKeyAttributeId: null,
      } as Attribute
    })

  return {
    ...schema,
    entities: entitiesOf(schema).map((entity) => ({
      ...entity,
      attributes: scrubAttributes(entity.attributes),
    })),
    relationships: relationshipsOf(schema).map((relationship) => ({
      ...relationship,
      attributes: scrubAttributes(relationship.attributes),
    })),
  }
}

function normalizedEndpoints(endpoints: readonly RelationshipEndpoint[]): RelationshipEndpoint[] {
  return endpoints.map((endpoint) => makeEndpoint(endpoint))
}

function endpointAtIndex(
  schema: SchemaDocument,
  relationshipId: string,
  index: number,
): RelationshipEndpoint {
  const relationship = requireRelationship(schema, relationshipId)
  const endpoint = (relationship.endpoints ?? [])[index]
  if (!endpoint) {
    throw new SchemaOperationError('INVALID_ENDPOINT', 'The relationship endpoint does not exist.')
  }
  requireEntity(schema, endpoint.entityId)
  return endpoint
}

function replaceEndpoint(
  schema: SchemaDocument,
  relationshipId: string,
  index: number,
  updater: (endpoint: RelationshipEndpoint) => RelationshipEndpoint,
): SchemaDocument {
  const relationship = requireRelationship(schema, relationshipId)
  if (index < 0 || index > 1 || (relationship.endpoints ?? []).length !== 2) {
    throw new SchemaOperationError('INVALID_ENDPOINT', 'Endpoint index must be 0 or 1.')
  }
  return updateRelationship(schema, relationshipId, (current) => ({
    ...current,
    endpoints: (current.endpoints ?? []).map((endpoint, endpointIndex) =>
      endpointIndex === index ? updater(endpoint) : endpoint,
    ),
  }))
}

export function addEntity(schema: SchemaDocument, input: AddEntityInput): SchemaDocument {
  const entity = makeEntity({ ...input, kind: input.kind ?? 'strong' })
  assertNewElementId(schema, entity.id)
  assertUniqueName(entitiesOf(schema), entity.name)
  return { ...schema, entities: [...entitiesOf(schema), entity] }
}

export function renameEntity(
  schema: SchemaDocument,
  entityId: string,
  name: string,
): SchemaDocument {
  requireEntity(schema, entityId)
  const uniqueName = assertUniqueName(entitiesOf(schema), name, entityId)
  return updateEntity(schema, entityId, (entity) => ({ ...entity, name: uniqueName }))
}

export function setEntityKind(
  schema: SchemaDocument,
  entityId: string,
  kind: Entity['kind'],
): SchemaDocument {
  const entity = requireEntity(schema, entityId)
  if (entity.kind === kind) {
    return schema
  }
  if (kind === 'weak') {
    if (!identifyingRelationshipForWeak(schema, entityId)) {
      throw new SchemaOperationError(
        'MISSING_OWNER_RELATIONSHIP',
        'Create an identifying owner relationship before converting an entity to weak.',
      )
    }
    if (attributesOfEntity(entity).some((attribute) => attribute.keyStatus === 'primary')) {
      throw new SchemaOperationError(
        'INVALID_KEY',
        'Primary keys must be converted to partial keys before converting to a weak entity.',
      )
    }
  } else {
    if (identifyingRelationshipForWeak(schema, entityId)) {
      throw new SchemaOperationError(
        'INVALID_RELATIONSHIP',
        'Delete the identifying relationship before converting a weak entity to strong.',
      )
    }
    if (attributesOfEntity(entity).some((attribute) => attribute.keyStatus === 'partial')) {
      throw new SchemaOperationError(
        'INVALID_KEY',
        'Partial keys must be converted before converting to a strong entity.',
      )
    }
  }
  return updateEntity(schema, entityId, (current) => ({ ...current, kind }))
}

export function makeEntityWeak(
  schema: SchemaDocument,
  entityId: string,
  input: {
    ownerEntityId: string
    relationshipId?: string
    relationshipName: string
  },
): SchemaDocument {
  const entity = requireEntity(schema, entityId)
  if (entity.kind === 'weak') {
    throw new SchemaOperationError('INVALID_RELATIONSHIP', 'The entity is already weak.')
  }
  const owner = requireEntity(schema, input.ownerEntityId)
  if (owner.kind !== 'strong') {
    throw new SchemaOperationError(
      'INVALID_RELATIONSHIP',
      'A weak entity owner must be a strong entity.',
    )
  }
  if (identifyingRelationshipForWeak(schema, entityId)) {
    throw new SchemaOperationError(
      'INVALID_RELATIONSHIP',
      'A weak entity can have only one identifying relationship.',
    )
  }
  const primaryKeys = attributesOfEntity(entity).filter(
    (attribute) => attribute.keyStatus === 'primary',
  )
  if (primaryKeys.length === 0) {
    throw new SchemaOperationError(
      'INVALID_KEY',
      'Add at least one primary key before converting an entity to weak.',
    )
  }
  const converted: SchemaDocument = updateEntity(schema, entityId, (current) => ({
    ...current,
    kind: 'weak',
    attributes: attributesOfEntity(current).map((attribute) =>
      attribute.keyStatus === 'primary'
        ? { ...attribute, keyStatus: 'partial' as const }
        : attribute,
    ),
  }))
  const relationship = makeRelationship({
    id: input.relationshipId,
    name: input.relationshipName,
    identifying: true,
    endpoints: [
      { entityId: owner.id, cardinality: '1', participation: 'mandatory' },
      { entityId: entity.id, cardinality: 'M', participation: 'mandatory' },
    ],
  })
  return addRelationship(converted, {
    id: relationship.id,
    name: relationship.name,
    identifying: true,
    endpoints: relationship.endpoints ?? [],
  })
}

export function createWeakEntityWithOwner(
  schema: SchemaDocument,
  input: CreateWeakEntityInput,
): SchemaDocument {
  const owner = requireEntity(schema, input.ownerEntityId)
  if (owner.kind !== 'strong') {
    throw new SchemaOperationError(
      'INVALID_RELATIONSHIP',
      'A weak entity owner must be a strong entity.',
    )
  }
  const weakEntity = makeEntity({ id: input.id, name: input.name, kind: 'weak' })
  assertNewElementId(schema, weakEntity.id)
  assertUniqueName(entitiesOf(schema), weakEntity.name)
  const partialKey = makeAttribute({
    id: input.partialKeyId,
    name: input.partialKeyName,
    keyStatus: 'partial',
  })
  assertNewElementId(schema, partialKey.id)
  assertUniqueName([], partialKey.name)
  const withEntity: SchemaDocument = {
    ...schema,
    entities: [...entitiesOf(schema), { ...weakEntity, attributes: [partialKey] }],
  }
  return addRelationship(withEntity, {
    id: input.relationshipId,
    name: input.relationshipName,
    identifying: true,
    endpoints: [
      { entityId: owner.id, cardinality: '1', participation: 'mandatory' },
      { entityId: weakEntity.id, cardinality: 'M', participation: 'mandatory' },
    ],
  })
}

export function deleteEntity(schema: SchemaDocument, entityId: string): SchemaDocument {
  requireEntity(schema, entityId)
  const ownsWeakEntity = relationshipsOf(schema).some(
    (relationship) =>
      relationship.identifying === true &&
      relationshipUsesEntity(relationship, entityId) &&
      (relationship.endpoints ?? []).some(
        (endpoint) =>
          endpoint.entityId !== entityId && getEntity(schema, endpoint.entityId)?.kind === 'weak',
      ),
  )
  if (ownsWeakEntity) {
    throw new SchemaOperationError(
      'INVALID_RELATIONSHIP',
      'Delete or reassign the weak entity owner relationship before deleting this entity.',
    )
  }
  const next: SchemaDocument = {
    ...schema,
    entities: entitiesOf(schema).filter((entity) => entity.id !== entityId),
    relationships: relationshipsOf(schema).filter(
      (relationship) => !relationshipUsesEntity(relationship, entityId),
    ),
  }
  const deletedAttributeIds = new Set(
    (getEntity(schema, entityId)?.attributes ?? []).map((attribute) => attribute.id),
  )
  return scrubForeignKeyReferences(next, new Set([entityId]), deletedAttributeIds)
}

export function addAttribute(
  schema: SchemaDocument,
  owner: SchemaOwner,
  input: AddAttributeInput,
): SchemaDocument {
  requireOwner(schema, owner)
  const existing = attributesOfOwner(schema, owner)
  const attribute = makeAttribute(input)
  assertNewElementId(schema, attribute.id)
  assertUniqueName(existing, attribute.name)
  assertParent(existing, attribute.id, attribute.parentId)
  assertKeyStatus({
    ownerKind: owner.kind,
    entityKind: entityKindForOwner(schema, owner),
    attributeKind: attribute.kind ?? 'simple',
    keyStatus: attribute.keyStatus ?? 'none',
  })
  assertForeignKeyReference(
    schema,
    attribute as Attribute & {
      foreignKeyEntityId?: string | null
      foreignKeyAttributeId?: string | null
    },
  )
  return replaceAttributesForOwner(schema, owner, [...existing, attribute])
}

export function editAttribute(
  schema: SchemaDocument,
  owner: SchemaOwner,
  attributeId: string,
  changes: AttributeChanges,
): SchemaDocument {
  requireOwner(schema, owner)
  const existing = attributesOfOwner(schema, owner)
  const attribute = requireAttribute(schema, owner, attributeId)
  const nextKind = changes.kind ?? attribute.kind ?? 'simple'
  if (nextKind !== 'composite' && existing.some((item) => item.parentId === attributeId)) {
    throw new SchemaOperationError(
      'INVALID_ATTRIBUTE',
      'Reassign child attributes before changing a composite attribute to another kind.',
    )
  }
  const nextName =
    changes.name === undefined
      ? attribute.name
      : assertUniqueName(existing, changes.name, attributeId)
  const nextParentId =
    changes.parentId === undefined ? (attribute.parentId ?? null) : changes.parentId
  assertParent(existing, attributeId, nextParentId)
  assertKeyStatus({
    ownerKind: owner.kind,
    entityKind: entityKindForOwner(schema, owner),
    attributeKind: nextKind,
    keyStatus: changes.keyStatus ?? attribute.keyStatus ?? 'none',
  })
  const nextKeyStatus = changes.keyStatus ?? attribute.keyStatus ?? 'none'
  const nextForeignKeyEntityId =
    nextKeyStatus === 'foreign'
      ? changes.foreignKeyEntityId !== undefined
        ? changes.foreignKeyEntityId
        : ((attribute as Attribute & { foreignKeyEntityId?: string | null }).foreignKeyEntityId ??
          null)
      : null
  const nextForeignKeyAttributeId =
    nextKeyStatus === 'foreign'
      ? changes.foreignKeyAttributeId !== undefined
        ? changes.foreignKeyAttributeId
        : ((attribute as Attribute & { foreignKeyAttributeId?: string | null })
            .foreignKeyAttributeId ?? null)
      : null
  const nextDataType = (changes.dataType ?? attribute.dataType ?? 'VARCHAR') as DataType
  const nextTypeConfig = normalizeDataTypeConfig(
    nextDataType,
    changes.length !== undefined
      ? changes.length
      : ((attribute as Attribute & { length?: number | null }).length ?? null),
    changes.precision !== undefined
      ? changes.precision
      : ((attribute as Attribute & { precision?: number | null }).precision ?? null),
    changes.scale !== undefined
      ? changes.scale
      : ((attribute as Attribute & { scale?: number | null }).scale ?? null),
  )
  const updated = {
    ...attribute,
    name: nextName,
    kind: nextKind,
    dataType: nextTypeConfig.dataType,
    length: nextTypeConfig.length,
    precision: nextTypeConfig.precision,
    scale: nextTypeConfig.scale,
    keyStatus: nextKeyStatus,
    parentId: nextParentId,
    derivationDescription:
      changes.derivationDescription === undefined
        ? (attribute.derivationDescription ?? null)
        : changes.derivationDescription,
    foreignKeyEntityId: nextForeignKeyEntityId,
    foreignKeyAttributeId: nextForeignKeyAttributeId,
  } as Attribute
  assertForeignKeyReference(
    schema,
    updated as Attribute & {
      foreignKeyEntityId?: string | null
      foreignKeyAttributeId?: string | null
    },
  )
  return replaceAttributesForOwner(
    schema,
    owner,
    existing.map((item) => (item.id === attributeId ? updated : item)),
  )
}

export function setKeyStatus(
  schema: SchemaDocument,
  owner: SchemaOwner,
  attributeId: string,
  keyStatus: KeyStatus,
): SchemaDocument {
  return editAttribute(schema, owner, attributeId, { keyStatus })
}

export function setPrimaryKey(
  schema: SchemaDocument,
  entityId: string,
  attributeId: string,
): SchemaDocument {
  return setKeyStatus(schema, { kind: 'entity', id: entityId }, attributeId, 'primary')
}

export function deleteAttribute(
  schema: SchemaDocument,
  owner: SchemaOwner,
  attributeId: string,
  cascade = true,
): SchemaDocument {
  requireOwner(schema, owner)
  const existing = attributesOfOwner(schema, owner)
  requireAttribute(schema, owner, attributeId)
  const childIds = descendants(existing, attributeId)
  if (childIds.length > 0 && !cascade) {
    throw new SchemaOperationError(
      'INVALID_ATTRIBUTE',
      'This attribute has children. Reassign or cascade the child attributes before deleting it.',
    )
  }
  const removed = new Set([attributeId, ...childIds])
  const next = replaceAttributesForOwner(
    schema,
    owner,
    existing.filter((attribute) => !removed.has(attribute.id)),
  )
  return scrubForeignKeyReferences(next, new Set(), removed)
}

export function addRelationshipAttribute(
  schema: SchemaDocument,
  relationshipId: string,
  input: AddAttributeInput,
): SchemaDocument {
  return addAttribute(schema, { kind: 'relationship', id: relationshipId }, input)
}

export function addRelationship(
  schema: SchemaDocument,
  input: {
    id?: string
    name: string
    identifying?: boolean
    endpoints: EndpointInput[]
    attributes?: AddAttributeInput[]
  },
): SchemaDocument {
  const relationship = makeRelationship({
    id: input.id,
    name: input.name,
    identifying: input.identifying ?? false,
    endpoints: input.endpoints,
  })
  assertNewElementId(schema, relationship.id)
  assertEndpointList(schema, relationship.endpoints ?? [])
  if (relationship.identifying === true) {
    assertIdentifyingEndpoints(schema, relationship.endpoints ?? [])
  }
  let next: SchemaDocument = {
    ...schema,
    relationships: [...relationshipsOf(schema), relationship],
  }
  for (const attribute of input.attributes ?? []) {
    next = addAttribute(next, { kind: 'relationship', id: relationship.id }, attribute)
  }
  return next
}

export function editRelationship(
  schema: SchemaDocument,
  relationshipId: string,
  changes: RelationshipChanges,
): SchemaDocument {
  const relationship = requireRelationship(schema, relationshipId)
  const identifying = changes.identifying ?? relationship.identifying ?? false
  const endpoints = changes.endpoints
    ? changes.endpoints.map(makeEndpoint)
    : normalizedEndpoints(relationship.endpoints ?? [])
  assertEndpointList(schema, endpoints)
  if (identifying) {
    assertIdentifyingEndpoints(schema, endpoints, relationshipId)
  }
  const name = changes.name === undefined ? relationship.name : normalizeName(changes.name)
  return updateRelationship(schema, relationshipId, (current) => ({
    ...current,
    name,
    identifying,
    endpoints,
  }))
}

export function deleteRelationship(schema: SchemaDocument, relationshipId: string): SchemaDocument {
  requireRelationship(schema, relationshipId)
  return {
    ...schema,
    relationships: relationshipsOf(schema).filter(
      (relationship) => relationship.id !== relationshipId,
    ),
  }
}

export function configureCardinality(
  schema: SchemaDocument,
  relationshipId: string,
  summary: CardinalitySummary,
): SchemaDocument {
  const relationship = requireRelationship(schema, relationshipId)
  if (relationship.identifying === true && summary !== '1:M') {
    throw new SchemaOperationError(
      'INVALID_CARDINALITY',
      'Identifying relationships must remain 1:M.',
    )
  }
  const endpoints = normalizedEndpoints(relationship.endpoints ?? [])
  const first = endpoints[0]
  const second = endpoints[1]
  if (!first || !second) {
    throw new SchemaOperationError('INVALID_ENDPOINT', 'The relationship endpoints are incomplete.')
  }
  let cardinalities: [Cardinality, Cardinality]
  if (relationship.identifying === true) {
    const weakIndex = endpoints.findIndex(
      (endpoint) => getEntity(schema, endpoint.entityId)?.kind === 'weak',
    )
    if (weakIndex === -1) {
      throw new SchemaOperationError(
        'INVALID_RELATIONSHIP',
        'An identifying relationship requires a weak endpoint.',
      )
    }
    cardinalities = weakIndex === 0 ? ['M', '1'] : ['1', 'M']
  } else if (summary === '1:1') {
    cardinalities = ['1', '1']
  } else if (summary === 'M:M') {
    cardinalities = ['M', 'M']
  } else {
    cardinalities = ['1', 'M']
  }
  return updateRelationship(schema, relationshipId, (current) => ({
    ...current,
    endpoints: (current.endpoints ?? []).map((endpoint, index) => ({
      ...endpoint,
      cardinality: index === 0 ? cardinalities[0] : cardinalities[1],
    })),
  }))
}

export function setEndpointCardinality(
  schema: SchemaDocument,
  relationshipId: string,
  index: number,
  cardinality: Cardinality,
): SchemaDocument {
  const endpoint = endpointAtIndex(schema, relationshipId, index)
  if (
    requireRelationship(schema, relationshipId).identifying === true &&
    getEntity(schema, endpoint.entityId)?.kind === 'weak' &&
    cardinality !== 'M'
  ) {
    throw new SchemaOperationError(
      'INVALID_CARDINALITY',
      'The weak endpoint of an identifying relationship must be M.',
    )
  }
  if (
    requireRelationship(schema, relationshipId).identifying === true &&
    getEntity(schema, endpoint.entityId)?.kind !== 'weak' &&
    cardinality !== '1'
  ) {
    throw new SchemaOperationError(
      'INVALID_CARDINALITY',
      'The strong endpoint of an identifying relationship must be 1.',
    )
  }
  return replaceEndpoint(schema, relationshipId, index, (current) => ({
    ...current,
    cardinality,
  }))
}

export function setEndpointParticipation(
  schema: SchemaDocument,
  relationshipId: string,
  index: number,
  participation: Participation,
): SchemaDocument {
  const endpoint = endpointAtIndex(schema, relationshipId, index)
  if (
    requireRelationship(schema, relationshipId).identifying === true &&
    getEntity(schema, endpoint.entityId)?.kind === 'weak' &&
    participation !== 'mandatory'
  ) {
    throw new SchemaOperationError(
      'INVALID_RELATIONSHIP',
      'The weak endpoint of an identifying relationship must be mandatory.',
    )
  }
  return replaceEndpoint(schema, relationshipId, index, (current) => ({
    ...current,
    participation,
  }))
}

export function setEndpointEntity(
  schema: SchemaDocument,
  relationshipId: string,
  index: number,
  entityId: string,
): SchemaDocument {
  const endpoint = endpointAtIndex(schema, relationshipId, index)
  if (endpoint.entityId === entityId) {
    return schema
  }
  requireEntity(schema, entityId)
  const next = replaceEndpoint(schema, relationshipId, index, (current) => ({
    ...current,
    entityId,
  }))
  const relationship = requireRelationship(next, relationshipId)
  if (relationship.identifying === true) {
    assertIdentifyingEndpoints(next, relationship.endpoints ?? [], relationshipId)
  }
  return next
}

export function setEndpointRoleLabel(
  schema: SchemaDocument,
  relationshipId: string,
  index: number,
  roleLabel: string | null,
): SchemaDocument {
  endpointAtIndex(schema, relationshipId, index)
  return replaceEndpoint(schema, relationshipId, index, (current) => ({ ...current, roleLabel }))
}

export function createLayout(schema: SchemaDocument): LayoutDocument {
  return {
    layoutVersion: 1,
    schemaDocumentId: schema.documentId,
    entities: [],
    relationships: [],
    attributes: [],
    connectors: [],
    cardinalityLabels: [],
    viewport: { zoom: 1, panX: 0, panY: 0 },
  }
}

export function newSchema(
  name: string,
  description = '',
): {
  schema: SchemaDocument
  layout: LayoutDocument
} {
  const schema = {
    schemaVersion: 1 as const,
    documentId: createId(),
    name: normalizeName(name),
    description,
    entities: [],
    relationships: [],
  }
  return { schema, layout: createLayout(schema) }
}

export function copySchema(schema: SchemaDocument): SchemaDocument {
  return JSON.parse(JSON.stringify(schema)) as SchemaDocument
}

export function attributeSummary(owner: SchemaOwner, attribute: Attribute): string {
  return `${owner.kind}:${attribute.id}:${attribute.name}:${attribute.kind ?? 'simple'}:${attribute.keyStatus ?? 'none'}`
}

export function relationshipAttributeCount(schema: SchemaDocument, relationshipId: string): number {
  return attributesOfRelationship(requireRelationship(schema, relationshipId)).length
}

export function entityAttributeCount(schema: SchemaDocument, entityId: string): number {
  return attributesOfEntity(requireEntity(schema, entityId)).length
}

export interface DeleteElementsResult {
  schema: SchemaDocument
  removedIds: string[]
}

export function collectDeletedElementIds(
  schema: SchemaDocument,
  selectedIds: ReadonlySet<string>,
): Set<string> {
  const removedEntityIds = new Set<string>()
  const removedRelationshipIds = new Set<string>()
  const removedAttributeIds = new Set<string>()

  for (const entity of entitiesOf(schema)) {
    if (selectedIds.has(entity.id)) {
      removedEntityIds.add(entity.id)
      for (const attribute of attributesOfEntity(entity)) {
        removedAttributeIds.add(attribute.id)
      }
    }
    for (const attribute of attributesOfEntity(entity)) {
      if (selectedIds.has(attribute.id)) {
        removedAttributeIds.add(attribute.id)
        for (const childId of descendants(attributesOfEntity(entity), attribute.id)) {
          removedAttributeIds.add(childId)
        }
      }
    }
  }

  for (const relationship of relationshipsOf(schema)) {
    if (selectedIds.has(relationship.id)) {
      removedRelationshipIds.add(relationship.id)
      for (const attribute of attributesOfRelationship(relationship)) {
        removedAttributeIds.add(attribute.id)
      }
    }
    for (const attribute of attributesOfRelationship(relationship)) {
      if (selectedIds.has(attribute.id)) {
        removedAttributeIds.add(attribute.id)
        for (const childId of descendants(attributesOfRelationship(relationship), attribute.id)) {
          removedAttributeIds.add(childId)
        }
      }
    }
  }

  for (const relationship of relationshipsOf(schema)) {
    if (removedRelationshipIds.has(relationship.id)) continue
    if (
      (relationship.endpoints ?? []).some((endpoint) => removedEntityIds.has(endpoint.entityId))
    ) {
      removedRelationshipIds.add(relationship.id)
      for (const attribute of attributesOfRelationship(relationship)) {
        removedAttributeIds.add(attribute.id)
      }
    }
  }

  const removed = new Set<string>()
  for (const id of removedEntityIds) removed.add(id)
  for (const id of removedRelationshipIds) removed.add(id)
  for (const id of removedAttributeIds) removed.add(id)
  return removed
}

export function deleteElements(
  schema: SchemaDocument,
  selectedIds: ReadonlySet<string>,
): DeleteElementsResult {
  if (selectedIds.size === 0) {
    return { schema, removedIds: [] }
  }

  const removedEntityIds = new Set<string>()
  const removedRelationshipIds = new Set<string>()
  const removedAttributeIds = new Set<string>()

  for (const entity of entitiesOf(schema)) {
    if (selectedIds.has(entity.id)) {
      removedEntityIds.add(entity.id)
      for (const attribute of attributesOfEntity(entity)) {
        removedAttributeIds.add(attribute.id)
      }
    }
    for (const attribute of attributesOfEntity(entity)) {
      if (selectedIds.has(attribute.id)) {
        removedAttributeIds.add(attribute.id)
        for (const childId of descendants(attributesOfEntity(entity), attribute.id)) {
          removedAttributeIds.add(childId)
        }
      }
    }
  }

  for (const relationship of relationshipsOf(schema)) {
    if (selectedIds.has(relationship.id)) {
      removedRelationshipIds.add(relationship.id)
      for (const attribute of attributesOfRelationship(relationship)) {
        removedAttributeIds.add(attribute.id)
      }
    }
    for (const attribute of attributesOfRelationship(relationship)) {
      if (selectedIds.has(attribute.id)) {
        removedAttributeIds.add(attribute.id)
        for (const childId of descendants(attributesOfRelationship(relationship), attribute.id)) {
          removedAttributeIds.add(childId)
        }
      }
    }
  }

  // Cascade relationships connected to removed entities.
  for (const relationship of relationshipsOf(schema)) {
    if (removedRelationshipIds.has(relationship.id)) continue
    if (
      (relationship.endpoints ?? []).some((endpoint) => removedEntityIds.has(endpoint.entityId))
    ) {
      removedRelationshipIds.add(relationship.id)
      for (const attribute of attributesOfRelationship(relationship)) {
        removedAttributeIds.add(attribute.id)
      }
    }
  }

  // Weak-entity integrity guards.
  for (const relationship of relationshipsOf(schema)) {
    if (!removedRelationshipIds.has(relationship.id) || relationship.identifying !== true) {
      continue
    }
    for (const endpoint of relationship.endpoints ?? []) {
      const entity = getEntity(schema, endpoint.entityId)
      if (entity?.kind === 'weak' && !removedEntityIds.has(entity.id)) {
        throw new SchemaOperationError(
          'INVALID_RELATIONSHIP',
          'Cannot delete this identifying relationship because it is required by a weak entity. Remove or resolve the weak entity dependency first.',
        )
      }
    }
  }

  for (const entity of entitiesOf(schema)) {
    if (removedEntityIds.has(entity.id) || entity.kind !== 'strong') continue
    const ownsRemainingWeak = relationshipsOf(schema).some(
      (relationship) =>
        relationship.identifying === true &&
        !removedRelationshipIds.has(relationship.id) &&
        relationshipUsesEntity(relationship, entity.id) &&
        (relationship.endpoints ?? []).some((endpoint) => {
          const other = getEntity(schema, endpoint.entityId)
          return other?.kind === 'weak' && !removedEntityIds.has(other.id)
        }),
    )
    if (ownsRemainingWeak) {
      throw new SchemaOperationError(
        'INVALID_RELATIONSHIP',
        'Delete or reassign the weak entity owner relationship before deleting this entity.',
      )
    }
  }

  const next: SchemaDocument = {
    ...schema,
    entities: entitiesOf(schema)
      .filter((entity) => !removedEntityIds.has(entity.id))
      .map((entity) => ({
        ...entity,
        attributes: attributesOfEntity(entity).filter(
          (attribute) => !removedAttributeIds.has(attribute.id),
        ),
      })),
    relationships: relationshipsOf(schema)
      .filter((relationship) => !removedRelationshipIds.has(relationship.id))
      .map((relationship) => ({
        ...relationship,
        attributes: attributesOfRelationship(relationship).filter(
          (attribute) => !removedAttributeIds.has(attribute.id),
        ),
      })),
  }

  const scrubbed = scrubForeignKeyReferences(next, removedEntityIds, removedAttributeIds)
  const removedIds = [...removedEntityIds, ...removedRelationshipIds, ...removedAttributeIds]
  return { schema: scrubbed, removedIds }
}
