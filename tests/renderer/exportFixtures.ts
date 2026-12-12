import type { ProjectRecord } from '../../src/preload/types'
import { syncChenLayout } from '../../src/renderer/domain/layout/chen'
import { createLayout } from '../../src/renderer/domain/schema/operations'
import type {
  Cardinality,
  LayoutDocument,
  SchemaDocument,
  ValidationReport,
} from '../../src/renderer/domain/schema/types'
import type { ExportDocumentState } from '../../src/renderer/services/exportService'

const DOC = '11111111-1111-4111-8111-111111111111'
const CUSTOMER = '22222222-2222-4222-8222-222222222222'
const ORDER = '33333333-3333-4333-8333-333333333333'
const PLACES = '44444444-4444-4444-8444-444444444444'

export interface ExportFixtureOptions {
  cardinalities?: [Cardinality, Cardinality]
  projectName?: string
  validation?: ValidationReport | null
}

export interface ExportFixture extends ExportDocumentState {
  schema: SchemaDocument
  layout: LayoutDocument
}

export function createExportFixture(options: ExportFixtureOptions = {}): ExportFixture {
  const [first, second] = options.cardinalities ?? ['1', 'M']
  const schema: SchemaDocument = {
    schemaVersion: 1,
    documentId: DOC,
    name: 'Export fixture',
    description: '',
    entities: [
      { id: CUSTOMER, name: 'Customer', kind: 'strong', attributes: [] },
      { id: ORDER, name: 'Order', kind: 'strong', attributes: [] },
    ],
    relationships: [
      {
        id: PLACES,
        name: 'Places',
        identifying: false,
        endpoints: [
          {
            entityId: CUSTOMER,
            cardinality: first,
            participation: 'mandatory',
            roleLabel: null,
          },
          {
            entityId: ORDER,
            cardinality: second,
            participation: 'optional',
            roleLabel: null,
          },
        ],
        attributes: [],
      },
    ],
  }
  const layout = syncChenLayout(schema, createLayout(schema))
  const project: ProjectRecord = {
    id: DOC,
    name: options.projectName ?? 'University export',
    description: '',
    revision: 3,
    createdAt: '2026-11-21T00:00:00.000Z',
    updatedAt: '2026-11-21T01:00:00.000Z',
    schema,
    layout,
  }
  return {
    project,
    projectName: project.name,
    schema,
    layout,
    validation:
      options.validation === undefined
        ? {
            schemaVersion: 1,
            issues: [],
            errorCount: 0,
            warningCount: 0,
            isValid: true,
          }
        : options.validation,
  }
}
