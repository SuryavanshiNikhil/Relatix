import { SchemaOperationError } from './errors'
import type {
  Attribute,
  AttributeKind,
  Cardinality,
  Entity,
  EntityKind,
  KeyStatus,
  Participation,
  Relationship,
  RelationshipEndpoint,
  SchemaDocument,
  DataType,
} from './types'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export interface EntityInput {
  id?: string
  name: string
  kind?: EntityKind
}

export interface AttributeInput {
  id?: string
  name: string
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

export interface EndpointInput {
  entityId: string
  cardinality?: Cardinality
  participation?: Participation
  roleLabel?: string | null
}

export interface RelationshipInput {
  id?: string
  name: string
  identifying?: boolean
  endpoints: EndpointInput[]
  attributes?: AttributeInput[]
}

function fallbackUuid(): string {
  const bytes = new Uint8Array(16)
  const webCrypto = globalThis.crypto
  if (typeof webCrypto?.getRandomValues === 'function') {
    webCrypto.getRandomValues(bytes)
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256)
    }
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function createId(): string {
  const webCrypto = globalThis.crypto
  if (typeof webCrypto?.randomUUID === 'function') {
    return webCrypto.randomUUID()
  }
  return fallbackUuid()
}

export function normalizeName(value: string): string {
  const name = value.trim()
  if (name.length === 0 || name.length > 100 || /[\u0000-\u001f\u007f]/u.test(name)) {
    throw new SchemaOperationError(
      'INVALID_NAME',
      'Names must be 1 to 100 characters without control characters.',
    )
  }
  return name
}

function resolveId(inputId: string | undefined): string {
  const id = inputId ?? createId()
  if (!UUID_PATTERN.test(id)) {
    throw new SchemaOperationError('DUPLICATE_ID', 'Element IDs must be valid UUID strings.')
  }
  return id
}

export function makeEntity(input: EntityInput): Entity {
  return {
    id: resolveId(input.id),
    name: normalizeName(input.name),
    kind: input.kind ?? 'strong',
    attributes: [],
  }
}

export function normalizeDataTypeConfig(
  dataType: DataType,
  length: number | null | undefined,
  precision: number | null | undefined,
  scale: number | null | undefined,
): { dataType: DataType; length: number | null; precision: number | null; scale: number | null } {
  if (dataType === 'VARCHAR') {
    return { dataType, length: length ?? 255, precision: null, scale: null }
  }
  if (dataType === 'CHAR') {
    return { dataType, length: length ?? null, precision: null, scale: null }
  }
  if (dataType === 'DECIMAL') {
    return { dataType, length: null, precision: precision ?? null, scale: scale ?? null }
  }
  return { dataType, length: null, precision: null, scale: null }
}

export function makeAttribute(input: AttributeInput): Attribute {
  const keyStatus = input.keyStatus ?? 'none'
  const foreignKeyEntityId = keyStatus === 'foreign' ? (input.foreignKeyEntityId ?? null) : null
  const foreignKeyAttributeId =
    keyStatus === 'foreign' ? (input.foreignKeyAttributeId ?? null) : null
  const typeConfig = normalizeDataTypeConfig(
    input.dataType ?? 'VARCHAR',
    input.length,
    input.precision,
    input.scale,
  )
  return {
    id: resolveId(input.id),
    name: normalizeName(input.name),
    kind: input.kind ?? 'simple',
    dataType: typeConfig.dataType,
    length: typeConfig.length,
    precision: typeConfig.precision,
    scale: typeConfig.scale,
    keyStatus,
    parentId: input.parentId ?? null,
    derivationDescription: input.derivationDescription ?? null,
    foreignKeyEntityId,
    foreignKeyAttributeId,
  }
}

export function makeEndpoint(input: EndpointInput): RelationshipEndpoint {
  return {
    entityId: input.entityId,
    cardinality: input.cardinality ?? '1',
    participation: input.participation ?? 'optional',
    roleLabel: input.roleLabel ?? null,
  }
}

export function makeRelationship(input: RelationshipInput): Relationship {
  return {
    id: resolveId(input.id),
    name: normalizeName(input.name),
    identifying: input.identifying ?? false,
    endpoints: input.endpoints.map(makeEndpoint),
    attributes: (input.attributes ?? []).map(makeAttribute),
  }
}

export function createSchemaDocument(input: {
  id?: string
  name: string
  description?: string
}): SchemaDocument {
  return {
    schemaVersion: 1,
    documentId: resolveId(input.id),
    name: normalizeName(input.name),
    description: input.description ?? '',
    entities: [],
    relationships: [],
  }
}
