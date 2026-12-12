import type { ProjectRecord } from '../../../preload/types'
import type { LayoutDocument, SchemaDocument } from '../schema/types'

export const PROJECT_EXPORT_VERSION = 1

export interface ProjectExportDocument {
  exportKind: 'relatix-project'
  exportVersion: typeof PROJECT_EXPORT_VERSION
  project: {
    id: string
    name: string
    description: string
    revision: number
    createdAt: string
    updatedAt: string
  } | null
  schema: SchemaDocument
  layout: LayoutDocument
}

export function buildProjectExportDocument(
  project: ProjectRecord | null,
  schema: SchemaDocument,
  layout: LayoutDocument,
): ProjectExportDocument {
  return {
    exportKind: 'relatix-project',
    exportVersion: PROJECT_EXPORT_VERSION,
    project: project
      ? {
          id: project.id,
          name: project.name,
          description: project.description,
          revision: project.revision,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt,
        }
      : null,
    schema,
    layout,
  }
}

export function serializeProjectExport(
  project: ProjectRecord | null,
  schema: SchemaDocument,
  layout: LayoutDocument,
): string {
  return `${JSON.stringify(buildProjectExportDocument(project, schema, layout), null, 2)}\n`
}
