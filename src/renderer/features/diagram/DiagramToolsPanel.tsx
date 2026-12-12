import type { JSX } from 'react'
import { Icon, type IconName } from '../../app/components/Icon'

export type DiagramTool =
  | 'select'
  | 'pan'
  | 'entity'
  | 'relationship'
  | 'attribute'
  | 'weak-entity'
  | 'composite'
  | 'multivalued'
  | 'derived'
  | 'connector'
  | 'note'

const TOOLS: ReadonlyArray<{
  hint: string
  icon: IconName
  id: DiagramTool
  label: string
  short: string
}> = [
  {
    id: 'select',
    label: 'Select',
    short: 'SEL',
    icon: 'cursor',
    hint: 'Select and edit diagram elements',
  },
  {
    id: 'pan',
    label: 'Pan',
    short: 'PAN',
    icon: 'hand',
    hint: 'Drag the canvas without moving elements',
  },
  { id: 'entity', label: 'Entity', short: 'ENT', icon: 'entity', hint: 'Add a strong entity' },
  {
    id: 'relationship',
    label: 'Relationship',
    short: 'REL',
    icon: 'relationship',
    hint: 'Add a relationship',
  },
  {
    id: 'attribute',
    label: 'Attribute',
    short: 'ATT',
    icon: 'attributes',
    hint: 'Add a simple attribute',
  },
  {
    id: 'weak-entity',
    label: 'Weak entity',
    short: 'WEK',
    icon: 'weak-entity',
    hint: 'Add a weak entity with an owner',
  },
  {
    id: 'composite',
    label: 'Composite attribute',
    short: 'CMP',
    icon: 'composite',
    hint: 'Add a composite attribute',
  },
  {
    id: 'multivalued',
    label: 'Multivalued attribute',
    short: 'MUL',
    icon: 'multivalued',
    hint: 'Add a multivalued attribute',
  },
  {
    id: 'derived',
    label: 'Derived attribute',
    short: 'DER',
    icon: 'derived',
    hint: 'Add a derived attribute',
  },
  {
    id: 'connector',
    label: 'Connector',
    short: 'CON',
    icon: 'connector',
    hint: 'Inspect schema-driven connectors',
  },
  {
    id: 'note',
    label: 'Text note',
    short: 'NOTE',
    icon: 'note',
    hint: 'Text notes are not part of the canonical schema',
  },
]

export function DiagramToolsPanel({
  activeTool,
  onChange,
  onSnapToggle,
  onGridToggle,
  snapToGrid,
  showGrid,
}: {
  activeTool: DiagramTool
  onChange: (tool: DiagramTool) => void
  onSnapToggle: () => void
  onGridToggle: () => void
  snapToGrid: boolean
  showGrid: boolean
}): JSX.Element {
  return (
    <aside aria-label="Diagram tools" className="diagram-workspace__tools">
      <p className="diagram-workspace__panel-label">Tools</p>
      <div className="diagram-workspace__tool-list">
        {TOOLS.map((tool) => (
          <button
            aria-label={`${tool.label} tool`}
            aria-pressed={activeTool === tool.id}
            className="diagram-workspace__tool-button"
            key={tool.id}
            onClick={() => onChange(tool.id)}
            title={tool.hint}
            type="button"
          >
            <Icon name={tool.icon} size={18} />
            <span>{tool.short}</span>
          </button>
        ))}
      </div>
      <div className="diagram-workspace__tool-divider" />
      <button
        aria-label="Snap to grid"
        aria-pressed={snapToGrid}
        className="diagram-workspace__tool-button"
        onClick={onSnapToggle}
        title="Snap layout changes to a 20px grid"
        type="button"
      >
        <Icon name="magnet" size={18} />
        <span>SNAP</span>
      </button>
      <button
        aria-label="Show grid"
        aria-pressed={showGrid}
        className="diagram-workspace__tool-button"
        onClick={onGridToggle}
        title="Toggle the canvas grid"
        type="button"
      >
        <Icon name="grid" size={18} />
        <span>GRID</span>
      </button>
    </aside>
  )
}
