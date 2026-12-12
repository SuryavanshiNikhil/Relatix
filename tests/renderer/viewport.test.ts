import { describe, expect, it } from 'vitest'
import {
  clientDeltaToModel,
  clientDeltaToViewBox,
  clientToViewBox,
  expandViewBoxToMinimum,
} from '../../src/renderer/domain/layout/viewport'

describe('SVG viewport coordinate conversion', () => {
  it('accounts for preserveAspectRatio letterboxing when mapping client coordinates', () => {
    const viewBox = { x: 0, y: 0, width: 1000, height: 500 }
    const rect = { left: 0, top: 0, width: 500, height: 500 }

    expect(clientToViewBox(viewBox, rect, { x: 50, y: 250 })).toEqual({ x: 100, y: 250 })
    expect(clientDeltaToViewBox(viewBox, rect, { x: 100, y: 50 })).toEqual({ x: 200, y: 100 })
    expect(clientDeltaToModel(viewBox, rect, { x: 100, y: 50 }, 2)).toEqual({ x: 100, y: 50 })
  })

  it('expands a small content viewBox around its center without moving larger content bounds', () => {
    expect(expandViewBoxToMinimum({ x: 40, y: 50, width: 212, height: 192 })).toEqual({
      x: -254,
      y: -154,
      width: 800,
      height: 600,
    })
    expect(expandViewBoxToMinimum({ x: 0, y: 0, width: 900, height: 700 })).toEqual({
      x: 0,
      y: 0,
      width: 900,
      height: 700,
    })
  })

  it('keeps direct mapping when the SVG matches the viewBox aspect ratio', () => {
    const viewBox = { x: 40, y: 60, width: 800, height: 600 }
    const rect = { left: 20, top: 10, width: 800, height: 600 }

    expect(clientToViewBox(viewBox, rect, { x: 420, y: 310 })).toEqual({ x: 440, y: 360 })
    expect(clientDeltaToViewBox(viewBox, rect, { x: 40, y: -20 })).toEqual({ x: 40, y: -20 })
  })
})
