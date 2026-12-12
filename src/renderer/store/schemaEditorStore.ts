import type {
  ApiErrorPayload,
  AppDocumentState,
  ProjectRecord,
  RecoverySnapshot,
  RecoveryValidationSummary,
  RecoveryWriteInput,
} from '../../preload/types'
import type { ProjectCreateInput, ProjectUpdateInput } from '../services/projectService'
import { RecoveryService } from '../services/recoveryService'
import { issuesFromError, reportFromIssues, ValidationService } from '../services/validationService'
import { syncChenLayout } from '../domain/layout/chen'
import { layoutSchemaWithElk, type ElkLayoutEngine } from '../domain/layout/elk'
import { clearLayoutPins, moveLayoutElements } from '../domain/layout/pins'
import { DiagramClipboard } from '../domain/clipboard/diagramClipboard'
import { duplicateSelection as duplicateSchemaSelection } from '../domain/schema/duplicate'
import { clampViewport } from '../domain/layout/viewport'
import * as operations from '../domain/schema/operations'
import { newSchema } from '../domain/schema/operations'
import { normalizeName, type EndpointInput } from '../domain/schema/factories'
import type {
  AttributeChanges,
  CreateWeakEntityInput,
  RelationshipChanges,
} from '../domain/schema/operations'
import type {
  Attribute,
  Cardinality,
  CardinalitySummary,
  Entity,
  KeyStatus,
  LayoutDocument,
  LayoutGroup,
  LayoutPoint,
  LayoutViewport,
  Participation,
  SchemaDocument,
  SchemaOwner,
  ValidationIssue,
  ValidationReport,
} from '../domain/schema/types'
import { isSchemaOperationError } from '../domain/schema/errors'
import { projectStore } from './projectStore'

export type SchemaEditorSaveStatus =
  'idle' | 'validating' | 'saving' | 'saved' | 'invalid' | 'error' | 'conflict'

export type AutosaveStatus = 'off' | 'idle' | 'pending' | 'saving' | 'saved' | 'invalid' | 'error'

export interface SchemaEditorState {
  project: ProjectRecord | null
  draftProjectId: string | null
  schema: SchemaDocument
  layout: LayoutDocument
  name: string
  description: string
  dirty: boolean
  validation: ValidationReport | null
  issues: ValidationIssue[]
  validating: boolean
  layoutBusy: boolean
  layoutDragging: boolean
  canUndoLayout: boolean
  canRedoLayout: boolean
  saveStatus: SchemaEditorSaveStatus
  autosaveEnabled: boolean
  autosaveStatus: AutosaveStatus
  lastSavedAt: string | null
  recoveryPending: boolean
  error: ApiErrorPayload | null
}

type Listener = (state: SchemaEditorState) => void

interface DocumentSnapshot {
  schema: SchemaDocument
  layout: LayoutDocument
}

const VALIDATION_DELAY_MS = 250
const AUTOSAVE_DELAY_MS = 2000
const RECOVERY_JOURNAL_DELAY_MS = 800
const HISTORY_LIMIT = 100

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function asSchemaDocument(value: unknown): SchemaDocument {
  if (
    isRecord(value) &&
    typeof value.documentId === 'string' &&
    Array.isArray(value.entities) &&
    Array.isArray(value.relationships)
  ) {
    return value as unknown as SchemaDocument
  }
  throw new Error('The saved project schema is not compatible with this version of Relatix.')
}

function asLayoutDocument(value: unknown): LayoutDocument {
  if (isRecord(value) && typeof value.layoutVersion === 'number' && isRecord(value.viewport)) {
    return value as unknown as LayoutDocument
  }
  throw new Error('The saved project layout is not compatible with this version of Relatix.')
}

function errorFromUnknown(value: unknown): ApiErrorPayload {
  if (isRecord(value) && isRecord(value.error)) {
    const { code, message, details } = value.error
    if (typeof code === 'string' && typeof message === 'string') {
      return { code, message, details }
    }
  }
  if (isSchemaOperationError(value)) {
    return { code: value.code, message: value.message }
  }
  if (value instanceof Error) {
    return { code: 'SCHEMA_OPERATION_FAILED', message: value.message }
  }
  return {
    code: 'SCHEMA_OPERATION_FAILED',
    message: 'The schema operation could not be completed.',
  }
}

class SchemaEditorStore {
  private readonly validationService = new ValidationService()
  private readonly recoveryService = new RecoveryService()
  private state: SchemaEditorState
  private readonly listeners = new Set<Listener>()
  private validationTimer: ReturnType<typeof setTimeout> | undefined
  private autosaveTimer: ReturnType<typeof setTimeout> | undefined
  private recoveryTimer: ReturnType<typeof setTimeout> | undefined
  private validationSequence = 0
  private layoutSequence = 0
  private readonly undoStack: DocumentSnapshot[] = []
  private readonly redoStack: DocumentSnapshot[] = []
  private readonly clipboard = new DiagramClipboard()
  private activeDrag: { snapshot: DocumentSnapshot; dirty: boolean } | null = null
  private savePromise: Promise<boolean> | null = null
  private recoveryWritePromise: Promise<void> | null = null
  private journalWriteRequested = false
  private journalSequence = Date.now()
  private workGeneration = 0
  private deferredAutosave = false
  private exitDiscarding = false

  constructor() {
    const initial = newSchema('Untitled project')
    this.state = {
      project: null,
      draftProjectId: initial.schema.documentId,
      schema: initial.schema,
      layout: initial.layout,
      name: initial.schema.name,
      description: initial.schema.description ?? '',
      dirty: false,
      validation: null,
      issues: [],
      validating: false,
      layoutBusy: false,
      layoutDragging: false,
      canUndoLayout: false,
      canRedoLayout: false,
      saveStatus: 'idle',
      autosaveEnabled: true,
      autosaveStatus: 'idle',
      lastSavedAt: null,
      recoveryPending: false,
      error: null,
    }
  }

  getState = (): SchemaEditorState => this.state

  getDocumentState = (): AppDocumentState => ({
    projectName: this.state.name,
    dirty: this.state.dirty,
    invalidUnsaved:
      this.state.saveStatus === 'invalid' ||
      (this.state.validation !== null && !this.state.validation.isValid),
    canSave: this.state.saveStatus !== 'conflict',
    validationErrorCount: this.state.validation?.errorCount ?? 0,
    saving: this.savePromise !== null || this.state.saveStatus === 'saving',
    pending: this.hasPendingWork(),
  })

  hasPendingWork = (): boolean =>
    this.validationTimer !== undefined ||
    this.autosaveTimer !== undefined ||
    this.recoveryTimer !== undefined ||
    this.savePromise !== null ||
    this.recoveryWritePromise !== null ||
    this.journalWriteRequested ||
    this.state.saveStatus === 'saving'

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private contentFingerprint(state = this.state): string {
    return JSON.stringify({
      schema: state.schema,
      layout: state.layout,
      name: state.name,
      description: state.description,
    })
  }

  private setState(update: SchemaEditorState): void {
    const contentChanged = this.contentFingerprint(this.state) !== this.contentFingerprint(update)
    this.state = update
    if (
      contentChanged &&
      update.dirty &&
      !update.layoutDragging &&
      (update.project || update.draftProjectId)
    ) {
      this.scheduleAutosave()
      this.scheduleRecoveryJournal()
    }
    for (const listener of this.listeners) {
      listener(update)
    }
  }

  private clearAutosaveTimers(): void {
    if (this.autosaveTimer !== undefined) {
      clearTimeout(this.autosaveTimer)
      this.autosaveTimer = undefined
    }
    if (this.recoveryTimer !== undefined) {
      clearTimeout(this.recoveryTimer)
      this.recoveryTimer = undefined
    }
    this.deferredAutosave = false
  }

  private scheduleAutosave(): void {
    if (
      this.exitDiscarding ||
      !this.state.autosaveEnabled ||
      !this.state.project ||
      !this.state.dirty ||
      this.state.layoutDragging ||
      this.state.recoveryPending ||
      this.state.saveStatus === 'conflict'
    ) {
      return
    }
    if (this.savePromise) {
      this.deferredAutosave = true
      return
    }
    if (this.autosaveTimer !== undefined) {
      clearTimeout(this.autosaveTimer)
    }
    this.setState({ ...this.state, autosaveStatus: 'pending' })
    this.autosaveTimer = setTimeout(() => {
      this.autosaveTimer = undefined
      void this.autosaveNow()
    }, AUTOSAVE_DELAY_MS)
  }

  private scheduleRecoveryJournal(): void {
    if (this.exitDiscarding) {
      return
    }
    if (!(this.state.project || this.state.draftProjectId) || !this.state.dirty) {
      return
    }
    if (this.recoveryWritePromise) {
      this.journalWriteRequested = true
      return
    }
    if (this.recoveryTimer !== undefined) {
      clearTimeout(this.recoveryTimer)
    }
    this.recoveryTimer = setTimeout(() => {
      this.recoveryTimer = undefined
      void this.requestRecoveryWrite()
    }, RECOVERY_JOURNAL_DELAY_MS)
  }

  private recoveryValidationSummary(): RecoveryValidationSummary | null {
    if (!this.state.validation) {
      return null
    }
    return {
      isValid: this.state.validation.isValid ?? false,
      errorCount: this.state.validation.errorCount ?? 0,
      warningCount: this.state.validation.warningCount ?? 0,
    }
  }

  private captureRecoveryInput(): RecoveryWriteInput | null {
    const projectId = this.state.project?.id ?? this.state.draftProjectId
    if (!projectId || !this.state.dirty) {
      return null
    }
    this.journalSequence = Math.max(this.journalSequence + 1, Date.now())
    return {
      journalSequence: this.journalSequence,
      projectId,
      projectName: this.state.name,
      baseRevision: this.state.project?.revision ?? 0,
      schemaVersion: this.state.schema.schemaVersion ?? 1,
      layoutVersion: this.state.layout.layoutVersion,
      schema: this.state.schema,
      layout: this.state.layout,
      validation: this.recoveryValidationSummary(),
    }
  }

  private requestRecoveryWrite(): Promise<void> {
    if (this.exitDiscarding) {
      this.journalWriteRequested = false
      return this.recoveryWritePromise ?? Promise.resolve()
    }
    this.journalWriteRequested = true
    if (this.recoveryWritePromise) {
      return this.recoveryWritePromise
    }
    const task = (async () => {
      try {
        while (this.journalWriteRequested) {
          this.journalWriteRequested = false
          if (this.exitDiscarding) {
            break
          }
          const input = this.captureRecoveryInput()
          if (!input) {
            break
          }
          await this.recoveryService.write(input)
        }
      } finally {
        this.recoveryWritePromise = null
      }
    })()
    this.recoveryWritePromise = task
    return task
  }

  private async flushRecoveryJournal(): Promise<void> {
    if (this.recoveryTimer !== undefined) {
      clearTimeout(this.recoveryTimer)
      this.recoveryTimer = undefined
      void this.requestRecoveryWrite()
    }
    if (this.recoveryWritePromise) {
      await this.recoveryWritePromise
    }
  }

  private cancelPendingLayout(): void {
    this.layoutSequence += 1
    if (this.state.layoutBusy) {
      this.setState({ ...this.state, layoutBusy: false })
    }
  }

  private layoutsEqual(left: LayoutDocument, right: LayoutDocument): boolean {
    return JSON.stringify(left) === JSON.stringify(right)
  }

  private pruneLayout(layout: LayoutDocument, removedIds: ReadonlySet<string>): LayoutDocument {
    const groups = (layout.groups ?? [])
      .map((group) => ({
        ...group,
        memberIds: group.memberIds.filter((memberId) => !removedIds.has(memberId)),
      }))
      .filter((group) => group.memberIds.length >= 2)
    const lockedElementIds = (layout.lockedElementIds ?? []).filter((id) => !removedIds.has(id))

    return {
      ...layout,
      entities: (layout.entities ?? []).filter((item) => !removedIds.has(item.elementId)),
      relationships: (layout.relationships ?? []).filter((item) => !removedIds.has(item.elementId)),
      attributes: (layout.attributes ?? []).filter((item) => !removedIds.has(item.elementId)),
      groups,
      lockedElementIds,
    }
  }

  private historyFlags(): Pick<SchemaEditorState, 'canUndoLayout' | 'canRedoLayout'> {
    return {
      canUndoLayout: this.undoStack.length > 0,
      canRedoLayout: this.redoStack.length > 0,
    }
  }

  private captureSnapshot(): DocumentSnapshot {
    return { schema: this.state.schema, layout: this.state.layout }
  }

  private pushHistory(snapshot: DocumentSnapshot = this.captureSnapshot()): void {
    this.undoStack.push(snapshot)
    if (this.undoStack.length > HISTORY_LIMIT) {
      this.undoStack.shift()
    }
    this.redoStack.length = 0
  }

  private clearHistory(): void {
    this.undoStack.length = 0
    this.redoStack.length = 0
  }

  private restoreSnapshot(snapshot: DocumentSnapshot): void {
    this.cancelPendingLayout()
    const schemaChanged = snapshot.schema !== this.state.schema
    const schema = schemaChanged
      ? {
          ...snapshot.schema,
          name: this.state.schema.name,
          description: this.state.schema.description,
        }
      : this.state.schema
    this.setState({
      ...this.state,
      schema,
      name: schema.name,
      description: schema.description ?? '',
      layout: snapshot.layout,
      dirty: true,
      ...(schemaChanged ? { validation: null, issues: [], validating: false } : {}),
      error: null,
      saveStatus: this.state.saveStatus === 'conflict' ? 'conflict' : 'idle',
      ...this.historyFlags(),
    })
    if (schemaChanged) {
      this.scheduleValidation()
    }
  }

  private lockedElementIdSet(layout: LayoutDocument = this.state.layout): ReadonlySet<string> {
    return new Set(layout.lockedElementIds ?? [])
  }

  isElementLocked(elementId: string): boolean {
    return this.lockedElementIdSet().has(elementId)
  }

  isAnyElementLocked(elementIds: Iterable<string>): boolean {
    const locked = this.lockedElementIdSet()
    for (const id of elementIds) {
      if (locked.has(id)) {
        return true
      }
    }
    return false
  }

  reportLockBlocked(affectedIds: ReadonlySet<string>): boolean {
    const lockMessage = this.blockedByLock(affectedIds)
    if (lockMessage) {
      this.lockBlocked(lockMessage)
      return true
    }
    return false
  }

  private blockedByLock(affectedIds: ReadonlySet<string>): string | null {
    const locked = this.lockedElementIdSet()
    if (locked.size === 0) {
      return null
    }
    for (const id of affectedIds) {
      if (locked.has(id)) {
        return 'One or more selected or affected elements are locked. Unlock them before performing this action.'
      }
    }
    return null
  }

  setElementsLocked(elementIds: readonly string[], locked: boolean): boolean {
    if (this.state.layoutBusy || this.activeDrag) {
      return false
    }
    const validIds = new Set(this.groupableElementIds(new Set(elementIds)))
    if (validIds.size === 0) {
      return false
    }
    const current = new Set(this.state.layout.lockedElementIds ?? [])
    let changed = false
    for (const id of validIds) {
      if (locked) {
        if (!current.has(id)) {
          current.add(id)
          changed = true
        }
      } else if (current.has(id)) {
        current.delete(id)
        changed = true
      }
    }
    if (!changed) {
      return true
    }
    this.pushHistory()
    this.setState({
      ...this.state,
      layout: { ...this.state.layout, lockedElementIds: [...current] },
      dirty: true,
      saveStatus: this.layoutDirtySaveStatus(),
      error: null,
      ...this.historyFlags(),
    })
    return true
  }

  private layoutDirtySaveStatus(): SchemaEditorSaveStatus {
    return this.state.saveStatus === 'invalid' ? 'invalid' : 'idle'
  }

  private cancelActiveDrag(): void {
    if (!this.activeDrag) {
      return
    }
    const { snapshot, dirty } = this.activeDrag
    this.activeDrag = null
    this.setState({
      ...this.state,
      layout: snapshot.layout,
      dirty,
      layoutDragging: false,
      ...this.historyFlags(),
    })
  }

  private scheduleValidation(): void {
    if (this.validationTimer !== undefined) {
      clearTimeout(this.validationTimer)
    }
    this.validationSequence += 1
    this.setState({ ...this.state, validating: true })
    this.validationTimer = setTimeout(() => {
      this.validationTimer = undefined
      void this.validateNow()
    }, VALIDATION_DELAY_MS)
  }

  async validateNow(): Promise<ValidationReport | null> {
    if (this.validationTimer !== undefined) {
      clearTimeout(this.validationTimer)
      this.validationTimer = undefined
    }
    const sequence = this.validationSequence + 1
    this.validationSequence = sequence
    this.setState({ ...this.state, validating: true })
    const response = await this.validationService.validate(this.state.schema)
    if (sequence !== this.validationSequence) {
      return this.state.validation
    }
    if (!response.ok) {
      const issues = issuesFromError(response.error)
      const report = issues.length > 0 ? reportFromIssues(issues) : null
      this.setState({
        ...this.state,
        validating: false,
        validation: report ?? this.state.validation,
        issues: issues.length > 0 ? issues : this.state.issues,
        error: response.error,
        saveStatus: report && !report.isValid ? 'invalid' : 'error',
        autosaveStatus: report && !report.isValid ? 'invalid' : this.state.autosaveStatus,
      })
      this.scheduleRecoveryJournal()
      return report
    }
    const invalid = (response.data.errorCount ?? 0) > 0
    const recoverableStatus =
      this.state.autosaveStatus === 'invalid' || this.state.autosaveStatus === 'error'
    this.setState({
      ...this.state,
      validating: false,
      validation: response.data,
      issues: response.data.issues ?? [],
      error: null,
      saveStatus: invalid ? 'invalid' : 'idle',
      autosaveStatus: invalid
        ? 'invalid'
        : recoverableStatus
          ? this.state.dirty
            ? 'pending'
            : 'idle'
          : this.state.autosaveStatus,
    })
    if (invalid) {
      this.scheduleRecoveryJournal()
    }
    return response.data
  }

  private lockBlocked(message?: string): false {
    this.setState({
      ...this.state,
      error: {
        code: 'ELEMENT_LOCKED',
        message:
          message ??
          'One or more selected or affected elements are locked. Unlock them before performing this action.',
      },
    })
    return false
  }

  private guardLockedIds(affectedIds: ReadonlySet<string>): string | null {
    return this.blockedByLock(affectedIds)
  }

  private apply(
    operation: (schema: SchemaDocument) => SchemaDocument,
    affectedIds?: ReadonlySet<string>,
  ): boolean {
    if (affectedIds && affectedIds.size > 0) {
      const lockMessage = this.guardLockedIds(affectedIds)
      if (lockMessage) {
        return this.lockBlocked(lockMessage)
      }
    }
    try {
      const schema = operation(this.state.schema)
      const changed = schema !== this.state.schema
      this.cancelActiveDrag()
      this.cancelPendingLayout()
      if (changed) {
        this.pushHistory()
      }
      const layout = syncChenLayout(schema, this.state.layout)
      this.setState({
        ...this.state,
        schema,
        layout,
        dirty: true,
        validation: null,
        issues: [],
        error: null,
        saveStatus: 'idle',
        ...this.historyFlags(),
      })
      this.scheduleValidation()
      return true
    } catch (error) {
      this.setState({
        ...this.state,
        error: errorFromUnknown(error),
        saveStatus: 'error',
      })
      return false
    }
  }

  newProject(name = 'Untitled project', description = ''): boolean {
    try {
      const created = newSchema(normalizeName(name), description)
      const layout = syncChenLayout(created.schema, created.layout)
      this.cancelActiveDrag()
      this.cancelPendingLayout()
      this.clearHistory()
      if (this.validationTimer !== undefined) {
        clearTimeout(this.validationTimer)
        this.validationTimer = undefined
      }
      this.validationSequence += 1
      this.workGeneration += 1
      this.exitDiscarding = false
      this.clearAutosaveTimers()
      this.setState({
        project: null,
        draftProjectId: created.schema.documentId,
        schema: created.schema,

        layout,
        name: created.schema.name,
        description: created.schema.description ?? '',
        dirty: false,
        validation: null,
        issues: [],
        validating: false,
        layoutBusy: false,
        layoutDragging: false,
        canUndoLayout: false,
        canRedoLayout: false,
        saveStatus: 'idle',
        autosaveEnabled: this.state.autosaveEnabled,
        autosaveStatus: this.state.autosaveEnabled ? 'idle' : 'off',
        lastSavedAt: null,
        recoveryPending: false,
        error: null,
      })
      return true
    } catch (error) {
      this.setState({ ...this.state, error: errorFromUnknown(error), saveStatus: 'error' })
      return false
    }
  }

  setProjectMeta(name: string, description: string): boolean {
    try {
      const projectName = normalizeName(name)
      const schema: SchemaDocument = {
        ...this.state.schema,
        name: projectName,
        description,
      }
      this.setState({
        ...this.state,
        schema,
        name: projectName,
        description,
        dirty: true,
        validation: null,
        issues: [],
        saveStatus: 'idle',
        error: null,
      })
      this.scheduleValidation()
      return true
    } catch (error) {
      this.setState({ ...this.state, error: errorFromUnknown(error), saveStatus: 'error' })
      return false
    }
  }

  addEntity(input: { name: string; kind?: Entity['kind'] }): boolean {
    return this.apply((schema) => operations.addEntity(schema, input))
  }

  renameEntity(entityId: string, name: string): boolean {
    return this.apply(
      (schema) => operations.renameEntity(schema, entityId, name),
      new Set([entityId]),
    )
  }

  setEntityKind(entityId: string, kind: Entity['kind']): boolean {
    return this.apply(
      (schema) => operations.setEntityKind(schema, entityId, kind),
      new Set([entityId]),
    )
  }

  makeEntityWeak(
    entityId: string,
    input: { ownerEntityId: string; relationshipName: string },
  ): boolean {
    return this.apply(
      (schema) => operations.makeEntityWeak(schema, entityId, input),
      new Set([entityId]),
    )
  }

  createWeakEntity(input: CreateWeakEntityInput): boolean {
    return this.apply(
      (schema) => operations.createWeakEntityWithOwner(schema, input),
      new Set([input.ownerEntityId]),
    )
  }

  deleteEntity(entityId: string): boolean {
    const affectedIds = operations.collectDeletedElementIds(this.state.schema, new Set([entityId]))
    return this.apply((schema) => operations.deleteEntity(schema, entityId), affectedIds)
  }

  addAttribute(owner: SchemaOwner, input: Omit<Attribute, 'id'> & { id?: string }): boolean {
    return this.apply(
      (schema) => operations.addAttribute(schema, owner, input),
      new Set([owner.id]),
    )
  }

  editAttribute(owner: SchemaOwner, attributeId: string, changes: AttributeChanges): boolean {
    return this.apply(
      (schema) => operations.editAttribute(schema, owner, attributeId, changes),
      new Set([attributeId]),
    )
  }

  setKeyStatus(owner: SchemaOwner, attributeId: string, keyStatus: KeyStatus): boolean {
    return this.apply(
      (schema) => operations.setKeyStatus(schema, owner, attributeId, keyStatus),
      new Set([attributeId]),
    )
  }

  deleteAttribute(owner: SchemaOwner, attributeId: string): boolean {
    const affectedIds = operations.collectDeletedElementIds(
      this.state.schema,
      new Set([attributeId]),
    )
    return this.apply(
      (schema) => operations.deleteAttribute(schema, owner, attributeId),
      affectedIds,
    )
  }

  addRelationshipAttribute(
    relationshipId: string,
    input: Omit<Attribute, 'id'> & { id?: string },
  ): boolean {
    return this.apply(
      (schema) => operations.addRelationshipAttribute(schema, relationshipId, input),
      new Set([relationshipId]),
    )
  }

  addRelationship(input: {
    name: string
    identifying?: boolean
    endpoints: EndpointInput[]
  }): boolean {
    return this.apply((schema) => operations.addRelationship(schema, input))
  }

  editRelationship(relationshipId: string, changes: RelationshipChanges): boolean {
    return this.apply(
      (schema) => operations.editRelationship(schema, relationshipId, changes),
      new Set([relationshipId]),
    )
  }

  deleteRelationship(relationshipId: string): boolean {
    const affectedIds = operations.collectDeletedElementIds(
      this.state.schema,
      new Set([relationshipId]),
    )
    return this.apply(
      (schema) => operations.deleteRelationship(schema, relationshipId),
      affectedIds,
    )
  }

  configureCardinality(relationshipId: string, summary: CardinalitySummary): boolean {
    return this.apply(
      (schema) => operations.configureCardinality(schema, relationshipId, summary),
      new Set([relationshipId]),
    )
  }

  setEndpointCardinality(relationshipId: string, index: number, cardinality: Cardinality): boolean {
    return this.apply(
      (schema) => operations.setEndpointCardinality(schema, relationshipId, index, cardinality),
      new Set([relationshipId]),
    )
  }

  setEndpointParticipation(
    relationshipId: string,
    index: number,
    participation: Participation,
  ): boolean {
    return this.apply(
      (schema) => operations.setEndpointParticipation(schema, relationshipId, index, participation),
      new Set([relationshipId]),
    )
  }

  setEndpointEntity(relationshipId: string, index: number, entityId: string): boolean {
    return this.apply(
      (schema) => operations.setEndpointEntity(schema, relationshipId, index, entityId),
      new Set([relationshipId]),
    )
  }

  setEndpointRoleLabel(relationshipId: string, index: number, roleLabel: string | null): boolean {
    return this.apply(
      (schema) => operations.setEndpointRoleLabel(schema, relationshipId, index, roleLabel),
      new Set([relationshipId]),
    )
  }

  duplicateSelection(selectedIds: ReadonlySet<string>): string[] {
    if (selectedIds.size === 0 || this.state.layoutBusy || this.activeDrag) {
      return []
    }
    try {
      const result = duplicateSchemaSelection(this.state.schema, this.state.layout, selectedIds)
      if (!result) {
        return []
      }
      this.cancelActiveDrag()
      this.cancelPendingLayout()
      this.pushHistory()
      const layout = syncChenLayout(result.schema, result.layout)
      this.setState({
        ...this.state,
        schema: result.schema,
        layout,
        dirty: true,
        validation: null,
        issues: [],
        error: null,
        saveStatus: 'idle',
        ...this.historyFlags(),
      })
      this.scheduleValidation()
      return result.createdIds
    } catch (error) {
      this.setState({
        ...this.state,
        error: errorFromUnknown(error),
        saveStatus: 'error',
      })
      return []
    }
  }

  private groupableElementIds(selectedIds: ReadonlySet<string>): string[] {
    const valid = new Set<string>([
      ...(this.state.layout.entities ?? []).map((item) => item.elementId),
      ...(this.state.layout.relationships ?? []).map((item) => item.elementId),
      ...(this.state.layout.attributes ?? []).map((item) => item.elementId),
    ])
    return [...selectedIds].filter((id) => valid.has(id))
  }

  groupSelection(selectedIds: ReadonlySet<string>): string | null {
    if (this.state.layoutBusy || this.activeDrag) {
      return null
    }
    const memberIds = this.groupableElementIds(selectedIds)
    if (memberIds.length < 2) {
      this.setState({
        ...this.state,
        error: {
          code: 'GROUP_INVALID_SELECTION',
          message: 'Select at least two diagram elements to create a group.',
        },
      })
      return null
    }
    const lockMessage = this.blockedByLock(new Set(memberIds))
    if (lockMessage) {
      this.lockBlocked(lockMessage)
      return null
    }

    const selected = new Set(memberIds)
    const groups = (this.state.layout.groups ?? [])
      .map((group) => ({
        ...group,
        memberIds: group.memberIds.filter((memberId) => !selected.has(memberId)),
      }))
      .filter((group) => group.memberIds.length >= 2)

    const groupId = crypto.randomUUID()
    groups.push({ groupId, memberIds })

    this.pushHistory()
    this.setState({
      ...this.state,
      layout: { ...this.state.layout, groups },
      dirty: true,
      saveStatus: this.layoutDirtySaveStatus(),
      error: this.state.error?.code === 'GROUP_INVALID_SELECTION' ? null : this.state.error,
      ...this.historyFlags(),
    })
    return groupId
  }

  ungroupSelection(selectedIds: ReadonlySet<string>): string[] {
    if (this.state.layoutBusy || this.activeDrag) {
      return []
    }
    const selected = new Set(this.groupableElementIds(selectedIds))
    if (selected.size === 0) {
      return []
    }
    const lockMessage = this.blockedByLock(selected)
    if (lockMessage) {
      this.lockBlocked(lockMessage)
      return []
    }

    const previousGroups = this.state.layout.groups ?? []
    const groups = previousGroups
      .map((group) => ({
        ...group,
        memberIds: group.memberIds.filter((memberId) => !selected.has(memberId)),
      }))
      .filter((group) => group.memberIds.length >= 2)

    const changed =
      groups.length !== previousGroups.length ||
      groups.some(
        (group, index) =>
          group.groupId !== previousGroups[index]?.groupId ||
          group.memberIds.length !== previousGroups[index]?.memberIds.length ||
          group.memberIds.some(
            (id, memberIndex) => id !== previousGroups[index]?.memberIds[memberIndex],
          ),
      )
    if (!changed) {
      return []
    }

    this.pushHistory()
    this.setState({
      ...this.state,
      layout: { ...this.state.layout, groups },
      dirty: true,
      saveStatus: this.layoutDirtySaveStatus(),
      ...this.historyFlags(),
    })
    return [...selected]
  }

  selectedWholeGroups(selectedIds: ReadonlySet<string>): LayoutGroup[] {
    if (selectedIds.size < 2) {
      return []
    }
    const selected = new Set(this.groupableElementIds(selectedIds))
    return (this.state.layout.groups ?? []).filter(
      (group) =>
        group.memberIds.length >= 2 && group.memberIds.every((memberId) => selected.has(memberId)),
    )
  }

  deleteGroups(groupIds: readonly string[]): boolean {
    if (this.state.layoutBusy || this.activeDrag) {
      return false
    }
    const requested = new Set(groupIds)
    const groups = (this.state.layout.groups ?? []).filter((entry) => requested.has(entry.groupId))
    if (groups.length === 0) {
      this.setState({
        ...this.state,
        error: {
          code: 'GROUP_NOT_FOUND',
          message: 'The selected group no longer exists.',
        },
      })
      return false
    }

    const memberIds = new Set(groups.flatMap((group) => group.memberIds))
    const affectedIds = operations.collectDeletedElementIds(this.state.schema, memberIds)
    const lockMessage = this.blockedByLock(affectedIds)
    if (lockMessage) {
      this.setState({
        ...this.state,
        error: { code: 'ELEMENT_LOCKED', message: lockMessage },
      })
      return false
    }

    try {
      const deleted = operations.deleteElements(this.state.schema, memberIds)
      this.cancelActiveDrag()
      this.cancelPendingLayout()
      this.pushHistory()
      const layout = syncChenLayout(
        deleted.schema,
        this.pruneLayout(this.state.layout, affectedIds),
      )
      this.setState({
        ...this.state,
        schema: deleted.schema,
        layout,
        dirty: true,
        validation: null,
        issues: [],
        error: null,
        saveStatus: 'idle',
        ...this.historyFlags(),
      })
      this.scheduleValidation()
      return true
    } catch (error) {
      this.setState({
        ...this.state,
        error: errorFromUnknown(error),
        saveStatus: 'error',
      })
      return false
    }
  }

  clipboardHasContent(): boolean {
    return this.clipboard.hasContent()
  }

  copySelection(selectedIds: ReadonlySet<string>): boolean {
    if (selectedIds.size === 0) {
      this.setState({
        ...this.state,
        error: {
          code: 'CLIPBOARD_EMPTY_SELECTION',
          message: 'Select at least one diagram element to copy.',
        },
      })
      return false
    }
    const result = this.clipboard.copy(this.state.schema, this.state.layout, selectedIds)
    if (!result.ok) {
      this.setState({
        ...this.state,
        error: { code: 'CLIPBOARD_BLOCKED', message: result.message },
      })
      return false
    }
    if (
      this.state.error?.code === 'CLIPBOARD_BLOCKED' ||
      this.state.error?.code === 'CLIPBOARD_EMPTY_SELECTION'
    ) {
      this.setState({ ...this.state, error: null })
    }
    return true
  }

  cutSelection(selectedIds: ReadonlySet<string>): string[] {
    if (selectedIds.size === 0 || this.state.layoutBusy || this.activeDrag) {
      if (selectedIds.size === 0) {
        this.setState({
          ...this.state,
          error: {
            code: 'CLIPBOARD_EMPTY_SELECTION',
            message: 'Select at least one diagram element to cut.',
          },
        })
      }
      return []
    }

    const affectedIds = operations.collectDeletedElementIds(this.state.schema, selectedIds)
    const lockMessage = this.blockedByLock(affectedIds)
    if (lockMessage) {
      this.setState({
        ...this.state,
        error: { code: 'ELEMENT_LOCKED', message: lockMessage },
      })
      return []
    }

    const copyResult = this.clipboard.copy(this.state.schema, this.state.layout, selectedIds)
    if (!copyResult.ok) {
      this.setState({
        ...this.state,
        error: { code: 'CLIPBOARD_BLOCKED', message: copyResult.message },
      })
      return []
    }

    try {
      const deleted = operations.deleteElements(this.state.schema, selectedIds)
      this.cancelActiveDrag()
      this.cancelPendingLayout()
      this.pushHistory()
      const layout = syncChenLayout(
        deleted.schema,
        this.pruneLayout(this.state.layout, affectedIds),
      )
      this.setState({
        ...this.state,
        schema: deleted.schema,
        layout,
        dirty: true,
        validation: null,
        issues: [],
        error: null,
        saveStatus: 'idle',
        ...this.historyFlags(),
      })
      this.scheduleValidation()
      return deleted.removedIds
    } catch (error) {
      this.setState({
        ...this.state,
        error: errorFromUnknown(error),
        saveStatus: 'error',
      })
      return []
    }
  }

  pasteSelection(): string[] {
    if (this.state.layoutBusy || this.activeDrag) {
      return []
    }

    const pasteResult = this.clipboard.paste(this.state.schema, this.state.layout)
    if (!pasteResult.ok) {
      this.setState({
        ...this.state,
        error: { code: 'CLIPBOARD_BLOCKED', message: pasteResult.message },
      })
      return []
    }

    try {
      this.cancelActiveDrag()
      this.cancelPendingLayout()
      this.pushHistory()
      const layout = syncChenLayout(pasteResult.result.schema, pasteResult.result.layout)
      this.setState({
        ...this.state,
        schema: pasteResult.result.schema,
        layout,
        dirty: true,
        validation: null,
        issues: [],
        error: null,
        saveStatus: 'idle',
        ...this.historyFlags(),
      })
      this.scheduleValidation()
      return pasteResult.result.createdIds
    } catch (error) {
      this.setState({
        ...this.state,
        error: errorFromUnknown(error),
        saveStatus: 'error',
      })
      return []
    }
  }

  clearError(): void {
    this.setState({
      ...this.state,
      error: null,
      saveStatus: this.state.saveStatus === 'error' ? 'idle' : this.state.saveStatus,
    })
  }

  beginLayoutDrag(): boolean {
    if (this.state.layoutBusy || this.activeDrag) {
      return false
    }
    this.cancelPendingLayout()
    this.activeDrag = { snapshot: this.captureSnapshot(), dirty: this.state.dirty }
    this.setState({ ...this.state, layoutDragging: true })
    return true
  }

  previewLayoutDrag(elementId: string, delta: LayoutPoint): boolean {
    return this.previewLayoutDragMany([elementId], delta)
  }

  previewLayoutDragMany(elementIds: readonly string[], delta: LayoutPoint): boolean {
    if (!this.activeDrag) {
      return false
    }
    const lockMessage = this.blockedByLock(new Set(elementIds))
    if (lockMessage) {
      this.cancelLayoutDrag()
      this.lockBlocked(lockMessage)
      return false
    }
    const layout = moveLayoutElements(
      this.state.schema,
      this.activeDrag.snapshot.layout,
      elementIds,
      delta,
    )
    if (!layout) {
      return false
    }
    this.setState({ ...this.state, layout, dirty: true })
    return true
  }

  commitLayoutDrag(): boolean {
    if (!this.activeDrag) {
      return false
    }
    const start = this.activeDrag
    this.activeDrag = null
    if (this.layoutsEqual(start.snapshot.layout, this.state.layout)) {
      this.setState({
        ...this.state,
        layout: start.snapshot.layout,
        dirty: start.dirty,
        layoutDragging: false,
        ...this.historyFlags(),
      })
      return false
    }
    this.pushHistory(start.snapshot)
    this.setState({
      ...this.state,
      layoutDragging: false,
      dirty: true,
      saveStatus: this.layoutDirtySaveStatus(),
      ...this.historyFlags(),
    })
    return true
  }

  cancelLayoutDrag(): boolean {
    if (!this.activeDrag) {
      return false
    }
    const { snapshot, dirty } = this.activeDrag
    this.activeDrag = null
    this.setState({
      ...this.state,
      layout: snapshot.layout,
      dirty,
      layoutDragging: false,
      ...this.historyFlags(),
    })
    return true
  }

  undoLayout(): boolean {
    if (this.activeDrag || this.undoStack.length === 0) {
      return false
    }
    const previous = this.undoStack.pop()
    if (!previous) {
      return false
    }
    this.redoStack.push(this.captureSnapshot())
    this.restoreSnapshot(previous)
    return true
  }

  redoLayout(): boolean {
    if (this.activeDrag || this.redoStack.length === 0) {
      return false
    }
    const next = this.redoStack.pop()
    if (!next) {
      return false
    }
    this.undoStack.push(this.captureSnapshot())
    this.restoreSnapshot(next)
    return true
  }

  setViewport(viewport: LayoutViewport): boolean {
    if (this.activeDrag) {
      return false
    }
    const nextViewport = clampViewport(viewport)
    const current = this.state.layout.viewport
    if (
      current.zoom === nextViewport.zoom &&
      current.panX === nextViewport.panX &&
      current.panY === nextViewport.panY
    ) {
      return false
    }
    this.setState({
      ...this.state,
      layout: { ...this.state.layout, viewport: nextViewport },
      dirty: true,
    })
    return true
  }

  async autoLayout(engine?: ElkLayoutEngine): Promise<boolean> {
    if (this.state.layoutBusy || this.activeDrag) {
      return false
    }
    const sequence = this.layoutSequence + 1
    this.layoutSequence = sequence
    this.setState({ ...this.state, layoutBusy: true })
    const snapshot = this.captureSnapshot()
    const previous = snapshot.layout
    const result = await layoutSchemaWithElk(this.state.schema, previous, engine)
    if (sequence !== this.layoutSequence) {
      return false
    }
    const changed = !this.layoutsEqual(previous, result.layout)
    if (changed) {
      this.pushHistory(snapshot)
    }
    const error =
      result.usedElk || !result.message
        ? this.state.error
        : { code: 'LAYOUT_FALLBACK', message: result.message }
    this.setState({
      ...this.state,
      layout: result.layout,
      layoutBusy: false,
      dirty: changed ? true : this.state.dirty,
      saveStatus: changed ? this.layoutDirtySaveStatus() : this.state.saveStatus,
      error,
      ...(changed ? this.historyFlags() : {}),
    })
    return result.usedElk
  }

  async resetLayout(engine?: ElkLayoutEngine): Promise<boolean> {
    if (this.state.layoutBusy || this.activeDrag) {
      return false
    }
    const sequence = this.layoutSequence + 1
    this.layoutSequence = sequence
    this.setState({ ...this.state, layoutBusy: true })
    const snapshot = this.captureSnapshot()
    const previous = snapshot.layout
    const result = await layoutSchemaWithElk(this.state.schema, clearLayoutPins(previous), engine)
    if (sequence !== this.layoutSequence) {
      return false
    }
    const changed = !this.layoutsEqual(previous, result.layout)
    if (changed) {
      this.pushHistory(snapshot)
    }
    const error =
      result.usedElk || !result.message
        ? this.state.error
        : { code: 'LAYOUT_FALLBACK', message: result.message }
    this.setState({
      ...this.state,
      layout: result.layout,
      layoutBusy: false,
      dirty: changed ? true : this.state.dirty,
      saveStatus: changed ? this.layoutDirtySaveStatus() : this.state.saveStatus,
      error,
      ...(changed ? this.historyFlags() : {}),
    })
    return result.usedElk
  }

  async openProject(projectId: string): Promise<boolean> {
    this.workGeneration += 1
    this.exitDiscarding = false
    this.cancelActiveDrag()
    this.cancelPendingLayout()
    this.clearAutosaveTimers()
    this.setState({
      ...this.state,
      saveStatus: 'saving',
      autosaveStatus: this.state.autosaveEnabled ? 'idle' : 'off',
      recoveryPending: false,
      error: null,
    })
    const opened = await projectStore.open(projectId)
    if (!opened) {
      const error = projectStore.getState().status
      this.setState({
        ...this.state,
        saveStatus: 'error',
        error:
          error.kind === 'error'
            ? error.error
            : { code: 'OPEN_FAILED', message: 'The project could not be opened.' },
      })
      return false
    }
    const record = projectStore.getState().openProject
    if (!record) {
      this.setState({
        ...this.state,
        saveStatus: 'error',
        error: { code: 'OPEN_FAILED', message: 'The project could not be opened.' },
      })
      return false
    }
    this.adoptProject(record)
    return true
  }

  async forgetProject(projectId: string): Promise<void> {
    const isTargetOpen =
      this.state.project?.id === projectId || this.state.draftProjectId === projectId
    if (!isTargetOpen) {
      return
    }
    this.workGeneration += 1
    this.journalWriteRequested = false
    this.cancelActiveDrag()
    this.cancelPendingLayout()
    this.clearAutosaveTimers()
    if (this.validationTimer !== undefined) {
      clearTimeout(this.validationTimer)
      this.validationTimer = undefined
    }
    this.validationSequence += 1
    if (this.recoveryWritePromise) {
      await this.recoveryWritePromise
    }
    this.newProject()
  }

  setAutosaveEnabled(enabled: boolean): void {
    if (this.state.autosaveEnabled === enabled) {
      return
    }
    if (!enabled) {
      this.clearAutosaveTimers()
    }
    this.setState({
      ...this.state,
      autosaveEnabled: enabled,
      autosaveStatus: enabled ? (this.state.dirty ? 'pending' : 'idle') : 'off',
    })
    if (enabled) {
      this.scheduleAutosave()
    }
  }

  async flushPendingWork(): Promise<boolean> {
    if (this.validationTimer !== undefined) {
      clearTimeout(this.validationTimer)
      this.validationTimer = undefined
    }
    if (this.autosaveTimer !== undefined) {
      clearTimeout(this.autosaveTimer)
      this.autosaveTimer = undefined
    }
    if (this.recoveryTimer !== undefined) {
      clearTimeout(this.recoveryTimer)
      this.recoveryTimer = undefined
      void this.requestRecoveryWrite()
    }
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (this.savePromise) {
        if (!(await this.savePromise)) {
          break
        }
      }
      if (!this.state.dirty || this.state.saveStatus === 'conflict') {
        break
      }
      if (!(await this.saveProject('manual'))) {
        break
      }
    }
    await this.flushRecoveryJournal()
    return !this.state.dirty
  }

  async discardPendingWork(): Promise<void> {
    this.workGeneration += 1
    if (this.validationTimer !== undefined) {
      clearTimeout(this.validationTimer)
      this.validationTimer = undefined
    }
    if (this.autosaveTimer !== undefined) {
      clearTimeout(this.autosaveTimer)
      this.autosaveTimer = undefined
    }
    if (this.recoveryTimer !== undefined) {
      clearTimeout(this.recoveryTimer)
      this.recoveryTimer = undefined
      void this.requestRecoveryWrite()
    }
    if (this.state.dirty && (this.state.project || this.state.draftProjectId)) {
      await this.requestRecoveryWrite()
    }
    if (this.savePromise) {
      await this.savePromise
    }
  }

  /**
   * Exit-only discard: settle work that is already running, then remove the
   * non-authoritative recovery journal so the discarded edits cannot return.
   * The last valid saved project is never touched.
   */
  async discardForExit(): Promise<void> {
    this.exitDiscarding = true
    this.workGeneration += 1
    this.deferredAutosave = false
    this.journalWriteRequested = false
    if (this.validationTimer !== undefined) {
      clearTimeout(this.validationTimer)
      this.validationTimer = undefined
    }
    if (this.autosaveTimer !== undefined) {
      clearTimeout(this.autosaveTimer)
      this.autosaveTimer = undefined
    }
    if (this.recoveryTimer !== undefined) {
      clearTimeout(this.recoveryTimer)
      this.recoveryTimer = undefined
    }
    if (this.savePromise) {
      await this.savePromise.catch(() => false)
    }
    if (this.recoveryWritePromise) {
      await this.recoveryWritePromise.catch(() => undefined)
    }
    const projectId = this.state.project?.id ?? this.state.draftProjectId
    if (projectId) {
      const discarded = await this.recoveryService.discard(projectId)
      if (!discarded.ok) {
        this.setState({ ...this.state, error: discarded.error })
        throw new Error(
          discarded.error?.message ??
            'The discarded changes could not be cleaned up, so Relatix stayed open.',
        )
      }
    }
  }

  applyRecovery(snapshot: RecoverySnapshot): boolean {
    try {
      this.workGeneration += 1
      this.exitDiscarding = false
      const schema = asSchemaDocument(snapshot.schema)
      const layout = asLayoutDocument(snapshot.layout)
      const project = this.state.project?.id === snapshot.projectId ? this.state.project : null
      this.journalSequence = Math.max(this.journalSequence, snapshot.journalSequence)
      this.cancelActiveDrag()
      this.cancelPendingLayout()
      this.clearHistory()
      const validation: ValidationReport | null = snapshot.validation
        ? {
            schemaVersion: schema.schemaVersion ?? 1,
            issues: [],
            errorCount: snapshot.validation.errorCount,
            warningCount: snapshot.validation.warningCount,
            isValid: snapshot.validation.isValid,
          }
        : null
      this.setState({
        ...this.state,
        project,
        draftProjectId: project ? null : snapshot.projectId,
        name: snapshot.projectName || this.state.name,
        schema,
        layout,
        dirty: true,
        validation,
        issues: [],
        validating: false,
        layoutBusy: false,
        layoutDragging: false,
        canUndoLayout: false,
        canRedoLayout: false,
        saveStatus: 'invalid',
        autosaveStatus: 'idle',
        recoveryPending: true,
        error: null,
      })
      this.scheduleValidation()
      return true
    } catch (error) {
      this.setState({ ...this.state, error: errorFromUnknown(error), saveStatus: 'error' })
      return false
    }
  }

  async autosaveNow(): Promise<boolean> {
    if (
      !this.state.autosaveEnabled ||
      !this.state.dirty ||
      this.state.recoveryPending ||
      this.state.saveStatus === 'conflict'
    ) {
      return false
    }
    return this.saveProject('autosave')
  }

  async createProject(kind: 'manual' | 'autosave' = 'manual'): Promise<boolean> {
    const generation = this.workGeneration
    const report = await this.validateNow()
    if (!report || !report.isValid) {
      this.setState({
        ...this.state,
        saveStatus: 'invalid',
        autosaveStatus: kind === 'autosave' ? 'invalid' : this.state.autosaveStatus,
      })
      return false
    }
    const layout = syncChenLayout(this.state.schema, this.state.layout)
    this.setState({
      ...this.state,
      layout,
      saveStatus: 'saving',
      autosaveStatus: kind === 'autosave' ? 'saving' : this.state.autosaveStatus,
    })
    const input: ProjectCreateInput = {
      name: this.state.name,
      description: this.state.description,
      schema: this.state.schema,
      layout,
    }
    const record = await projectStore.create(input)
    if (generation !== this.workGeneration) {
      return false
    }
    if (!record) {
      this.handleFailure(
        projectStore.getState().status.kind === 'error'
          ? projectStore.getState().status
          : undefined,
      )
      if (kind === 'autosave') {
        this.setState({ ...this.state, autosaveStatus: 'error' })
      }
      return false
    }
    const draftId = this.state.draftProjectId
    this.adoptProject(record)
    // A debounced or in-flight journal write can land after the discard below and
    // recreate a stale draft entry. Adopting clears the dirty flag and timers first,
    // then waiting for the active write guarantees nothing rewrites it.
    if (this.recoveryWritePromise) {
      await this.recoveryWritePromise
    }
    const discard =
      draftId && draftId !== record.id
        ? await this.recoveryService.discard(draftId)
        : { ok: true as const }
    if (!discard.ok) {
      this.setState({ ...this.state, error: discard.error })
    }
    return true
  }

  async saveProject(kind: 'manual' | 'autosave' = 'manual'): Promise<boolean> {
    if (this.savePromise) {
      if (kind === 'autosave') {
        this.deferredAutosave = true
      }
      return this.savePromise
    }
    const promise = this.performSave(kind)
    this.savePromise = promise
    try {
      return await promise
    } finally {
      this.savePromise = null
      if (this.deferredAutosave) {
        this.deferredAutosave = false
        this.scheduleAutosave()
      }
    }
  }

  private async performSave(kind: 'manual' | 'autosave'): Promise<boolean> {
    const generation = this.workGeneration
    const project = this.state.project
    if (!project) {
      return this.createProject(kind)
    }
    const report = await this.validateNow()
    if (!report || !report.isValid) {
      this.setState({
        ...this.state,
        saveStatus: 'invalid',
        autosaveStatus: kind === 'autosave' ? 'invalid' : this.state.autosaveStatus,
      })
      this.scheduleRecoveryJournal()
      return false
    }
    const layout = syncChenLayout(this.state.schema, this.state.layout)
    this.setState({
      ...this.state,
      layout,
      saveStatus: 'saving',
      autosaveStatus: kind === 'autosave' ? 'saving' : this.state.autosaveStatus,
    })
    const savedFingerprint = this.contentFingerprint()
    const input: ProjectUpdateInput = {
      name: this.state.name,
      description: this.state.description,
      schema: this.state.schema,
      layout,
      expectedRevision: project.revision,
    }
    const record = await projectStore.save(project.id, input)
    if (generation !== this.workGeneration) {
      return false
    }
    if (!record) {
      this.handleFailure(
        projectStore.getState().status.kind === 'error'
          ? projectStore.getState().status
          : undefined,
      )
      if (kind === 'autosave') {
        this.setState({ ...this.state, autosaveStatus: 'error' })
      }
      this.scheduleRecoveryJournal()
      return false
    }
    const discard = await this.recoveryService.discard(project.id)
    const changedDuringSave = savedFingerprint !== this.contentFingerprint()
    this.adoptProject(record, { preserveLocal: changedDuringSave })
    if (!discard.ok) {
      this.setState({ ...this.state, error: discard.error })
    }
    return true
  }

  async reloadAfterConflict(): Promise<boolean> {
    const project = this.state.project
    if (!project) {
      return false
    }
    return this.openProject(project.id)
  }

  private handleFailure(status: { kind: string; error?: ApiErrorPayload } | undefined): void {
    const error = status?.error ?? {
      code: 'SAVE_FAILED',
      message: 'The project could not be saved.',
    }
    if (error.code === 'VALIDATION_FAILED') {
      const issues = issuesFromError(error)
      const report = reportFromIssues(issues)
      this.setState({
        ...this.state,
        error,
        issues,
        validation: report,
        saveStatus: 'invalid',
      })
      this.scheduleRecoveryJournal()
      return
    }
    this.setState({
      ...this.state,
      error,
      saveStatus: error.code === 'CONFLICT' ? 'conflict' : 'error',
    })
    this.scheduleRecoveryJournal()
  }

  private adoptProject(record: ProjectRecord, options?: { preserveLocal?: boolean }): void {
    try {
      const schema = asSchemaDocument(record.schema)
      const layout = syncChenLayout(schema, asLayoutDocument(record.layout))
      const savedState = {
        ...this.state,
        schema,
        layout,
        name: record.name,
        description: record.description,
      }
      const preserveLocal =
        (options?.preserveLocal ?? false) &&
        this.contentFingerprint() !== this.contentFingerprint(savedState)
      this.clearAutosaveTimers()
      this.cancelActiveDrag()
      this.cancelPendingLayout()
      if (!preserveLocal) {
        this.clearHistory()
      }
      this.setState({
        project: record,
        draftProjectId: null,
        schema: preserveLocal ? this.state.schema : schema,
        layout: preserveLocal ? this.state.layout : layout,
        name: preserveLocal ? this.state.name : record.name,
        description: preserveLocal ? this.state.description : record.description,
        dirty: preserveLocal,
        validation: preserveLocal ? this.state.validation : null,
        issues: preserveLocal ? this.state.issues : [],
        validating: false,
        layoutBusy: false,
        layoutDragging: false,
        canUndoLayout: preserveLocal ? this.state.canUndoLayout : false,
        canRedoLayout: preserveLocal ? this.state.canRedoLayout : false,
        saveStatus: preserveLocal ? 'idle' : 'saved',
        autosaveEnabled: this.state.autosaveEnabled,
        autosaveStatus: preserveLocal ? 'pending' : 'saved',
        lastSavedAt: record.updatedAt,
        recoveryPending: false,
        error: null,
      })
      if (preserveLocal) {
        this.scheduleAutosave()
      }
    } catch (error) {
      this.setState({ ...this.state, error: errorFromUnknown(error), saveStatus: 'error' })
    }
  }
}

export const schemaEditorStore = new SchemaEditorStore()
