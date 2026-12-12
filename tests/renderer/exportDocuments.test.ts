import { describe, expect, it } from 'vitest'
import { sanitizeExportBaseName } from '../../src/renderer/domain/export/names'
import { buildPdfPrintHtml } from '../../src/renderer/domain/export/pdfPrintSurface'
import { serializeProjectExport } from '../../src/renderer/domain/export/projectExport'
import { syncChenLayout } from '../../src/renderer/domain/layout/chen'
import {
  DEFAULT_CHEN_SVG_OPTIONS,
  serializeChenSvg,
} from '../../src/renderer/domain/layout/serializeChenSvg'
import { createLayout } from '../../src/renderer/domain/schema/operations'
import type { Cardinality } from '../../src/renderer/domain/schema/types'
import { createExportFixture } from './exportFixtures'

describe('current-state export documents', () => {
  const cases: Array<[Cardinality, Cardinality, string]> = [
    ['1', '1', '1:1'],
    ['1', 'M', '1:M'],
    ['M', 'M', 'M:M'],
  ]

  it.each(cases)('serializes standalone editable SVG for %s:%s', (first, second, summary) => {
    const { schema, layout } = createExportFixture({ cardinalities: [first, second] })

    const svg = serializeChenSvg(schema, layout)

    expect(svg).toContain('<?xml version="1.0" encoding="UTF-8"?>')
    expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"')
    expect(svg).toContain('viewBox=')
    expect(svg).toContain('<rect')
    expect(svg).toContain('<polygon')
    expect(svg).not.toContain(`>${summary}</text>`)
    expect(svg).toContain(`>${first}</text>`)
    expect(svg).toContain(`>${second}</text>`)
    expect(svg).toContain('<title>Relatix Chen diagram</title>')
    expect(svg).toContain('<style><![CDATA[')
    expect(svg).not.toContain('<foreignObject')
    expect(svg).not.toContain('<image')
    expect(svg).not.toMatch(/<rect[^>]*\srx=/)
    expect(svg).not.toContain('selection')
    expect(svg).not.toContain('focus-indicator')
  })

  it('serializes an empty diagram without losing the white vector surface', () => {
    const { schema, layout } = createExportFixture()
    const empty = {
      ...schema,
      entities: [],
      relationships: [],
    }

    const svg = serializeChenSvg(empty, layout)

    expect(svg).toContain('viewBox=')
    expect(svg).toContain('<rect')
    expect(svg).not.toContain('<polygon')
  })

  it('creates a vector PDF print surface and rejects unsafe markup', () => {
    const { schema, layout } = createExportFixture()
    const svg = serializeChenSvg(schema, layout)

    const html = buildPdfPrintHtml(svg, 'Letter', 'portrait')

    expect(html).toContain('@page { size: Letter portrait; margin: 0; }')
    expect(html).toContain('<svg')
    expect(html).not.toContain('<?xml')
    expect(() =>
      buildPdfPrintHtml('<svg><script>alert(1)</script></svg>', 'A4', 'landscape'),
    ).toThrow('unsupported markup')
    expect(() => buildPdfPrintHtml('not svg', 'A4', 'landscape')).toThrow('empty or invalid')
  })

  it('exports complete schema and layout data with a project envelope', () => {
    const fixture = createExportFixture()
    const customLayout = {
      ...fixture.layout,
      entities: fixture.layout.entities?.map((entity) => ({
        ...entity,
        bounds: { x: 912, y: 345, width: 180, height: 84 },
      })),
    }

    const parsed: unknown = JSON.parse(
      serializeProjectExport(fixture.project, fixture.schema, customLayout),
    )

    expect(parsed).toMatchObject({
      exportKind: 'relatix-project',
      exportVersion: 1,
      project: { id: fixture.project?.id, name: 'University export', revision: 3 },
      schema: { schemaVersion: 1, documentId: fixture.schema.documentId },
      layout: { layoutVersion: 1, schemaDocumentId: fixture.schema.documentId },
    })
    expect(parsed).toMatchObject({
      layout: {
        entities: expect.arrayContaining([
          expect.objectContaining({ bounds: { x: 912, y: 345, width: 180, height: 84 } }),
        ]),
      },
    })
  })

  it('sanitizes Windows-unsafe export base names', () => {
    expect(sanitizeExportBaseName('  Course:DB/Design?  ')).toBe('Course_DB_Design')
    expect(sanitizeExportBaseName('...')).toBe('relatix-export')
  })

  describe('Chen SVG serialization options', () => {
    const fixtureWithAttribute = () => {
      const fixture = createExportFixture()
      const schema = {
        ...fixture.schema,
        entities: fixture.schema.entities?.map((entity, index) =>
          index === 0
            ? {
                ...entity,
                attributes: [
                  {
                    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
                    name: 'customer_id',
                    kind: 'simple' as const,
                    keyStatus: 'primary' as const,
                    dataType: 'INTEGER' as const,
                    parentId: null,
                  },
                ],
              }
            : entity,
        ),
      }
      return { schema, layout: syncChenLayout(schema, createLayout(schema)) }
    }

    it('preserves the original output when no options are supplied', () => {
      const { schema, layout } = fixtureWithAttribute()

      expect(serializeChenSvg(schema, layout)).toBe(
        serializeChenSvg(schema, layout, DEFAULT_CHEN_SVG_OPTIONS),
      )
      expect(serializeChenSvg(schema, layout)).toBe(serializeChenSvg(schema, layout))
    })

    it('omits attributes and their connectors when attributes are excluded', () => {
      const { schema, layout } = fixtureWithAttribute()
      const full = serializeChenSvg(schema, layout)
      const withoutAttributes = serializeChenSvg(schema, layout, {
        includeAttributes: false,
      })

      expect(full).toContain('customer_id')
      expect(full).toContain('<g class="chen-attribute">')
      expect(withoutAttributes).not.toContain('customer_id')
      expect(withoutAttributes).not.toContain('<g class="chen-attribute">')
      expect(withoutAttributes).not.toContain('customer_id</text>')
      expect(withoutAttributes).not.toBe(full)
    })

    it('omits only cardinality labels when cardinality is excluded', () => {
      const { schema, layout } = fixtureWithAttribute()
      const svg = serializeChenSvg(schema, layout, { includeCardinality: false })

      expect(svg).toContain('>Customer</text>')
      expect(svg).toContain('>Places</text>')
      expect(svg).not.toContain('>1</text>')
      expect(svg).not.toContain('>M</text>')
    })

    it('shows data types and key underlines only when requested', () => {
      const { schema, layout } = fixtureWithAttribute()
      const defaultSvg = serializeChenSvg(schema, layout)
      const withTypes = serializeChenSvg(schema, layout, { includeDataTypes: true })
      const withoutKeys = serializeChenSvg(schema, layout, { includeKeys: false })

      expect(defaultSvg).not.toContain('>INTEGER</text>')
      expect(defaultSvg).toContain('<line ')
      expect(withTypes).toContain('>INTEGER</text>')
      expect(withTypes).toContain('>customer_id</text>')
      expect(withoutKeys).toContain('>customer_id</text>')
      expect(withoutKeys).not.toContain('<line ')
    })

    it('keeps editor-only lock indicators out of exported SVG', () => {
      const { schema, layout } = fixtureWithAttribute()
      const lockedLayout = {
        ...layout,
        lockedElementIds: [
          ...(layout.entities ?? []).map((entry) => entry.elementId),
          ...(layout.relationships ?? []).map((entry) => entry.elementId),
          ...(layout.attributes ?? []).map((entry) => entry.elementId),
        ],
      }

      const svg = serializeChenSvg(schema, lockedLayout)

      expect(svg).not.toContain('diagram-lock-indicator')
      expect(svg).not.toContain('chen-lock-indicator')
      expect(svg).not.toContain('Locked element')
    })
  })

  describe('viewport-independent black-and-white vector exports', () => {
    function parseViewBox(svg: string): { x: number; y: number; width: number; height: number } {
      const match = /viewBox="([^"]+)"/.exec(svg)
      expect(match, 'exported SVG must include a viewBox').not.toBeNull()
      const [x, y, width, height] = match![1]!.split(/\s+/).map(Number)
      return { x: x!, y: y!, width: width!, height: height! }
    }

    it('serializes identical SVG regardless of editor zoom', () => {
      const { schema, layout } = createExportFixture()
      const zoomed = { ...layout, viewport: { zoom: 2.5, panX: 0, panY: 0 } }

      const baseline = serializeChenSvg(schema, layout)
      const zoomedSvg = serializeChenSvg(schema, zoomed)

      expect(zoomedSvg).toBe(baseline)
      expect(zoomedSvg).not.toContain('transform="translate')
      expect(zoomedSvg).not.toMatch(/scale\(/)
    })

    it('serializes identical SVG regardless of editor pan', () => {
      const { schema, layout } = createExportFixture()
      const panned = { ...layout, viewport: { zoom: 1, panX: -640, panY: 320 } }

      const baseline = serializeChenSvg(schema, layout)
      const pannedSvg = serializeChenSvg(schema, panned)

      expect(pannedSvg).toBe(baseline)
      expect(pannedSvg).not.toContain('transform="translate')
    })

    it('covers the full bounds of a large diagram without clipping', () => {
      const { schema, layout } = createExportFixture()
      const spreadLayout = {
        ...layout,
        entities: (layout.entities ?? []).map((entry, index) => ({
          ...entry,
          bounds:
            index === 0
              ? { x: 0, y: 0, width: 180, height: 84 }
              : { x: 8000, y: 6000, width: 180, height: 84 },
        })),
        relationships: (layout.relationships ?? []).map((entry) => ({
          ...entry,
          bounds: { x: 4000, y: 3000, width: 150, height: 96 },
        })),
        attributes: (layout.attributes ?? []).map((entry) => ({
          ...entry,
          bounds: { x: 8020, y: 6120, width: 140, height: 56 },
        })),
      }

      const svg = serializeChenSvg(schema, spreadLayout)
      const box = parseViewBox(svg)

      expect(box.width).toBeGreaterThan(8000)
      expect(box.height).toBeGreaterThan(6000)
      expect(box.x).toBeLessThanOrEqual(0)
      expect(box.y).toBeLessThanOrEqual(0)
      expect(box.x + box.width).toBeGreaterThanOrEqual(8180)
      expect(box.y + box.height).toBeGreaterThanOrEqual(6084)
    })

    it('draws group boundaries in black rather than gray', () => {
      const { schema, layout } = createExportFixture()
      const grouped = {
        ...layout,
        groups: [
          {
            groupId: '55555555-5555-4555-8555-555555555555',
            memberIds: (layout.entities ?? []).map((entry) => entry.elementId),
          },
        ],
      }

      const svg = serializeChenSvg(schema, grouped)

      expect(svg).toContain('class="chen-group"')
      expect(svg).toMatch(/class="chen-group"[^>]*stroke="#000"/)
      expect(svg).not.toContain('#666')
      const strokeColors = [...svg.matchAll(/stroke="#([0-9a-fA-F]{3,6})"/g)].map((match) =>
        match[1]!.toLowerCase(),
      )
      expect(strokeColors.length).toBeGreaterThan(0)
      expect(strokeColors.every((color) => color === '000' || color === 'fff')).toBe(true)
    })
  })
})
