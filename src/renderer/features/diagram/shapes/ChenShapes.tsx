import type { JSX, KeyboardEvent, PointerEvent } from 'react'
import type {
  AttributeDiagramShape,
  DiagramCardinalityLabel,
  DiagramConnector,
  DiagramShape,
  EntityDiagramShape,
  RelationshipDiagramShape,
} from '../../../domain/layout/chen'
import {
  IDENTIFYING_RELATIONSHIP_GAP,
  MULTIVALUED_ATTRIBUTE_GAP,
  WEAK_ENTITY_GAP,
} from '../../../domain/layout/chen'
import {
  center,
  diamondPoints,
  inset,
  midpoint,
  offsetPoints,
  pointsValue,
  textWidth,
} from '../../../domain/layout/svgGeometry'

export interface ShapeInteractionHandlers {
  onShapePointerDown?: (event: PointerEvent<SVGGElement>, shape: DiagramShape) => void
  onShapeKeyDown?: (event: KeyboardEvent<SVGGElement>, shape: DiagramShape) => void
  selectedIds?: ReadonlySet<string>
  lockedIds?: ReadonlySet<string>
}

function LockIndicator({ x, y }: { x: number; y: number }): JSX.Element {
  return (
    <g
      className="chen-lock-indicator"
      data-testid="diagram-lock-indicator"
      pointerEvents="none"
      transform={`translate(${x} ${y})`}
    >
      <title>Locked element</title>
      <path
        d="M3 5V3.5a2 2 0 1 1 4 0V5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.4"
      />
      <path
        d="M2 5h6a1 1 0 0 1 1 1v2.5a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"
        fill="currentColor"
      />
    </g>
  )
}

export function ConnectorLayer({ connectors }: { connectors: DiagramConnector[] }): JSX.Element {
  return (
    <g className="chen-connectors">
      {connectors.map((connector) => {
        const mandatory = connector.participation === 'mandatory'
        const labelPoint = midpoint(connector.points)
        return (
          <g
            className="chen-connector"
            data-testid={`diagram-connector-${connector.id}`}
            key={connector.id}
          >
            {mandatory ? (
              <>
                <polyline
                  fill="none"
                  points={pointsValue(offsetPoints(connector.points, -2))}
                  stroke="#000"
                  strokeWidth="1.25"
                />
                <polyline
                  fill="none"
                  points={pointsValue(offsetPoints(connector.points, 2))}
                  stroke="#000"
                  strokeWidth="1.25"
                />
              </>
            ) : (
              <polyline
                fill="none"
                points={pointsValue(connector.points)}
                stroke="#000"
                strokeWidth="1.5"
              />
            )}
            {connector.roleLabel ? (
              <text
                className="chen-role-label"
                data-testid={`role-label-${connector.id}`}
                textAnchor="middle"
                x={labelPoint.x}
                y={labelPoint.y - 8}
              >
                {connector.roleLabel}
              </text>
            ) : null}
          </g>
        )
      })}
    </g>
  )
}

function EntityShape({
  shape,
  onPointerDown,
  onKeyDown,
  selected,
  locked,
}: {
  shape: EntityDiagramShape
  onPointerDown?: ShapeInteractionHandlers['onShapePointerDown']
  onKeyDown?: ShapeInteractionHandlers['onShapeKeyDown']
  selected: boolean
  locked: boolean
}): JSX.Element {
  const weak = shape.entityKind === 'weak'
  const middle = center(shape.bounds)
  return (
    <g
      aria-label={`Move entity ${shape.name}`}
      aria-pressed={selected}
      className={`chen-entity chen-draggable${selected ? ' chen-selected' : ''}`}
      data-testid={`diagram-entity-${shape.id}`}
      onKeyDown={(event) => onKeyDown?.(event, shape)}
      onPointerDown={(event) => onPointerDown?.(event, shape)}
      role="button"
      tabIndex={0}
    >
      <rect
        data-testid={`entity-shape-${shape.id}`}
        fill="#fff"
        height={shape.bounds.height}
        stroke="#000"
        strokeWidth="2"
        width={shape.bounds.width}
        x={shape.bounds.x}
        y={shape.bounds.y}
      />
      {weak ? (
        <rect
          data-testid={`entity-inner-${shape.id}`}
          fill="none"
          height={inset(shape.bounds, WEAK_ENTITY_GAP).height}
          stroke="#000"
          strokeWidth="1.25"
          width={inset(shape.bounds, WEAK_ENTITY_GAP).width}
          x={inset(shape.bounds, WEAK_ENTITY_GAP).x}
          y={inset(shape.bounds, WEAK_ENTITY_GAP).y}
        />
      ) : null}
      <text
        className="chen-text"
        dominantBaseline="middle"
        textAnchor="middle"
        x={middle.x}
        y={middle.y}
      >
        {shape.name}
      </text>
      {locked ? (
        <LockIndicator x={shape.bounds.x + shape.bounds.width - 13} y={shape.bounds.y + 3} />
      ) : null}
    </g>
  )
}

function AttributeShape({
  shape,
  onPointerDown,
  onKeyDown,
  selected,
  locked,
}: {
  shape: AttributeDiagramShape
  onPointerDown?: ShapeInteractionHandlers['onShapePointerDown']
  onKeyDown?: ShapeInteractionHandlers['onShapeKeyDown']
  selected: boolean
  locked: boolean
}): JSX.Element {
  const middle = center(shape.bounds)
  const radiusX = shape.bounds.width / 2
  const radiusY = shape.bounds.height / 2
  const derived = shape.attributeKind === 'derived'
  const multivalued = shape.attributeKind === 'multivalued'
  const underlineWidth = textWidth(shape.name, shape.bounds)
  return (
    <g
      aria-label={`Move attribute ${shape.name}`}
      aria-pressed={selected}
      className={`chen-attribute chen-draggable${selected ? ' chen-selected' : ''}`}
      data-testid={`diagram-attribute-${shape.id}`}
      onKeyDown={(event) => onKeyDown?.(event, shape)}
      onPointerDown={(event) => onPointerDown?.(event, shape)}
      role="button"
      tabIndex={0}
    >
      <ellipse
        data-testid={`attribute-shape-${shape.id}`}
        cx={middle.x}
        cy={middle.y}
        fill="#fff"
        rx={radiusX}
        ry={radiusY}
        stroke="#000"
        strokeDasharray={derived ? '6 4' : undefined}
        strokeWidth={multivalued ? 1.25 : 1.75}
      />
      {multivalued ? (
        <ellipse
          data-testid={`attribute-inner-${shape.id}`}
          cx={middle.x}
          cy={middle.y}
          fill="none"
          rx={Math.max(1, radiusX - MULTIVALUED_ATTRIBUTE_GAP)}
          ry={Math.max(1, radiusY - MULTIVALUED_ATTRIBUTE_GAP)}
          stroke="#000"
          strokeDasharray={derived ? '6 4' : undefined}
          strokeWidth="1.25"
        />
      ) : null}
      <text
        className="chen-text"
        dominantBaseline="middle"
        textAnchor="middle"
        x={middle.x}
        y={middle.y - 3}
      >
        {shape.name}
      </text>
      {shape.keyStatus !== 'none' ? (
        <line
          data-testid={`key-underline-${shape.id}`}
          stroke="#000"
          strokeDasharray={shape.keyStatus === 'partial' ? '6 4' : undefined}
          strokeWidth="1.5"
          x1={middle.x - underlineWidth / 2}
          x2={middle.x + underlineWidth / 2}
          y1={middle.y + 11}
          y2={middle.y + 11}
        />
      ) : null}
      {locked ? (
        <LockIndicator x={shape.bounds.x + shape.bounds.width - 13} y={shape.bounds.y + 3} />
      ) : null}
    </g>
  )
}

function RelationshipShape({
  shape,
  onPointerDown,
  onKeyDown,
  selected,
  locked,
}: {
  shape: RelationshipDiagramShape
  onPointerDown?: ShapeInteractionHandlers['onShapePointerDown']
  onKeyDown?: ShapeInteractionHandlers['onShapeKeyDown']
  selected: boolean
  locked: boolean
}): JSX.Element {
  const middle = center(shape.bounds)
  return (
    <g
      aria-label={`Move relationship ${shape.name}`}
      aria-pressed={selected}
      className={`chen-relationship chen-draggable${selected ? ' chen-selected' : ''}`}
      data-testid={`diagram-relationship-${shape.id}`}
      onKeyDown={(event) => onKeyDown?.(event, shape)}
      onPointerDown={(event) => onPointerDown?.(event, shape)}
      role="button"
      tabIndex={0}
    >
      <polygon
        data-testid={`relationship-shape-${shape.id}`}
        fill="#fff"
        points={diamondPoints(shape.bounds)}
        stroke="#000"
        strokeWidth="2"
      />
      {shape.identifying ? (
        <polygon
          data-testid={`relationship-inner-${shape.id}`}
          fill="none"
          points={diamondPoints(inset(shape.bounds, IDENTIFYING_RELATIONSHIP_GAP))}
          stroke="#000"
          strokeWidth="1.25"
        />
      ) : null}
      <text
        className="chen-text"
        dominantBaseline="middle"
        textAnchor="middle"
        x={middle.x}
        y={middle.y}
      >
        {shape.name}
      </text>
      {locked ? (
        <LockIndicator x={shape.bounds.x + shape.bounds.width - 13} y={shape.bounds.y + 3} />
      ) : null}
    </g>
  )
}

function CardinalityLabel({ label }: { label: DiagramCardinalityLabel }): JSX.Element {
  const middle = center(label.bounds)
  return (
    <text
      className="chen-cardinality"
      data-testid={`cardinality-label-${label.relationshipId}-${label.endpointIndex}`}
      dominantBaseline="middle"
      textAnchor="middle"
      x={middle.x}
      y={middle.y}
    >
      {label.text}
    </text>
  )
}

export function ShapeLayer({
  shapes,
  cardinalityLabels,
  onShapePointerDown,
  onShapeKeyDown,
  selectedIds,
  lockedIds,
}: {
  shapes: DiagramShape[]
  cardinalityLabels: DiagramCardinalityLabel[]
  onShapePointerDown?: ShapeInteractionHandlers['onShapePointerDown']
  onShapeKeyDown?: ShapeInteractionHandlers['onShapeKeyDown']
  selectedIds?: ReadonlySet<string>
  lockedIds?: ReadonlySet<string>
}): JSX.Element {
  return (
    <g className="chen-shapes">
      {shapes.map((shape) => {
        const locked = lockedIds?.has(shape.id) === true
        if (shape.kind === 'entity') {
          return (
            <EntityShape
              key={`entity-${shape.id}`}
              shape={shape}
              onPointerDown={onShapePointerDown}
              onKeyDown={onShapeKeyDown}
              selected={selectedIds?.has(shape.id) === true}
              locked={locked}
            />
          )
        }
        if (shape.kind === 'attribute') {
          return (
            <AttributeShape
              key={`attribute-${shape.id}`}
              shape={shape}
              onPointerDown={onShapePointerDown}
              onKeyDown={onShapeKeyDown}
              selected={selectedIds?.has(shape.id) === true}
              locked={locked}
            />
          )
        }
        return (
          <RelationshipShape
            key={`relationship-${shape.id}`}
            shape={shape}
            onPointerDown={onShapePointerDown}
            onKeyDown={onShapeKeyDown}
            selected={selectedIds?.has(shape.id) === true}
            locked={locked}
          />
        )
      })}
      {cardinalityLabels.map((label) => (
        <CardinalityLabel
          key={`cardinality-${label.relationshipId}-${label.endpointIndex}`}
          label={label}
        />
      ))}
    </g>
  )
}
