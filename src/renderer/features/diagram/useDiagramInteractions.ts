import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react'
import { buildChenDiagramModel } from '../../domain/layout/chen'
import type { DiagramShape } from '../../domain/layout/chen'
import type { LayoutBounds, LayoutPoint, LayoutViewport } from '../../domain/schema/types'
import {
  clientDeltaToModel,
  clientDeltaToViewBox,
  clientToViewBox,
  expandViewBoxToMinimum,
  fitViewport,
  panViewport,
  resetZoomViewport,
  viewBoxCenter,
  zoomViewportAt,
  type ClientRectLike,
} from '../../domain/layout/viewport'
import { dispatchShortcut, isEditableTarget } from '../../app/shortcuts'
import { schemaEditorStore } from '../../store/schemaEditorStore'

const DRAG_THRESHOLD_PX = 3
const WHEEL_ZOOM_STEP = 1.1
const KEYBOARD_NUDGE = 12
const KEYBOARD_PAN = 96
const GRID_SNAP = 20

interface KeyboardControls {
  zoomIn: () => void
  zoomOut: () => void
  resetZoom: () => void
  fitToScreen: () => void
  pan: (delta: LayoutPoint) => void
}

interface GestureBase {
  pointerId: number
  startClient: LayoutPoint
  captureTarget: Element | null
  viewBox: LayoutBounds
  rect: ClientRectLike
  zoom: number
  moved: boolean
}

interface ElementGesture extends GestureBase {
  kind: 'element'
  elementIds: string[]
  primaryElementId: string
  groupDrillIn: boolean
}

interface PanGesture extends GestureBase {
  kind: 'pan'
  startPan: LayoutPoint
}

interface MarqueeGesture extends GestureBase {
  kind: 'marquee'
  startModel: LayoutPoint
  additive: boolean
  initialSelection: ReadonlySet<string>
}

type Gesture = ElementGesture | MarqueeGesture | PanGesture

function snapPoint(point: LayoutPoint, enabled: boolean): LayoutPoint {
  if (!enabled) {
    return point
  }
  return {
    x: Math.round(point.x / GRID_SNAP) * GRID_SNAP,
    y: Math.round(point.y / GRID_SNAP) * GRID_SNAP,
  }
}

function readRect(svg: SVGSVGElement | null): ClientRectLike {
  if (!svg) {
    return { left: 0, top: 0, width: 800, height: 600 }
  }
  const rect = svg.getBoundingClientRect()
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
}

function capturePointer(target: Element | null, pointerId: number): void {
  if (target && typeof target.setPointerCapture === 'function') {
    target.setPointerCapture(pointerId)
  }
}

function releasePointer(target: Element | null, pointerId: number): void {
  if (
    target &&
    typeof target.hasPointerCapture === 'function' &&
    target.hasPointerCapture(pointerId) &&
    typeof target.releasePointerCapture === 'function'
  ) {
    target.releasePointerCapture(pointerId)
  }
}

function normalizeRect(start: LayoutPoint, end: LayoutPoint): LayoutBounds {
  const x = Math.min(start.x, end.x)
  const y = Math.min(start.y, end.y)
  return {
    x,
    y,
    width: Math.max(1, Math.abs(end.x - start.x)),
    height: Math.max(1, Math.abs(end.y - start.y)),
  }
}

function shapeIntersectsRect(shape: DiagramShape, rect: LayoutBounds): boolean {
  const bounds = shape.bounds
  return !(
    bounds.x + bounds.width < rect.x ||
    rect.x + rect.width < bounds.x ||
    bounds.y + bounds.height < rect.y ||
    rect.y + rect.height < bounds.y
  )
}

export function useDiagramInteractions(
  schema: Parameters<typeof buildChenDiagramModel>[0],
  layout: Parameters<typeof buildChenDiagramModel>[1],
  svgRef: RefObject<SVGSVGElement | null>,
  layoutBusy = false,
  snapToGrid = false,
  panMode = false,
  selectedIds: ReadonlySet<string> = new Set<string>(),
  onSelectionChange?: (ids: ReadonlySet<string>) => void,
  onGroupDeleteRequest?: (groupIds: string[]) => void,
) {
  const gestureRef = useRef<Gesture | null>(null)
  const model = useMemo(() => buildChenDiagramModel(schema, layout), [schema, layout])
  const groupByElementId = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const group of layout.groups ?? []) {
      for (const memberId of group.memberIds ?? []) {
        map.set(memberId, group.memberIds ?? [])
      }
    }
    return map
  }, [layout.groups])
  const layoutRef = useRef(layout)
  const selectedIdsRef = useRef(selectedIds)
  const onSelectionChangeRef = useRef(onSelectionChange)
  const onGroupDeleteRequestRef = useRef(onGroupDeleteRequest)
  const groupByElementIdRef = useRef(groupByElementId)
  const keyboardControls = useRef<KeyboardControls>({
    zoomIn: () => {},
    zoomOut: () => {},
    resetZoom: () => {},
    fitToScreen: () => {},
    pan: () => {},
  })
  const [canvasViewBox, setCanvasViewBox] = useState<LayoutBounds>(() =>
    expandViewBoxToMinimum(model.viewBox),
  )
  const [frozenViewBox, setFrozenViewBox] = useState<LayoutBounds | null>(null)
  const [selectionRect, setSelectionRect] = useState<LayoutBounds | null>(null)

  const recenterViewBox = useCallback(() => {
    setCanvasViewBox(
      expandViewBoxToMinimum(buildChenDiagramModel(schema, layoutRef.current).viewBox),
    )
  }, [schema])

  const layoutBusyRef = useRef(layoutBusy)

  useEffect(() => {
    layoutRef.current = layout
  }, [layout])

  useEffect(() => {
    selectedIdsRef.current = selectedIds
  }, [selectedIds])

  useEffect(() => {
    onSelectionChangeRef.current = onSelectionChange
  }, [onSelectionChange])

  useEffect(() => {
    onGroupDeleteRequestRef.current = onGroupDeleteRequest
  }, [onGroupDeleteRequest])

  useEffect(() => {
    groupByElementIdRef.current = groupByElementId
  }, [groupByElementId])

  useEffect(() => {
    if (!gestureRef.current) {
      recenterViewBox()
    }
  }, [recenterViewBox])

  useEffect(() => {
    if (layoutBusyRef.current && !layoutBusy) {
      recenterViewBox()
    }
    layoutBusyRef.current = layoutBusy
  }, [layoutBusy, recenterViewBox])

  const emitSelection = useCallback((ids: ReadonlySet<string>) => {
    selectedIdsRef.current = ids
    onSelectionChangeRef.current?.(ids)
  }, [])

  const startGesture = useCallback((gesture: Gesture, target: Element, pointerId: number) => {
    gestureRef.current = gesture
    capturePointer(target, pointerId)
  }, [])

  const handleShapePointerDown = useCallback(
    (event: PointerEvent<SVGGElement>, shape: DiagramShape) => {
      if (event.button !== 0 || gestureRef.current || panMode) {
        return
      }
      if (shape.kind !== 'entity' && shape.kind !== 'relationship' && shape.kind !== 'attribute') {
        return
      }
      event.stopPropagation()
      const additive = event.ctrlKey || event.metaKey
      const extend = event.shiftKey
      const current = selectedIdsRef.current
      const isSelected = current.has(shape.id)
      const groupMembers = groupByElementId.get(shape.id)
      const groupFullySelected =
        !!groupMembers &&
        groupMembers.length > 0 &&
        groupMembers.every((memberId) => current.has(memberId)) &&
        current.size === groupMembers.length

      let selectionForDrag = current
      if (extend) {
        if (!isSelected) {
          selectionForDrag = new Set([...current, shape.id])
          emitSelection(selectionForDrag)
        }
      } else if (!additive) {
        if (groupMembers && groupMembers.length > 1) {
          if (!groupFullySelected && !isSelected) {
            selectionForDrag = new Set(groupMembers)
            emitSelection(selectionForDrag)
          } else if (groupFullySelected) {
            selectionForDrag = current
          } else if (isSelected) {
            selectionForDrag = current
          } else {
            selectionForDrag = new Set(groupMembers)
            emitSelection(selectionForDrag)
          }
        } else if (!isSelected) {
          selectionForDrag = new Set([shape.id])
          emitSelection(selectionForDrag)
        }
      }

      const elementIds =
        selectionForDrag.has(shape.id) && selectionForDrag.size > 0
          ? [...selectionForDrag]
          : [shape.id]

      if (schemaEditorStore.reportLockBlocked(new Set(elementIds))) {
        return
      }

      if (!schemaEditorStore.beginLayoutDrag()) {
        return
      }
      setFrozenViewBox(canvasViewBox)
      startGesture(
        {
          kind: 'element',
          elementIds,
          primaryElementId: shape.id,
          groupDrillIn: !additive && !extend && groupFullySelected,
          pointerId: event.pointerId,
          startClient: { x: event.clientX, y: event.clientY },
          captureTarget: event.currentTarget,
          viewBox: canvasViewBox,
          rect: readRect(svgRef.current),
          zoom: layout.viewport.zoom,
          moved: false,
        },
        event.currentTarget,
        event.pointerId,
      )
    },
    [
      canvasViewBox,
      emitSelection,
      groupByElementId,
      layout.viewport.zoom,
      panMode,
      startGesture,
      svgRef,
    ],
  )

  const handleBackgroundPointerDown = useCallback(
    (event: PointerEvent<SVGSVGElement>) => {
      if (gestureRef.current) {
        return
      }
      const isMiddle = event.button === 1
      const isPrimary = event.button === 0
      if (!isMiddle && !isPrimary) {
        return
      }
      const rect = readRect(svgRef.current)
      if (isMiddle || panMode) {
        startGesture(
          {
            kind: 'pan',
            pointerId: event.pointerId,
            startClient: { x: event.clientX, y: event.clientY },
            captureTarget: event.currentTarget,
            viewBox: canvasViewBox,
            rect,
            zoom: layout.viewport.zoom,
            moved: false,
            startPan: { x: layout.viewport.panX, y: layout.viewport.panY },
          },
          event.currentTarget,
          event.pointerId,
        )
        return
      }

      const additive = event.ctrlKey || event.metaKey || event.shiftKey
      const startModel = clientToViewBox(canvasViewBox, rect, {
        x: event.clientX,
        y: event.clientY,
      })
      // Convert from viewBox space to model space (inverse of viewport transform).
      const modelStart = {
        x: (startModel.x - layout.viewport.panX) / layout.viewport.zoom,
        y: (startModel.y - layout.viewport.panY) / layout.viewport.zoom,
      }
      if (!additive) {
        emitSelection(new Set())
      }
      startGesture(
        {
          kind: 'marquee',
          pointerId: event.pointerId,
          startClient: { x: event.clientX, y: event.clientY },
          captureTarget: event.currentTarget,
          viewBox: canvasViewBox,
          rect,
          zoom: layout.viewport.zoom,
          moved: false,
          startModel: modelStart,
          additive,
          initialSelection: new Set(selectedIdsRef.current),
        },
        event.currentTarget,
        event.pointerId,
      )
    },
    [
      canvasViewBox,
      emitSelection,
      layout.viewport.panX,
      layout.viewport.panY,
      layout.viewport.zoom,
      panMode,
      startGesture,
      svgRef,
    ],
  )

  const handlePointerMove = useCallback(
    (event: PointerEvent<SVGSVGElement>) => {
      const gesture = gestureRef.current
      if (!gesture || event.pointerId !== gesture.pointerId) {
        return
      }
      const clientDelta = {
        x: event.clientX - gesture.startClient.x,
        y: event.clientY - gesture.startClient.y,
      }
      if (!gesture.moved && Math.abs(clientDelta.x) + Math.abs(clientDelta.y) < DRAG_THRESHOLD_PX) {
        return
      }
      gesture.moved = true
      if (gesture.kind === 'element') {
        schemaEditorStore.previewLayoutDragMany(
          gesture.elementIds,
          snapPoint(
            clientDeltaToModel(gesture.viewBox, gesture.rect, clientDelta, gesture.zoom),
            snapToGrid,
          ),
        )
        return
      }
      if (gesture.kind === 'marquee') {
        const currentViewBoxPoint = clientToViewBox(gesture.viewBox, gesture.rect, {
          x: event.clientX,
          y: event.clientY,
        })
        const currentModel = {
          x:
            (currentViewBoxPoint.x - layoutRef.current.viewport.panX) /
            layoutRef.current.viewport.zoom,
          y:
            (currentViewBoxPoint.y - layoutRef.current.viewport.panY) /
            layoutRef.current.viewport.zoom,
        }
        const rect = normalizeRect(gesture.startModel, currentModel)
        setSelectionRect(rect)
        const hits = model.shapes
          .filter((shape) => shapeIntersectsRect(shape, rect))
          .map((s) => s.id)
        const next = new Set(gesture.additive ? gesture.initialSelection : [])
        for (const id of hits) {
          next.add(id)
        }
        emitSelection(next)
        return
      }
      const viewBoxDelta = clientDeltaToViewBox(gesture.viewBox, gesture.rect, clientDelta)
      schemaEditorStore.setViewport({
        zoom: gesture.zoom,
        panX: gesture.startPan.x + viewBoxDelta.x,
        panY: gesture.startPan.y + viewBoxDelta.y,
      })
    },
    [emitSelection, model.shapes, snapToGrid],
  )

  const endGesture = useCallback(
    (event: PointerEvent<SVGSVGElement>, cancelled: boolean) => {
      const gesture = gestureRef.current
      if (!gesture || event.pointerId !== gesture.pointerId) {
        return
      }
      if (gesture.kind === 'element') {
        if (cancelled || !gesture.moved) {
          schemaEditorStore.cancelLayoutDrag()
          const additive = event.ctrlKey || event.metaKey
          const extend = event.shiftKey
          const current = selectedIdsRef.current
          if (additive) {
            const next = new Set(current)
            if (next.has(gesture.primaryElementId)) {
              next.delete(gesture.primaryElementId)
            } else {
              next.add(gesture.primaryElementId)
            }
            emitSelection(next)
          } else if (extend) {
            if (!current.has(gesture.primaryElementId)) {
              emitSelection(new Set([...current, gesture.primaryElementId]))
            }
          } else if (gesture.groupDrillIn) {
            emitSelection(new Set([gesture.primaryElementId]))
          } else {
            const groupMembers = groupByElementIdRef.current.get(gesture.primaryElementId)
            emitSelection(
              groupMembers && groupMembers.length > 1
                ? new Set(groupMembers)
                : new Set([gesture.primaryElementId]),
            )
          }
        } else {
          schemaEditorStore.commitLayoutDrag()
        }
        setFrozenViewBox(null)
      } else if (gesture.kind === 'marquee') {
        if (cancelled) {
          emitSelection(gesture.initialSelection)
        }
        setSelectionRect(null)
      }
      releasePointer(gesture.captureTarget, gesture.pointerId)
      gestureRef.current = null
    },
    [emitSelection],
  )

  const handlePointerUp = useCallback(
    (event: PointerEvent<SVGSVGElement>) => endGesture(event, false),
    [endGesture],
  )

  const handlePointerCancel = useCallback(
    (event: PointerEvent<SVGSVGElement>) => endGesture(event, true),
    [endGesture],
  )

  const handleDiagramKeyDown = useCallback(
    (event: KeyboardEvent<SVGSVGElement>) => {
      if (isEditableTarget(event.target)) {
        return
      }
      const gesture = gestureRef.current
      if (event.key === 'Escape') {
        if (gesture?.kind === 'element') {
          event.preventDefault()
          schemaEditorStore.cancelLayoutDrag()
          releasePointer(gesture.captureTarget, gesture.pointerId)
          gestureRef.current = null
          setFrozenViewBox(null)
          return
        }
        if (gesture?.kind === 'marquee') {
          event.preventDefault()
          emitSelection(gesture.initialSelection)
          releasePointer(gesture.captureTarget, gesture.pointerId)
          gestureRef.current = null
          setSelectionRect(null)
          return
        }
        if (selectedIdsRef.current.size > 0) {
          event.preventDefault()
          emitSelection(new Set())
        }
        return
      }

      const handled = dispatchShortcut(event, 'diagram', {
        selectAll: () => {
          emitSelection(new Set(model.shapes.map((shape) => shape.id)))
        },
        deleteSelection: () => {
          const wholeGroups = schemaEditorStore.selectedWholeGroups(selectedIdsRef.current)
          if (wholeGroups.length === 0) {
            return false
          }
          onGroupDeleteRequestRef.current?.(wholeGroups.map((group) => group.groupId))
        },
        copy: () => {
          schemaEditorStore.copySelection(selectedIdsRef.current)
        },
        cut: () => {
          const removedIds = schemaEditorStore.cutSelection(selectedIdsRef.current)
          if (removedIds.length > 0) {
            emitSelection(new Set())
          }
        },
        paste: () => {
          const createdIds = schemaEditorStore.pasteSelection()
          if (createdIds.length > 0) {
            emitSelection(new Set(createdIds))
          }
        },
        duplicate: () => {
          const createdIds = schemaEditorStore.duplicateSelection(selectedIdsRef.current)
          if (createdIds.length > 0) {
            emitSelection(new Set(createdIds))
          }
        },
        group: () => {
          const groupId = schemaEditorStore.groupSelection(selectedIdsRef.current)
          if (groupId) {
            emitSelection(new Set(selectedIdsRef.current))
          }
        },
        ungroup: () => {
          const ungroupedIds = schemaEditorStore.ungroupSelection(selectedIdsRef.current)
          if (ungroupedIds.length > 0) {
            emitSelection(new Set(selectedIdsRef.current))
          }
        },
        zoomIn: () => keyboardControls.current.zoomIn(),
        zoomOut: () => keyboardControls.current.zoomOut(),
        resetZoom: () => keyboardControls.current.resetZoom(),
        fitToScreen: () => keyboardControls.current.fitToScreen(),
        panLeft: () => keyboardControls.current.pan({ x: -KEYBOARD_PAN, y: 0 }),
        panRight: () => keyboardControls.current.pan({ x: KEYBOARD_PAN, y: 0 }),
        panUp: () => keyboardControls.current.pan({ x: 0, y: -KEYBOARD_PAN }),
        panDown: () => keyboardControls.current.pan({ x: 0, y: KEYBOARD_PAN }),
      })
      if (handled) {
        event.stopPropagation()
      }
    },
    [emitSelection, model.shapes],
  )

  const handleShapeKeyDown = useCallback(
    (event: KeyboardEvent<SVGGElement>, shape: DiagramShape) => {
      if (isEditableTarget(event.target)) {
        return
      }
      const deltas: Record<string, LayoutPoint> = {
        ArrowUp: { x: 0, y: -KEYBOARD_NUDGE },
        ArrowDown: { x: 0, y: KEYBOARD_NUDGE },
        ArrowLeft: { x: -KEYBOARD_NUDGE, y: 0 },
        ArrowRight: { x: KEYBOARD_NUDGE, y: 0 },
      }
      const delta = deltas[event.key]
      if (
        panMode ||
        !delta ||
        event.ctrlKey ||
        event.metaKey ||
        (shape.kind !== 'entity' && shape.kind !== 'relationship' && shape.kind !== 'attribute')
      ) {
        return
      }
      event.preventDefault()
      let targetIds = selectedIdsRef.current
      if (!targetIds.has(shape.id)) {
        targetIds = new Set([shape.id])
        emitSelection(targetIds)
      }
      if (schemaEditorStore.reportLockBlocked(targetIds)) {
        return
      }
      if (!schemaEditorStore.beginLayoutDrag()) {
        return
      }
      if (schemaEditorStore.previewLayoutDragMany([...targetIds], snapPoint(delta, snapToGrid))) {
        schemaEditorStore.commitLayoutDrag()
      } else {
        schemaEditorStore.cancelLayoutDrag()
      }
    },
    [emitSelection, panMode, snapToGrid],
  )

  const applyViewport = useCallback((next: LayoutViewport) => {
    schemaEditorStore.setViewport(next)
  }, [])

  const zoomBy = useCallback(
    (factor: number) => {
      applyViewport(zoomViewportAt(layout.viewport, factor, viewBoxCenter(canvasViewBox)))
    },
    [applyViewport, canvasViewBox, layout.viewport],
  )

  const handleWheel = useCallback(
    (event: WheelEvent) => {
      event.preventDefault()
      const anchor = clientToViewBox(canvasViewBox, readRect(svgRef.current), {
        x: event.clientX,
        y: event.clientY,
      })
      applyViewport(
        zoomViewportAt(
          layout.viewport,
          event.deltaY < 0 ? WHEEL_ZOOM_STEP : 1 / WHEEL_ZOOM_STEP,
          anchor,
        ),
      )
    },
    [applyViewport, canvasViewBox, layout.viewport, svgRef],
  )

  const fitToScreen = useCallback(() => {
    recenterViewBox()
    applyViewport(fitViewport())
  }, [applyViewport, recenterViewBox])

  const resetZoom = useCallback(
    () => applyViewport(resetZoomViewport(layout.viewport)),
    [applyViewport, layout],
  )

  useEffect(() => {
    keyboardControls.current = {
      zoomIn: () => zoomBy(WHEEL_ZOOM_STEP),
      zoomOut: () => zoomBy(1 / WHEEL_ZOOM_STEP),
      resetZoom,
      fitToScreen,
      pan: (delta: LayoutPoint) => applyViewport(panViewport(layout.viewport, delta)),
    }
  }, [applyViewport, fitToScreen, layout.viewport, resetZoom, zoomBy])

  return {
    handleBackgroundPointerDown,
    handleDiagramKeyDown,
    handlePointerCancel,
    handlePointerMove,
    handlePointerUp,
    handleShapeKeyDown,
    handleShapePointerDown,
    handleWheel,
    viewBox: frozenViewBox ?? canvasViewBox,
    selectionRect,
    fitToScreen,
    recenterViewBox,
    resetZoom,
    zoomIn: () => zoomBy(WHEEL_ZOOM_STEP),
    zoomOut: () => zoomBy(1 / WHEEL_ZOOM_STEP),
  }
}
