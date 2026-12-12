import type { JSX } from 'react'
import { Icon } from '../../app/components/Icon'
import { AppButton, Panel } from '../../app/components/ui'
import type { WorkspaceView } from '../../app/navigation'
import { useProjectStoreState } from '../../store/useProjectStore'
import { useSchemaEditorState } from '../../store/useSchemaEditor'

function MethodCard({
  description,
  icon,
  onClick,
  steps,
  title,
}: {
  description: string
  icon: 'wizard' | 'attributes'
  onClick: () => void
  steps: string[]
  title: string
}): JSX.Element {
  return (
    <button className="mode-card" onClick={onClick} type="button">
      <span className="mode-card__icon">
        <Icon name={icon} size={24} />
      </span>
      <span className="mode-card__body">
        <strong>{title}</strong>
        <span className="mode-card__description">{description}</span>
        <span className="mode-card__steps">
          {steps.map((step, index) => (
            <span key={step}>
              <em>{index + 1}</em>
              {step}
            </span>
          ))}
        </span>
      </span>
      <span className="mode-card__arrow">
        <Icon name="chevron-right" size={18} />
      </span>
    </button>
  )
}

export function ModeSelection({
  onNavigate,
  onResetProject,
}: {
  onNavigate: (view: WorkspaceView) => void
  onResetProject: () => void
}): JSX.Element {
  const editor = useSchemaEditorState()
  const projects = useProjectStoreState()

  return (
    <section aria-label="New project mode selection" className="page mode-page">
      <header className="page__header">
        <div className="page__title">
          <p className="eyebrow">New project</p>
          <h2>Choose how you want to build</h2>
          <p>
            Both paths write to the same canonical schema, so you can switch between them without
            losing validation, SQL generation, or diagram editing.
          </p>
        </div>
        <div className="page__actions">
          <AppButton icon="plus" onClick={onResetProject} variant="primary">
            Blank schema
          </AppButton>
          <AppButton icon="folder" onClick={() => onNavigate('projects')}>
            Open saved project
          </AppButton>
        </div>
      </header>

      <div className="mode-page__grid">
        <MethodCard
          description="Answer guided questions about entities, attributes, and relationships."
          icon="wizard"
          onClick={() => onNavigate('wizard')}
          steps={['Project details', 'Entities', 'Attributes', 'Relationships', 'Review']}
          title="Guided setup"
        />
        <MethodCard
          description="Work directly with a structured form and inspect every schema change as it happens."
          icon="attributes"
          onClick={() => onNavigate('manual')}
          steps={['Entities', 'Attributes', 'Weak entities', 'Relationships', 'Validation']}
          title="Manual form builder"
        />
      </div>

      <Panel description="Current editor state before you choose a path." title="Starting point">
        <div className="mode-page__summary">
          <div>
            <span>Project</span>
            <strong>{editor.name || 'Untitled project'}</strong>
          </div>
          <div>
            <span>Entities</span>
            <strong>{editor.schema.entities?.length ?? 0}</strong>
          </div>
          <div>
            <span>Relationships</span>
            <strong>{editor.schema.relationships?.length ?? 0}</strong>
          </div>
          <div>
            <span>Saved projects</span>
            <strong>{projects.projects.length}</strong>
          </div>
        </div>
      </Panel>
    </section>
  )
}
