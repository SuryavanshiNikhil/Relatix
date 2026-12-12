export interface Feature {
  title: string
  description: string
  meta: string
}

export const FEATURES: Feature[] = [
  {
    title: 'Guided wizard',
    description:
      'Move through project, entities, attributes, relationships, and review. Step backward and forward without losing entered data.',
    meta: '5 steps',
  },
  {
    title: 'Manual form builder',
    description:
      'Build the same canonical schema directly, with structured forms for entities, attributes, keys, relationships, and participation.',
    meta: 'Same model',
  },
  {
    title: 'Interactive Chen editor',
    description:
      'Strong and weak entities, simple through derived attributes, identifying relationships, connectors, and text notes on a real SVG canvas.',
    meta: 'SVG first',
  },
  {
    title: 'ELK auto-layout',
    description:
      'A deterministic layered layout places entities and relationships. Zoom to the cursor, pan, reset, or fit the whole diagram.',
    meta: 'Layered',
  },
  {
    title: 'Undo and shortcuts',
    description:
      'Schema and layout edits are undoable. Copy, paste, group, nudge, and open the full shortcut reference with F1.',
    meta: 'Keyboard',
  },
  {
    title: 'Validation gate',
    description:
      'Error-severity issues block saves and SQL generation. The diagram keeps rendering so the problem stays findable.',
    meta: 'Zero errors',
  },
  {
    title: 'SQLite DDL',
    description:
      'Deterministic output with explicit primary keys, foreign keys, unique constraints, and not-null rules where the model supports them.',
    meta: 'SQLite',
  },
  {
    title: 'Five exports',
    description:
      'Editable SVG is the primary diagram export. PNG, PDF, project JSON, and SQL are produced from the same validated schema.',
    meta: 'SVG / PNG / PDF / JSON / SQL',
  },
  {
    title: 'Local projects',
    description:
      'Autosave, project search, confirmed deletion, and a crash-recovery journal that always requires an explicit review.',
    meta: 'On device',
  },
]
