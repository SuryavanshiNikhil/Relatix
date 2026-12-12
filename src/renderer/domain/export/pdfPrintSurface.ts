import type { ExportOrientation, ExportPageSize } from '../../../preload/types'

const FORBIDDEN_SVG_PATTERN = /<script|javascript:|on[a-z]+\s*=|foreignObject|<image/i

export function buildPdfPrintHtml(
  svgMarkup: string,
  pageSize: ExportPageSize,
  orientation: ExportOrientation,
): string {
  if (typeof svgMarkup !== 'string' || !svgMarkup.includes('<svg')) {
    throw new Error('The PDF print surface is empty or invalid.')
  }
  if (FORBIDDEN_SVG_PATTERN.test(svgMarkup)) {
    throw new Error('The PDF print surface contains unsupported markup.')
  }
  const svg = svgMarkup.replace(/^\s*<\?xml[^>]*\?>\s*/i, '')
  return [
    '<!doctype html>',
    '<html><head><meta charset="utf-8">',
    `<style>@page { size: ${pageSize} ${orientation}; margin: 0; } html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #fff; } svg { display: block; width: 100%; height: 100%; max-width: 100%; max-height: 100%; }</style>`,
    '</head><body>',
    svg,
    '</body></html>',
  ].join('')
}
