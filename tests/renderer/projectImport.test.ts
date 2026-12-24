import { describe, expect, it } from 'vitest'
import type { ProjectSummary } from '../../src/preload/types'
import { serializeProjectExport } from '../../src/renderer/domain/export/projectExport'
import {
  analyzeImportConflicts,
  parseProjectExportDocument,
  proposeImportName,
} from '../../src/renderer/domain/import/projectImport'
import { buildChenDiagramModel, syncChenLayout } from '../../src/renderer/domain/layout/chen'
import { createImportExportText, IMPORT_IDS } from './importFixtures'

function parsedExport(): Record<string, unknown> {
  return JSON.parse(createImportExportText()) as Record<string, unknown>
}

function summary(id: string, name: string): ProjectSummary {
  return {
    id,
    name,
    description: '',
    revision: 0,
    createdAt: '2026-11-21T00:00:00Z',
    updatedAt: '2026-11-21T00:00:00Z',
  }
}

describe('project import document parsing', () => {
  it('restores every exported field without discarding schema or diagram data', () => {
    const text = createImportExportText()
    const result = parseProjectExportDocument(text)

    expect(result.ok).toBe(true)
    if (!result.ok) {
      return
    }
    expect(result.layoutFallbackReason).toBeNull()
    expect(result.name).toBe('University import')
    expect(result.description).toBe('Imported canonical schema')
    expect(result.document).toEqual(JSON.parse(text))
    expect(result.document.project?.id).toBe(IMPORT_IDS.project)
    expect(result.document.project?.revision).toBe(4)
    expect(result.document.schema.entities).toHaveLength(3)
    expect(result.document.schema.relationships).toHaveLength(2)
    expect(result.document.layout.connectors?.length).toBeGreaterThan(0)
    expect(result.document.layout.cardinalityLabels?.length).toBe(4)
    expect(result.document.layout.groups).toEqual([
      { groupId: IMPORT_IDS.group, memberIds: [IMPORT_IDS.customer, IMPORT_IDS.order] },
    ])
    expect(result.document.layout.lockedElementIds).toEqual([
      IMPORT_IDS.customer,
      IMPORT_IDS.placedAt,
    ])
    expect(result.document.layout.viewport).toEqual({ zoom: 1.35, panX: -48.5, panY: 72.25 })
  })

  it('renders the imported diagram with preserved positions, connectors, and anchors', () => {
    const result = parseProjectExportDocument(createImportExportText())
    expect(result.ok).toBe(true)
    if (!result.ok) {
      return
    }

    const model = buildChenDiagramModel(result.document.schema, result.document.layout)
    const synced = syncChenLayout(result.document.schema, result.document.layout)
    const customer = model.shapes.find((shape) => shape.id === IMPORT_IDS.customer)
    const employee = model.shapes.find((shape) => shape.id === IMPORT_IDS.employee)
    expect(customer?.bounds).toEqual({ x: 40, y: 60, width: 180, height: 90 })
    expect(employee?.bounds).toEqual({ x: 260, y: 460, width: 190, height: 100 })
    expect(model.connectors.length).toBe(result.document.layout.connectors?.length)
    expect(synced.connectors?.[0]?.sourceAnchor).toEqual(
      result.document.layout.connectors?.[0]?.sourceAnchor,
    )
    expect(synced.connectors?.[0]?.targetAnchor).toEqual(
      result.document.layout.connectors?.[0]?.targetAnchor,
    )
    expect(model.connectors[0]?.points).toEqual(result.document.layout.connectors?.[0]?.points)
    expect(model.viewport).toEqual({ zoom: 1.35, panX: -48.5, panY: 72.25 })
  })

  it('produces an identical normalized JSON export on export -> import -> export', () => {
    const original = createImportExportText()
    const result = parseProjectExportDocument(original)
    expect(result.ok).toBe(true)
    if (!result.ok) {
      return
    }
    const reexported = serializeProjectExport(
      {
        id: IMPORT_IDS.project,
        name: result.name,
        description: result.description,
        revision: 4,
        createdAt: '2026-11-21T00:00:00.000Z',
        updatedAt: '2026-11-21T01:00:00.000Z',
        schema: result.document.schema,
        layout: result.document.layout,
      },
      result.document.schema,
      result.document.layout,
    )
    expect(JSON.parse(reexported)).toEqual(JSON.parse(original))
  })

  it('rejects empty files, invalid JSON, and non-object JSON', () => {
    expect(parseProjectExportDocument('   ')).toMatchObject({ code: 'IMPORT_EMPTY_FILE' })
    expect(parseProjectExportDocument('{bad')).toMatchObject({ code: 'IMPORT_INVALID_JSON' })
    expect(parseProjectExportDocument('[]')).toMatchObject({ code: 'IMPORT_INVALID_FORMAT' })
    expect(parseProjectExportDocument('null')).toMatchObject({ code: 'IMPORT_INVALID_FORMAT' })
  })

  it('rejects non-Relatix files and unsupported export, schema, and layout versions', () => {
    const base = parsedExport()
    expect(
      parseProjectExportDocument(JSON.stringify({ ...base, exportKind: 'other-tool' })),
    ).toMatchObject({ code: 'IMPORT_UNSUPPORTED_FORMAT' })
    expect(
      parseProjectExportDocument(JSON.stringify({ ...base, exportVersion: 99 })),
    ).toMatchObject({ code: 'IMPORT_UNSUPPORTED_VERSION' })
    expect(
      parseProjectExportDocument(
        JSON.stringify({
          ...base,
          schema: { ...(base.schema as object), schemaVersion: 7 },
        }),
      ),
    ).toMatchObject({ code: 'IMPORT_UNSUPPORTED_SCHEMA_VERSION' })
    expect(
      parseProjectExportDocument(
        JSON.stringify({
          ...base,
          layout: { ...(base.layout as object), layoutVersion: 8 },
        }),
      ),
    ).toMatchObject({ code: 'IMPORT_UNSUPPORTED_LAYOUT_VERSION' })
    const schemaWithoutVersion = { ...(base.schema as Record<string, unknown>) }
    delete schemaWithoutVersion.schemaVersion
    expect(
      parseProjectExportDocument(JSON.stringify({ ...base, schema: schemaWithoutVersion })),
    ).toMatchObject({ code: 'IMPORT_INVALID_SCHEMA' })
    const layoutWithoutVersion = { ...(base.layout as Record<string, unknown>) }
    delete layoutWithoutVersion.layoutVersion
    expect(
      parseProjectExportDocument(JSON.stringify({ ...base, layout: layoutWithoutVersion })),
    ).toMatchObject({ code: 'IMPORT_INVALID_LAYOUT_VERSION' })
  })

  it('rejects missing project metadata and missing or invalid schema fields', () => {
    const base = parsedExport()
    const schema = base.schema as Record<string, unknown>
    const project = base.project as Record<string, unknown>

    expect(
      parseProjectExportDocument(JSON.stringify({ ...base, project: { ...project, id: '' } })),
    ).toMatchObject({ code: 'IMPORT_INVALID_PROJECT_METADATA' })
    expect(
      parseProjectExportDocument(JSON.stringify({ ...base, project: undefined })),
    ).toMatchObject({ code: 'IMPORT_INVALID_PROJECT_METADATA' })
    expect(
      parseProjectExportDocument(JSON.stringify({ ...base, schema: undefined })),
    ).toMatchObject({ code: 'IMPORT_INVALID_SCHEMA' })
    expect(
      parseProjectExportDocument(
        JSON.stringify({ ...base, schema: { ...schema, documentId: 'not-a-uuid' } }),
      ),
    ).toMatchObject({ code: 'IMPORT_INVALID_SCHEMA' })
    expect(
      parseProjectExportDocument(
        JSON.stringify({ ...base, schema: { ...schema, entities: [{}] } }),
      ),
    ).toMatchObject({ code: 'IMPORT_INVALID_SCHEMA' })
    expect(
      parseProjectExportDocument(
        JSON.stringify({
          ...base,
          schema: {
            ...schema,
            relationships: [
              {
                id: IMPORT_IDS.places,
                name: 'Places',
                endpoints: [
                  { entityId: IMPORT_IDS.customer, cardinality: 'X', participation: 'none' },
                ],
              },
            ],
          },
        }),
      ),
    ).toMatchObject({ code: 'IMPORT_INVALID_SCHEMA' })
  })

  it('generates a fallback layout with an explicit notice when layout is missing or invalid', () => {
    const base = parsedExport()
    const missing = parseProjectExportDocument(JSON.stringify({ ...base, layout: undefined }))
    expect(missing.ok).toBe(true)
    if (!missing.ok) {
      return
    }
    expect(missing.layoutFallbackReason).toContain('A fresh diagram layout was generated')
    expect(missing.document.layout.schemaDocumentId).toBe(IMPORT_IDS.document)
    expect(missing.document.layout.entities?.length).toBe(3)

    const mismatched = parseProjectExportDocument(
      JSON.stringify({
        ...base,
        layout: {
          ...(base.layout as object),
          schemaDocumentId: '99999999-9999-4999-8999-999999999999',
        },
      }),
    )
    expect(mismatched.ok).toBe(true)
    if (!mismatched.ok) {
      return
    }
    expect(mismatched.layoutFallbackReason).toContain('does not belong to the exported schema')

    const badViewport = parseProjectExportDocument(
      JSON.stringify({
        ...base,
        layout: { ...(base.layout as object), viewport: { zoom: 0, panX: 0, panY: 0 } },
      }),
    )
    expect(badViewport.ok).toBe(true)
    if (!badViewport.ok) {
      return
    }
    expect(badViewport.layoutFallbackReason).toContain('viewport')
  })

  it('detects identity and name conflicts and disambiguates imported names', () => {
    const result = parseProjectExportDocument(createImportExportText())
    expect(result.ok).toBe(true)
    if (!result.ok) {
      return
    }
    const existing = [
      summary('99999999-9999-4999-8999-999999999999', 'Unrelated'),
      summary(IMPORT_IDS.project, 'University import'),
    ]
    const conflicts = analyzeImportConflicts(result.document, existing)
    expect(conflicts.identityMatch?.id).toBe(IMPORT_IDS.project)
    expect(conflicts.nameMatch?.id).toBe(IMPORT_IDS.project)
    expect(proposeImportName('University import', existing)).toBe('University import (imported)')
    expect(
      proposeImportName('University import', [
        ...existing,
        summary('88888888-8888-4888-8888-888888888888', 'University import (imported)'),
      ]),
    ).toBe('University import (imported) 2')
  })
})
