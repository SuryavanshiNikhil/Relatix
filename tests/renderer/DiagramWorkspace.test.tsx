import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ApiRequest, ApiResponse } from '../../src/preload/types'
import { DiagramPanel } from '../../src/renderer/features/diagram/DiagramPanel'
import { useSchemaEditorState } from '../../src/renderer/store/useSchemaEditor'
import { preferencesStore } from '../../src/renderer/store/preferencesStore'
import { schemaEditorStore } from '../../src/renderer/store/schemaEditorStore'
import type {
  LayoutBounds,
  LayoutDocument,
  SchemaDocument,
} from '../../src/renderer/domain/schema/types'

function mockBridge(): void {
  window.relatix = {
    api: {
      request: vi.fn().mockImplementation((request: ApiRequest) => {
        if (request.path === '/api/v1/validate') {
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
          } satisfies ApiResponse<unknown>
        }
        throw new Error(`Unexpected request: ${request.path}`)
      }),
    },
  }
}

function EditorPanel(): ReactElement {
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

function seed(): { schema: SchemaDocument; entityId: string } {
  schemaEditorStore.newProject('Workspace project')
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
  return { schema: schemaEditorStore.getState().schema, entityId: entity.id }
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

function boundsOf(layout: LayoutDocument, id: string): LayoutBounds {
  const item =
    layout.entities?.find((entry) => entry.elementId === id) ??
    layout.attributes?.find((entry) => entry.elementId === id)
  if (!item?.bounds) {
    throw new Error(`Missing bounds for ${id}.`)
  }
  return item.bounds
}

describe('diagram workspace', () => {
  beforeEach(() => {
    preferencesStore.reset()
    mockBridge()
  })

  afterEach(() => {
    schemaEditorStore.newProject()
    preferencesStore.reset()
  })

  it('renders the top bar, tools, canvas, properties, and status surfaces', () => {
    seed()
    render(<EditorPanel />)

    expect(screen.getByRole('region', { name: 'Chen ER diagram workspace' })).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Diagram tools' })).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Properties panel' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Auto Layout' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fit to screen' })).toBeInTheDocument()
    expect(screen.getByTestId('chen-diagram')).toBeInTheDocument()
    expect(screen.getByLabelText('Diagram status')).toHaveTextContent('1 entities')
    expect(screen.getByRole('button', { name: 'Snap to grid' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('selects an entity and exposes its canonical properties', async () => {
    const user = userEvent.setup()
    const { entityId } = seed()
    render(<EditorPanel />)
    const entity = screen.getByTestId(`diagram-entity-${entityId}`)

    fireEvent.pointerDown(entity, { button: 0, clientX: 200, clientY: 200, pointerId: 1 })

    expect(entity).toHaveAttribute('aria-pressed', 'true')
    const nameInput = screen.getByLabelText('Inspector entity name')
    expect(nameInput).toHaveValue('Student')
    await user.clear(nameInput)
    await user.type(nameInput, 'Renamed')
    await user.tab()
    expect(schemaEditorStore.getState().schema.entities?.[0]?.name).toBe('Renamed')
  })

  it('toggles the canvas grid and snapping affordances', async () => {
    const user = userEvent.setup()
    seed()
    render(<EditorPanel />)
    const canvas = document.querySelector('.diagram-workspace__canvas')
    expect(canvas).toHaveClass('diagram-workspace__canvas--grid')

    await user.click(screen.getByRole('button', { name: 'Show grid' }))
    expect(canvas).not.toHaveClass('diagram-workspace__canvas--grid')

    await user.click(screen.getByRole('button', { name: 'Snap to grid' }))
    expect(screen.getByRole('button', { name: 'Snap to grid' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('adds an entity from the workspace tool form', async () => {
    const user = userEvent.setup()
    schemaEditorStore.newProject('Tool form project')
    render(<EditorPanel />)

    await user.click(screen.getByRole('button', { name: 'Entity tool' }))
    await user.type(screen.getByLabelText('Workspace entity name'), 'Course')
    await user.click(screen.getByRole('button', { name: 'Add entity' }))

    expect(schemaEditorStore.getState().schema.entities?.map((entity) => entity.name)).toContain(
      'Course',
    )
    expect(screen.getByLabelText('Inspector entity name')).toHaveValue('Course')
  })

  it('snaps a drag to 20px model increments when snapping is enabled', async () => {
    const user = userEvent.setup()
    const { entityId } = seed()
    schemaEditorStore.setViewport({ zoom: 1, panX: 0, panY: 0 })
    render(<EditorPanel />)
    const svg = screen.getByTestId('chen-diagram') as unknown as SVGSVGElement
    mockSvgRect(svg)
    const before = boundsOf(schemaEditorStore.getState().layout, entityId)

    await user.click(screen.getByRole('button', { name: 'Snap to grid' }))
    fireEvent.pointerDown(screen.getByTestId(`diagram-entity-${entityId}`), {
      button: 0,
      clientX: 300,
      clientY: 200,
      pointerId: 7,
    })
    fireEvent.pointerMove(svg, { clientX: 370, clientY: 230, pointerId: 7 })
    fireEvent.pointerUp(svg, { clientX: 370, clientY: 230, pointerId: 7 })

    const after = boundsOf(schemaEditorStore.getState().layout, entityId)
    expect(after.x - before.x).toBe(80)
    expect(after.y - before.y).toBe(40)
  })
})
