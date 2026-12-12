import type { LayoutBounds, LayoutPoint, LayoutViewport } from '../schema/types'

export const MIN_ZOOM = 0.1
export const MAX_ZOOM = 4

export interface ClientRectLike {
  left: number
  top: number
  width: number
  height: number
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function clampZoom(zoom: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom))
}

export function clampViewport(viewport: LayoutViewport): LayoutViewport {
  return {
    zoom: clampZoom(finite(viewport.zoom) ? viewport.zoom : 1),
    panX: finite(viewport.panX) ? viewport.panX : 0,
    panY: finite(viewport.panY) ? viewport.panY : 0,
  }
}

export const MIN_CANVAS_VIEWBOX_WIDTH = 800
export const MIN_CANVAS_VIEWBOX_HEIGHT = 600

export function fitViewport(): LayoutViewport {
  return { zoom: 1, panX: 0, panY: 0 }
}

export function expandViewBoxToMinimum(
  viewBox: LayoutBounds,
  minimumWidth = MIN_CANVAS_VIEWBOX_WIDTH,
  minimumHeight = MIN_CANVAS_VIEWBOX_HEIGHT,
): LayoutBounds {
  const width = Math.max(viewBox.width, minimumWidth)
  const height = Math.max(viewBox.height, minimumHeight)
  return {
    x: viewBox.x + (viewBox.width - width) / 2,
    y: viewBox.y + (viewBox.height - height) / 2,
    width,
    height,
  }
}

export function resetZoomViewport(viewport: LayoutViewport): LayoutViewport {
  return { ...clampViewport(viewport), zoom: 1 }
}

interface ViewBoxTransform {
  scale: number
  offsetX: number
  offsetY: number
}

function viewBoxTransform(viewBox: LayoutBounds, rect: ClientRectLike): ViewBoxTransform {
  if (
    !finite(viewBox.width) ||
    viewBox.width <= 0 ||
    !finite(viewBox.height) ||
    viewBox.height <= 0 ||
    !finite(rect.width) ||
    rect.width <= 0 ||
    !finite(rect.height) ||
    rect.height <= 0
  ) {
    return { scale: 1, offsetX: rect.left, offsetY: rect.top }
  }
  const scale = Math.min(rect.width / viewBox.width, rect.height / viewBox.height)
  return {
    scale,
    offsetX: rect.left + (rect.width - viewBox.width * scale) / 2,
    offsetY: rect.top + (rect.height - viewBox.height * scale) / 2,
  }
}

export function clientToViewBox(
  viewBox: LayoutBounds,
  rect: ClientRectLike,
  clientPoint: LayoutPoint,
): LayoutPoint {
  const transform = viewBoxTransform(viewBox, rect)
  return {
    x: viewBox.x + (clientPoint.x - transform.offsetX) / transform.scale,
    y: viewBox.y + (clientPoint.y - transform.offsetY) / transform.scale,
  }
}

export function clientDeltaToViewBox(
  viewBox: LayoutBounds,
  rect: ClientRectLike,
  clientDelta: LayoutPoint,
): LayoutPoint {
  const { scale } = viewBoxTransform(viewBox, rect)
  return { x: clientDelta.x / scale, y: clientDelta.y / scale }
}

export function clientDeltaToModel(
  viewBox: LayoutBounds,
  rect: ClientRectLike,
  clientDelta: LayoutPoint,
  zoom: number,
): LayoutPoint {
  const viewBoxDelta = clientDeltaToViewBox(viewBox, rect, clientDelta)
  const factor = clampZoom(zoom)
  return { x: viewBoxDelta.x / factor, y: viewBoxDelta.y / factor }
}

export function zoomViewportAt(
  viewport: LayoutViewport,
  factor: number,
  anchor: LayoutPoint,
): LayoutViewport {
  const current = clampViewport(viewport)
  if (!finite(factor) || factor <= 0 || !finite(anchor.x) || !finite(anchor.y)) {
    return current
  }
  const zoom = clampZoom(current.zoom * factor)
  const ratio = zoom / current.zoom
  return {
    zoom,
    panX: round(anchor.x - (anchor.x - current.panX) * ratio),
    panY: round(anchor.y - (anchor.y - current.panY) * ratio),
  }
}

export function panViewport(viewport: LayoutViewport, delta: LayoutPoint): LayoutViewport {
  const current = clampViewport(viewport)
  if (!finite(delta.x) || !finite(delta.y)) {
    return current
  }
  return { ...current, panX: round(current.panX + delta.x), panY: round(current.panY + delta.y) }
}

export function viewBoxCenter(viewBox: LayoutBounds): LayoutPoint {
  return { x: viewBox.x + viewBox.width / 2, y: viewBox.y + viewBox.height / 2 }
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}
