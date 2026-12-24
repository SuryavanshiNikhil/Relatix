import type { ProjectRecord } from '../../src/preload/types'
import { buildProjectExportDocument } from '../../src/renderer/domain/export/projectExport'
import { syncChenLayout } from '../../src/renderer/domain/layout/chen'
import { createLayout } from '../../src/renderer/domain/schema/operations'
import type { LayoutDocument, SchemaDocument } from '../../src/renderer/domain/schema/types'

export const IMPORT_IDS = {
  document: '11111111-1111-4111-8111-111111111111',
  project: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  customer: '22222222-2222-4222-8222-222222222222',
  customerId: '22222222-2222-4222-8222-222222222223',
  address: '22222222-2222-4222-8222-222222222224',
  city: '22222222-2222-4222-8222-222222222225',
  phone: '22222222-2222-4222-8222-222222222226',
  discount: '22222222-2222-4222-8222-222222222227',
  order: '33333333-3333-4333-8333-333333333333',
  orderId: '33333333-3333-4333-8333-333333333334',
  employee: '55555555-5555-4555-8555-555555555555',
  employeeNo: '55555555-5555-4555-8555-555555555556',
  places: '44444444-4444-4444-8444-444444444444',
  placedAt: '44444444-4444-4444-8444-444444444445',
  employs: '66666666-6666-4666-8666-666666666666',
  group: '77777777-7777-4777-8777-777777777777',
} as const

export function createImportSchema(): SchemaDocument {
  return {
    schemaVersion: 1,
    documentId: IMPORT_IDS.document,
    name: 'University import',
    description: 'Imported canonical schema',
    entities: [
      {
        id: IMPORT_IDS.customer,
        name: 'Customer',
        kind: 'strong',
        attributes: [
          {
            id: IMPORT_IDS.customerId,
            name: 'CustomerID',
            kind: 'simple',
            dataType: 'INT',
            keyStatus: 'primary',
            parentId: null,
          },
          {
            id: IMPORT_IDS.address,
            name: 'Address',
            kind: 'composite',
            dataType: 'VARCHAR',
            keyStatus: 'none',
            parentId: null,
          },
          {
            id: IMPORT_IDS.city,
            name: 'City',
            kind: 'simple',
            dataType: 'VARCHAR',
            keyStatus: 'none',
            parentId: IMPORT_IDS.address,
          },
          {
            id: IMPORT_IDS.phone,
            name: 'Phone',
            kind: 'multivalued',
            dataType: 'VARCHAR',
            keyStatus: 'none',
            parentId: null,
          },
          {
            id: IMPORT_IDS.discount,
            name: 'Discount',
            kind: 'derived',
            dataType: 'DECIMAL',
            keyStatus: 'none',
            parentId: null,
          },
        ],
      },
      {
        id: IMPORT_IDS.order,
        name: 'Order',
        kind: 'strong',
        attributes: [
          {
            id: IMPORT_IDS.orderId,
            name: 'OrderID',
            kind: 'simple',
            dataType: 'INT',
            keyStatus: 'primary',
            parentId: null,
          },
        ],
      },
      {
        id: IMPORT_IDS.employee,
        name: 'Employee',
        kind: 'weak',
        attributes: [
          {
            id: IMPORT_IDS.employeeNo,
            name: 'EmployeeNo',
            kind: 'simple',
            dataType: 'INT',
            keyStatus: 'partial',
            parentId: null,
          },
        ],
      },
    ],
    relationships: [
      {
        id: IMPORT_IDS.places,
        name: 'Places',
        identifying: false,
        endpoints: [
          {
            entityId: IMPORT_IDS.customer,
            cardinality: '1',
            participation: 'mandatory',
            roleLabel: 'buyer',
          },
          {
            entityId: IMPORT_IDS.order,
            cardinality: 'M',
            participation: 'optional',
            roleLabel: 'purchase',
          },
        ],
        attributes: [
          {
            id: IMPORT_IDS.placedAt,
            name: 'PlacedAt',
            kind: 'simple',
            dataType: 'DATETIME',
            keyStatus: 'none',
            parentId: null,
          },
        ],
      },
      {
        id: IMPORT_IDS.employs,
        name: 'Employs',
        identifying: true,
        endpoints: [
          {
            entityId: IMPORT_IDS.customer,
            cardinality: '1',
            participation: 'optional',
            roleLabel: null,
          },
          {
            entityId: IMPORT_IDS.employee,
            cardinality: 'M',
            participation: 'mandatory',
            roleLabel: null,
          },
        ],
        attributes: [],
      },
    ],
  }
}

export function createImportLayout(schema: SchemaDocument): LayoutDocument {
  const base = createLayout(schema)
  const synced = syncChenLayout(schema, {
    ...base,
    entities: [
      {
        elementId: IMPORT_IDS.customer,
        bounds: { x: 40, y: 60, width: 180, height: 90 },
        zIndex: 1,
      },
      { elementId: IMPORT_IDS.order, bounds: { x: 520, y: 60, width: 170, height: 90 }, zIndex: 2 },
      {
        elementId: IMPORT_IDS.employee,
        bounds: { x: 260, y: 460, width: 190, height: 100 },
        zIndex: 3,
      },
    ],
    relationships: [
      {
        elementId: IMPORT_IDS.places,
        bounds: { x: 300, y: 70, width: 140, height: 70 },
        zIndex: 2,
      },
      {
        elementId: IMPORT_IDS.employs,
        bounds: { x: 300, y: 360, width: 140, height: 70 },
        zIndex: 2,
      },
    ],
    groups: [
      {
        groupId: IMPORT_IDS.group,
        memberIds: [IMPORT_IDS.customer, IMPORT_IDS.order],
      },
    ],
    lockedElementIds: [IMPORT_IDS.customer, IMPORT_IDS.placedAt],
    viewport: { zoom: 1.35, panX: -48.5, panY: 72.25 },
  })
  return synced
}

export function createImportExportText(): string {
  const schema = createImportSchema()
  const layout = createImportLayout(schema)
  const project: ProjectRecord = {
    id: IMPORT_IDS.project,
    name: 'University import',
    description: 'Imported canonical schema',
    revision: 4,
    createdAt: '2026-11-21T00:00:00.000Z',
    updatedAt: '2026-11-21T01:00:00.000Z',
    schema,
    layout,
  }
  return JSON.stringify(buildProjectExportDocument(project, schema, layout), null, 2)
}
