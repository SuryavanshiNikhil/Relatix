import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { buildChenDiagramModel, syncChenLayout } from '../../src/renderer/domain/layout/chen'
import { createLayout } from '../../src/renderer/domain/schema/operations'
import type { SchemaDocument } from '../../src/renderer/domain/schema/types'
import { ChenDiagram } from '../../src/renderer/features/diagram/ChenDiagram'

const DOC = '11111111-1111-4111-8111-111111111111'
const CUSTOMER = '22222222-2222-4222-8222-222222222222'
const ORDER = '33333333-3333-4333-8333-333333333333'
const PLACES = '44444444-4444-4444-8444-444444444444'
const CUSTOMER_ID = '55555555-5555-4555-8555-555555555555'
const TAGS = '66666666-6666-4666-8666-666666666666'
const DERIVED = '77777777-7777-4777-8777-777777777777'
const ORDER_ID = '88888888-8888-4888-8888-888888888888'
const PLACED_AT = '99999999-9999-4999-8999-999999999999'
const GLOBALS_CSS = readFileSync(
  resolve(process.cwd(), 'src/renderer/app/styles/globals.css'),
  'utf8',
)

function liveBackground(container: HTMLElement): Element {
  const background = container.querySelector('.chen-diagram > rect')
  if (!background) {
    throw new Error('Missing live SVG background rectangle.')
  }
  return background
}

function diagramSchema(): SchemaDocument {
  return {
    schemaVersion: 1,
    documentId: DOC,
    name: 'Diagram',
    description: '',
    entities: [
      {
        id: CUSTOMER,
        name: 'Customer',
        kind: 'strong',
        attributes: [
          {
            id: CUSTOMER_ID,
            name: 'customer_id',
            kind: 'simple',
            dataType: 'TEXT',
            keyStatus: 'primary',
            parentId: null,
            derivationDescription: null,
          },
          {
            id: TAGS,
            name: 'tags',
            kind: 'multivalued',
            dataType: 'TEXT',
            keyStatus: 'none',
            parentId: null,
            derivationDescription: null,
          },
          {
            id: DERIVED,
            name: 'age',
            kind: 'derived',
            dataType: 'INTEGER',
            keyStatus: 'none',
            parentId: null,
            derivationDescription: 'computed from birth date',
          },
        ],
      },
      {
        id: ORDER,
        name: 'Order',
        kind: 'weak',
        attributes: [
          {
            id: ORDER_ID,
            name: 'order_no',
            kind: 'simple',
            dataType: 'TEXT',
            keyStatus: 'partial',
            parentId: null,
            derivationDescription: null,
          },
        ],
      },
    ],
    relationships: [
      {
        id: PLACES,
        name: 'Places',
        identifying: true,
        endpoints: [
          {
            entityId: CUSTOMER,
            cardinality: 'M',
            participation: 'optional',
            roleLabel: null,
          },
          {
            entityId: ORDER,
            cardinality: 'M',
            participation: 'mandatory',
            roleLabel: 'placed by',
          },
        ],
        attributes: [
          {
            id: PLACED_AT,
            name: 'placed_at',
            kind: 'simple',
            dataType: 'TEXT',
            keyStatus: 'none',
            parentId: null,
            derivationDescription: null,
          },
        ],
      },
    ],
  }
}

describe('ChenDiagram', () => {
  it('renders real editable SVG primitives instead of a raster surface', () => {
    const schema = diagramSchema()
    const layout = syncChenLayout(schema, createLayout(schema))
    const { container } = render(<ChenDiagram layout={layout} schema={schema} />)

    expect(screen.getByTestId('chen-diagram').tagName.toLowerCase()).toBe('svg')
    const entityRect = screen.getByTestId(`entity-shape-${CUSTOMER}`)
    expect(entityRect.tagName.toLowerCase()).toBe('rect')
    expect(entityRect).not.toHaveAttribute('rx')
    expect(entityRect).not.toHaveAttribute('ry')
    expect(screen.getByTestId(`attribute-shape-${TAGS}`).tagName.toLowerCase()).toBe('ellipse')
    expect(screen.getByTestId(`relationship-shape-${PLACES}`).tagName.toLowerCase()).toBe('polygon')
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelectorAll('foreignObject')).toHaveLength(0)
  })

  it('renders Chen notation for weak entities, identifying relationships, keys, and attribute kinds', () => {
    const schema = diagramSchema()
    const layout = syncChenLayout(schema, createLayout(schema))
    render(<ChenDiagram layout={layout} schema={schema} />)

    expect(screen.getByTestId(`diagram-entity-${ORDER}`).querySelectorAll('rect')).toHaveLength(2)
    expect(
      screen.getByTestId(`diagram-relationship-${PLACES}`).querySelectorAll('polygon'),
    ).toHaveLength(2)
    expect(
      screen.getByTestId(`diagram-attribute-${TAGS}`).querySelectorAll('ellipse'),
    ).toHaveLength(2)
    expect(screen.getByTestId(`attribute-shape-${DERIVED}`)).toHaveAttribute(
      'stroke-dasharray',
      '6 4',
    )
    expect(screen.getByTestId(`key-underline-${CUSTOMER_ID}`)).not.toHaveAttribute(
      'stroke-dasharray',
    )
    expect(screen.getByTestId(`key-underline-${ORDER_ID}`)).toHaveAttribute(
      'stroke-dasharray',
      '6 4',
    )
    expect(screen.getByTestId(`diagram-attribute-${PLACED_AT}`)).toBeInTheDocument()
  })

  it('renders endpoint labels and participation connectors without diamond summary text', () => {
    const schema = diagramSchema()
    const layout = syncChenLayout(schema, createLayout(schema))
    const model = buildChenDiagramModel(schema, layout)
    const { container } = render(<ChenDiagram layout={layout} schema={schema} />)

    expect(model.shapes).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: PLACES, cardinalitySummary: 'M:M' })]),
    )
    expect(screen.queryByTestId(`cardinality-summary-${PLACES}`)).toBeNull()
    expect(container.querySelector('.chen-cardinality-summary')).toBeNull()
    expect(screen.getByText('Places')).toBeInTheDocument()
    expect(screen.getByTestId(`cardinality-label-${PLACES}-0`)).toHaveTextContent('M')
    expect(screen.getByTestId(`cardinality-label-${PLACES}-1`)).toHaveTextContent('M')
    expect(container.textContent).not.toContain('M:N')

    const optional = model.connectors.find((connector) => connector.participation === 'optional')
    const mandatory = model.connectors.find((connector) => connector.participation === 'mandatory')
    expect(optional).toBeDefined()
    expect(mandatory).toBeDefined()
    if (!optional || !mandatory) {
      throw new Error('Missing endpoint connectors.')
    }
    expect(
      screen.getByTestId(`diagram-connector-${optional.id}`).querySelectorAll('polyline'),
    ).toHaveLength(1)
    expect(
      screen.getByTestId(`diagram-connector-${mandatory.id}`).querySelectorAll('polyline'),
    ).toHaveLength(2)
    expect(screen.getByTestId(`role-label-${mandatory.id}`)).toHaveTextContent('placed by')
  })

  it('escapes schema text instead of injecting SVG markup', () => {
    const original = diagramSchema()
    const schema: SchemaDocument = {
      ...original,
      entities: original.entities?.map((entity) =>
        entity.id === CUSTOMER ? { ...entity, name: '<script>alert(1)</script>' } : entity,
      ),
    }
    const layout = syncChenLayout(schema, createLayout(schema))
    const { container } = render(<ChenDiagram layout={layout} schema={schema} />)

    expect(screen.getByText('<script>alert(1)</script>')).toBeInTheDocument()
    expect(container.querySelector('script')).toBeNull()
  })

  describe('theme background', () => {
    afterEach(() => {
      document.querySelectorAll('style[data-relatix-theme-test]').forEach((node) => node.remove())
      delete document.documentElement.dataset.theme
    })

    function installStyles(): void {
      const style = document.createElement('style')
      style.dataset.relatixThemeTest = 'true'
      style.textContent = GLOBALS_CSS
      document.head.append(style)
    }

    it('shows the dark canvas through the live SVG without changing the light SVG', () => {
      expect(GLOBALS_CSS).toMatch(
        /:root\[data-theme='dark'\]\s+\.app-shell--diagram \.chen-diagram > rect\s*\{[^}]*fill:\s*transparent/s,
      )
      const schema = diagramSchema()
      const layout = syncChenLayout(schema, createLayout(schema))
      installStyles()

      document.documentElement.dataset.theme = 'dark'
      const dark = render(
        <div className="app-shell--diagram">
          <ChenDiagram layout={layout} schema={schema} />
        </div>,
      )
      const darkBackground = liveBackground(dark.container)
      expect(darkBackground).toHaveAttribute('fill', '#fff')
      expect(window.getComputedStyle(darkBackground).fill).toBe('transparent')
      dark.unmount()

      document.documentElement.dataset.theme = 'light'
      const light = render(
        <div className="app-shell--diagram">
          <ChenDiagram layout={layout} schema={schema} />
        </div>,
      )
      const lightBackground = liveBackground(light.container)
      expect(lightBackground).toHaveAttribute('fill', '#fff')
      expect(window.getComputedStyle(lightBackground).fill).not.toBe('transparent')
    })
  })

  describe('lock indicators', () => {
    it('renders lock indicators for locked entity, relationship, and attribute', () => {
      const schema = diagramSchema()
      const layout = syncChenLayout(schema, {
        ...createLayout(schema),
        lockedElementIds: [CUSTOMER, PLACES, TAGS],
      })
      render(<ChenDiagram layout={layout} schema={schema} />)

      expect(
        screen
          .getByTestId(`diagram-entity-${CUSTOMER}`)
          .querySelector('[data-testid="diagram-lock-indicator"]'),
      ).toBeInTheDocument()
      expect(
        screen
          .getByTestId(`diagram-relationship-${PLACES}`)
          .querySelector('[data-testid="diagram-lock-indicator"]'),
      ).toBeInTheDocument()
      expect(
        screen
          .getByTestId(`diagram-attribute-${TAGS}`)
          .querySelector('[data-testid="diagram-lock-indicator"]'),
      ).toBeInTheDocument()
    })

    it('does not render lock indicators for unlocked elements', () => {
      const schema = diagramSchema()
      const layout = syncChenLayout(schema, createLayout(schema))
      render(<ChenDiagram layout={layout} schema={schema} />)

      expect(screen.queryAllByTestId('diagram-lock-indicator')).toHaveLength(0)
    })

    it('updates lock indicators immediately after lock/unlock changes', () => {
      const schema = diagramSchema()
      const unlockedLayout = syncChenLayout(schema, createLayout(schema))
      const lockedLayout = syncChenLayout(schema, {
        ...unlockedLayout,
        lockedElementIds: [CUSTOMER],
      })

      const { rerender } = render(<ChenDiagram layout={unlockedLayout} schema={schema} />)
      expect(screen.queryAllByTestId('diagram-lock-indicator')).toHaveLength(0)

      rerender(<ChenDiagram layout={lockedLayout} schema={schema} />)
      expect(
        screen
          .getByTestId(`diagram-entity-${CUSTOMER}`)
          .querySelector('[data-testid="diagram-lock-indicator"]'),
      ).toBeInTheDocument()

      rerender(<ChenDiagram layout={unlockedLayout} schema={schema} />)
      expect(screen.queryAllByTestId('diagram-lock-indicator')).toHaveLength(0)
    })

    it('shows indicators only on locked elements in mixed selection', () => {
      const schema = diagramSchema()
      const layout = syncChenLayout(schema, {
        ...createLayout(schema),
        lockedElementIds: [CUSTOMER],
      })
      render(
        <ChenDiagram layout={layout} schema={schema} selectedIds={new Set([CUSTOMER, ORDER])} />,
      )

      expect(
        screen
          .getByTestId(`diagram-entity-${CUSTOMER}`)
          .querySelector('[data-testid="diagram-lock-indicator"]'),
      ).toBeInTheDocument()
      expect(
        screen
          .getByTestId(`diagram-entity-${ORDER}`)
          .querySelector('[data-testid="diagram-lock-indicator"]'),
      ).toBeNull()
    })

    it('renders lock indicators as non-interactive with accessible title', () => {
      const schema = diagramSchema()
      const layout = syncChenLayout(schema, {
        ...createLayout(schema),
        lockedElementIds: [CUSTOMER],
      })
      render(<ChenDiagram layout={layout} schema={schema} />)

      const indicator = screen
        .getByTestId(`diagram-entity-${CUSTOMER}`)
        .querySelector('[data-testid="diagram-lock-indicator"]')
      expect(indicator).toHaveAttribute('pointer-events', 'none')
      expect(indicator?.querySelector('title')).toHaveTextContent('Locked element')
    })
  })
})
