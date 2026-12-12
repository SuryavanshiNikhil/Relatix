import { useState, type FormEvent, type JSX } from 'react'
import { schemaEditorStore } from '../../store/schemaEditorStore'
import { useSchemaEditorState } from '../../store/useSchemaEditor'
import { SchemaIssueList } from '../schema/SchemaIssueList'
import { getCardinalitySummary } from '../../domain/schema/selectors'
import type {
  AttributeKind,
  CardinalitySummary,
  DataType,
  EntityKind,
  KeyStatus,
  Participation,
} from '../../domain/schema/types'

interface AttributeFormState {
  name: string
  kind: AttributeKind
  dataType: DataType
  length: string
  precision: string
  scale: string
  keyStatus: KeyStatus
  parentId: string
  derivationDescription: string
  foreignKeyEntityId: string
  foreignKeyAttributeId: string
}

interface RelationshipFormState {
  name: string
  entityA: string
  entityB: string
  summary: CardinalitySummary
  participationA: Participation
  participationB: Participation
  identifying: boolean
}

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
const keyStatuses: KeyStatus[] = ['none', 'primary', 'partial', 'foreign', 'unique']
const cardinalitySummaries: CardinalitySummary[] = ['1:1', '1:M', 'M:M']

function asKeyStatus(value: string): KeyStatus {
  return keyStatuses.includes(value as KeyStatus) ? (value as KeyStatus) : 'none'
}

function asAttributeKind(value: string): AttributeKind {
  return attributeKinds.includes(value as AttributeKind) ? (value as AttributeKind) : 'simple'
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

function defaultTypeConfig(
  dataType: DataType,
): Pick<AttributeFormState, 'length' | 'precision' | 'scale'> {
  if (dataType === 'VARCHAR') return { length: '255', precision: '', scale: '' }
  if (dataType === 'CHAR') return { length: '1', precision: '', scale: '' }
  if (dataType === 'DECIMAL') return { length: '', precision: '10', scale: '2' }
  return { length: '', precision: '', scale: '' }
}

function asSummary(value: string): CardinalitySummary {
  return cardinalitySummaries.includes(value as CardinalitySummary)
    ? (value as CardinalitySummary)
    : '1:M'
}

export function ManualBuilder(): JSX.Element {
  const state = useSchemaEditorState()
  const entities = state.schema.entities ?? []
  const relationships = state.schema.relationships ?? []

  const [entityName, setEntityName] = useState('')
  const [entityKind, setEntityKind] = useState<EntityKind>('strong')
  const [weakName, setWeakName] = useState('')
  const [weakOwnerId, setWeakOwnerId] = useState('')
  const [weakRelationshipName, setWeakRelationshipName] = useState('')
  const [weakKeyName, setWeakKeyName] = useState('')
  const [selectedEntityId, setSelectedEntityId] = useState('')
  const [attributeForm, setAttributeForm] = useState<AttributeFormState>({
    name: '',
    kind: 'simple',
    dataType: 'VARCHAR',
    length: '255',
    precision: '',
    scale: '',
    keyStatus: 'none',
    parentId: '',
    derivationDescription: '',
    foreignKeyEntityId: '',
    foreignKeyAttributeId: '',
  })
  const [relationshipForm, setRelationshipForm] = useState<RelationshipFormState>({
    name: '',
    entityA: '',
    entityB: '',
    summary: '1:M',
    participationA: 'optional',
    participationB: 'optional',
    identifying: false,
  })
  const [selectedRelationshipId, setSelectedRelationshipId] = useState('')
  const [relationshipAttributeName, setRelationshipAttributeName] = useState('')

  const selectedEntity = entities.find((entity) => entity.id === selectedEntityId) ?? entities[0]
  const selectedRelationship =
    relationships.find((item) => item.id === selectedRelationshipId) ?? relationships[0]
  const entityAttributes = selectedEntity?.attributes ?? []
  const strongOwners = entities.filter((entity) => entity.kind === 'strong')

  function submitEntity(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (schemaEditorStore.addEntity({ name: entityName, kind: entityKind })) {
      setEntityName('')
    }
  }

  function submitWeakEntity(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const ownerId = weakOwnerId || strongOwners[0]?.id || ''
    const created = schemaEditorStore.createWeakEntity({
      name: weakName,
      ownerEntityId: ownerId,
      relationshipName: weakRelationshipName || `${weakName} owner`,
      partialKeyName: weakKeyName || `${weakName} key`,
    })
    if (created) {
      setWeakName('')
      setWeakRelationshipName('')
      setWeakKeyName('')
    }
  }

  function submitAttribute(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (!selectedEntity) {
      return
    }
    const keyStatus = asKeyStatus(attributeForm.keyStatus)
    const created = schemaEditorStore.addAttribute(
      { kind: 'entity', id: selectedEntity.id },
      {
        name: attributeForm.name,
        kind: attributeForm.kind,
        dataType: attributeForm.dataType,
        length: parseOptionalInt(attributeForm.length),
        precision: parseOptionalInt(attributeForm.precision),
        scale: parseOptionalInt(attributeForm.scale),
        keyStatus,
        parentId: attributeForm.parentId || null,
        derivationDescription: attributeForm.derivationDescription || null,
        foreignKeyEntityId:
          keyStatus === 'foreign' ? attributeForm.foreignKeyEntityId || null : null,
        foreignKeyAttributeId:
          keyStatus === 'foreign' ? attributeForm.foreignKeyAttributeId || null : null,
      },
    )
    if (created) {
      setAttributeForm({
        name: '',
        kind: 'simple',
        dataType: 'VARCHAR',
        length: '255',
        precision: '',
        scale: '',
        keyStatus: 'none',
        parentId: '',
        derivationDescription: '',
        foreignKeyEntityId: '',
        foreignKeyAttributeId: '',
      })
    }
  }

  function submitRelationship(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const entityA = relationshipForm.entityA || entities[0]?.id || ''
    const entityB = relationshipForm.entityB || entities[1]?.id || entities[0]?.id || ''
    const created = schemaEditorStore.addRelationship({
      name: relationshipForm.name,
      identifying: relationshipForm.identifying,
      endpoints: [
        {
          entityId: entityA,
          cardinality: relationshipForm.summary === 'M:M' ? 'M' : '1',
          participation: relationshipForm.participationA,
        },
        {
          entityId: entityB,
          cardinality: relationshipForm.summary === '1:1' ? '1' : 'M',
          participation: relationshipForm.participationB,
        },
      ],
    })
    if (created) {
      setRelationshipForm((current) => ({ ...current, name: '' }))
    }
  }

  function submitRelationshipAttribute(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (!selectedRelationship) {
      return
    }
    if (
      schemaEditorStore.addRelationshipAttribute(selectedRelationship.id, {
        name: relationshipAttributeName,
        kind: 'simple',
        dataType: 'TEXT',
        keyStatus: 'none',
        parentId: null,
        derivationDescription: null,
      })
    ) {
      setRelationshipAttributeName('')
    }
  }

  return (
    <section className="builder-layout" aria-label="Manual schema builder">
      <div className="builder-column">
        <article className="builder-card">
          <h2>Entities</h2>
          <form className="builder-form" onSubmit={submitEntity}>
            <label>
              Name
              <input
                aria-label="New entity name"
                value={entityName}
                onChange={(event) => setEntityName(event.target.value)}
              />
            </label>
            <label>
              Kind
              <select
                aria-label="New entity kind"
                value={entityKind}
                onChange={(event) => setEntityKind(event.target.value as EntityKind)}
              >
                <option value="strong">Strong</option>
                <option value="weak">Weak</option>
              </select>
            </label>
            <button type="submit">Add entity</button>
          </form>

          <form className="builder-form" onSubmit={submitWeakEntity}>
            <h3>Weak entity with owner</h3>
            <label>
              Weak entity
              <input
                aria-label="Weak entity name"
                value={weakName}
                onChange={(event) => setWeakName(event.target.value)}
              />
            </label>
            <label>
              Strong owner
              <select
                aria-label="Weak entity owner"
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
              Identifying relationship
              <input
                aria-label="Identifying relationship name"
                value={weakRelationshipName}
                onChange={(event) => setWeakRelationshipName(event.target.value)}
              />
            </label>
            <label>
              Partial key
              <input
                aria-label="Partial key name"
                value={weakKeyName}
                onChange={(event) => setWeakKeyName(event.target.value)}
              />
            </label>
            <button type="submit">Add weak entity</button>
          </form>

          <ul className="builder-list">
            {entities.map((entity) => (
              <li key={entity.id}>
                <button
                  type="button"
                  className="builder-list-select"
                  aria-pressed={selectedEntity?.id === entity.id}
                  onClick={() => setSelectedEntityId(entity.id)}
                >
                  {entity.name} <span>({entity.kind ?? 'strong'})</span>
                </button>
                <input
                  aria-label={`Rename ${entity.name}`}
                  defaultValue={entity.name}
                  onBlur={(event) => schemaEditorStore.renameEntity(entity.id, event.target.value)}
                />
                <button
                  type="button"
                  aria-label={`Delete ${entity.name}`}
                  onClick={() => schemaEditorStore.deleteEntity(entity.id)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </article>

        <article className="builder-card">
          <h2>Attributes</h2>
          <p className="builder-hint">
            {selectedEntity
              ? `Editing ${selectedEntity.name}`
              : 'Select an entity to add attributes.'}
          </p>
          <form className="builder-form" onSubmit={submitAttribute}>
            <label>
              Name
              <input
                aria-label="New attribute name"
                value={attributeForm.name}
                onChange={(event) =>
                  setAttributeForm({ ...attributeForm, name: event.target.value })
                }
              />
            </label>
            <label>
              Kind
              <select
                aria-label="New attribute kind"
                value={attributeForm.kind}
                onChange={(event) =>
                  setAttributeForm({ ...attributeForm, kind: asAttributeKind(event.target.value) })
                }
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
                aria-label="New attribute data type"
                value={attributeForm.dataType}
                onChange={(event) => {
                  const dataType = asDataType(event.target.value)
                  setAttributeForm({
                    ...attributeForm,
                    dataType,
                    ...defaultTypeConfig(dataType),
                  })
                }}
              >
                {[
                  ...dataTypes,
                  ...(legacyDataTypes.includes(attributeForm.dataType)
                    ? [attributeForm.dataType]
                    : []),
                ].map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            {attributeForm.dataType === 'VARCHAR' || attributeForm.dataType === 'CHAR' ? (
              <label>
                Length
                <input
                  aria-label="New attribute length"
                  inputMode="numeric"
                  value={attributeForm.length}
                  onChange={(event) =>
                    setAttributeForm({ ...attributeForm, length: event.target.value })
                  }
                />
              </label>
            ) : null}
            {attributeForm.dataType === 'DECIMAL' ? (
              <>
                <label>
                  Precision
                  <input
                    aria-label="New attribute precision"
                    inputMode="numeric"
                    value={attributeForm.precision}
                    onChange={(event) =>
                      setAttributeForm({ ...attributeForm, precision: event.target.value })
                    }
                  />
                </label>
                <label>
                  Scale
                  <input
                    aria-label="New attribute scale"
                    inputMode="numeric"
                    value={attributeForm.scale}
                    onChange={(event) =>
                      setAttributeForm({ ...attributeForm, scale: event.target.value })
                    }
                  />
                </label>
              </>
            ) : null}
            <label>
              Key
              <select
                aria-label="New attribute key status"
                value={attributeForm.keyStatus}
                onChange={(event) =>
                  setAttributeForm({
                    ...attributeForm,
                    keyStatus: asKeyStatus(event.target.value),
                    foreignKeyEntityId: '',
                    foreignKeyAttributeId: '',
                  })
                }
              >
                <option value="none">None</option>
                {selectedEntity?.kind === 'weak' ? (
                  <option value="partial">Partial key</option>
                ) : (
                  <option value="primary">Primary key</option>
                )}
                <option value="foreign">Foreign key</option>
                <option value="unique">Unique</option>
              </select>
            </label>
            {attributeForm.keyStatus === 'foreign' ? (
              <>
                <label>
                  Referenced entity
                  <select
                    aria-label="New attribute foreign key entity"
                    value={attributeForm.foreignKeyEntityId}
                    onChange={(event) =>
                      setAttributeForm({
                        ...attributeForm,
                        foreignKeyEntityId: event.target.value,
                        foreignKeyAttributeId: '',
                      })
                    }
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
                    aria-label="New attribute foreign key attribute"
                    value={attributeForm.foreignKeyAttributeId}
                    onChange={(event) =>
                      setAttributeForm({
                        ...attributeForm,
                        foreignKeyAttributeId: event.target.value,
                      })
                    }
                  >
                    <option value="">Select attribute</option>
                    {(
                      entities.find((entity) => entity.id === attributeForm.foreignKeyEntityId)
                        ?.attributes ?? []
                    )
                      .filter((attribute) => {
                        const status = attribute.keyStatus ?? 'none'
                        return status === 'primary' || status === 'unique'
                      })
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
              Parent attribute
              <select
                aria-label="New attribute parent"
                value={attributeForm.parentId}
                onChange={(event) =>
                  setAttributeForm({ ...attributeForm, parentId: event.target.value })
                }
              >
                <option value="">None</option>
                {entityAttributes
                  .filter((attribute) => attribute.kind === 'composite')
                  .map((attribute) => (
                    <option key={attribute.id} value={attribute.id}>
                      {attribute.name}
                    </option>
                  ))}
              </select>
            </label>
            <button type="submit" disabled={!selectedEntity}>
              Add attribute
            </button>
          </form>
          <ul className="builder-list">
            {entityAttributes.map((attribute) => (
              <li key={attribute.id}>
                <span>
                  {attribute.name} · {attribute.kind ?? 'simple'} · {attribute.keyStatus ?? 'none'}
                </span>
                <select
                  aria-label={`Key status for ${attribute.name}`}
                  value={attribute.keyStatus ?? 'none'}
                  onChange={(event) => {
                    const nextStatus = asKeyStatus(event.target.value)
                    if (nextStatus === 'foreign') {
                      const targetEntity =
                        entities.find((entity) =>
                          (entity.attributes ?? []).some((candidate) => {
                            const status = candidate.keyStatus ?? 'none'
                            return status === 'primary' || status === 'unique'
                          }),
                        ) ?? entities[0]
                      const targetAttribute = (targetEntity?.attributes ?? []).find((candidate) => {
                        const status = candidate.keyStatus ?? 'none'
                        return status === 'primary' || status === 'unique'
                      })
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
                {(attribute.keyStatus ?? 'none') === 'foreign' ? (
                  <>
                    <select
                      aria-label={`Foreign entity for ${attribute.name}`}
                      value={
                        (attribute as { foreignKeyEntityId?: string | null }).foreignKeyEntityId ??
                        ''
                      }
                      onChange={(event) => {
                        const entityId = event.target.value
                        const target = (
                          entities.find((entity) => entity.id === entityId)?.attributes ?? []
                        ).find((candidate) => {
                          const status = candidate.keyStatus ?? 'none'
                          return status === 'primary' || status === 'unique'
                        })
                        schemaEditorStore.editAttribute(
                          { kind: 'entity', id: selectedEntity?.id ?? '' },
                          attribute.id,
                          {
                            keyStatus: 'foreign',
                            foreignKeyEntityId: entityId || null,
                            foreignKeyAttributeId: target?.id ?? null,
                          },
                        )
                      }}
                    >
                      <option value="">Referenced entity</option>
                      {entities.map((entity) => (
                        <option key={entity.id} value={entity.id}>
                          {entity.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={`Foreign attribute for ${attribute.name}`}
                      value={
                        (attribute as { foreignKeyAttributeId?: string | null })
                          .foreignKeyAttributeId ?? ''
                      }
                      onChange={(event) =>
                        schemaEditorStore.editAttribute(
                          { kind: 'entity', id: selectedEntity?.id ?? '' },
                          attribute.id,
                          {
                            keyStatus: 'foreign',
                            foreignKeyEntityId:
                              (attribute as { foreignKeyEntityId?: string | null })
                                .foreignKeyEntityId ?? null,
                            foreignKeyAttributeId: event.target.value || null,
                          },
                        )
                      }
                    >
                      <option value="">Referenced attribute</option>
                      {(
                        entities.find(
                          (entity) =>
                            entity.id ===
                            (attribute as { foreignKeyEntityId?: string | null })
                              .foreignKeyEntityId,
                        )?.attributes ?? []
                      )
                        .filter((candidate) => {
                          const status = candidate.keyStatus ?? 'none'
                          return status === 'primary' || status === 'unique'
                        })
                        .map((candidate) => (
                          <option key={candidate.id} value={candidate.id}>
                            {candidate.name}
                          </option>
                        ))}
                    </select>
                  </>
                ) : null}
                <button
                  type="button"
                  aria-label={`Delete attribute ${attribute.name}`}
                  onClick={() =>
                    schemaEditorStore.deleteAttribute(
                      { kind: 'entity', id: selectedEntity?.id ?? '' },
                      attribute.id,
                    )
                  }
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </article>
      </div>

      <div className="builder-column">
        <article className="builder-card">
          <h2>Relationships</h2>
          <form className="builder-form" onSubmit={submitRelationship}>
            <label>
              Name
              <input
                aria-label="New relationship name"
                value={relationshipForm.name}
                onChange={(event) =>
                  setRelationshipForm({ ...relationshipForm, name: event.target.value })
                }
              />
            </label>
            <label>
              First entity
              <select
                aria-label="Relationship first entity"
                value={relationshipForm.entityA || entities[0]?.id || ''}
                onChange={(event) =>
                  setRelationshipForm({ ...relationshipForm, entityA: event.target.value })
                }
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
                aria-label="Relationship second entity"
                value={relationshipForm.entityB || entities[1]?.id || entities[0]?.id || ''}
                onChange={(event) =>
                  setRelationshipForm({ ...relationshipForm, entityB: event.target.value })
                }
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
                aria-label="New relationship cardinality"
                value={relationshipForm.summary}
                onChange={(event) =>
                  setRelationshipForm({
                    ...relationshipForm,
                    summary: asSummary(event.target.value),
                  })
                }
              >
                {cardinalitySummaries.map((summary) => (
                  <option key={summary} value={summary}>
                    {summary}
                  </option>
                ))}
              </select>
            </label>
            <label>
              First participation
              <select
                aria-label="First endpoint participation"
                value={relationshipForm.participationA}
                onChange={(event) =>
                  setRelationshipForm({
                    ...relationshipForm,
                    participationA: event.target.value as Participation,
                  })
                }
              >
                <option value="optional">Optional</option>
                <option value="mandatory">Mandatory</option>
              </select>
            </label>
            <label>
              Second participation
              <select
                aria-label="Second endpoint participation"
                value={relationshipForm.participationB}
                onChange={(event) =>
                  setRelationshipForm({
                    ...relationshipForm,
                    participationB: event.target.value as Participation,
                  })
                }
              >
                <option value="optional">Optional</option>
                <option value="mandatory">Mandatory</option>
              </select>
            </label>
            <label className="builder-checkbox">
              <input
                type="checkbox"
                aria-label="New relationship identifying"
                checked={relationshipForm.identifying}
                onChange={(event) =>
                  setRelationshipForm({
                    ...relationshipForm,
                    identifying: event.target.checked,
                  })
                }
              />
              Identifying relationship
            </label>
            <button type="submit">Add relationship</button>
          </form>

          <ul className="builder-list">
            {relationships.map((relationship) => {
              const endpoints = relationship.endpoints ?? []
              const first = endpoints[0]
              const second = endpoints[1]
              const entityLabel = (entityId: string) =>
                entities.find((entity) => entity.id === entityId)?.name ?? entityId.slice(0, 8)
              const descriptor =
                first && second
                  ? `${relationship.name} (${entityLabel(first.entityId)}–${entityLabel(second.entityId)})`
                  : `${relationship.name} (${relationship.id.slice(0, 8)})`
              return (
                <li key={relationship.id}>
                  <button
                    type="button"
                    className="builder-list-select"
                    aria-pressed={selectedRelationship?.id === relationship.id}
                    onClick={() => setSelectedRelationshipId(relationship.id)}
                  >
                    {relationship.name} · {getCardinalitySummary(relationship) ?? 'invalid'}
                    {relationship.identifying ? ' · identifying' : ''}
                  </button>
                  {first && second ? (
                    <>
                      <select
                        aria-label={`Cardinality for ${descriptor}`}
                        value={getCardinalitySummary(relationship) ?? '1:M'}
                        onChange={(event) =>
                          schemaEditorStore.configureCardinality(
                            relationship.id,
                            asSummary(event.target.value),
                          )
                        }
                      >
                        {cardinalitySummaries.map((summary) => (
                          <option key={summary} value={summary}>
                            {summary}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label={`First participation for ${descriptor}`}
                        value={first.participation ?? 'optional'}
                        onChange={(event) =>
                          schemaEditorStore.setEndpointParticipation(
                            relationship.id,
                            0,
                            event.target.value as Participation,
                          )
                        }
                      >
                        <option value="optional">Optional</option>
                        <option value="mandatory">Mandatory</option>
                      </select>
                      <select
                        aria-label={`Second participation for ${descriptor}`}
                        value={second.participation ?? 'optional'}
                        onChange={(event) =>
                          schemaEditorStore.setEndpointParticipation(
                            relationship.id,
                            1,
                            event.target.value as Participation,
                          )
                        }
                      >
                        <option value="optional">Optional</option>
                        <option value="mandatory">Mandatory</option>
                      </select>
                    </>
                  ) : null}
                  <button
                    type="button"
                    aria-label={`Delete relationship ${descriptor}`}
                    onClick={() => schemaEditorStore.deleteRelationship(relationship.id)}
                  >
                    Delete
                  </button>
                </li>
              )
            })}
          </ul>

          <form className="builder-form" onSubmit={submitRelationshipAttribute}>
            <h3>Relationship attributes</h3>
            <label>
              Name
              <input
                aria-label="New relationship attribute name"
                value={relationshipAttributeName}
                onChange={(event) => setRelationshipAttributeName(event.target.value)}
              />
            </label>
            <button type="submit" disabled={!selectedRelationship}>
              Add relationship attribute
            </button>
          </form>
          {selectedRelationship ? (
            <ul className="builder-list">
              {(selectedRelationship.attributes ?? []).map((attribute) => (
                <li key={attribute.id}>
                  <span>{attribute.name}</span>
                  <button
                    type="button"
                    aria-label={`Delete relationship attribute ${attribute.name}`}
                    onClick={() =>
                      schemaEditorStore.deleteAttribute(
                        { kind: 'relationship', id: selectedRelationship.id },
                        attribute.id,
                      )
                    }
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </article>

        <SchemaIssueList issues={state.issues} />
      </div>
    </section>
  )
}
