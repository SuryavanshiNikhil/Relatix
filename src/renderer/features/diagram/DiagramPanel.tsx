import { useEffect, useRef, useState, type JSX } from 'react'
import { Icon } from '../../app/components/Icon'
import { Modal } from '../../app/components/Modal'
import { buildChenDiagramModel } from '../../domain/layout/chen'
import type { LayoutDocument, SchemaDocument } from '../../domain/schema/types'
import { preferencesStore } from '../../store/preferencesStore'
import { schemaEditorStore } from '../../store/schemaEditorStore'
import { usePreferences } from '../../store/usePreferences'
import { useSchemaEditorState } from '../../store/useSchemaEditor'
import { ChenDiagram } from './ChenDiagram'
import { DiagramInspector } from './DiagramInspector'
import { DiagramToolsPanel, type DiagramTool } from './DiagramToolsPanel'
import { useDiagramInteractions } from './useDiagramInteractions'

export function DiagramPanel({
  schema,
  layout,
  layoutBusy,
  layoutDragging,
  canUndoLayout,
  canRedoLayout,
  onAutoLayout,
  onResetLayout,
  onUndoLayout,
  onRedoLayout,
}: {
  schema: SchemaDocument
  layout: LayoutDocument
  layoutBusy: boolean
  layoutDragging: boolean
  canUndoLayout: boolean
  canRedoLayout: boolean
  onAutoLayout: () => void
  onResetLayout: () => void
  onUndoLayout: () => void
  onRedoLayout: () => void
}): JSX.Element {
  const editor = useSchemaEditorState()
  const preferences = usePreferences()
  const svgRef = useRef<SVGSVGElement>(null)
  const model = buildChenDiagramModel(schema, layout)
  const [activeTool, setActiveTool] = useState<DiagramTool>('select')
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set())
  const [pendingGroupDeleteIds, setPendingGroupDeleteIds] = useState<readonly string[]>([])
  const cancelGroupDeleteRef = useRef<HTMLButtonElement>(null)
  const showGrid = preferences.showGrid
  const snapToGrid = preferences.snapToGrid
  const entityCount = model.shapes.filter((shape) => shape.kind === 'entity').length
  const relationshipCount = model.shapes.filter((shape) => shape.kind === 'relationship').length
  const attributeCount = model.shapes.filter((shape) => shape.kind === 'attribute').length
  const shapeIdSet = new Set(model.shapes.map((shape) => shape.id))
  const effectiveSelectedIds = new Set([...selectedIds].filter((id) => shapeIdSet.has(id)))
  const wholeSelectedGroups = schemaEditorStore.selectedWholeGroups(effectiveSelectedIds)
  const interactions = useDiagramInteractions(
    schema,
    layout,
    svgRef,
    layoutBusy,
    snapToGrid,
    activeTool === 'pan',
    effectiveSelectedIds,
    setSelectedIds,
    (groupIds) => {
      schemaEditorStore.clearError()
      setPendingGroupDeleteIds(groupIds)
    },
  )
  const handleWheel = interactions.handleWheel
  const controlsDisabled = layoutBusy || layoutDragging || model.shapes.length === 0
  const errorCount = editor.validation?.errorCount ?? 0
  const warningCount = editor.validation?.warningCount ?? 0
  const validationLabel = editor.validating
    ? 'Validating…'
    : editor.validation
      ? errorCount > 0
        ? `${errorCount} error${errorCount === 1 ? '' : 's'}`
        : `${warningCount} warning${warningCount === 1 ? '' : 's'}`
      : 'Not validated'
  const validationTone = editor.validating
    ? 'neutral'
    : !editor.validation
      ? 'neutral'
      : errorCount > 0
        ? 'error'
        : warningCount > 0
          ? 'warning'
          : 'success'
  const selectedShapes = model.shapes.filter((shape) => effectiveSelectedIds.has(shape.id))
  const selectedShape = selectedShapes.length === 1 ? (selectedShapes[0] ?? null) : null
  const selected =
    selectedShape === null
      ? null
      : {
          id: selectedShape.id,
          kind: selectedShape.kind as 'attribute' | 'entity' | 'relationship',
        }
  const selectionLabel =
    effectiveSelectedIds.size === 0
      ? 'Nothing selected'
      : effectiveSelectedIds.size === 1 && selected
        ? `${selected.kind} selected`
        : `${effectiveSelectedIds.size} elements selected`

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) {
      return
    }
    const onWheel = (event: WheelEvent) => handleWheel(event)
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [handleWheel])

  return (
    <section aria-label="Chen ER diagram workspace" className="diagram-workspace">
      <div className="diagram-workspace__topbar">
        <div className="diagram-workspace__heading">
          <span aria-hidden="true" className="diagram-workspace__logo">
            <Icon name="diagram" size={18} />
          </span>
          <div className="diagram-workspace__heading-copy">
            <span className="diagram-workspace__eyebrow">Diagram workspace</span>
            <h2>{editor.name || 'Untitled project'}</h2>
          </div>
          <div aria-hidden="true" className="diagram-workspace__document-tab">
            <span className="diagram-workspace__tab-dot" />
            Chen ER diagram
          </div>
        </div>
        <div aria-label="Diagram toolbar" className="diagram-workspace__actions" role="toolbar">
          <div className="diagram-workspace__action-group">
            <button
              aria-label="Undo layout"
              className="diagram-workspace__action-button"
              disabled={!canUndoLayout || controlsDisabled}
              onClick={onUndoLayout}
              title="Undo layout"
              type="button"
            >
              <Icon name="undo" size={15} />
              <span>Undo</span>
            </button>
            <button
              aria-label="Redo layout"
              className="diagram-workspace__action-button"
              disabled={!canRedoLayout || controlsDisabled}
              onClick={onRedoLayout}
              title="Redo layout"
              type="button"
            >
              <Icon name="redo" size={15} />
              <span>Redo</span>
            </button>
          </div>
          <span aria-hidden="true" className="diagram-workspace__toolbar-divider" />
          <div className="diagram-workspace__action-group">
            <button
              aria-busy={layoutBusy}
              aria-label="Auto Layout"
              className="diagram-workspace__action-button diagram-workspace__action-button--accent"
              disabled={controlsDisabled}
              onClick={onAutoLayout}
              title="Auto layout"
              type="button"
            >
              <Icon name="wizard" size={15} />
              <span>{layoutBusy ? 'Laying out…' : 'Auto layout'}</span>
            </button>
            <button
              aria-label="Fit to screen"
              className="diagram-workspace__action-button"
              disabled={controlsDisabled}
              onClick={interactions.fitToScreen}
              title="Fit to screen"
              type="button"
            >
              <Icon name="fit" size={15} />
              <span>Fit</span>
            </button>
            <button
              aria-busy={layoutBusy}
              aria-label="Reset Layout"
              className="diagram-workspace__action-button"
              disabled={controlsDisabled}
              onClick={onResetLayout}
              title="Reset layout"
              type="button"
            >
              <Icon name="refresh" size={15} />
              <span>Reset</span>
            </button>
          </div>
          <span aria-hidden="true" className="diagram-workspace__toolbar-divider" />
          <div className="diagram-workspace__action-group">
            <button
              aria-label="Zoom out"
              className="diagram-workspace__action-button diagram-workspace__action-button--icon"
              disabled={controlsDisabled}
              onClick={interactions.zoomOut}
              title="Zoom out"
              type="button"
            >
              <Icon name="zoom-out" size={15} />
            </button>
            <span className="diagram-workspace__zoom">
              {Math.round(layout.viewport.zoom * 100)}%
            </span>
            <button
              aria-label="Zoom in"
              className="diagram-workspace__action-button diagram-workspace__action-button--icon"
              disabled={controlsDisabled}
              onClick={interactions.zoomIn}
              title="Zoom in"
              type="button"
            >
              <Icon name="zoom-in" size={15} />
            </button>
            <button
              aria-label="Reset zoom"
              className="diagram-workspace__action-button"
              disabled={controlsDisabled}
              onClick={interactions.resetZoom}
              title="Reset zoom"
              type="button"
            >
              <span>100%</span>
            </button>
          </div>
        </div>
      </div>

      <DiagramToolsPanel
        activeTool={activeTool}
        onChange={setActiveTool}
        onGridToggle={() => preferencesStore.set('showGrid', !showGrid)}
        onSnapToggle={() => preferencesStore.set('snapToGrid', !snapToGrid)}
        showGrid={showGrid}
        snapToGrid={snapToGrid}
      />

      <div
        className={`diagram-workspace__canvas${showGrid ? ' diagram-workspace__canvas--grid' : ''}`}
      >
        {model.shapes.length > 0 ? (
          <ChenDiagram
            layout={layout}
            schema={schema}
            selectedIds={effectiveSelectedIds}
            selectionRect={interactions.selectionRect}
            svgRef={svgRef}
            onBackgroundPointerDown={interactions.handleBackgroundPointerDown}
            onDiagramKeyDown={interactions.handleDiagramKeyDown}
            onPointerCancel={interactions.handlePointerCancel}
            onPointerMove={interactions.handlePointerMove}
            onPointerUp={interactions.handlePointerUp}
            onShapeKeyDown={interactions.handleShapeKeyDown}
            onShapePointerDown={interactions.handleShapePointerDown}
            viewBox={interactions.viewBox}
          />
        ) : (
          <p className="builder-hint diagram-workspace__empty-state">
            Add an entity or relationship to render the diagram.
          </p>
        )}
      </div>

      <DiagramInspector
        activeTool={activeTool}
        lockedElementIds={layout.lockedElementIds ?? []}
        onDeleteGroup={
          wholeSelectedGroups.length > 0
            ? () => {
                schemaEditorStore.clearError()
                setPendingGroupDeleteIds(wholeSelectedGroups.map((group) => group.groupId))
              }
            : undefined
        }
        onSelect={(next) => setSelectedIds(next ? new Set([next.id]) : new Set())}
        onToggleLock={(ids, locked) => {
          schemaEditorStore.setElementsLocked(ids, locked)
        }}
        schema={schema}
        selectedElementIds={effectiveSelectedIds}
        selection={selected}
        selectionCount={effectiveSelectedIds.size}
      />

      {pendingGroupDeleteIds.length > 0
        ? (() => {
            const pendingGroups = (layout.groups ?? []).filter((group) =>
              pendingGroupDeleteIds.includes(group.groupId),
            )
            const memberCount = new Set(pendingGroups.flatMap((group) => group.memberIds)).size
            const label = pendingGroups.length === 1 ? 'this group' : 'these groups'
            return (
              <Modal
                actions={
                  <>
                    <button
                      className="diagram-workspace__danger-button"
                      type="button"
                      onClick={() => {
                        const deleted = schemaEditorStore.deleteGroups(pendingGroupDeleteIds)
                        if (deleted) {
                          setPendingGroupDeleteIds([])
                          setSelectedIds(new Set())
                        }
                      }}
                    >
                      Delete group
                    </button>
                    <button
                      ref={cancelGroupDeleteRef}
                      type="button"
                      onClick={() => {
                        schemaEditorStore.clearError()
                        setPendingGroupDeleteIds([])
                      }}
                    >
                      Cancel
                    </button>
                  </>
                }
                ariaLabel="Delete group"
                danger
                description={`This will delete all ${memberCount} member${memberCount === 1 ? '' : 's'} in ${label}. Connected relationships and owned attributes may also be removed by existing cascade rules. This action cannot be undone.`}
                error={editor.error?.message}
                initialFocusRef={cancelGroupDeleteRef}
                onClose={() => {
                  schemaEditorStore.clearError()
                  setPendingGroupDeleteIds([])
                }}
                open
                title="Delete group?"
              />
            )
          })()
        : null}

      <div aria-label="Diagram status" className="diagram-workspace__status">
        <span
          className={`diagram-workspace__status-item diagram-workspace__status-item--${validationTone}`}
        >
          <span className="diagram-workspace__status-dot" />
          {validationLabel}
        </span>
        <span className="diagram-workspace__status-item">
          <Icon name="diagram" size={12} />
          {entityCount} entities · {relationshipCount} relationships · {attributeCount} attributes
        </span>
        <span className="diagram-workspace__status-item">
          <Icon name="save" size={12} />
          {editor.saveStatus}
        </span>
        <span className="diagram-workspace__status-item">
          <Icon name="grid" size={12} />
          {showGrid ? 'Grid on' : 'Grid off'}
        </span>
        <span className="diagram-workspace__status-item">
          <Icon name="magnet" size={12} />
          {snapToGrid ? 'Snap on' : 'Snap off'}
        </span>
        <span className="diagram-workspace__status-item">
          <Icon name="cursor" size={12} />
          {selectionLabel}
        </span>
        <span className="diagram-workspace__status-item">
          {Math.round(layout.viewport.zoom * 100)}% zoom
        </span>
        <span className="diagram-workspace__status-item">
          {layoutDragging ? 'Moving element' : 'Canvas ready'}
        </span>
        {layoutBusy ? <span role="status">Calculating a new layout…</span> : null}
      </div>
    </section>
  )
}
