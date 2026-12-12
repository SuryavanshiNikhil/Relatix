import type { LayoutBounds, LayoutDocument, SchemaDocument } from '../schema/types'
import {
  IDENTIFYING_RELATIONSHIP_GAP,
  MULTIVALUED_ATTRIBUTE_GAP,
  WEAK_ENTITY_GAP,
  buildChenDiagramModel,
  computeChenViewBox,
  type AttributeDiagramShape,
  type ChenDiagramModel,
  type DiagramCardinalityLabel,
  type DiagramConnector,
  type DiagramShape,
  type EntityDiagramShape,
  type RelationshipDiagramShape,
} from './chen'
import {
  center,
  diamondPoints,
  escapeXml,
  inset,
  midpoint,
  offsetPoints,
  pointsValue,
  textWidth,
} from './svgGeometry'

export interface ChenSvgOptions {
  includeAttributes?: boolean
  includeCardinality?: boolean
  includeDataTypes?: boolean
  includeKeys?: boolean
}

export interface ResolvedChenSvgOptions {
  includeAttributes: boolean
  includeCardinality: boolean
  includeDataTypes: boolean
  includeKeys: boolean
}

export const DEFAULT_CHEN_SVG_OPTIONS: ResolvedChenSvgOptions = {
  includeAttributes: true,
  includeCardinality: true,
  includeDataTypes: false,
  includeKeys: true,
}

export function resolveChenSvgOptions(options: ChenSvgOptions = {}): ResolvedChenSvgOptions {
  return {
    includeAttributes: options.includeAttributes ?? DEFAULT_CHEN_SVG_OPTIONS.includeAttributes,
    includeCardinality: options.includeCardinality ?? DEFAULT_CHEN_SVG_OPTIONS.includeCardinality,
    includeDataTypes: options.includeDataTypes ?? DEFAULT_CHEN_SVG_OPTIONS.includeDataTypes,
    includeKeys: options.includeKeys ?? DEFAULT_CHEN_SVG_OPTIONS.includeKeys,
  }
}

function textElement(
  point: { x: number; y: number },
  value: string,
  size = 14,
  bold = false,
): string {
  return `<text x="${point.x}" y="${point.y}" text-anchor="middle" dominant-baseline="middle" fill="#000" font-family="Arial, Helvetica, sans-serif" font-size="${size}"${bold ? ' font-weight="bold"' : ''}>${escapeXml(value)}</text>`
}

function connectorMarkup(connector: DiagramConnector): string {
  const mandatory = connector.participation === 'mandatory'
  const routes = mandatory
    ? [offsetPoints(connector.points, -2), offsetPoints(connector.points, 2)]
    : [connector.points]
  const lines = routes.map(
    (points) =>
      `<polyline points="${pointsValue(points)}" fill="none" stroke="#000" stroke-width="${mandatory ? 1.25 : 1.5}"/>`,
  )
  if (connector.roleLabel) {
    const point = midpoint(connector.points)
    lines.push(textElement({ x: point.x, y: point.y - 8 }, connector.roleLabel, 12, true))
  }
  return ['<g class="chen-connector">', ...lines, '</g>'].join('\n')
}

function entityMarkup(shape: EntityDiagramShape): string {
  const middle = center(shape.bounds)
  const weak = shape.entityKind === 'weak'
  const inner = inset(shape.bounds, WEAK_ENTITY_GAP)
  return [
    '<g class="chen-entity">',
    `<rect x="${shape.bounds.x}" y="${shape.bounds.y}" width="${shape.bounds.width}" height="${shape.bounds.height}" fill="#fff" stroke="#000" stroke-width="2"/>`,
    weak
      ? `<rect x="${inner.x}" y="${inner.y}" width="${inner.width}" height="${inner.height}" fill="none" stroke="#000" stroke-width="1.25"/>`
      : '',
    textElement(middle, shape.name),
    '</g>',
  ]
    .filter((line) => line.length > 0)
    .join('\n')
}

function attributeMarkup(shape: AttributeDiagramShape, options: ResolvedChenSvgOptions): string {
  const middle = center(shape.bounds)
  const radiusX = shape.bounds.width / 2
  const radiusY = shape.bounds.height / 2
  const derived = shape.attributeKind === 'derived'
  const multivalued = shape.attributeKind === 'multivalued'
  const dash = derived ? ' stroke-dasharray="6 4"' : ''
  const innerRadiusX = Math.max(1, radiusX - MULTIVALUED_ATTRIBUTE_GAP)
  const innerRadiusY = Math.max(1, radiusY - MULTIVALUED_ATTRIBUTE_GAP)
  const underlineWidth = textWidth(shape.name, shape.bounds)
  const underlineY = options.includeDataTypes ? middle.y + 15 : middle.y + 11
  const keyMarkup =
    options.includeKeys && shape.keyStatus !== 'none'
      ? `<line x1="${middle.x - underlineWidth / 2}" y1="${underlineY}" x2="${middle.x + underlineWidth / 2}" y2="${underlineY}" stroke="#000" stroke-width="1.5"${shape.keyStatus === 'partial' ? ' stroke-dasharray="6 4"' : ''}/>`
      : ''
  return [
    '<g class="chen-attribute">',
    `<ellipse cx="${middle.x}" cy="${middle.y}" rx="${radiusX}" ry="${radiusY}" fill="#fff" stroke="#000" stroke-width="${multivalued ? 1.25 : 1.75}"${dash}/>`,
    multivalued
      ? `<ellipse cx="${middle.x}" cy="${middle.y}" rx="${innerRadiusX}" ry="${innerRadiusY}" fill="none" stroke="#000" stroke-width="1.25"${dash}/>`
      : '',
    textElement(
      { x: middle.x, y: options.includeDataTypes ? middle.y - 9 : middle.y - 3 },
      shape.name,
    ),
    options.includeDataTypes
      ? textElement({ x: middle.x, y: middle.y + 7 }, shape.dataType, 10)
      : '',
    keyMarkup,
    '</g>',
  ]
    .filter((line) => line.length > 0)
    .join('\n')
}

function relationshipMarkup(shape: RelationshipDiagramShape): string {
  const middle = center(shape.bounds)
  const inner = inset(shape.bounds, IDENTIFYING_RELATIONSHIP_GAP)
  return [
    '<g class="chen-relationship">',
    `<polygon points="${diamondPoints(shape.bounds)}" fill="#fff" stroke="#000" stroke-width="2"/>`,
    shape.identifying
      ? `<polygon points="${diamondPoints(inner)}" fill="none" stroke="#000" stroke-width="1.25"/>`
      : '',
    textElement({ x: middle.x, y: middle.y }, shape.name),
    '</g>',
  ]
    .filter((line) => line.length > 0)
    .join('\n')
}

function cardinalityMarkup(label: DiagramCardinalityLabel): string {
  const middle = center(label.bounds)
  return textElement(middle, label.text, 12, true)
}

function shapeMarkup(shape: DiagramShape, options: ResolvedChenSvgOptions): string {
  if (shape.kind === 'entity') {
    return entityMarkup(shape)
  }
  if (shape.kind === 'attribute') {
    return attributeMarkup(shape, options)
  }
  return relationshipMarkup(shape)
}

function isAttributeConnector(
  connector: DiagramConnector,
  attributeIds: ReadonlySet<string>,
): boolean {
  return [connector.source, connector.target].some(
    (reference) => reference.refKind === 'element' && attributeIds.has(reference.elementId),
  )
}

function visibleModel(model: ChenDiagramModel, options: ResolvedChenSvgOptions): ChenDiagramModel {
  const shapes = options.includeAttributes
    ? [...model.shapes]
    : model.shapes.filter((shape) => shape.kind !== 'attribute')
  const attributeIds = new Set(
    shapes.filter((shape) => shape.kind === 'attribute').map((shape) => shape.id),
  )
  const connectors = options.includeAttributes
    ? [...model.connectors]
    : model.connectors.filter((connector) => !isAttributeConnector(connector, attributeIds))
  const cardinalityLabels = options.includeCardinality ? [...model.cardinalityLabels] : []
  return {
    shapes,
    connectors,
    cardinalityLabels,
    viewBox: computeChenViewBox(shapes, connectors, cardinalityLabels),
    viewport: model.viewport,
  }
}

function groupMarkup(
  model: ChenDiagramModel,
  layout: LayoutDocument,
): {
  markup: string[]
  bounds: LayoutBounds[]
} {
  const shapeById = new Map(model.shapes.map((shape) => [shape.id, shape]))
  const markup: string[] = []
  const bounds: LayoutBounds[] = []
  for (const group of layout.groups ?? []) {
    const members = (group.memberIds ?? [])
      .map((memberId) => shapeById.get(memberId))
      .filter((shape): shape is DiagramShape => Boolean(shape))
    if (members.length < 2) {
      continue
    }
    const padding = 12
    const minX = Math.min(...members.map((shape) => shape.bounds.x)) - padding
    const minY = Math.min(...members.map((shape) => shape.bounds.y)) - padding
    const maxX = Math.max(...members.map((shape) => shape.bounds.x + shape.bounds.width)) + padding
    const maxY = Math.max(...members.map((shape) => shape.bounds.y + shape.bounds.height)) + padding
    const groupBounds = { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
    bounds.push(groupBounds)
    markup.push(
      `<rect class="chen-group" x="${groupBounds.x}" y="${groupBounds.y}" width="${groupBounds.width}" height="${groupBounds.height}" fill="none" stroke="#000" stroke-width="1.25" stroke-dasharray="8 5"/>`,
    )
  }
  return { markup, bounds }
}

export function serializeChenSvg(
  schema: SchemaDocument,
  layout: LayoutDocument,
  options: ChenSvgOptions = {},
): string {
  const resolved = resolveChenSvgOptions(options)
  const baseModel = visibleModel(buildChenDiagramModel(schema, layout), resolved)
  const groups = groupMarkup(baseModel, layout)
  const viewBox = computeChenViewBox(
    baseModel.shapes,
    baseModel.connectors,
    baseModel.cardinalityLabels,
    groups.bounds,
  )
  const model = { ...baseModel, viewBox }
  const { x, y, width, height } = viewBox
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${width} ${height}" width="${width}" height="${height}">`,
    '<title>Relatix Chen diagram</title>',
    `<desc>Canonical schema version ${escapeXml(String(schema.schemaVersion))}; Chen layout version ${escapeXml(String(layout.layoutVersion))}.</desc>`,
    '<style><![CDATA[svg { background: #fff; } text { font-family: Arial, Helvetica, sans-serif; }]]></style>',
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#fff"/>`,
    ...(groups.markup.length > 0 ? ['<g class="chen-groups">', ...groups.markup, '</g>'] : []),
    '<g class="chen-connectors">',
    ...model.connectors.map(connectorMarkup),
    '</g>',
    '<g class="chen-shapes">',
    ...model.shapes.map((shape) => shapeMarkup(shape, resolved)),
    ...model.cardinalityLabels.map(cardinalityMarkup),
    '</g>',
    '</svg>',
    '',
  ].join('\n')
}
