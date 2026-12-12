export interface OutputFormat {
  name: string
  description: string
  note: string
}

export const OUTPUTS: OutputFormat[] = [
  {
    name: 'Editable SVG',
    description:
      'The primary diagram export. Standalone vector shapes and text that can be opened and edited in standard SVG tools.',
    note: 'Primary',
  },
  {
    name: 'PNG',
    description:
      'A raster image produced from the same diagram, with selectable export scale for larger or smaller renders.',
    note: 'Raster',
  },
  {
    name: 'PDF',
    description:
      'A vector print surface with page size and orientation options. Generated from the diagram, never a screenshot.',
    note: 'Print',
  },
  {
    name: 'Project JSON',
    description:
      'A portable project file carrying the schema and layout so the work can be reopened or moved.',
    note: 'Portable',
  },
  {
    name: 'SQLite DDL',
    description:
      'Deterministic CREATE TABLE statements with primary keys, foreign keys, unique constraints, and not-null rules where supported.',
    note: 'Database',
  },
]
