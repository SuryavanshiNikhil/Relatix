import { useState, type FormEvent, type JSX, type ReactNode } from 'react'
import { Icon } from '../../app/components/Icon'
import {
  attributesOfEntity,
  attributesOfOwner,
  entitiesOf,
  findAttributeOwner,
  getCardinalitySummary,
  getEntity,
  getRelationship,
  relationshipsOf,
} from '../../domain/schema/selectors'
import { schemaEditorStore } from '../../store/schemaEditorStore'
import type {
  Attribute,
  AttributeKind,
  Cardinality,
  CardinalitySummary,
  Entity,
  EntityKind,
  KeyStatus,
  Participation,
  Relationship,
  SchemaDocument,
  DataType,
} from '../../domain/schema/types'
import type { DiagramTool } from './DiagramToolsPanel'

export interface DiagramSelection {
  id: string
  kind: 'attribute' | 'entity' | 'relationship'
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

function asAttributeKind(value: string): AttributeKind {
  return attributeKinds.includes(value as AttributeKind) ? (value as AttributeKind) : 'simple'
}

function asDataType(value: string): DataType {
  const all = [...dataTypes, ...legacyDataTypes]
  return all.includes(value as DataType) ? (value as DataType) : 'VARCHAR'
}

function asKeyStatus(value: string): KeyStatus {
  return keyStatuses.includes(value as KeyStatus) ? (value as KeyStatus) : 'none'
}

function parseOptionalInt(value: string): number | null {
  const trimmed = value.trim()
  if (trimmed === '') return null
  const parsed = Number(trimmed)
  return Number.isInteger(parsed) ? parsed : null
}

function defaultTypeConfig(dataType: DataType): {
  length: number | null
  precision: number | null
  scale: number | null
} {
  if (dataType === 'VARCHAR') return { length: 255, precision: null, scale: null }
  if (dataType === 'CHAR') return { length: 1, precision: null, scale: null }
  if (dataType === 'DECIMAL') return { length: null, precision: 10, scale: 2 }
  return { length: null, precision: null, scale: null }
}

function asSummary(value: string): CardinalitySummary {
  return cardinalitySummaries.includes(value as CardinalitySummary)
    ? (value as CardinalitySummary)
    : '1:M'
}

function presetAttributeKind(tool: DiagramTool): AttributeKind {
  if (tool === 'composite') {
    return 'composite'
  }
  if (tool === 'multivalued') {
    return 'multivalued'
  }
  if (tool === 'derived') {
    return 'derived'
  }
  return 'simple'
}

function CommitInput({
  ariaLabel,
  disabled = false,
  onCommit,
  value,
}: {
  ariaLabel: string
  disabled?: boolean
  onCommit: (value: string) => void
  value: string
}): JSX.Element {
  const [draft, setDraft] = useState(value)
  const [lastValue, setLastValue] = useState(value)
  if (value !== lastValue) {
    setLastValue(value)
    setDraft(value)
  }
  return (
    <input
      aria-label={ariaLabel}
      disabled={disabled}
      onBlur={() => {
        if (disabled) return
        const next = draft.trim()
        if (next && next !== value) {
          onCommit(next)
        } else {
          setDraft(value)
        }
      }}
      onChange={(event) => setDraft(event.target.value)}
      value={draft}
    />
  )
}

function SectionLabel({ children }: { children: ReactNode }): JSX.Element {
  return <p className="diagram-workspace__inspector-label">{children}</p>
}

function EntityInspector({
  entity,
  locked = false,
  schema,
}: {
  entity: Entity
  locked?: boolean
  schema: SchemaDocument
}): JSX.Element {
  const attributes = attributesOfEntity(entity)
  return (
    <div className="diagram-workspace__inspector-body">
      <SectionLabel>Entity</SectionLabel>
      <CommitInput
        ariaLabel="Inspector entity name"
        disabled={locked}
        onCommit={(name) => schemaEditorStore.renameEntity(entity.id, name)}
        value={entity.name}
      />
      <label>
        Type
        <select
          aria-label="Inspector entity type"
          disabled={locked}
          onChange={(event) =>
            schemaEditorStore.setEntityKind(entity.id, event.target.value as EntityKind)
          }
          value={entity.kind ?? 'strong'}
        >
          <option value="strong">Strong</option>
          <option value="weak">Weak</option>
        </select>
      </label>
      <SectionLabel>Attributes</SectionLabel>
      {attributes.length === 0 ? (
        <p className="diagram-workspace__inspector-hint">No attributes yet.</p>
      ) : (
        <ul className="diagram-workspace__attribute-list">
          {attributes.map((attribute) => {
            const attributeLocked = locked || schemaEditorStore.isElementLocked(attribute.id)
            return (
              <li key={attribute.id}>
                <CommitInput
                  ariaLabel={`Rename attribute ${attribute.name}`}
                  disabled={attributeLocked}
                  onCommit={(name) =>
                    schemaEditorStore.editAttribute(
                      { kind: 'entity', id: entity.id },
                      attribute.id,
                      { name },
                    )
                  }
                  value={attribute.name}
                />
                <select
                  aria-label={`Key status for ${attribute.name}`}
                  disabled={attributeLocked}
                  onChange={(event) =>
                    schemaEditorStore.setKeyStatus(
                      { kind: 'entity', id: entity.id },
                      attribute.id,
                      asKeyStatus(event.target.value),
                    )
                  }
                  value={attribute.keyStatus ?? 'none'}
                >
                  <option value="none">None</option>
                  {entity.kind === 'weak' ? (
                    <option value="partial">Partial</option>
                  ) : (
                    <option value="primary">Primary</option>
                  )}
                </select>
                <button
                  aria-label={`Delete attribute ${attribute.name}`}
                  disabled={attributeLocked}
                  onClick={() =>
                    schemaEditorStore.deleteAttribute(
                      { kind: 'entity', id: entity.id },
                      attribute.id,
                    )
                  }
                  type="button"
                >
                  ×
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <AddAttributeForm disabled={locked} schema={schema} defaultOwner={`entity:${entity.id}`} />
      <button
        aria-label={`Delete entity ${entity.name}`}
        className="diagram-workspace__danger-button"
        disabled={locked}
        onClick={() => schemaEditorStore.deleteEntity(entity.id)}
        type="button"
      >
        Delete entity
      </button>
    </div>
  )
}

function RelationshipInspector({
  locked = false,
  relationship,
  schema,
}: {
  locked?: boolean
  relationship: Relationship
  schema: SchemaDocument
}): JSX.Element {
  const summary = getCardinalitySummary(relationship)
  return (
    <div className="diagram-workspace__inspector-body">
      <SectionLabel>Relationship</SectionLabel>
      <CommitInput
        ariaLabel="Inspector relationship name"
        disabled={locked}
        onCommit={(name) => schemaEditorStore.editRelationship(relationship.id, { name })}
        value={relationship.name}
      />
      <p className="diagram-workspace__inspector-hint">Cardinality: {summary ?? 'not set'}</p>
      <label className="diagram-workspace__checkbox-row">
        <input
          aria-label="Inspector identifying relationship"
          checked={relationship.identifying === true}
          disabled={locked}
          onChange={(event) =>
            schemaEditorStore.editRelationship(relationship.id, {
              identifying: event.target.checked,
            })
          }
          type="checkbox"
        />
        Identifying relationship
      </label>
      {(relationship.endpoints ?? []).map((endpoint, index) => (
        <div className="diagram-workspace__endpoint" key={`${endpoint.entityId}-${index}`}>
          <SectionLabel>
            {getEntity(schema, endpoint.entityId)?.name ?? 'Unknown entity'} · endpoint {index + 1}
          </SectionLabel>
          <label>
            Cardinality
            <select
              aria-label={`Inspector endpoint ${index + 1} cardinality`}
              disabled={locked}
              onChange={(event) =>
                schemaEditorStore.setEndpointCardinality(
                  relationship.id,
                  index,
                  event.target.value as Cardinality,
                )
              }
              value={endpoint.cardinality}
            >
              <option value="1">1</option>
              <option value="M">M</option>
            </select>
          </label>
          <label>
            Participation
            <select
              aria-label={`Inspector endpoint ${index + 1} participation`}
              disabled={locked}
              onChange={(event) =>
                schemaEditorStore.setEndpointParticipation(
                  relationship.id,
                  index,
                  event.target.value as Participation,
                )
              }
              value={endpoint.participation}
            >
              <option value="optional">Optional</option>
              <option value="mandatory">Mandatory</option>
            </select>
          </label>
        </div>
      ))}
      <AddAttributeForm
        defaultOwner={`relationship:${relationship.id}`}
        disabled={locked}
        schema={schema}
      />
      <button
        aria-label={`Delete relationship ${relationship.name}`}
        className="diagram-workspace__danger-button"
        disabled={locked}
        onClick={() => schemaEditorStore.deleteRelationship(relationship.id)}
        type="button"
      >
        Delete relationship
      </button>
    </div>
  )
}

function AttributeInspector({
  attribute,
  locked = false,
  ownerId,
  ownerKind,
  schema,
}: {
  attribute: Attribute
  locked?: boolean
  ownerId: string
  ownerKind: 'entity' | 'relationship'
  schema: SchemaDocument
}): JSX.Element {
  const owner = { kind: ownerKind, id: ownerId }
  const siblings = attributesOfOwner(schema, owner)
  return (
    <div className="diagram-workspace__inspector-body">
      <SectionLabel>Attribute</SectionLabel>
      <CommitInput
        ariaLabel="Inspector attribute name"
        disabled={locked}
        onCommit={(name) => schemaEditorStore.editAttribute(owner, attribute.id, { name })}
        value={attribute.name}
      />
      <label>
        Kind
        <select
          aria-label="Inspector attribute kind"
          disabled={locked}
          onChange={(event) =>
            schemaEditorStore.editAttribute(owner, attribute.id, {
              kind: asAttributeKind(event.target.value),
            })
          }
          value={attribute.kind ?? 'simple'}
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
          aria-label="Inspector attribute data type"
          disabled={locked}
          onChange={(event) => {
            const dataType = asDataType(event.target.value)
            schemaEditorStore.editAttribute(owner, attribute.id, {
              dataType,
              ...defaultTypeConfig(dataType),
            })
          }}
          value={attribute.dataType ?? 'VARCHAR'}
        >
          {[
            ...dataTypes,
            ...(attribute.dataType && legacyDataTypes.includes(attribute.dataType as DataType)
              ? [attribute.dataType as DataType]
              : []),
          ].map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </label>
      {attribute.dataType === 'VARCHAR' || attribute.dataType === 'CHAR' ? (
        <label>
          Length
          <input
            aria-label="Inspector attribute length"
            disabled={locked}
            inputMode="numeric"
            onChange={(event) =>
              schemaEditorStore.editAttribute(owner, attribute.id, {
                length: parseOptionalInt(event.target.value),
              })
            }
            value={attribute.length ?? ''}
          />
        </label>
      ) : null}
      {attribute.dataType === 'DECIMAL' ? (
        <>
          <label>
            Precision
            <input
              aria-label="Inspector attribute precision"
              disabled={locked}
              inputMode="numeric"
              onChange={(event) =>
                schemaEditorStore.editAttribute(owner, attribute.id, {
                  precision: parseOptionalInt(event.target.value),
                })
              }
              value={attribute.precision ?? ''}
            />
          </label>
          <label>
            Scale
            <input
              aria-label="Inspector attribute scale"
              disabled={locked}
              inputMode="numeric"
              onChange={(event) =>
                schemaEditorStore.editAttribute(owner, attribute.id, {
                  scale: parseOptionalInt(event.target.value),
                })
              }
              value={attribute.scale ?? ''}
            />
          </label>
        </>
      ) : null}
      <label>
        Key status
        <select
          aria-label="Inspector attribute key status"
          disabled={locked}
          onChange={(event) => {
            const nextStatus = asKeyStatus(event.target.value)
            if (nextStatus === 'foreign') {
              const entities = entitiesOf(schema)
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
              schemaEditorStore.editAttribute(owner, attribute.id, {
                keyStatus: nextStatus,
                foreignKeyEntityId: targetEntity?.id ?? null,
                foreignKeyAttributeId: targetAttribute?.id ?? null,
              })
              return
            }
            schemaEditorStore.editAttribute(owner, attribute.id, {
              keyStatus: nextStatus,
              foreignKeyEntityId: null,
              foreignKeyAttributeId: null,
            })
          }}
          value={attribute.keyStatus ?? 'none'}
        >
          <option value="none">None</option>
          <option value="primary">Primary</option>
          <option value="partial">Partial</option>
          <option value="foreign">Foreign</option>
          <option value="unique">Unique</option>
        </select>
      </label>
      {(attribute.keyStatus ?? 'none') === 'foreign' ? (
        <>
          <label>
            Referenced entity
            <select
              aria-label="Inspector foreign key entity"
              disabled={locked}
              onChange={(event) => {
                const entityId = event.target.value
                const target = (
                  entitiesOf(schema).find((entity) => entity.id === entityId)?.attributes ?? []
                ).find((candidate) => {
                  const status = candidate.keyStatus ?? 'none'
                  return status === 'primary' || status === 'unique'
                })
                schemaEditorStore.editAttribute(owner, attribute.id, {
                  keyStatus: 'foreign',
                  foreignKeyEntityId: entityId || null,
                  foreignKeyAttributeId: target?.id ?? null,
                })
              }}
              value={(attribute as { foreignKeyEntityId?: string | null }).foreignKeyEntityId ?? ''}
            >
              <option value="">Select entity</option>
              {entitiesOf(schema).map((entity) => (
                <option key={entity.id} value={entity.id}>
                  {entity.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Referenced attribute
            <select
              aria-label="Inspector foreign key attribute"
              disabled={locked}
              onChange={(event) =>
                schemaEditorStore.editAttribute(owner, attribute.id, {
                  keyStatus: 'foreign',
                  foreignKeyEntityId:
                    (attribute as { foreignKeyEntityId?: string | null }).foreignKeyEntityId ??
                    null,
                  foreignKeyAttributeId: event.target.value || null,
                })
              }
              value={
                (attribute as { foreignKeyAttributeId?: string | null }).foreignKeyAttributeId ?? ''
              }
            >
              <option value="">Select attribute</option>
              {(
                entitiesOf(schema).find(
                  (entity) =>
                    entity.id ===
                    (attribute as { foreignKeyEntityId?: string | null }).foreignKeyEntityId,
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
          </label>
        </>
      ) : null}
      {ownerKind === 'entity' ? (
        <label>
          Parent attribute
          <select
            aria-label="Inspector attribute parent"
            disabled={locked}
            onChange={(event) =>
              schemaEditorStore.editAttribute(owner, attribute.id, {
                parentId: event.target.value || null,
              })
            }
            value={attribute.parentId ?? ''}
          >
            <option value="">None</option>
            {siblings
              .filter((entry) => entry.id !== attribute.id && entry.kind === 'composite')
              .map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
          </select>
        </label>
      ) : null}
      <button
        aria-label={`Delete attribute ${attribute.name}`}
        className="diagram-workspace__danger-button"
        disabled={locked}
        onClick={() => schemaEditorStore.deleteAttribute(owner, attribute.id)}
        type="button"
      >
        Delete attribute
      </button>
    </div>
  )
}

function AddAttributeForm({
  defaultOwner,
  disabled = false,
  schema,
}: {
  defaultOwner: string
  disabled?: boolean
  schema: SchemaDocument
}): JSX.Element {
  const [name, setName] = useState('')
  const [kind, setKind] = useState<AttributeKind>('simple')
  const [dataType, setDataType] = useState<DataType>('VARCHAR')
  const [length, setLength] = useState('255')
  const [precision, setPrecision] = useState('')
  const [scale, setScale] = useState('')
  const [keyStatus, setKeyStatus] = useState<KeyStatus>('none')
  const [parentId, setParentId] = useState('')
  const [foreignKeyEntityId, setForeignKeyEntityId] = useState('')
  const [foreignKeyAttributeId, setForeignKeyAttributeId] = useState('')
  const ownerEntries = [
    ...entitiesOf(schema).map((entity) => ({
      id: entity.id,
      key: `entity:${entity.id}`,
      label: entity.name,
      kind: 'entity' as const,
    })),
    ...relationshipsOf(schema).map((relationship) => ({
      id: relationship.id,
      key: `relationship:${relationship.id}`,
      label: relationship.name,
      kind: 'relationship' as const,
    })),
  ]
  const ownerKey = ownerEntries.some((entry) => entry.key === defaultOwner)
    ? defaultOwner
    : (ownerEntries[0]?.key ?? '')
  const owner = ownerEntries.find((entry) => entry.key === ownerKey)
  const parentOptions: Attribute[] = owner
    ? attributesOfOwner(schema, { kind: owner.kind, id: owner.id })
    : []

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (disabled || !owner) {
      return
    }
    const input = {
      name,
      kind,
      dataType,
      length: parseOptionalInt(length),
      precision: parseOptionalInt(precision),
      scale: parseOptionalInt(scale),
      keyStatus,
      parentId: parentId || null,
      derivationDescription: null,
      foreignKeyEntityId: keyStatus === 'foreign' ? foreignKeyEntityId || null : null,
      foreignKeyAttributeId: keyStatus === 'foreign' ? foreignKeyAttributeId || null : null,
    }
    const created =
      owner.kind === 'entity'
        ? schemaEditorStore.addAttribute({ kind: 'entity', id: owner.id }, input)
        : schemaEditorStore.addRelationshipAttribute(owner.id, input)
    if (created) {
      setName('')
      setKind('simple')
      setDataType('VARCHAR')
      setLength('255')
      setPrecision('')
      setScale('')
      setKeyStatus('none')
      setParentId('')
      setForeignKeyEntityId('')
      setForeignKeyAttributeId('')
    }
  }

  return (
    <form className="diagram-workspace__mini-form" onSubmit={submit}>
      <SectionLabel>Add attribute</SectionLabel>
      <input
        disabled={disabled}
        aria-label="Inspector new attribute name"
        onChange={(event) => setName(event.target.value)}
        placeholder="Attribute name"
        value={name}
      />
      <label>
        Owner
        <select aria-label="Inspector new attribute owner" disabled value={ownerKey}>
          {ownerEntries.map((entry) => (
            <option key={entry.key} value={entry.key}>
              {entry.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Kind
        <select
          disabled={disabled}
          aria-label="Inspector new attribute kind"
          onChange={(event) => setKind(asAttributeKind(event.target.value))}
          value={kind}
        >
          {attributeKinds.map((entry) => (
            <option key={entry} value={entry}>
              {entry}
            </option>
          ))}
        </select>
      </label>
      <label>
        Data type
        <select
          disabled={disabled}
          aria-label="Inspector new attribute data type"
          onChange={(event) => {
            const next = asDataType(event.target.value)
            const cfg = defaultTypeConfig(next)
            setDataType(next)
            setLength(cfg.length === null ? '' : String(cfg.length))
            setPrecision(cfg.precision === null ? '' : String(cfg.precision))
            setScale(cfg.scale === null ? '' : String(cfg.scale))
          }}
          value={dataType}
        >
          {[...dataTypes, ...(legacyDataTypes.includes(dataType) ? [dataType] : [])].map(
            (entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ),
          )}
        </select>
      </label>
      {dataType === 'VARCHAR' || dataType === 'CHAR' ? (
        <label>
          Length
          <input
            disabled={disabled}
            aria-label="Inspector new attribute length"
            inputMode="numeric"
            onChange={(event) => setLength(event.target.value)}
            value={length}
          />
        </label>
      ) : null}
      {dataType === 'DECIMAL' ? (
        <>
          <label>
            Precision
            <input
              disabled={disabled}
              aria-label="Inspector new attribute precision"
              inputMode="numeric"
              onChange={(event) => setPrecision(event.target.value)}
              value={precision}
            />
          </label>
          <label>
            Scale
            <input
              disabled={disabled}
              aria-label="Inspector new attribute scale"
              inputMode="numeric"
              onChange={(event) => setScale(event.target.value)}
              value={scale}
            />
          </label>
        </>
      ) : null}
      <label>
        Key status
        <select
          disabled={disabled}
          aria-label="Inspector new attribute key status"
          onChange={(event) => {
            const next = asKeyStatus(event.target.value)
            setKeyStatus(next)
            if (next !== 'foreign') {
              setForeignKeyEntityId('')
              setForeignKeyAttributeId('')
            }
          }}
          value={keyStatus}
        >
          <option value="none">None</option>
          <option value="primary">Primary</option>
          <option value="partial">Partial</option>
          <option value="foreign">Foreign</option>
          <option value="unique">Unique</option>
        </select>
      </label>
      {keyStatus === 'foreign' ? (
        <>
          <label>
            Referenced entity
            <select
              disabled={disabled}
              aria-label="Inspector new attribute foreign key entity"
              onChange={(event) => {
                setForeignKeyEntityId(event.target.value)
                setForeignKeyAttributeId('')
              }}
              value={foreignKeyEntityId}
            >
              <option value="">Select entity</option>
              {entitiesOf(schema).map((entity) => (
                <option key={entity.id} value={entity.id}>
                  {entity.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Referenced attribute
            <select
              disabled={disabled}
              aria-label="Inspector new attribute foreign key attribute"
              onChange={(event) => setForeignKeyAttributeId(event.target.value)}
              value={foreignKeyAttributeId}
            >
              <option value="">Select attribute</option>
              {(
                entitiesOf(schema).find((entity) => entity.id === foreignKeyEntityId)?.attributes ??
                []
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
        Parent attribute
        <select
          disabled={disabled}
          aria-label="Inspector new attribute parent"
          onChange={(event) => setParentId(event.target.value)}
          value={parentId}
        >
          <option value="">None</option>
          {parentOptions
            .filter((entry) => entry.kind === 'composite')
            .map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
        </select>
      </label>
      <button disabled={disabled} type="submit">
        Add attribute
      </button>
    </form>
  )
}
function ToolForm({
  schema,
  tool,
  onSelect,
}: {
  schema: SchemaDocument
  tool: DiagramTool
  onSelect: (selection: DiagramSelection) => void
}): JSX.Element {
  const [entityName, setEntityName] = useState('')
  const [entityKind, setEntityKind] = useState<EntityKind>('strong')
  const [weakName, setWeakName] = useState('')
  const [weakOwnerId, setWeakOwnerId] = useState('')
  const [weakRelationshipName, setWeakRelationshipName] = useState('')
  const [weakKeyName, setWeakKeyName] = useState('')
  const [relationshipName, setRelationshipName] = useState('')
  const [entityA, setEntityA] = useState('')
  const [entityB, setEntityB] = useState('')
  const [summary, setSummary] = useState<CardinalitySummary>('1:M')
  const [participationA, setParticipationA] = useState<Participation>('optional')
  const [participationB, setParticipationB] = useState<Participation>('optional')
  const [identifying, setIdentifying] = useState(false)
  const [attributeName, setAttributeName] = useState('')
  const [attributeOwner, setAttributeOwner] = useState('')
  const [attributeKind, setAttributeKind] = useState<AttributeKind>(() => presetAttributeKind(tool))
  const [lastTool, setLastTool] = useState(tool)
  const [attributeDataType, setAttributeDataType] = useState<DataType>('VARCHAR')
  const [attributeLength, setAttributeLength] = useState('255')
  const [attributePrecision, setAttributePrecision] = useState('')
  const [attributeScale, setAttributeScale] = useState('')
  const [attributeKeyStatus, setAttributeKeyStatus] = useState<KeyStatus>('none')
  const [attributeFkEntityId, setAttributeFkEntityId] = useState('')
  const [attributeFkAttributeId, setAttributeFkAttributeId] = useState('')

  const entities = entitiesOf(schema)
  const relationships = relationshipsOf(schema)
  const strongEntities = entities.filter((entity) => entity.kind !== 'weak')
  const ownerEntries = [
    ...entities.map((entity) => ({
      id: entity.id,
      key: `entity:${entity.id}`,
      label: entity.name,
    })),
    ...relationships.map((relationship) => ({
      id: relationship.id,
      key: `relationship:${relationship.id}`,
      label: relationship.name,
    })),
  ]
  const activeEntityA = entityA || entities[0]?.id || ''
  const activeEntityB = entityB || entities[1]?.id || entities[0]?.id || ''
  const activeAttributeOwner = attributeOwner || ownerEntries[0]?.key || ''

  if (tool !== lastTool) {
    setLastTool(tool)
    setAttributeKind(presetAttributeKind(tool))
  }

  if (tool === 'entity') {
    return (
      <form
        className="diagram-workspace__mini-form"
        onSubmit={(event) => {
          event.preventDefault()
          if (schemaEditorStore.addEntity({ name: entityName, kind: entityKind })) {
            const next = entitiesOf(schemaEditorStore.getState().schema)
            const created = next[next.length - 1]
            if (created) {
              onSelect({ id: created.id, kind: 'entity' })
            }
            setEntityName('')
          }
        }}
      >
        <SectionLabel>New entity</SectionLabel>
        <input
          aria-label="Workspace entity name"
          onChange={(event) => setEntityName(event.target.value)}
          placeholder="Entity name"
          value={entityName}
        />
        <label>
          Type
          <select
            aria-label="Workspace entity type"
            onChange={(event) => setEntityKind(event.target.value as EntityKind)}
            value={entityKind}
          >
            <option value="strong">Strong</option>
            <option value="weak">Weak</option>
          </select>
        </label>
        <button type="submit">Add entity</button>
      </form>
    )
  }

  if (tool === 'weak-entity') {
    return (
      <form
        className="diagram-workspace__mini-form"
        onSubmit={(event) => {
          event.preventDefault()
          if (
            schemaEditorStore.createWeakEntity({
              name: weakName,
              ownerEntityId: weakOwnerId || strongEntities[0]?.id || '',
              relationshipName: weakRelationshipName || `${weakName} owner`,
              partialKeyName: weakKeyName || `${weakName} key`,
            })
          ) {
            const next = entitiesOf(schemaEditorStore.getState().schema)
            const created = next[next.length - 1]
            if (created) {
              onSelect({ id: created.id, kind: 'entity' })
            }
            setWeakName('')
          }
        }}
      >
        <SectionLabel>New weak entity</SectionLabel>
        <input
          aria-label="Workspace weak entity name"
          onChange={(event) => setWeakName(event.target.value)}
          placeholder="Weak entity"
          value={weakName}
        />
        <label>
          Owner
          <select
            aria-label="Workspace weak entity owner"
            onChange={(event) => setWeakOwnerId(event.target.value)}
            value={weakOwnerId || strongEntities[0]?.id || ''}
          >
            {strongEntities.map((entity) => (
              <option key={entity.id} value={entity.id}>
                {entity.name}
              </option>
            ))}
          </select>
        </label>
        <input
          aria-label="Workspace identifying relationship name"
          onChange={(event) => setWeakRelationshipName(event.target.value)}
          placeholder="Identifying relationship"
          value={weakRelationshipName}
        />
        <input
          aria-label="Workspace partial key name"
          onChange={(event) => setWeakKeyName(event.target.value)}
          placeholder="Partial key"
          value={weakKeyName}
        />
        <button type="submit">Add weak entity</button>
      </form>
    )
  }

  if (tool === 'relationship') {
    return (
      <form
        className="diagram-workspace__mini-form"
        onSubmit={(event) => {
          event.preventDefault()
          if (
            schemaEditorStore.addRelationship({
              name: relationshipName,
              identifying,
              endpoints: [
                {
                  entityId: activeEntityA,
                  cardinality: summary === 'M:M' ? 'M' : '1',
                  participation: participationA,
                },
                {
                  entityId: activeEntityB,
                  cardinality: summary === '1:1' ? '1' : 'M',
                  participation: participationB,
                },
              ],
            })
          ) {
            const next = relationshipsOf(schemaEditorStore.getState().schema)
            const created = next[next.length - 1]
            if (created) {
              onSelect({ id: created.id, kind: 'relationship' })
            }
            setRelationshipName('')
          }
        }}
      >
        <SectionLabel>New relationship</SectionLabel>
        <input
          aria-label="Workspace relationship name"
          onChange={(event) => setRelationshipName(event.target.value)}
          placeholder="Relationship name"
          value={relationshipName}
        />
        <label>
          First entity
          <select
            aria-label="Workspace relationship first entity"
            onChange={(event) => setEntityA(event.target.value)}
            value={activeEntityA}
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
            aria-label="Workspace relationship second entity"
            onChange={(event) => setEntityB(event.target.value)}
            value={activeEntityB}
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
            aria-label="Workspace relationship cardinality"
            onChange={(event) => setSummary(asSummary(event.target.value))}
            value={summary}
          >
            {cardinalitySummaries.map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </select>
        </label>
        <label>
          First participation
          <select
            aria-label="Workspace relationship first participation"
            onChange={(event) => setParticipationA(event.target.value as Participation)}
            value={participationA}
          >
            <option value="optional">Optional</option>
            <option value="mandatory">Mandatory</option>
          </select>
        </label>
        <label>
          Second participation
          <select
            aria-label="Workspace relationship second participation"
            onChange={(event) => setParticipationB(event.target.value as Participation)}
            value={participationB}
          >
            <option value="optional">Optional</option>
            <option value="mandatory">Mandatory</option>
          </select>
        </label>
        <label className="diagram-workspace__checkbox-row">
          <input
            aria-label="Workspace identifying relationship"
            checked={identifying}
            onChange={(event) => setIdentifying(event.target.checked)}
            type="checkbox"
          />
          Identifying
        </label>
        <button type="submit">Add relationship</button>
      </form>
    )
  }

  if (
    tool === 'attribute' ||
    tool === 'composite' ||
    tool === 'multivalued' ||
    tool === 'derived'
  ) {
    return (
      <form
        className="diagram-workspace__mini-form"
        onSubmit={(event) => {
          event.preventDefault()
          const [kind, id] = activeAttributeOwner.split(':')
          if (!kind || !id) {
            return
          }
          const created =
            kind === 'entity'
              ? schemaEditorStore.addAttribute(
                  { kind: 'entity', id },
                  {
                    name: attributeName,
                    kind: attributeKind,
                    dataType: attributeDataType,
                    length: parseOptionalInt(attributeLength),
                    precision: parseOptionalInt(attributePrecision),
                    scale: parseOptionalInt(attributeScale),
                    keyStatus: attributeKeyStatus,
                    parentId: null,
                    derivationDescription: null,
                    foreignKeyEntityId:
                      attributeKeyStatus === 'foreign' ? attributeFkEntityId || null : null,
                    foreignKeyAttributeId:
                      attributeKeyStatus === 'foreign' ? attributeFkAttributeId || null : null,
                  },
                )
              : schemaEditorStore.addRelationshipAttribute(id, {
                  name: attributeName,
                  kind: attributeKind,
                  dataType: attributeDataType,
                  length: parseOptionalInt(attributeLength),
                  precision: parseOptionalInt(attributePrecision),
                  scale: parseOptionalInt(attributeScale),
                  keyStatus: attributeKeyStatus,
                  parentId: null,
                  derivationDescription: null,
                  foreignKeyEntityId:
                    attributeKeyStatus === 'foreign' ? attributeFkEntityId || null : null,
                  foreignKeyAttributeId:
                    attributeKeyStatus === 'foreign' ? attributeFkAttributeId || null : null,
                })
          if (created) {
            setAttributeName('')
            setAttributeKeyStatus('none')
            setAttributeLength('255')
            setAttributePrecision('')
            setAttributeScale('')
            setAttributeFkEntityId('')
            setAttributeFkAttributeId('')
          }
        }}
      >
        <SectionLabel>New attribute</SectionLabel>
        <input
          aria-label="Workspace attribute name"
          onChange={(event) => setAttributeName(event.target.value)}
          placeholder="Attribute name"
          value={attributeName}
        />
        <label>
          Owner
          <select
            aria-label="Workspace attribute owner"
            onChange={(event) => setAttributeOwner(event.target.value)}
            value={activeAttributeOwner}
          >
            {ownerEntries.map((entry) => (
              <option key={entry.key} value={entry.key}>
                {entry.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Kind
          <select
            aria-label="Workspace attribute kind"
            onChange={(event) => setAttributeKind(asAttributeKind(event.target.value))}
            value={attributeKind}
          >
            {attributeKinds.map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </select>
        </label>
        <label>
          Data type
          <select
            aria-label="Workspace attribute data type"
            onChange={(event) => {
              const next = asDataType(event.target.value)
              const cfg = defaultTypeConfig(next)
              setAttributeDataType(next)
              setAttributeLength(cfg.length === null ? '' : String(cfg.length))
              setAttributePrecision(cfg.precision === null ? '' : String(cfg.precision))
              setAttributeScale(cfg.scale === null ? '' : String(cfg.scale))
            }}
            value={attributeDataType}
          >
            {[
              ...dataTypes,
              ...(legacyDataTypes.includes(attributeDataType) ? [attributeDataType] : []),
            ].map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </select>
        </label>
        {attributeDataType === 'VARCHAR' || attributeDataType === 'CHAR' ? (
          <label>
            Length
            <input
              aria-label="Workspace attribute length"
              inputMode="numeric"
              onChange={(event) => setAttributeLength(event.target.value)}
              value={attributeLength}
            />
          </label>
        ) : null}
        {attributeDataType === 'DECIMAL' ? (
          <>
            <label>
              Precision
              <input
                aria-label="Workspace attribute precision"
                inputMode="numeric"
                onChange={(event) => setAttributePrecision(event.target.value)}
                value={attributePrecision}
              />
            </label>
            <label>
              Scale
              <input
                aria-label="Workspace attribute scale"
                inputMode="numeric"
                onChange={(event) => setAttributeScale(event.target.value)}
                value={attributeScale}
              />
            </label>
          </>
        ) : null}
        <label>
          Key status
          <select
            aria-label="Workspace attribute key status"
            onChange={(event) => {
              const next = asKeyStatus(event.target.value)
              setAttributeKeyStatus(next)
              if (next !== 'foreign') {
                setAttributeFkEntityId('')
                setAttributeFkAttributeId('')
              }
            }}
            value={attributeKeyStatus}
          >
            <option value="none">None</option>
            <option value="primary">Primary</option>
            <option value="partial">Partial</option>
            <option value="foreign">Foreign</option>
            <option value="unique">Unique</option>
          </select>
        </label>
        {attributeKeyStatus === 'foreign' ? (
          <>
            <label>
              Referenced entity
              <select
                aria-label="Workspace attribute foreign key entity"
                onChange={(event) => {
                  setAttributeFkEntityId(event.target.value)
                  setAttributeFkAttributeId('')
                }}
                value={attributeFkEntityId}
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
                aria-label="Workspace attribute foreign key attribute"
                onChange={(event) => setAttributeFkAttributeId(event.target.value)}
                value={attributeFkAttributeId}
              >
                <option value="">Select attribute</option>
                {(entities.find((entity) => entity.id === attributeFkEntityId)?.attributes ?? [])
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
        <button type="submit">Add attribute</button>
      </form>
    )
  }

  if (tool === 'connector') {
    return (
      <div className="diagram-workspace__inspector-body">
        <SectionLabel>Connectors</SectionLabel>
        <p className="diagram-workspace__inspector-hint">
          Connectors are derived from canonical relationships and cannot be detached. Select a
          relationship to edit its endpoints, cardinality, and participation.
        </p>
        {relationships.map((relationship) => (
          <button
            key={relationship.id}
            onClick={() => onSelect({ id: relationship.id, kind: 'relationship' })}
            type="button"
          >
            {relationship.name}
          </button>
        ))}
      </div>
    )
  }

  return (
    <div className="diagram-workspace__inspector-body">
      <SectionLabel>Text note</SectionLabel>
      <p className="diagram-workspace__inspector-hint">
        Text notes are not part of the canonical schema, so they are unavailable in this release.
      </p>
    </div>
  )
}

export function DiagramInspector({
  activeTool,
  lockedElementIds = [],
  onDeleteGroup,
  onSelect,
  onToggleLock,
  schema,
  selectedElementIds = new Set<string>(),
  selection,
  selectionCount = 0,
}: {
  activeTool: DiagramTool
  lockedElementIds?: readonly string[]
  onDeleteGroup?: () => void
  onSelect: (selection: DiagramSelection | null) => void
  onToggleLock?: (elementIds: readonly string[], locked: boolean) => void
  schema: SchemaDocument
  selectedElementIds?: ReadonlySet<string>
  selection: DiagramSelection | null
  selectionCount?: number
}): JSX.Element {
  const multiSelected = selectionCount > 1
  const lockTargetIds = multiSelected ? [...selectedElementIds] : selection ? [selection.id] : []
  const lockedSet = new Set(lockedElementIds)
  const allLocked = lockTargetIds.length > 0 && lockTargetIds.every((id) => lockedSet.has(id))
  const anyLocked = lockTargetIds.some((id) => lockedSet.has(id))
  let body: JSX.Element
  if (multiSelected) {
    body = (
      <div className="diagram-workspace__inspector-body">
        <SectionLabel>Selection</SectionLabel>
        <p className="diagram-workspace__inspector-hint">
          {selectionCount} elements selected. Use the canvas to move, deselect, or clear the
          selection.
        </p>
        {onDeleteGroup ? (
          <button
            aria-label="Delete selected group"
            className="diagram-workspace__danger-button"
            onClick={onDeleteGroup}
            type="button"
          >
            Delete group
          </button>
        ) : null}
      </div>
    )
  } else if (selection?.kind === 'entity') {
    const entity = getEntity(schema, selection.id)
    body = entity ? (
      <EntityInspector entity={entity} locked={allLocked} schema={schema} />
    ) : (
      <p className="diagram-workspace__inspector-hint">This element no longer exists.</p>
    )
  } else if (selection?.kind === 'relationship') {
    const relationship = getRelationship(schema, selection.id)
    body = relationship ? (
      <RelationshipInspector relationship={relationship} locked={allLocked} schema={schema} />
    ) : (
      <p className="diagram-workspace__inspector-hint">This element no longer exists.</p>
    )
  } else if (selection?.kind === 'attribute') {
    const found = findAttributeOwner(schema, selection.id)
    body = found ? (
      <AttributeInspector
        attribute={found.attribute}
        locked={allLocked}
        ownerId={found.owner.id}
        ownerKind={found.owner.kind}
        schema={schema}
      />
    ) : (
      <p className="diagram-workspace__inspector-hint">This element no longer exists.</p>
    )
  } else {
    body = <ToolForm onSelect={onSelect} schema={schema} tool={activeTool} />
  }

  return (
    <aside aria-label="Properties panel" className="diagram-workspace__inspector">
      <div className="diagram-workspace__inspector-header">
        <div className="diagram-workspace__inspector-title">
          <span aria-hidden="true" className="diagram-workspace__inspector-icon">
            <Icon name="cardinality" size={15} />
          </span>
          <div>
            <p className="diagram-workspace__panel-label">Properties</p>
            <p className="diagram-workspace__inspector-subtitle">
              {multiSelected
                ? `${selectionCount} elements selected`
                : selection
                  ? `Editing ${selection.kind}`
                  : 'Select an element'}
            </p>
          </div>
        </div>
        {selectionCount > 0 ? (
          <button aria-label="Clear selection" onClick={() => onSelect(null)} type="button">
            Clear
          </button>
        ) : null}
      </div>
      {lockTargetIds.length > 0 && onToggleLock ? (
        <div className="diagram-workspace__inspector-body diagram-workspace__lock-controls">
          <SectionLabel>Lock</SectionLabel>
          <p className="diagram-workspace__inspector-hint">
            {allLocked
              ? 'Selected element(s) are locked.'
              : anyLocked
                ? 'Some selected elements are locked.'
                : 'Selected element(s) are unlocked.'}
          </p>
          <div className="diagram-workspace__lock-actions">
            <button
              aria-label="Lock selected elements"
              disabled={allLocked}
              onClick={() => onToggleLock(lockTargetIds, true)}
              type="button"
            >
              Lock
            </button>
            <button
              aria-label="Unlock selected elements"
              disabled={!anyLocked}
              onClick={() => onToggleLock(lockTargetIds, false)}
              type="button"
            >
              Unlock
            </button>
          </div>
        </div>
      ) : null}
      {body}
    </aside>
  )
}
