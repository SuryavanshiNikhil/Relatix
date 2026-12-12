import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ApiRequest, ApiResponse } from '../../src/preload/types'
import { DiagramPanel } from '../../src/renderer/features/diagram/DiagramPanel'
import { useSchemaEditorState } from '../../src/renderer/store/useSchemaEditor'
import { schemaEditorStore } from '../../src/renderer/store/schemaEditorStore'
import type {
  LayoutBounds,
  LayoutDocument,
  SchemaDocument,
} from '../../src/renderer/domain/schema/types'

function validReport(): ApiResponse<unknown> {
  return {
    ok: true,
    status: 200,
    data: {
      schemaVersion: 1,
      issues: [],
      errorCount: 0,
      warningCount: 0,
      isValid: true,
    },
  }
}

function mockBridge() {
  window.relatix = {
    api: {
      request: vi.fn().mockImplementation((request: ApiRequest) => {
        if (request.path === '/api/v1/validate') {
          return validReport()
        }
        throw new Error(`Unexpected request: ${request.path}`)
      }),
    },
  }
}

function EditorPanel() {
  const editor = useSchemaEditorState()
  return (
    <DiagramPanel
      schema={editor.schema}
      layout={editor.layout}
      layoutBusy={editor.layoutBusy}
      layoutDragging={editor.layoutDragging}
      canUndoLayout={editor.canUndoLayout}
      canRedoLayout={editor.canRedoLayout}
      onAutoLayout={() => void schemaEditorStore.autoLayout()}
      onResetLayout={() => void schemaEditorStore.resetLayout()}
      onUndoLayout={() => schemaEditorStore.undoLayout()}
      onRedoLayout={() => schemaEditorStore.redoLayout()}
    />
  )
}

function seedDiagram(): { schema: SchemaDocument; customerId: string; attributeId: string } {
  schemaEditorStore.newProject('Editor project')
  expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
  const customer = schemaEditorStore.getState().schema.entities?.[0]
  if (!customer) {
    throw new Error('Missing customer entity.')
  }
  expect(
    schemaEditorStore.addAttribute(
      { kind: 'entity', id: customer.id },
      { name: 'customer_id', keyStatus: 'primary' },
    ),
  ).toBe(true)
  expect(schemaEditorStore.addEntity({ name: 'Order' })).toBe(true)
  const order = schemaEditorStore.getState().schema.entities?.[1]
  if (!order) {
    throw new Error('Missing order entity.')
  }
  expect(
    schemaEditorStore.addRelationship({
      name: 'Places',
      endpoints: [
        { entityId: customer.id, cardinality: '1', participation: 'mandatory' },
        { entityId: order.id, cardinality: 'M', participation: 'optional' },
      ],
    }),
  ).toBe(true)
  const state = schemaEditorStore.getState()
  return {
    schema: state.schema,
    customerId: customer.id,
    attributeId: state.schema.entities?.[0]?.attributes?.[0]?.id ?? '',
  }
}

function boundsOf(layout: LayoutDocument, id: string): LayoutBounds {
  const item =
    layout.entities?.find((entry) => entry.elementId === id) ??
    layout.relationships?.find((entry) => entry.elementId === id) ??
    layout.attributes?.find((entry) => entry.elementId === id)
  if (!item?.bounds) {
    throw new Error(`Missing layout bounds for ${id}`)
  }
  return item.bounds
}

function mockSvgRect(svg: SVGSVGElement): void {
  Object.defineProperty(svg, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      bottom: 600,
      height: 600,
      left: 0,
      right: 800,
      top: 0,
      width: 800,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }),
  })
}

function svgNumbers(value: string | null): number[] {
  return (value ?? '')
    .split(/[\s,]+/)
    .map((entry) => Number(entry))
    .filter((entry) => Number.isFinite(entry))
}

function modelBoundsOfShape(shape: Element | null): LayoutBounds | null {
  const rect = shape?.querySelector('rect')
  if (rect) {
    return {
      x: Number(rect.getAttribute('x')),
      y: Number(rect.getAttribute('y')),
      width: Number(rect.getAttribute('width')),
      height: Number(rect.getAttribute('height')),
    }
  }
  const ellipse = shape?.querySelector('ellipse')
  if (ellipse) {
    const centerX = Number(ellipse.getAttribute('cx'))
    const centerY = Number(ellipse.getAttribute('cy'))
    const radiusX = Number(ellipse.getAttribute('rx'))
    const radiusY = Number(ellipse.getAttribute('ry'))
    return {
      x: centerX - radiusX,
      y: centerY - radiusY,
      width: radiusX * 2,
      height: radiusY * 2,
    }
  }
  return null
}

function screenBoundsOf(svg: SVGSVGElement, testId: string): LayoutBounds {
  const shape = svg.querySelector(`[data-testid="${testId}"]`)
  const modelBounds = modelBoundsOfShape(shape)
  if (!modelBounds) {
    throw new Error(`Missing shape bounds for ${testId}`)
  }
  const viewportGroup = svg.querySelector('g[transform]')
  const transform = /translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)\)/.exec(
    viewportGroup?.getAttribute('transform') ?? '',
  )
  const [viewBoxX = 0, viewBoxY = 0, viewBoxWidth = 800, viewBoxHeight = 600] = svgNumbers(
    svg.getAttribute('viewBox'),
  )
  const panX = Number(transform?.[1] ?? 0)
  const panY = Number(transform?.[2] ?? 0)
  const zoom = Number(transform?.[3] ?? 1)
  const viewBoxScale = Math.min(800 / viewBoxWidth, 600 / viewBoxHeight)
  const offsetX = (800 - viewBoxWidth * viewBoxScale) / 2
  const offsetY = (600 - viewBoxHeight * viewBoxScale) / 2
  return {
    x: offsetX + (panX + modelBounds.x * zoom - viewBoxX) * viewBoxScale,
    y: offsetY + (panY + modelBounds.y * zoom - viewBoxY) * viewBoxScale,
    width: modelBounds.width * zoom * viewBoxScale,
    height: modelBounds.height * zoom * viewBoxScale,
  }
}

function seedSingleEntityDiagram(): { entityId: string; attributeId: string } {
  schemaEditorStore.newProject('Single entity project')
  expect(schemaEditorStore.addEntity({ name: 'Student' })).toBe(true)
  const entity = schemaEditorStore.getState().schema.entities?.[0]
  if (!entity) {
    throw new Error('Missing student entity.')
  }
  expect(
    schemaEditorStore.addAttribute(
      { kind: 'entity', id: entity.id },
      { name: 'student_id', keyStatus: 'primary' },
    ),
  ).toBe(true)
  const state = schemaEditorStore.getState()
  return {
    entityId: entity.id,
    attributeId: state.schema.entities?.[0]?.attributes?.[0]?.id ?? '',
  }
}

describe('interactive diagram editor', () => {
  beforeEach(() => {
    mockBridge()
  })

  afterEach(() => {
    schemaEditorStore.newProject()
  })

  it('drags an entity with its attribute and records one undoable layout change', async () => {
    const { customerId, attributeId } = seedDiagram()
    const initialLayout = schemaEditorStore.getState().layout
    const initialSchema = schemaEditorStore.getState().schema
    const user = userEvent.setup()
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram') as unknown as SVGSVGElement
    mockSvgRect(svg)
    const entity = screen.getByTestId(`diagram-entity-${customerId}`)

    fireEvent.pointerDown(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 1 })
    fireEvent.pointerMove(svg, { clientX: 280, clientY: 240, pointerId: 1 })
    fireEvent.pointerUp(svg, { clientX: 280, clientY: 240, pointerId: 1 })

    const dragged = schemaEditorStore.getState().layout
    expect(boundsOf(dragged, customerId)).not.toEqual(boundsOf(initialLayout, customerId))
    expect(boundsOf(dragged, attributeId)).not.toEqual(boundsOf(initialLayout, attributeId))
    expect(schemaEditorStore.getState().schema).toBe(initialSchema)
    expect(JSON.stringify(dragged.connectors)).not.toEqual(JSON.stringify(initialLayout.connectors))
    expect(schemaEditorStore.getState().canUndoLayout).toBe(true)
    expect(schemaEditorStore.getState().layoutDragging).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Undo layout' }))
    expect(schemaEditorStore.getState().layout).toEqual(initialLayout)
    await user.click(screen.getByRole('button', { name: 'Redo layout' }))
    expect(schemaEditorStore.getState().layout).toEqual(dragged)
  })

  it.each([1, 2])(
    'keeps a single entity and its attribute under the pointer at zoom %s',
    (zoom) => {
      const { entityId, attributeId } = seedSingleEntityDiagram()
      schemaEditorStore.setViewport({ zoom, panX: 0, panY: 0 })
      render(<EditorPanel />)
      const svg = screen.getByTestId('chen-diagram') as unknown as SVGSVGElement
      mockSvgRect(svg)
      const entity = screen.getByTestId(`diagram-entity-${entityId}`)
      const entityBefore = screenBoundsOf(svg, `diagram-entity-${entityId}`)
      const attributeBefore = screenBoundsOf(svg, `diagram-attribute-${attributeId}`)

      fireEvent.pointerDown(entity, { button: 0, clientX: 300, clientY: 200, pointerId: 21 })
      fireEvent.pointerMove(svg, { clientX: 380, clientY: 240, pointerId: 21 })
      fireEvent.pointerUp(svg, { clientX: 380, clientY: 240, pointerId: 21 })

      const entityAfter = screenBoundsOf(svg, `diagram-entity-${entityId}`)
      const attributeAfter = screenBoundsOf(svg, `diagram-attribute-${attributeId}`)
      expect(entityAfter.x - entityBefore.x).toBeCloseTo(80, 1)
      expect(entityAfter.y - entityBefore.y).toBeCloseTo(40, 1)
      expect(attributeAfter.x - attributeBefore.x).toBeCloseTo(80, 1)
      expect(attributeAfter.y - attributeBefore.y).toBeCloseTo(40, 1)
      expect(entityAfter.width).toBeCloseTo(entityBefore.width, 2)
      expect(entityAfter.height).toBeCloseTo(entityBefore.height, 2)
    },
  )

  it('keeps a multi-entity diagram under the pointer after dragging an entity', () => {
    const { customerId } = seedDiagram()
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram') as unknown as SVGSVGElement
    mockSvgRect(svg)
    const entity = screen.getByTestId(`diagram-entity-${customerId}`)
    const before = screenBoundsOf(svg, `diagram-entity-${customerId}`)

    fireEvent.pointerDown(entity, { button: 0, clientX: 300, clientY: 200, pointerId: 22 })
    fireEvent.pointerMove(svg, { clientX: 380, clientY: 240, pointerId: 22 })
    fireEvent.pointerUp(svg, { clientX: 380, clientY: 240, pointerId: 22 })

    const after = screenBoundsOf(svg, `diagram-entity-${customerId}`)
    expect(after.x - before.x).toBeCloseTo(80, 1)
    expect(after.y - before.y).toBeCloseTo(40, 1)
    expect(after.width).toBeCloseTo(before.width, 2)
    expect(after.height).toBeCloseTo(before.height, 2)
  })

  it.each([
    ['left', -80, 0, 31],
    ['up', 0, -40, 32],
    ['right', 80, 0, 33],
    ['down', 0, 40, 34],
  ] as const)(
    'keeps a single entity visible when dragged %s',
    (_direction, deltaX, deltaY, pointerId) => {
      const { entityId } = seedSingleEntityDiagram()
      render(<EditorPanel />)
      const svg = screen.getByTestId('chen-diagram') as unknown as SVGSVGElement
      mockSvgRect(svg)
      const entity = screen.getByTestId(`diagram-entity-${entityId}`)
      const before = screenBoundsOf(svg, `diagram-entity-${entityId}`)

      fireEvent.pointerDown(entity, { button: 0, clientX: 400, clientY: 300, pointerId })
      fireEvent.pointerMove(svg, {
        clientX: 400 + deltaX,
        clientY: 300 + deltaY,
        pointerId,
      })
      fireEvent.pointerUp(svg, {
        clientX: 400 + deltaX,
        clientY: 300 + deltaY,
        pointerId,
      })

      const after = screenBoundsOf(svg, `diagram-entity-${entityId}`)
      expect(after.x - before.x).toBeCloseTo(deltaX, 1)
      expect(after.y - before.y).toBeCloseTo(deltaY, 1)
      expect(after.width).toBeCloseTo(before.width, 2)
      expect(after.height).toBeCloseTo(before.height, 2)
      expect(after.x).toBeGreaterThanOrEqual(0)
      expect(after.y).toBeGreaterThanOrEqual(0)
      expect(after.x + after.width).toBeLessThanOrEqual(800)
      expect(after.y + after.height).toBeLessThanOrEqual(600)
    },
  )

  it('keeps a single entity connector attached after dragging', () => {
    const { entityId, attributeId } = seedSingleEntityDiagram()
    const initialConnector = schemaEditorStore.getState().layout.connectors?.[0]
    const initialStart = initialConnector?.points[0]
    const initialEnd = initialConnector?.points[1]
    if (!initialConnector || !initialStart || !initialEnd) {
      throw new Error('Missing owner attribute connector.')
    }
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram') as unknown as SVGSVGElement
    mockSvgRect(svg)
    const entity = screen.getByTestId(`diagram-entity-${entityId}`)

    fireEvent.pointerDown(entity, { button: 0, clientX: 300, clientY: 200, pointerId: 24 })
    fireEvent.pointerMove(svg, { clientX: 380, clientY: 240, pointerId: 24 })
    fireEvent.pointerUp(svg, { clientX: 380, clientY: 240, pointerId: 24 })

    const connector = schemaEditorStore.getState().layout.connectors?.[0]
    const endpointIds = [connector?.source, connector?.target].flatMap((reference) =>
      reference && 'elementId' in reference ? [reference.elementId] : [],
    )
    const points = connector?.points ?? []
    const [start, end] = points
    expect(points).toHaveLength(2)
    if (!start || !end) {
      throw new Error('Missing dragged connector points.')
    }
    expect(endpointIds).toContain(entityId)
    expect(endpointIds).toContain(attributeId)
    expect(start.x - initialStart.x).toBeCloseTo(80, 1)
    expect(start.y - initialStart.y).toBeCloseTo(40, 1)
    expect(end.x - initialEnd.x).toBeCloseTo(80, 1)
    expect(end.y - initialEnd.y).toBeCloseTo(40, 1)
  })

  it('keeps a single entity drag stable after Fit to screen', async () => {
    const { entityId } = seedSingleEntityDiagram()
    const user = userEvent.setup()
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram') as unknown as SVGSVGElement
    mockSvgRect(svg)

    await user.click(screen.getByRole('button', { name: 'Fit to screen' }))
    const before = screenBoundsOf(svg, `diagram-entity-${entityId}`)
    const entity = screen.getByTestId(`diagram-entity-${entityId}`)

    fireEvent.pointerDown(entity, { button: 0, clientX: 300, clientY: 200, pointerId: 25 })
    fireEvent.pointerMove(svg, { clientX: 380, clientY: 240, pointerId: 25 })
    fireEvent.pointerUp(svg, { clientX: 380, clientY: 240, pointerId: 25 })

    const after = screenBoundsOf(svg, `diagram-entity-${entityId}`)
    expect(after.x - before.x).toBeCloseTo(80, 1)
    expect(after.y - before.y).toBeCloseTo(40, 1)
    expect(after.width).toBeCloseTo(before.width, 2)
    expect(after.height).toBeCloseTo(before.height, 2)
  })

  it('keeps a single entity drag stable after Auto Layout', async () => {
    const { entityId } = seedSingleEntityDiagram()
    const user = userEvent.setup()
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram') as unknown as SVGSVGElement
    mockSvgRect(svg)

    await user.click(screen.getByRole('button', { name: 'Auto Layout' }))
    await waitFor(() => expect(schemaEditorStore.getState().layoutBusy).toBe(false))
    const before = screenBoundsOf(svg, `diagram-entity-${entityId}`)
    const entity = screen.getByTestId(`diagram-entity-${entityId}`)

    fireEvent.pointerDown(entity, { button: 0, clientX: 300, clientY: 200, pointerId: 26 })
    fireEvent.pointerMove(svg, { clientX: 380, clientY: 240, pointerId: 26 })
    fireEvent.pointerUp(svg, { clientX: 380, clientY: 240, pointerId: 26 })

    const after = screenBoundsOf(svg, `diagram-entity-${entityId}`)
    expect(after.x - before.x).toBeCloseTo(80, 1)
    expect(after.y - before.y).toBeCloseTo(40, 1)
    expect(after.width).toBeCloseTo(before.width, 2)
    expect(after.height).toBeCloseTo(before.height, 2)
  })

  it('applies repeated pointer moves from the drag start instead of compounding deltas', () => {
    const { customerId } = seedDiagram()
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram') as unknown as SVGSVGElement
    mockSvgRect(svg)
    const entity = screen.getByTestId(`diagram-entity-${customerId}`)

    fireEvent.pointerDown(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 11 })
    fireEvent.pointerMove(svg, { clientX: 280, clientY: 240, pointerId: 11 })
    const firstPreview = boundsOf(schemaEditorStore.getState().layout, customerId)
    fireEvent.pointerMove(svg, { clientX: 280, clientY: 240, pointerId: 11 })
    const secondPreview = boundsOf(schemaEditorStore.getState().layout, customerId)
    fireEvent.pointerUp(svg, { clientX: 280, clientY: 240, pointerId: 11 })

    expect(secondPreview).toEqual(firstPreview)
    expect(boundsOf(schemaEditorStore.getState().layout, customerId)).toEqual(firstPreview)
  })

  it('drags a single attribute without moving its owner or changing the schema', () => {
    const { customerId, attributeId } = seedDiagram()
    const initialLayout = schemaEditorStore.getState().layout
    const initialSchema = schemaEditorStore.getState().schema
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram') as unknown as SVGSVGElement
    mockSvgRect(svg)
    const attribute = screen.getByTestId(`diagram-attribute-${attributeId}`)

    fireEvent.pointerDown(attribute, { button: 0, clientX: 220, clientY: 260, pointerId: 12 })
    fireEvent.pointerMove(svg, { clientX: 260, clientY: 290, pointerId: 12 })
    fireEvent.pointerUp(svg, { clientX: 260, clientY: 290, pointerId: 12 })

    expect(boundsOf(schemaEditorStore.getState().layout, attributeId)).not.toEqual(
      boundsOf(initialLayout, attributeId),
    )
    expect(boundsOf(schemaEditorStore.getState().layout, customerId)).toEqual(
      boundsOf(initialLayout, customerId),
    )
    expect(schemaEditorStore.getState().schema).toBe(initialSchema)
    expect(schemaEditorStore.getState().canUndoLayout).toBe(true)
  })

  it('cancels a drag on Escape and ignores invalid drags', () => {
    const { customerId } = seedDiagram()
    const initialLayout = schemaEditorStore.getState().layout
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram') as unknown as SVGSVGElement
    mockSvgRect(svg)
    const entity = screen.getByTestId(`diagram-entity-${customerId}`)

    fireEvent.pointerDown(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 2 })
    fireEvent.pointerMove(svg, { clientX: 260, clientY: 240, pointerId: 2 })
    fireEvent.keyDown(svg, { key: 'Escape' })

    expect(schemaEditorStore.getState().layout).toEqual(initialLayout)
    expect(schemaEditorStore.getState().layoutDragging).toBe(false)

    expect(schemaEditorStore.beginLayoutDrag()).toBe(true)
    expect(schemaEditorStore.previewLayoutDrag('missing-element', { x: 10, y: 10 })).toBe(false)
    expect(schemaEditorStore.commitLayoutDrag()).toBe(false)
    expect(schemaEditorStore.getState().layout).toEqual(initialLayout)

    // A cancelled or invalid drag must not add a history entry, so the next undo
    // reverts the last schema change instead of the unchanged layout.
    expect(schemaEditorStore.undoLayout()).toBe(true)
    expect(schemaEditorStore.getState().schema.relationships ?? []).toHaveLength(0)
  })

  it('supports cursor-centered zoom, pan, fit, and reset controls', async () => {
    seedDiagram()
    const user = userEvent.setup()
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram') as unknown as SVGSVGElement
    mockSvgRect(svg)

    const wheel = new WheelEvent('wheel', {
      clientX: 400,
      clientY: 300,
      deltaY: -120,
      bubbles: true,
      cancelable: true,
    })
    svg.dispatchEvent(wheel)
    expect(wheel.defaultPrevented).toBe(true)
    const zoomed = schemaEditorStore.getState().layout.viewport
    expect(zoomed.zoom).toBeGreaterThan(1)
    expect(zoomed.panX).not.toBe(0)

    fireEvent.pointerDown(svg, { button: 1, clientX: 100, clientY: 100, pointerId: 3 })
    fireEvent.pointerMove(svg, { clientX: 180, clientY: 150, pointerId: 3 })
    fireEvent.pointerUp(svg, { clientX: 180, clientY: 150, pointerId: 3 })
    const panned = schemaEditorStore.getState().layout.viewport
    expect(panned.panX).not.toBe(zoomed.panX)
    expect(panned.panY).not.toBe(zoomed.panY)

    await user.click(screen.getByRole('button', { name: 'Fit to screen' }))
    expect(schemaEditorStore.getState().layout.viewport).toEqual({ zoom: 1, panX: 0, panY: 0 })

    await user.click(screen.getByRole('button', { name: 'Zoom in' }))
    expect(schemaEditorStore.getState().layout.viewport.zoom).toBeGreaterThan(1)
    await user.click(screen.getByRole('button', { name: 'Reset zoom' }))
    expect(schemaEditorStore.getState().layout.viewport.zoom).toBe(1)
  })

  it('nudges a focused relationship with arrow keys', () => {
    const { schema } = seedDiagram()
    const relationship = schema.relationships?.[0]
    if (!relationship) {
      throw new Error('Missing relationship.')
    }
    const initial = boundsOf(schemaEditorStore.getState().layout, relationship.id)
    render(<EditorPanel />)
    const shape = screen.getByTestId(`diagram-relationship-${relationship.id}`)

    fireEvent.keyDown(shape, { key: 'ArrowRight' })

    expect(boundsOf(schemaEditorStore.getState().layout, relationship.id).x).toBeGreaterThan(
      initial.x,
    )
    expect(schemaEditorStore.getState().canUndoLayout).toBe(true)
  })

  it('supports Ctrl+click multi-select and Ctrl+click toggle', () => {
    const { customerId, schema } = seedDiagram()
    const relationship = schema.relationships?.[0]
    if (!relationship) {
      throw new Error('Missing relationship.')
    }
    render(<EditorPanel />)
    const entity = screen.getByTestId(`diagram-entity-${customerId}`)
    const relationshipShape = screen.getByTestId(`diagram-relationship-${relationship.id}`)

    fireEvent.pointerDown(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 41 })
    fireEvent.pointerUp(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 41 })
    expect(entity).toHaveClass('chen-selected')

    fireEvent.pointerDown(relationshipShape, {
      button: 0,
      clientX: 320,
      clientY: 220,
      ctrlKey: true,
      pointerId: 42,
    })
    fireEvent.pointerUp(relationshipShape, {
      button: 0,
      clientX: 320,
      clientY: 220,
      ctrlKey: true,
      pointerId: 42,
    })
    expect(entity).toHaveClass('chen-selected')
    expect(relationshipShape).toHaveClass('chen-selected')
    expect(screen.getAllByText('2 elements selected').length).toBeGreaterThan(0)

    fireEvent.pointerDown(entity, {
      button: 0,
      clientX: 200,
      clientY: 200,
      ctrlKey: true,
      pointerId: 43,
    })
    fireEvent.pointerUp(entity, {
      button: 0,
      clientX: 200,
      clientY: 200,
      ctrlKey: true,
      pointerId: 43,
    })
    expect(entity).not.toHaveClass('chen-selected')
    expect(relationshipShape).toHaveClass('chen-selected')
  })

  it('supports Shift+click additive selection', () => {
    const { customerId, attributeId } = seedDiagram()
    render(<EditorPanel />)
    const entity = screen.getByTestId(`diagram-entity-${customerId}`)
    const attribute = screen.getByTestId(`diagram-attribute-${attributeId}`)

    fireEvent.pointerDown(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 51 })
    fireEvent.pointerUp(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 51 })
    fireEvent.pointerDown(attribute, {
      button: 0,
      clientX: 220,
      clientY: 260,
      shiftKey: true,
      pointerId: 52,
    })
    fireEvent.pointerUp(attribute, {
      button: 0,
      clientX: 220,
      clientY: 260,
      shiftKey: true,
      pointerId: 52,
    })

    expect(entity).toHaveClass('chen-selected')
    expect(attribute).toHaveClass('chen-selected')
  })

  it('clears selection with Escape and supports Ctrl+A Select All', async () => {
    const { customerId } = seedDiagram()
    const user = userEvent.setup()
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram')
    const entity = screen.getByTestId(`diagram-entity-${customerId}`)

    fireEvent.pointerDown(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 61 })
    fireEvent.pointerUp(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 61 })
    expect(entity).toHaveClass('chen-selected')

    await user.click(svg)
    fireEvent.keyDown(svg, { key: 'Escape' })
    expect(entity).not.toHaveClass('chen-selected')
    expect(screen.getByText('Nothing selected')).toBeInTheDocument()

    fireEvent.keyDown(svg, { key: 'a', ctrlKey: true })
    expect(entity).toHaveClass('chen-selected')
    expect(screen.getAllByText(/\d+ elements selected|entity selected/).length).toBeGreaterThan(0)
  })

  it('shows a marquee rectangle during background drag selection', () => {
    seedDiagram()
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram') as unknown as SVGSVGElement
    mockSvgRect(svg)

    fireEvent.pointerDown(svg, { button: 0, clientX: 10, clientY: 10, pointerId: 71 })
    fireEvent.pointerMove(svg, { clientX: 500, clientY: 500, pointerId: 71 })
    expect(screen.getByTestId('diagram-selection-rect')).toBeInTheDocument()
    fireEvent.pointerUp(svg, { clientX: 500, clientY: 500, pointerId: 71 })
    expect(screen.queryByTestId('diagram-selection-rect')).not.toBeInTheDocument()
  })

  it('moves all selected elements together and undo restores positions', () => {
    const { customerId, schema } = seedDiagram()
    const relationship = schema.relationships?.[0]
    if (!relationship) {
      throw new Error('Missing relationship.')
    }
    render(<EditorPanel />)
    const entity = screen.getByTestId(`diagram-entity-${customerId}`)
    const relationshipShape = screen.getByTestId(`diagram-relationship-${relationship.id}`)
    const entityBefore = boundsOf(schemaEditorStore.getState().layout, customerId)
    const relationshipBefore = boundsOf(schemaEditorStore.getState().layout, relationship.id)

    fireEvent.pointerDown(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 81 })
    fireEvent.pointerUp(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 81 })
    fireEvent.pointerDown(relationshipShape, {
      button: 0,
      clientX: 320,
      clientY: 220,
      ctrlKey: true,
      pointerId: 82,
    })
    fireEvent.pointerUp(relationshipShape, {
      button: 0,
      clientX: 320,
      clientY: 220,
      ctrlKey: true,
      pointerId: 82,
    })

    fireEvent.pointerDown(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 83 })
    fireEvent.pointerMove(entity, { clientX: 260, clientY: 240, pointerId: 83 })
    fireEvent.pointerUp(entity, { clientX: 260, clientY: 240, pointerId: 83 })

    const entityAfter = boundsOf(schemaEditorStore.getState().layout, customerId)
    const relationshipAfter = boundsOf(schemaEditorStore.getState().layout, relationship.id)
    expect(entityAfter.x - entityBefore.x).toBeCloseTo(
      relationshipAfter.x - relationshipBefore.x,
      0,
    )
    expect(entityAfter.y - entityBefore.y).toBeCloseTo(
      relationshipAfter.y - relationshipBefore.y,
      0,
    )
    expect(entityAfter.x).toBeGreaterThan(entityBefore.x)

    schemaEditorStore.undoLayout()
    const entityUndo = boundsOf(schemaEditorStore.getState().layout, customerId)
    const relationshipUndo = boundsOf(schemaEditorStore.getState().layout, relationship.id)
    expect(entityUndo.x).toBe(entityBefore.x)
    expect(entityUndo.y).toBe(entityBefore.y)
    expect(relationshipUndo.x).toBe(relationshipBefore.x)
    expect(relationshipUndo.y).toBe(relationshipBefore.y)
  })

  it('duplicates selected elements with Ctrl+D and preserves internal connection', async () => {
    const { customerId, schema } = seedDiagram()
    const orderId = schema.entities?.find((entity) => entity.id !== customerId)?.id
    const relationship = schema.relationships?.[0]
    if (!relationship || !orderId) {
      throw new Error('Missing seeded elements.')
    }
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram')
    const entity = screen.getByTestId(`diagram-entity-${customerId}`)
    const otherEntity = screen.getByTestId(`diagram-entity-${orderId}`)
    const relationshipShape = screen.getByTestId(`diagram-relationship-${relationship.id}`)

    fireEvent.pointerDown(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 91 })
    fireEvent.pointerUp(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 91 })
    fireEvent.pointerDown(otherEntity, {
      button: 0,
      clientX: 420,
      clientY: 220,
      ctrlKey: true,
      pointerId: 92,
    })
    fireEvent.pointerUp(otherEntity, {
      button: 0,
      clientX: 420,
      clientY: 220,
      ctrlKey: true,
      pointerId: 92,
    })
    fireEvent.pointerDown(relationshipShape, {
      button: 0,
      clientX: 320,
      clientY: 220,
      ctrlKey: true,
      pointerId: 93,
    })
    fireEvent.pointerUp(relationshipShape, {
      button: 0,
      clientX: 320,
      clientY: 220,
      ctrlKey: true,
      pointerId: 93,
    })

    const beforeEntities = schemaEditorStore.getState().schema.entities?.length ?? 0
    const beforeRelationships = schemaEditorStore.getState().schema.relationships?.length ?? 0
    svg.focus()
    fireEvent.keyDown(svg, { key: 'd', ctrlKey: true })

    const after = schemaEditorStore.getState()
    expect(after.schema.entities?.length ?? 0).toBeGreaterThan(beforeEntities)
    expect(after.schema.relationships?.length ?? 0).toBeGreaterThan(beforeRelationships)
    expect(after.dirty).toBe(true)
  })

  it('does not duplicate on bare D or Ctrl+D while typing in an input', async () => {
    const { customerId } = seedDiagram()
    const user = userEvent.setup()
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram')
    const entity = screen.getByTestId(`diagram-entity-${customerId}`)

    fireEvent.pointerDown(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 101 })
    fireEvent.pointerUp(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 101 })

    const before = schemaEditorStore.getState().schema.entities?.length ?? 0
    await user.click(svg)
    fireEvent.keyDown(svg, { key: 'd' })
    expect(schemaEditorStore.getState().schema.entities?.length ?? 0).toBe(before)

    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    fireEvent.keyDown(input, { key: 'd', ctrlKey: true })
    expect(schemaEditorStore.getState().schema.entities?.length ?? 0).toBe(before)
    input.remove()
  })

  it('copies and pastes selected entities with Ctrl+C/V and selects pasted elements', () => {
    const { customerId } = seedDiagram()
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram')
    const entity = screen.getByTestId(`diagram-entity-${customerId}`)

    fireEvent.pointerDown(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 201 })
    fireEvent.pointerUp(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 201 })

    const before = schemaEditorStore.getState().schema.entities?.length ?? 0
    fireEvent.keyDown(svg, { key: 'c', ctrlKey: true })
    fireEvent.keyDown(svg, { key: 'v', ctrlKey: true })

    const after = schemaEditorStore.getState().schema.entities ?? []
    expect(after.length).toBe(before + 1)
    const pasted = after.find((item) => item.id !== customerId && item.name.startsWith('Customer'))
    expect(pasted).toBeDefined()
    if (pasted) {
      expect(screen.getByTestId(`diagram-entity-${pasted.id}`)).toHaveClass('chen-selected')
    }
  })

  it('cuts selected entities with Ctrl+X and clears selection', () => {
    const { customerId } = seedDiagram()
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram')
    const entity = screen.getByTestId(`diagram-entity-${customerId}`)

    fireEvent.pointerDown(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 211 })
    fireEvent.pointerUp(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 211 })

    fireEvent.keyDown(svg, { key: 'x', ctrlKey: true })
    expect(
      schemaEditorStore.getState().schema.entities?.some((item) => item.id === customerId),
    ).toBe(false)
    expect(screen.queryByTestId(`diagram-entity-${customerId}`)).not.toBeInTheDocument()
  })

  it('ignores clipboard shortcuts in editable targets, dialogs, and repeats', () => {
    const { customerId } = seedDiagram()
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram')
    const entity = screen.getByTestId(`diagram-entity-${customerId}`)

    fireEvent.pointerDown(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 221 })
    fireEvent.pointerUp(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 221 })

    const before = schemaEditorStore.getState().schema.entities?.length ?? 0
    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    fireEvent.keyDown(input, { key: 'c', ctrlKey: true })
    fireEvent.keyDown(input, { key: 'v', ctrlKey: true })
    input.remove()
    expect(schemaEditorStore.getState().schema.entities?.length ?? 0).toBe(before)

    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    document.body.appendChild(dialog)
    fireEvent.keyDown(svg, { key: 'c', ctrlKey: true })
    fireEvent.keyDown(svg, { key: 'v', ctrlKey: true })
    fireEvent.keyDown(svg, { key: 'c', ctrlKey: true, repeat: true })
    dialog.remove()
    expect(schemaEditorStore.getState().schema.entities?.length ?? 0).toBe(before)
  })

  it('blocks attribute-only copy with a clear error message', () => {
    const { attributeId } = seedDiagram()
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram')
    const attribute = screen.getByTestId(`diagram-attribute-${attributeId}`)

    fireEvent.pointerDown(attribute, { button: 0, clientX: 220, clientY: 260, pointerId: 231 })
    fireEvent.pointerUp(attribute, { button: 0, clientX: 220, clientY: 260, pointerId: 231 })

    fireEvent.keyDown(svg, { key: 'c', ctrlKey: true })
    expect(schemaEditorStore.getState().error?.message ?? '').toMatch(/owner entity/i)
  })

  it('groups and ungroups selected elements with Ctrl+G / Ctrl+Shift+G', () => {
    const { customerId, schema } = seedDiagram()
    const orderId = schema.entities?.find((entity) => entity.id !== customerId)?.id
    if (!orderId) throw new Error('Missing order entity.')
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram')
    const customer = screen.getByTestId(`diagram-entity-${customerId}`)
    const order = screen.getByTestId(`diagram-entity-${orderId}`)

    fireEvent.pointerDown(customer, { button: 0, clientX: 200, clientY: 200, pointerId: 301 })
    fireEvent.pointerUp(customer, { button: 0, clientX: 200, clientY: 200, pointerId: 301 })
    fireEvent.pointerDown(order, {
      button: 0,
      clientX: 420,
      clientY: 220,
      ctrlKey: true,
      pointerId: 302,
    })
    fireEvent.pointerUp(order, {
      button: 0,
      clientX: 420,
      clientY: 220,
      ctrlKey: true,
      pointerId: 302,
    })

    fireEvent.keyDown(svg, { key: 'g', ctrlKey: true })
    expect(schemaEditorStore.getState().layout.groups ?? []).toHaveLength(1)
    expect(customer).toHaveClass('chen-selected')
    expect(order).toHaveClass('chen-selected')

    fireEvent.keyDown(svg, { key: 'g', ctrlKey: true, shiftKey: true })
    expect(schemaEditorStore.getState().layout.groups ?? []).toHaveLength(0)
  })

  it('supports group-aware click selection and member drill-in', () => {
    const { customerId, schema } = seedDiagram()
    const orderId = schema.entities?.find((entity) => entity.id !== customerId)?.id
    if (!orderId) throw new Error('Missing order entity.')
    schemaEditorStore.groupSelection(new Set([customerId, orderId]))
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram') as unknown as SVGSVGElement
    mockSvgRect(svg)
    const customer = screen.getByTestId(`diagram-entity-${customerId}`)
    const order = screen.getByTestId(`diagram-entity-${orderId}`)

    fireEvent.pointerDown(customer, { button: 0, clientX: 200, clientY: 200, pointerId: 311 })
    fireEvent.pointerUp(customer, { button: 0, clientX: 200, clientY: 200, pointerId: 311 })
    expect(customer).toHaveClass('chen-selected')
    expect(order).toHaveClass('chen-selected')

    fireEvent.pointerDown(customer, { button: 0, clientX: 200, clientY: 200, pointerId: 312 })
    fireEvent.pointerUp(customer, { button: 0, clientX: 200, clientY: 200, pointerId: 312 })
    expect(customer).toHaveClass('chen-selected')
    expect(order).not.toHaveClass('chen-selected')
  })

  it('ignores group shortcuts in editable targets and dialogs', () => {
    const { customerId, schema } = seedDiagram()
    const orderId = schema.entities?.find((entity) => entity.id !== customerId)?.id
    if (!orderId) throw new Error('Missing order entity.')
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram')
    const customer = screen.getByTestId(`diagram-entity-${customerId}`)
    const order = screen.getByTestId(`diagram-entity-${orderId}`)

    fireEvent.pointerDown(customer, { button: 0, clientX: 200, clientY: 200, pointerId: 321 })
    fireEvent.pointerUp(customer, { button: 0, clientX: 200, clientY: 200, pointerId: 321 })
    fireEvent.pointerDown(order, {
      button: 0,
      clientX: 420,
      clientY: 220,
      ctrlKey: true,
      pointerId: 322,
    })
    fireEvent.pointerUp(order, {
      button: 0,
      clientX: 420,
      clientY: 220,
      ctrlKey: true,
      pointerId: 322,
    })

    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    fireEvent.keyDown(input, { key: 'g', ctrlKey: true })
    input.remove()
    expect(schemaEditorStore.getState().layout.groups ?? []).toHaveLength(0)

    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    document.body.appendChild(dialog)
    fireEvent.keyDown(svg, { key: 'g', ctrlKey: true })
    dialog.remove()
    expect(schemaEditorStore.getState().layout.groups ?? []).toHaveLength(0)
  })

  it('confirms before deleting an entire selected group', () => {
    const { customerId, schema } = seedDiagram()
    const orderId = schema.entities?.find((entity) => entity.id !== customerId)?.id
    if (!orderId) throw new Error('Missing order entity.')
    schemaEditorStore.groupSelection(new Set([customerId, orderId]))
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram') as unknown as SVGSVGElement
    mockSvgRect(svg)
    const customer = screen.getByTestId(`diagram-entity-${customerId}`)

    fireEvent.pointerDown(customer, { button: 0, clientX: 200, clientY: 200, pointerId: 331 })
    fireEvent.pointerUp(customer, { button: 0, clientX: 200, clientY: 200, pointerId: 331 })
    fireEvent.keyDown(svg, { key: 'Delete' })

    expect(screen.getByRole('dialog', { name: 'Delete group' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    expect(schemaEditorStore.getState().schema.entities).toHaveLength(2)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Delete group' })).not.toBeInTheDocument()
    expect(schemaEditorStore.getState().schema.entities).toHaveLength(2)

    fireEvent.keyDown(svg, { key: 'Delete' })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog', { name: 'Delete group' })).not.toBeInTheDocument()
    expect(schemaEditorStore.getState().schema.entities).toHaveLength(2)

    fireEvent.keyDown(svg, { key: 'Delete' })
    fireEvent.click(screen.getByRole('button', { name: 'Delete group' }))
    expect(schemaEditorStore.getState().schema.entities ?? []).toHaveLength(0)
    expect(schemaEditorStore.getState().layout.groups ?? []).toHaveLength(0)
  })

  it('shows a clear error when group delete is blocked by weak-entity integrity guard', () => {
    schemaEditorStore.newProject('Unsafe group delete UI')
    expect(schemaEditorStore.addEntity({ name: 'Owner' })).toBe(true)
    const owner = schemaEditorStore.getState().schema.entities?.[0]
    if (!owner) throw new Error('Missing owner entity.')

    expect(
      schemaEditorStore.createWeakEntity({
        name: 'Weak',
        ownerEntityId: owner.id,
        relationshipName: 'identifies',
        partialKeyName: 'weakId',
      }),
    ).toBe(true)

    const stateAfterCreate = schemaEditorStore.getState()
    const relationship = stateAfterCreate.schema.relationships?.[0]
    if (!relationship) throw new Error('Missing identifying relationship.')

    schemaEditorStore.groupSelection(new Set([relationship.id, owner.id]))
    const before = schemaEditorStore.getState()

    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram') as unknown as SVGSVGElement
    mockSvgRect(svg)
    const ownerShape = screen.getByTestId(`diagram-entity-${owner.id}`)

    fireEvent.pointerDown(ownerShape, { button: 0, clientX: 200, clientY: 200, pointerId: 341 })
    fireEvent.pointerUp(ownerShape, { button: 0, clientX: 200, clientY: 200, pointerId: 341 })
    fireEvent.keyDown(svg, { key: 'Delete' })

    const dialog = screen.getByRole('dialog', { name: 'Delete group' })
    expect(dialog).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete group' }))

    expect(screen.getByRole('dialog', { name: 'Delete group' })).toBeInTheDocument()
    expect(
      within(screen.getByRole('dialog', { name: 'Delete group' })).getByRole('alert'),
    ).toHaveTextContent(
      'Cannot delete this identifying relationship because it is required by a weak entity. Remove or resolve the weak entity dependency first.',
    )
    expect(schemaEditorStore.getState().schema).toEqual(before.schema)
    expect(schemaEditorStore.getState().layout.groups).toEqual(before.layout.groups)
  })
})
