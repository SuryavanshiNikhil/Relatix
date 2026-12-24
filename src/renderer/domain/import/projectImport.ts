import type { ProjectSummary } from '../../../preload/types'
import { PROJECT_EXPORT_VERSION, type ProjectExportDocument } from '../export/projectExport'
import { syncChenLayout } from '../layout/chen'
import { createLayout } from '../schema/operations'
import type { LayoutDocument, SchemaDocument } from '../schema/types'

export const IMPORT_SCHEMA_VERSION = 1
export const IMPORT_LAYOUT_VERSION = 1

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface ImportParseFailure {
  ok: false
  code: string
  message: string
}

export interface ParsedProjectImport {
  document: ProjectExportDocument
  name: string
  description: string
  layoutFallbackReason: string | null
}

export type ImportParseResult = ImportParseFailure | ({ ok: true } & ParsedProjectImport)

export interface ImportConflict {
  identityMatch: ProjectSummary | null
  nameMatch: ProjectSummary | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function fail(code: string, message: string): ImportParseFailure {
  return { ok: false, code, message }
}

function validateProjectMetadata(metadata: unknown): string | null {
  if (metadata === null) {
    return null
  }
  if (!isRecord(metadata)) {
    return 'The exported project metadata must be an object or null.'
  }
  if (!isUuid(metadata.id)) {
    return 'The exported project metadata has an invalid project ID.'
  }
  if (typeof metadata.name !== 'string' || !metadata.name.trim() || metadata.name.length > 100) {
    return 'The exported project metadata has an invalid project name.'
  }
  if (typeof metadata.description !== 'string') {
    return 'The exported project metadata has an invalid description.'
  }
  if (
    typeof metadata.revision !== 'number' ||
    !Number.isInteger(metadata.revision) ||
    metadata.revision < 0
  ) {
    return 'The exported project metadata has an invalid revision.'
  }
  if (typeof metadata.createdAt !== 'string' || typeof metadata.updatedAt !== 'string') {
    return 'The exported project metadata has invalid timestamps.'
  }
  return null
}

function validateSchemaShape(schema: unknown): string | null {
  if (!isRecord(schema)) {
    return 'The export is missing a valid canonical schema.'
  }
  const schemaVersion = schema.schemaVersion
  if (typeof schemaVersion !== 'number' || !Number.isInteger(schemaVersion)) {
    return 'The exported schema has an invalid schemaVersion.'
  }
  if (schemaVersion !== IMPORT_SCHEMA_VERSION) {
    return `Unsupported schema version ${schemaVersion}. This Relatix build supports schema version ${IMPORT_SCHEMA_VERSION}.`
  }
  if (!isUuid(schema.documentId)) {
    return 'The exported schema has an invalid documentId.'
  }
  if (typeof schema.name !== 'string' || !schema.name.trim()) {
    return 'The exported schema has an invalid name.'
  }
  if (schema.description !== undefined && typeof schema.description !== 'string') {
    return 'The exported schema has an invalid description.'
  }
  if (schema.entities !== undefined && !Array.isArray(schema.entities)) {
    return 'The exported schema has an invalid entities list.'
  }
  if (schema.relationships !== undefined && !Array.isArray(schema.relationships)) {
    return 'The exported schema has an invalid relationships list.'
  }
  for (const entity of (schema.entities ?? []) as unknown[]) {
    if (
      !isRecord(entity) ||
      !isUuid(entity.id) ||
      typeof entity.name !== 'string' ||
      (entity.attributes !== undefined && !Array.isArray(entity.attributes))
    ) {
      return 'The exported schema contains an incomplete or corrupted entity.'
    }
    for (const attribute of (entity.attributes ?? []) as unknown[]) {
      if (!isRecord(attribute) || !isUuid(attribute.id) || typeof attribute.name !== 'string') {
        return 'The exported schema contains an incomplete or corrupted entity attribute.'
      }
    }
  }
  for (const relationship of (schema.relationships ?? []) as unknown[]) {
    if (
      !isRecord(relationship) ||
      !isUuid(relationship.id) ||
      typeof relationship.name !== 'string' ||
      !Array.isArray(relationship.endpoints) ||
      (relationship.attributes !== undefined && !Array.isArray(relationship.attributes))
    ) {
      return 'The exported schema contains an incomplete or corrupted relationship.'
    }
    for (const endpoint of relationship.endpoints) {
      if (
        !isRecord(endpoint) ||
        !isUuid(endpoint.entityId) ||
        (endpoint.cardinality !== '1' && endpoint.cardinality !== 'M') ||
        (endpoint.participation !== 'optional' && endpoint.participation !== 'mandatory')
      ) {
        return 'The exported schema contains an invalid relationship endpoint.'
      }
    }
    for (const attribute of (relationship.attributes ?? []) as unknown[]) {
      if (!isRecord(attribute) || !isUuid(attribute.id) || typeof attribute.name !== 'string') {
        return 'The exported schema contains an incomplete or corrupted relationship attribute.'
      }
    }
  }
  return null
}

function validateBounds(bounds: unknown): boolean {
  if (bounds === null || bounds === undefined) {
    return true
  }
  return (
    isRecord(bounds) &&
    isFiniteNumber(bounds.x) &&
    isFiniteNumber(bounds.y) &&
    isFiniteNumber(bounds.width) &&
    isFiniteNumber(bounds.height) &&
    bounds.width > 0 &&
    bounds.height > 0
  )
}

function validateLayoutShape(layout: unknown, schemaDocumentId: string): string | null {
  if (!isRecord(layout)) {
    return 'The exported diagram layout is missing or malformed.'
  }
  if (layout.schemaDocumentId !== schemaDocumentId) {
    return 'The exported diagram layout does not belong to the exported schema.'
  }
  const viewport = layout.viewport
  if (
    !isRecord(viewport) ||
    !isFiniteNumber(viewport.zoom) ||
    viewport.zoom < 0.1 ||
    viewport.zoom > 4 ||
    !isFiniteNumber(viewport.panX) ||
    !isFiniteNumber(viewport.panY)
  ) {
    return 'The exported diagram viewport is missing or invalid.'
  }
  for (const key of [
    'entities',
    'relationships',
    'attributes',
    'connectors',
    'cardinalityLabels',
  ]) {
    if (layout[key] !== undefined && !Array.isArray(layout[key])) {
      return `The exported diagram ${key} data is malformed.`
    }
  }
  for (const key of ['groups', 'lockedElementIds'] as const) {
    if (layout[key] !== undefined && !Array.isArray(layout[key])) {
      return `The exported diagram ${key} data is malformed.`
    }
  }
  for (const collection of [
    ...((layout.entities ?? []) as unknown[]),
    ...((layout.relationships ?? []) as unknown[]),
    ...((layout.attributes ?? []) as unknown[]),
  ]) {
    if (
      !isRecord(collection) ||
      !isUuid(collection.elementId) ||
      !validateBounds(collection.bounds)
    ) {
      return 'The exported diagram contains an invalid element position or size.'
    }
  }
  for (const connector of (layout.connectors ?? []) as unknown[]) {
    if (
      !isRecord(connector) ||
      !isRecord(connector.source) ||
      !isRecord(connector.target) ||
      !Array.isArray(connector.points) ||
      connector.points.length < 2
    ) {
      return 'The exported diagram contains a malformed connector.'
    }
    if (
      !validateConnectorRef(connector.source) ||
      !validateConnectorRef(connector.target) ||
      !connector.points.every(
        (point) => isRecord(point) && isFiniteNumber(point.x) && isFiniteNumber(point.y),
      )
    ) {
      return 'The exported diagram contains a malformed connector.'
    }
  }
  for (const label of (layout.cardinalityLabels ?? []) as unknown[]) {
    if (!isRecord(label) || !isUuid(label.relationshipId) || !validateBounds(label.bounds)) {
      return 'The exported diagram contains a malformed cardinality label.'
    }
  }
  for (const group of (layout.groups ?? []) as unknown[]) {
    if (
      !isRecord(group) ||
      !isUuid(group.groupId) ||
      !Array.isArray(group.memberIds) ||
      !group.memberIds.every((memberId: unknown) => isUuid(memberId))
    ) {
      return 'The exported diagram contains a malformed layout group.'
    }
  }
  const lockedElementIds = (layout.lockedElementIds ?? []) as unknown[]
  if (!lockedElementIds.every((elementId) => isUuid(elementId))) {
    return 'The exported diagram contains invalid locked element references.'
  }
  return null
}

function validateConnectorRef(reference: Record<string, unknown>): boolean {
  if (reference.refKind === 'element') {
    return isUuid(reference.elementId)
  }
  if (reference.refKind === 'relationshipEndpoint') {
    return (
      isUuid(reference.relationshipId) &&
      typeof reference.endpointIndex === 'number' &&
      Number.isInteger(reference.endpointIndex) &&
      reference.endpointIndex >= 0 &&
      reference.endpointIndex <= 1
    )
  }
  return false
}

export function buildFallbackLayout(schema: SchemaDocument): LayoutDocument {
  return syncChenLayout(schema, createLayout(schema))
}

export function parseProjectExportDocument(text: string): ImportParseResult {
  if (!text.trim()) {
    return fail('IMPORT_EMPTY_FILE', 'The selected file is empty.')
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return fail('IMPORT_INVALID_JSON', 'The selected file is not valid JSON.')
  }
  if (!isRecord(parsed)) {
    return fail('IMPORT_INVALID_FORMAT', 'A Relatix project export must be a JSON object.')
  }
  if (parsed.exportKind !== 'relatix-project') {
    return fail(
      'IMPORT_UNSUPPORTED_FORMAT',
      'This file is not a Relatix project export. Select a JSON file exported with "Export JSON".',
    )
  }
  if (parsed.exportVersion !== PROJECT_EXPORT_VERSION) {
    if (typeof parsed.exportVersion === 'number' && Number.isInteger(parsed.exportVersion)) {
      return fail(
        'IMPORT_UNSUPPORTED_VERSION',
        `Unsupported project export version ${parsed.exportVersion}. This Relatix build supports version ${PROJECT_EXPORT_VERSION}.`,
      )
    }
    return fail('IMPORT_INVALID_FORMAT', 'The project export version is missing or invalid.')
  }
  const metadataError = validateProjectMetadata(parsed.project)
  if (metadataError) {
    return fail('IMPORT_INVALID_PROJECT_METADATA', metadataError)
  }
  const schemaError = validateSchemaShape(parsed.schema)
  if (schemaError) {
    const code = schemaError.startsWith('Unsupported schema version')
      ? 'IMPORT_UNSUPPORTED_SCHEMA_VERSION'
      : 'IMPORT_INVALID_SCHEMA'
    return fail(code, schemaError)
  }

  if (isRecord(parsed.layout)) {
    if (
      typeof parsed.layout.layoutVersion !== 'number' ||
      !Number.isInteger(parsed.layout.layoutVersion)
    ) {
      return fail(
        'IMPORT_INVALID_LAYOUT_VERSION',
        'The exported diagram layout has an invalid or missing layoutVersion.',
      )
    }
    if (parsed.layout.layoutVersion !== IMPORT_LAYOUT_VERSION) {
      return fail(
        'IMPORT_UNSUPPORTED_LAYOUT_VERSION',
        `Unsupported layout version ${parsed.layout.layoutVersion}; this Relatix build supports layout version ${IMPORT_LAYOUT_VERSION}.`,
      )
    }
  }

  const schema = parsed.schema as SchemaDocument
  const exportedLayout = parsed.layout as LayoutDocument | undefined
  const layoutError = validateLayoutShape(exportedLayout, schema.documentId)
  const layoutFallbackReason = layoutError
    ? `${layoutError} A fresh diagram layout was generated from the schema.`
    : null
  const layout: LayoutDocument = layoutError
    ? buildFallbackLayout(schema)
    : (exportedLayout as LayoutDocument)

  const metadata = isRecord(parsed.project) ? parsed.project : null
  const projectMetadata: ProjectExportDocument['project'] = metadata
    ? {
        id: metadata.id as string,
        name: metadata.name as string,
        description: metadata.description as string,
        revision: metadata.revision as number,
        createdAt: metadata.createdAt as string,
        updatedAt: metadata.updatedAt as string,
      }
    : null
  const name = projectMetadata ? projectMetadata.name : schema.name
  const description = projectMetadata ? projectMetadata.description : (schema.description ?? '')

  return {
    ok: true,
    document: {
      exportKind: 'relatix-project',
      exportVersion: PROJECT_EXPORT_VERSION,
      project: projectMetadata,
      schema,
      layout,
    },
    name,
    description,
    layoutFallbackReason,
  }
}

export function analyzeImportConflicts(
  document: ProjectExportDocument,
  projects: readonly ProjectSummary[],
): ImportConflict {
  const identityMatch =
    document.project !== null
      ? (projects.find((project) => project.id === document.project?.id) ?? null)
      : null
  const targetName = document.project?.name ?? document.schema.name
  const normalized = targetName.trim().toLowerCase()
  const nameMatch =
    projects.find((project) => project.name.trim().toLowerCase() === normalized) ?? null
  return { identityMatch, nameMatch }
}

export function proposeImportName(name: string, projects: readonly ProjectSummary[]): string {
  const taken = new Set(projects.map((project) => project.name.trim().toLowerCase()))
  if (!taken.has(name.trim().toLowerCase())) {
    return name
  }
  const baseName = `${name.trim()} (imported)`
  if (!taken.has(baseName.toLowerCase())) {
    return baseName
  }
  let suffix = 2
  while (taken.has(`${baseName} ${suffix}`.toLowerCase())) {
    suffix += 1
  }
  return `${baseName} ${suffix}`
}
