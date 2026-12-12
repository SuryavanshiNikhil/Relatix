export interface WorkflowStep {
  title: string
  description: string
  output: string
}

export const WORKFLOW: WorkflowStep[] = [
  {
    title: 'Describe',
    description:
      'Start with the guided wizard or build directly through structured forms. Both produce the same canonical schema.',
    output: 'Project',
  },
  {
    title: 'Validate',
    description:
      'Every schema change is checked. Error-severity issues are rejected at edit time and again before a write.',
    output: 'Rules',
  },
  {
    title: 'Arrange',
    description:
      'The Chen diagram is real SVG. Let ELK place it, then drag, zoom, pan, and edit without losing the schema.',
    output: 'Diagram',
  },
  {
    title: 'Generate',
    description:
      'The validated schema becomes deterministic SQLite DDL with keys, constraints, and surfaced warnings.',
    output: 'SQL',
  },
  {
    title: 'Export',
    description:
      'Produce an editable SVG, a PNG or PDF print surface, a portable JSON project, or the generated SQL file.',
    output: 'Files',
  },
]
