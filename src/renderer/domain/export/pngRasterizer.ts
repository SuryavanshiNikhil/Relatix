export type PngScale = 1 | 2 | 3

export function isPngScale(value: unknown): value is PngScale {
  return value === 1 || value === 2 || value === 3
}

export async function rasterizeSvgToPng(svgMarkup: string, scale: PngScale): Promise<Uint8Array> {
  if (typeof svgMarkup !== 'string' || !svgMarkup.includes('<svg')) {
    throw new Error('The diagram SVG is empty or invalid.')
  }
  if (!isPngScale(scale)) {
    throw new Error('Choose 1x, 2x, or 3x for the PNG scale.')
  }

  const image = new Image()
  const imageSource = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve()
    image.onerror = () => reject(new Error('The diagram SVG could not be rasterized.'))
    image.src = imageSource
  })

  const naturalWidth = image.naturalWidth > 0 ? image.naturalWidth : image.width
  const naturalHeight = image.naturalHeight > 0 ? image.naturalHeight : image.height
  if (!Number.isFinite(naturalWidth) || !Number.isFinite(naturalHeight)) {
    throw new Error('The diagram SVG has invalid dimensions.')
  }

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(naturalHeight * scale))
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('PNG rendering is unavailable in this session.')
  }
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/png')
  })
  if (!blob) {
    throw new Error('The diagram could not be encoded as PNG.')
  }
  return new Uint8Array(await blob.arrayBuffer())
}
