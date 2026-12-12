import type { LayoutBounds, LayoutPoint } from '../schema/types'

export function center(bounds: LayoutBounds): LayoutPoint {
  return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }
}

export function inset(bounds: LayoutBounds, amount: number): LayoutBounds {
  return {
    x: bounds.x + amount,
    y: bounds.y + amount,
    width: Math.max(1, bounds.width - amount * 2),
    height: Math.max(1, bounds.height - amount * 2),
  }
}

export function pointsValue(points: readonly LayoutPoint[]): string {
  return points.map((point) => `${point.x},${point.y}`).join(' ')
}

export function offsetPoints(points: readonly LayoutPoint[], distance: number): LayoutPoint[] {
  if (points.length < 2) {
    return [...points]
  }
  return points.map((point, index) => {
    const previous = points[index - 1] ?? point
    const next = points[index + 1] ?? point
    const dx = next.x - previous.x
    const dy = next.y - previous.y
    const length = Math.hypot(dx, dy) || 1
    return {
      x: point.x + (-dy / length) * distance,
      y: point.y + (dx / length) * distance,
    }
  })
}

export function midpoint(points: readonly LayoutPoint[]): LayoutPoint {
  const first = points[0]
  const last = points[points.length - 1] ?? first
  if (!first || !last) {
    return { x: 0, y: 0 }
  }
  let total = 0
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]
    const current = points[index]
    if (!previous || !current) {
      continue
    }
    total += Math.hypot(current.x - previous.x, current.y - previous.y)
  }
  if (total === 0) {
    return { x: (first.x + last.x) / 2, y: (first.y + last.y) / 2 }
  }
  let distance = total / 2
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]
    const current = points[index]
    if (!previous || !current) {
      continue
    }
    const segment = Math.hypot(current.x - previous.x, current.y - previous.y)
    if (distance <= segment || index === points.length - 1) {
      const ratio = segment === 0 ? 0 : distance / segment
      return {
        x: previous.x + (current.x - previous.x) * ratio,
        y: previous.y + (current.y - previous.y) * ratio,
      }
    }
    distance -= segment
  }
  return { x: (first.x + last.x) / 2, y: (first.y + last.y) / 2 }
}

export function diamondPoints(bounds: LayoutBounds): string {
  const middle = center(bounds)
  return [
    `${middle.x},${bounds.y}`,
    `${bounds.x + bounds.width},${middle.y}`,
    `${middle.x},${bounds.y + bounds.height}`,
    `${bounds.x},${middle.y}`,
  ].join(' ')
}

export function textWidth(name: string, bounds: LayoutBounds): number {
  return Math.min(bounds.width - 20, Math.max(28, name.length * 7.2))
}

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}
