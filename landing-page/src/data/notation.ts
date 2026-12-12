export type NotationKind =
  | 'entity'
  | 'weak-entity'
  | 'attribute'
  | 'multivalued'
  | 'derived'
  | 'primary-key'
  | 'relationship'
  | 'identifying'
  | 'participation'

export interface NotationEntry {
  kind: NotationKind
  name: string
  description: string
}

export const NOTATION: NotationEntry[] = [
  {
    kind: 'entity',
    name: 'Entity',
    description: 'A sharp-cornered rectangle. No rounded corners, ever.',
  },
  {
    kind: 'weak-entity',
    name: 'Weak entity',
    description: 'Two nested rectangles with a visible gap.',
  },
  {
    kind: 'attribute',
    name: 'Attribute',
    description: 'A single ellipse attached to its owner.',
  },
  {
    kind: 'multivalued',
    name: 'Multivalued',
    description: 'Two nested ellipses for a value that repeats.',
  },
  {
    kind: 'derived',
    name: 'Derived',
    description: 'A dashed ellipse for a computed value.',
  },
  {
    kind: 'primary-key',
    name: 'Primary key',
    description: 'A solid underline on the key attribute text.',
  },
  {
    kind: 'relationship',
    name: 'Relationship',
    description: 'A diamond polygon between participating entities.',
  },
  {
    kind: 'identifying',
    name: 'Identifying',
    description: 'Two nested diamonds for an identifying relationship.',
  },
  {
    kind: 'participation',
    name: 'Cardinality and participation',
    description: '1 or M at each endpoint; a double line means mandatory.',
  },
]
