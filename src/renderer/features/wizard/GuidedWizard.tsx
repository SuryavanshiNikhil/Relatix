import { useState, type FormEvent, type JSX } from 'react'
import { Icon } from '../../app/components/Icon'
import { AppButton, StatusChip } from '../../app/components/ui'
import { schemaEditorStore } from '../../store/schemaEditorStore'
import { useSchemaEditorState } from '../../store/useSchemaEditor'
import { SchemaIssueList } from '../schema/SchemaIssueList'
import { getCardinalitySummary } from '../../domain/schema/selectors'
import type {
  AttributeKind,
  CardinalitySummary,
  KeyStatus,
  Participation,
  DataType,
} from '../../domain/schema/types'

const steps = ['Project', 'Entities', 'Attributes', 'Relationships', 'Review'] as const
const attributeKinds: AttributeKind[] = ['simple', 'composite', 'multivalued', 'derived']
const dataTypes: DataType[] = [
  'VARCHAR',
  'CHAR',
  'INT',
  'BIGINT',
  'SMALLINT',
  'DECIMAL',
  'FLOAT',
  'DOUBLE',
  'DATE',
  'TIME',
  'DATETIME',
  'TIMESTAMP',
  'BOOLEAN',
  'EMAIL',
  'TEXT',
]
const legacyDataTypes: DataType[] = ['INTEGER', 'REAL', 'BLOB', 'NUMERIC']
const summaries: CardinalitySummary[] = ['1:1', '1:M', 'M:M']

function asKeyStatus(value: string): KeyStatus {
  return value === 'primary' || value === 'partial' || value === 'foreign' || value === 'unique'
    ? (value as KeyStatus)
    : 'none'
}

function asDataType(value: string): DataType {
  const all = [...dataTypes, ...legacyDataTypes]
  return all.includes(value as DataType) ? (value as DataType) : 'VARCHAR'
}

function parseOptionalInt(value: string): number | null {
  const trimmed = value.trim()
  if (trimmed === '') return null
  const parsed = Number(trimmed)
  return Number.isInteger(parsed) ? parsed : null
}

function defaultTypeConfig(dataType: DataType): {
  length: string
  precision: string
  scale: string
} {
  if (dataType === 'VARCHAR') return { length: '255', precision: '', scale: '' }
  if (dataType === 'CHAR') return { length: '1', precision: '', scale: '' }
  if (dataType === 'DECIMAL') return { length: '', precision: '10', scale: '2' }
  return { length: '', precision: '', scale: '' }
}

function AttributeGuide({ isWeak }: { isWeak: boolean }): JSX.Element {
  return (
    <aside aria-label="Attribute guide" className="wizard-guide">
      <div className="wizard-guide__heading">
        <span className="wizard-guide__icon">
          <Icon name="attributes" size={18} />
        </span>
        <div>
          <h3>Attribute guide</h3>
          <p>Chen notation rules applied by Relatix.</p>
        </div>
      </div>
      <dl>
        <div>
          <dt>Simple</dt>
          <dd>One value. Use a solid underline for a primary key.</dd>
        </div>
        <div>
          <dt>Composite</dt>
          <dd>A parent attribute with child attributes attached to it.</dd>
        </div>
        <div>
          <dt>Multivalued</dt>
          <dd>Drawn as nested ellipses; maps to a helper table in SQLite.</dd>
        </div>
        <div>
          <dt>Derived</dt>
          <dd>Dashed ellipse; SQL output emits a non-blocking warning.</dd>
        </div>
        <div>
          <dt>{isWeak ? 'Partial key' : 'Primary key'}</dt>
          <dd>
            {isWeak
              ? 'Dashed underline identifies a weak entity relative to its owner.'
              : 'Solid underline uniquely identifies each strong entity.'}
          </dd>
        </div>
      </dl>
    </aside>
  )
}

export function GuidedWizard({ onCancel }: { onCancel?: () => void }): JSX.Element {
  const state = useSchemaEditorState()
  const [stepIndex, setStepIndex] = useState(0)
  const entities = state.schema.entities ?? []
  const relationships = state.schema.relationships ?? []
  const strongOwners = entities.filter((entity) => entity.kind === 'strong')

  const [entityName, setEntityName] = useState('')
  const [weakName, setWeakName] = useState('')
  const [weakOwnerId, setWeakOwnerId] = useState('')
  const [weakKeyName, setWeakKeyName] = useState('')
  const [selectedEntityId, setSelectedEntityId] = useState('')
  const [attributeName, setAttributeName] = useState('')
  const [attributeKind, setAttributeKind] = useState<AttributeKind>('simple')
  const [attributeType, setAttributeType] = useState<DataType>('VARCHAR')
  const [attributeLength, setAttributeLength] = useState('255')
  const [attributePrecision, setAttributePrecision] = useState('')
  const [attributeScale, setAttributeScale] = useState('')
  const [attributeKey, setAttributeKey] = useState<KeyStatus>('none')
  const [attributeParentId, setAttributeParentId] = useState('')
  const [attributeFkEntityId, setAttributeFkEntityId] = useState('')
  const [attributeFkAttributeId, setAttributeFkAttributeId] = useState('')
  const [relationshipName, setRelationshipName] = useState('')
  const [relationshipA, setRelationshipA] = useState('')
  const [relationshipB, setRelationshipB] = useState('')
  const [relationshipSummary, setRelationshipSummary] = useState<CardinalitySummary>('1:M')
  const [participationA, setParticipationA] = useState<Participation>('optional')
  const [participationB, setParticipationB] = useState<Participation>('optional')
  const [relationshipAttributeName, setRelationshipAttributeName] = useState('')

  const selectedEntity = entities.find((entity) => entity.id === selectedEntityId) ?? entities[0]
  const selectedRelationship = relationships[0]
  const step = steps[stepIndex] ?? 'Project'
  const progress = Math.round(((stepIndex + 1) / steps.length) * 100)

  function next(): void {
    setStepIndex((current) => Math.min(current + 1, steps.length - 1))
  }

  function back(): void {
    setStepIndex((current) => Math.max(current - 1, 0))
  }

  function submitEntity(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (schemaEditorStore.addEntity({ name: entityName })) {
      setEntityName('')
    }
  }

  function submitWeakEntity(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const ownerId = weakOwnerId || strongOwners[0]?.id || ''
    if (
      schemaEditorStore.createWeakEntity({
        name: weakName,
        ownerEntityId: ownerId,
        relationshipName: `${weakName} owner`,
        partialKeyName: weakKeyName || `${weakName} key`,
      })
    ) {
      setWeakName('')
      setWeakKeyName('')
    }
  }

  function submitAttribute(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (!selectedEntity) {
      return
    }
    if (
      schemaEditorStore.addAttribute(
        { kind: 'entity', id: selectedEntity.id },
        {
          name: attributeName,
          kind: attributeKind,
          dataType: attributeType,
          length: parseOptionalInt(attributeLength),
          precision: parseOptionalInt(attributePrecision),
          scale: parseOptionalInt(attributeScale),
          keyStatus: attributeKey,
          parentId: attributeParentId || null,
          derivationDescription: null,
          foreignKeyEntityId: attributeKey === 'foreign' ? attributeFkEntityId || null : null,
          foreignKeyAttributeId: attributeKey === 'foreign' ? attributeFkAttributeId || null : null,
        },
      )
    ) {
      setAttributeName('')
      setAttributeKey('none')
      setAttributeFkEntityId('')
      setAttributeFkAttributeId('')
    }
  }

  function submitRelationship(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const first = relationshipA || entities[0]?.id || ''
    const second = relationshipB || entities[1]?.id || entities[0]?.id || ''
    if (
      schemaEditorStore.addRelationship({
        name: relationshipName,
        endpoints: [
          {
            entityId: first,
            cardinality: relationshipSummary === 'M:M' ? 'M' : '1',
            participation: participationA,
          },
          {
            entityId: second,
            cardinality: relationshipSummary === '1:1' ? '1' : 'M',
            participation: participationB,
          },
        ],
      })
    ) {
      setRelationshipName('')
    }
  }

  return (
    <section aria-label="Guided schema wizard" className="page wizard-page">
      <header className="page__header">
        <div className="page__title">
          <p className="eyebrow">Guided schema wizard</p>
          <h2>{step} details</h2>
          <p>
            Build the canonical schema step by step. Every answer is validated and synchronized with
            the diagram.
          </p>
        </div>
        <div className="page__actions">
          <StatusChip tone="accent">
            Step {stepIndex + 1} of {steps.length}
          </StatusChip>
          <AppButton
            aria-label="Cancel wizard"
            icon="close"
            onClick={onCancel}
            size="sm"
            variant="ghost"
          >
            Cancel
          </AppButton>
        </div>
      </header>

      <div
        aria-label="Wizard progress"
        className="wizard-progress"
        role="progressbar"
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={progress}
      >
        <span style={{ width: `${progress}%` }} />
      </div>

      <div className="wizard-layout">
        <nav aria-label="Wizard steps" className="wizard-rail">
          <p className="wizard-rail__label">Steps</p>
          <ol>
            {steps.map((label, index) => (
              <li key={label}>
                <button
                  aria-current={index === stepIndex ? 'step' : undefined}
                  className="wizard-rail__step"
                  onClick={() => setStepIndex(index)}
                  type="button"
                >
                  <span className="wizard-rail__number">{index + 1}</span>
                  <span>{label}</span>
                  {index < stepIndex ? <Icon name="check" size={14} /> : null}
                </button>
              </li>
            ))}
          </ol>
          <div className="wizard-rail__summary">
            <span>Entities</span>
            <strong>{entities.length}</strong>
            <span>Relationships</span>
            <strong>{relationships.length}</strong>
          </div>
        </nav>

        <div className="wizard-main">
          <section className="ui-panel wizard-panel" key={step}>
            <div className="ui-panel__body">
              {step === 'Project' ? (
                <>
                  <h2>Project details</h2>
                  <label>
                    Name
                    <input
                      aria-label="Wizard project name"
                      value={state.schema.name}
                      onChange={(event) =>
                        schemaEditorStore.setProjectMeta(event.target.value, state.description)
                      }
                    />
                  </label>
                  <label>
                    Description
                    <textarea
                      aria-label="Wizard project description"
                      value={state.description}
                      onChange={(event) =>
                        schemaEditorStore.setProjectMeta(state.name, event.target.value)
                      }
                    />
                  </label>
                </>
              ) : null}

              {step === 'Entities' ? (
                <>
                  <h2>Entities</h2>
                  <form className="builder-form" onSubmit={submitEntity}>
                    <label>
                      Entity name
                      <input
                        aria-label="Wizard entity name"
                        value={entityName}
                        onChange={(event) => setEntityName(event.target.value)}
                      />
                    </label>
                    <button type="submit">Add entity</button>
                  </form>
                  <form className="builder-form" onSubmit={submitWeakEntity}>
                    <h3>Weak entity</h3>
                    <label>
                      Name
                      <input
                        aria-label="Wizard weak entity name"
                        value={weakName}
                        onChange={(event) => setWeakName(event.target.value)}
                      />
                    </label>
                    <label>
                      Owner
                      <select
                        aria-label="Wizard weak entity owner"
                        value={weakOwnerId || strongOwners[0]?.id || ''}
                        onChange={(event) => setWeakOwnerId(event.target.value)}
                      >
                        {strongOwners.map((entity) => (
                          <option key={entity.id} value={entity.id}>
                            {entity.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Partial key
                      <input
                        aria-label="Wizard partial key name"
                        value={weakKeyName}
                        onChange={(event) => setWeakKeyName(event.target.value)}
                      />
                    </label>
                    <button type="submit">Add weak entity</button>
                  </form>
                  <ul className="builder-list">
                    {entities.map((entity) => (
                      <li key={entity.id}>
                        <span>
                          {entity.name} ({entity.kind ?? 'strong'})
                        </span>
                        <button
                          type="button"
                          aria-label={`Delete wizard entity ${entity.name}`}
                          onClick={() => schemaEditorStore.deleteEntity(entity.id)}
                        >
                          Delete
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}

              {step === 'Attributes' ? (
                <>
                  <h2>Attributes</h2>
                  <label>
                    Entity
                    <select
                      aria-label="Wizard attribute entity"
                      value={selectedEntity?.id ?? ''}
                      onChange={(event) => setSelectedEntityId(event.target.value)}
                    >
                      {entities.map((entity) => (
                        <option key={entity.id} value={entity.id}>
                          {entity.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <form className="wizard-attribute-form" onSubmit={submitAttribute}>
                    <label>
                      Attribute name
                      <input
                        aria-label="Wizard attribute name"
                        value={attributeName}
                        onChange={(event) => setAttributeName(event.target.value)}
                      />
                    </label>
                    <label>
                      Kind
                      <select
                        aria-label="Wizard attribute kind"
                        value={attributeKind}
                        onChange={(event) => setAttributeKind(event.target.value as AttributeKind)}
                      >
                        {attributeKinds.map((kind) => (
                          <option key={kind} value={kind}>
                            {kind}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Data type
                      <select
                        aria-label="Wizard attribute type"
                        value={attributeType}
                        onChange={(event) => {
                          const next = asDataType(event.target.value)
                          const cfg = defaultTypeConfig(next)
                          setAttributeType(next)
                          setAttributeLength(cfg.length)
                          setAttributePrecision(cfg.precision)
                          setAttributeScale(cfg.scale)
                        }}
                      >
                        {[
                          ...dataTypes,
                          ...(legacyDataTypes.includes(attributeType) ? [attributeType] : []),
                        ].map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </label>
                    {attributeType === 'VARCHAR' || attributeType === 'CHAR' ? (
                      <label>
                        Length
                        <input
                          aria-label="Wizard attribute length"
                          inputMode="numeric"
                          onChange={(event) => setAttributeLength(event.target.value)}
                          value={attributeLength}
                        />
                      </label>
                    ) : null}
                    {attributeType === 'DECIMAL' ? (
                      <>
                        <label>
                          Precision
                          <input
                            aria-label="Wizard attribute precision"
                            inputMode="numeric"
                            onChange={(event) => setAttributePrecision(event.target.value)}
                            value={attributePrecision}
                          />
                        </label>
                        <label>
                          Scale
                          <input
                            aria-label="Wizard attribute scale"
                            inputMode="numeric"
                            onChange={(event) => setAttributeScale(event.target.value)}
                            value={attributeScale}
                          />
                        </label>
                      </>
                    ) : null}
                    <label>
                      Key
                      <select
                        aria-label="Wizard attribute key"
                        value={attributeKey}
                        onChange={(event) => {
                          const next = asKeyStatus(event.target.value)
                          setAttributeKey(next)
                          if (next !== 'foreign') {
                            setAttributeFkEntityId('')
                            setAttributeFkAttributeId('')
                          }
                        }}
                      >
                        <option value="none">None</option>
                        {selectedEntity?.kind === 'weak' ? (
                          <option value="partial">Partial</option>
                        ) : (
                          <option value="primary">Primary</option>
                        )}
                        <option value="foreign">Foreign</option>
                        <option value="unique">Unique</option>
                      </select>
                    </label>
                    {attributeKey === 'foreign' ? (
                      <>
                        <label>
                          Referenced entity
                          <select
                            aria-label="Wizard attribute foreign key entity"
                            value={attributeFkEntityId}
                            onChange={(event) => {
                              setAttributeFkEntityId(event.target.value)
                              setAttributeFkAttributeId('')
                            }}
                          >
                            <option value="">Select entity</option>
                            {entities.map((entity) => (
                              <option key={entity.id} value={entity.id}>
                                {entity.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Referenced attribute
                          <select
                            aria-label="Wizard attribute foreign key attribute"
                            value={attributeFkAttributeId}
                            onChange={(event) => setAttributeFkAttributeId(event.target.value)}
                          >
                            <option value="">Select attribute</option>
                            {(
                              entities.find((entity) => entity.id === attributeFkEntityId)
                                ?.attributes ?? []
                            )
                              .filter((attribute) =>
                                ['primary', 'unique'].includes(attribute.keyStatus ?? 'none'),
                              )
                              .map((attribute) => (
                                <option key={attribute.id} value={attribute.id}>
                                  {attribute.name}
                                </option>
                              ))}
                          </select>
                        </label>
                      </>
                    ) : null}
                    <label>
                      Parent
                      <select
                        aria-label="Wizard attribute parent"
                        value={attributeParentId}
                        onChange={(event) => setAttributeParentId(event.target.value)}
                      >
                        <option value="">None</option>
                        {(selectedEntity?.attributes ?? [])
                          .filter((attribute) => attribute.kind === 'composite')
                          .map((attribute) => (
                            <option key={attribute.id} value={attribute.id}>
                              {attribute.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    <AppButton
                      disabled={!selectedEntity}
                      icon="plus"
                      type="submit"
                      variant="primary"
                    >
                      Add attribute
                    </AppButton>
                  </form>
                  <div className="wizard-attribute-table-wrap">
                    <table className="wizard-attribute-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Kind</th>
                          <th>Type</th>
                          <th>Key</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(selectedEntity?.attributes ?? []).map((attribute) => (
                          <tr key={attribute.id}>
                            <td>{attribute.name}</td>
                            <td>{attribute.kind ?? 'simple'}</td>
                            <td>{attribute.dataType ?? 'TEXT'}</td>
                            <td>
                              <select
                                aria-label={`Wizard key status for ${attribute.name}`}
                                value={attribute.keyStatus ?? 'none'}
                                onChange={(event) => {
                                  const nextStatus = asKeyStatus(event.target.value)
                                  if (nextStatus === 'foreign') {
                                    const targetEntity =
                                      entities.find((entity) =>
                                        (entity.attributes ?? []).some((candidate) =>
                                          ['primary', 'unique'].includes(
                                            candidate.keyStatus ?? 'none',
                                          ),
                                        ),
                                      ) ?? entities[0]
                                    const targetAttribute = (targetEntity?.attributes ?? []).find(
                                      (candidate) =>
                                        ['primary', 'unique'].includes(
                                          candidate.keyStatus ?? 'none',
                                        ),
                                    )
                                    schemaEditorStore.editAttribute(
                                      { kind: 'entity', id: selectedEntity?.id ?? '' },
                                      attribute.id,
                                      {
                                        keyStatus: nextStatus,
                                        foreignKeyEntityId: targetEntity?.id ?? null,
                                        foreignKeyAttributeId: targetAttribute?.id ?? null,
                                      },
                                    )
                                    return
                                  }
                                  schemaEditorStore.editAttribute(
                                    { kind: 'entity', id: selectedEntity?.id ?? '' },
                                    attribute.id,
                                    {
                                      keyStatus: nextStatus,
                                      foreignKeyEntityId: null,
                                      foreignKeyAttributeId: null,
                                    },
                                  )
                                }}
                              >
                                <option value="none">None</option>
                                {selectedEntity?.kind === 'weak' ? (
                                  <option value="partial">Partial</option>
                                ) : (
                                  <option value="primary">Primary</option>
                                )}
                                <option value="foreign">Foreign</option>
                                <option value="unique">Unique</option>
                              </select>
                            </td>
                          </tr>
                        ))}
                        {(selectedEntity?.attributes ?? []).length === 0 ? (
                          <tr>
                            <td className="wizard-attribute-table__empty" colSpan={4}>
                              No attributes yet for {selectedEntity?.name ?? 'this entity'}.
                            </td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : null}

              {step === 'Relationships' ? (
                <>
                  <h2>Relationships</h2>
                  <form className="builder-form" onSubmit={submitRelationship}>
                    <label>
                      Relationship name
                      <input
                        aria-label="Wizard relationship name"
                        value={relationshipName}
                        onChange={(event) => setRelationshipName(event.target.value)}
                      />
                    </label>
                    <label>
                      First entity
                      <select
                        aria-label="Wizard first entity"
                        value={relationshipA || entities[0]?.id || ''}
                        onChange={(event) => setRelationshipA(event.target.value)}
                      >
                        {entities.map((entity) => (
                          <option key={entity.id} value={entity.id}>
                            {entity.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Second entity
                      <select
                        aria-label="Wizard second entity"
                        value={relationshipB || entities[1]?.id || entities[0]?.id || ''}
                        onChange={(event) => setRelationshipB(event.target.value)}
                      >
                        {entities.map((entity) => (
                          <option key={entity.id} value={entity.id}>
                            {entity.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Cardinality
                      <select
                        aria-label="Wizard cardinality"
                        value={relationshipSummary}
                        onChange={(event) =>
                          setRelationshipSummary(event.target.value as CardinalitySummary)
                        }
                      >
                        {summaries.map((summary) => (
                          <option key={summary} value={summary}>
                            {summary}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      First participation
                      <select
                        aria-label="Wizard first participation"
                        value={participationA}
                        onChange={(event) => setParticipationA(event.target.value as Participation)}
                      >
                        <option value="optional">Optional</option>
                        <option value="mandatory">Mandatory</option>
                      </select>
                    </label>
                    <label>
                      Second participation
                      <select
                        aria-label="Wizard second participation"
                        value={participationB}
                        onChange={(event) => setParticipationB(event.target.value as Participation)}
                      >
                        <option value="optional">Optional</option>
                        <option value="mandatory">Mandatory</option>
                      </select>
                    </label>
                    <button type="submit">Add relationship</button>
                  </form>
                  <ul className="builder-list">
                    {relationships.map((relationship) => (
                      <li key={relationship.id}>
                        <span>
                          {relationship.name} · {getCardinalitySummary(relationship) ?? 'invalid'}
                        </span>
                        <button
                          type="button"
                          aria-label={`Delete wizard relationship ${relationship.name}`}
                          onClick={() => schemaEditorStore.deleteRelationship(relationship.id)}
                        >
                          Delete
                        </button>
                      </li>
                    ))}
                  </ul>
                  {selectedRelationship ? (
                    <form
                      className="builder-form"
                      onSubmit={(event) => {
                        event.preventDefault()
                        if (
                          schemaEditorStore.addRelationshipAttribute(selectedRelationship.id, {
                            name: relationshipAttributeName,
                            kind: 'simple',
                            dataType: 'VARCHAR',
                            length: 255,
                            precision: null,
                            scale: null,
                            keyStatus: 'none',
                            parentId: null,
                            derivationDescription: null,
                          })
                        ) {
                          setRelationshipAttributeName('')
                        }
                      }}
                    >
                      <label>
                        Relationship attribute
                        <input
                          aria-label="Wizard relationship attribute"
                          value={relationshipAttributeName}
                          onChange={(event) => setRelationshipAttributeName(event.target.value)}
                        />
                      </label>
                      <button type="submit">Add relationship attribute</button>
                    </form>
                  ) : null}
                </>
              ) : null}

              {step === 'Review' ? (
                <>
                  <h2>Review schema</h2>
                  <dl className="review-grid">
                    <div>
                      <dt>Project</dt>
                      <dd>{state.name}</dd>
                    </div>
                    <div>
                      <dt>Entities</dt>
                      <dd>{entities.length}</dd>
                    </div>
                    <div>
                      <dt>Relationships</dt>
                      <dd>{relationships.length}</dd>
                    </div>
                    <div>
                      <dt>Status</dt>
                      <dd>{state.saveStatus}</dd>
                    </div>
                  </dl>
                  <SchemaIssueList issues={state.issues} title="Review validation" />
                  <button type="button" onClick={() => void schemaEditorStore.validateNow()}>
                    Validate schema
                  </button>
                </>
              ) : null}
            </div>
          </section>

          <div className="wizard-actions">
            <AppButton icon="chevron-left" onClick={back} disabled={stepIndex === 0}>
              Back
            </AppButton>
            {stepIndex < steps.length - 1 ? (
              <AppButton icon="chevron-right" onClick={next} variant="primary">
                Next
              </AppButton>
            ) : (
              <AppButton
                icon="save"
                onClick={() => void schemaEditorStore.saveProject()}
                variant="primary"
              >
                {state.project ? 'Save project' : 'Create project'}
              </AppButton>
            )}
          </div>
        </div>

        <AttributeGuide isWeak={selectedEntity?.kind === 'weak'} />
      </div>
    </section>
  )
}
