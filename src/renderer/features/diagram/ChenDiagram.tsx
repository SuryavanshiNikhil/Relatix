import type { JSX, KeyboardEvent, PointerEvent, Ref } from 'react'
import { buildChenDiagramModel } from '../../domain/layout/chen'
import type { LayoutBounds, LayoutDocument, SchemaDocument } from '../../domain/schema/types'
import { ConnectorLayer, ShapeLayer, type ShapeInteractionHandlers } from './shapes/ChenShapes'

export function ChenDiagram({
  schema,
  layout,
  svgRef,
  onBackgroundPointerDown,
  onDiagramKeyDown,
  onPointerCancel,
  onPointerMove,
  onPointerUp,
  onShapeKeyDown,
  onShapePointerDown,
  selectedIds,
  selectionRect,
  viewBox: viewBoxOverride,
}: {
  schema: SchemaDocument
  layout: LayoutDocument
  selectedIds?: ReadonlySet<string>
  selectionRect?: LayoutBounds | null
  viewBox?: LayoutBounds | null
  svgRef?: Ref<SVGSVGElement>
  onBackgroundPointerDown?: (event: PointerEvent<SVGSVGElement>) => void
  onDiagramKeyDown?: (event: KeyboardEvent<SVGSVGElement>) => void
  onPointerCancel?: (event: PointerEvent<SVGSVGElement>) => void
  onPointerMove?: (event: PointerEvent<SVGSVGElement>) => void
  onPointerUp?: (event: PointerEvent<SVGSVGElement>) => void
  onShapeKeyDown?: ShapeInteractionHandlers['onShapeKeyDown']
  onShapePointerDown?: ShapeInteractionHandlers['onShapePointerDown']
}): JSX.Element {
  const model = buildChenDiagramModel(schema, layout)
  const { x, y, width, height } = viewBoxOverride ?? model.viewBox
  const lockedIds = new Set(layout.lockedElementIds ?? [])

  return (
    <svg
      aria-label="Chen ER diagram"
      className="chen-diagram"
      data-testid="chen-diagram"
      onKeyDown={onDiagramKeyDown}
      onPointerCancel={onPointerCancel}
      onPointerDown={onBackgroundPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      ref={svgRef}
      role="group"
      tabIndex={0}
      viewBox={`${x} ${y} ${width} ${height}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect fill="#fff" height={height} stroke="none" width={width} x={x} y={y} />
      <g
        transform={`translate(${model.viewport.panX} ${model.viewport.panY}) scale(${model.viewport.zoom})`}
      >
        {(layout.groups ?? []).map((group) => {
          const members = model.shapes.filter((shape) => group.memberIds.includes(shape.id))
          if (members.length < 2) {
            return null
          }
          const padding = 12
          const minX = Math.min(...members.map((shape) => shape.bounds.x)) - padding
          const minY = Math.min(...members.map((shape) => shape.bounds.y)) - padding
          const maxX = Math.max(...members.map((shape) => shape.bounds.x + shape.bounds.width))
          const maxY = Math.max(...members.map((shape) => shape.bounds.y + shape.bounds.height))
          return (
            <rect
              key={group.groupId}
              className="chen-group-bounds"
              data-testid={`diagram-group-${group.groupId}`}
              fill="none"
              height={maxY - minY + padding}
              rx={0}
              ry={0}
              width={maxX - minX + padding}
              x={minX}
              y={minY}
            />
          )
        })}
        <ConnectorLayer connectors={model.connectors} />
        <ShapeLayer
          cardinalityLabels={model.cardinalityLabels}
          lockedIds={lockedIds}
          onShapeKeyDown={onShapeKeyDown}
          onShapePointerDown={onShapePointerDown}
          selectedIds={selectedIds}
          shapes={model.shapes}
        />
        {selectionRect ? (
          <rect
            className="chen-selection-rect"
            data-testid="diagram-selection-rect"
            height={selectionRect.height}
            width={selectionRect.width}
            x={selectionRect.x}
            y={selectionRect.y}
          />
        ) : null}
      </g>
    </svg>
  )
}
