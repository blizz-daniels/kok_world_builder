import type { TraceImage } from './model.ts'

export const TRACE_IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp'
export const TRACE_IMAGE_DEFAULT_OPACITY = 30
export const TRACE_IMAGE_MIN_OPACITY = 5
export const TRACE_IMAGE_MAX_OPACITY = 75
const MAX_IMAGE_BYTES = 16 * 1024 * 1024
const rasterData = /^data:image\/(?:png|jpeg|webp);base64,/

export function traceImageOpacity(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value))
    return TRACE_IMAGE_DEFAULT_OPACITY
  return Math.min(
    TRACE_IMAGE_MAX_OPACITY,
    Math.max(TRACE_IMAGE_MIN_OPACITY, Math.round(value)),
  )
}

export function restoreTraceImage(value: unknown): TraceImage | undefined {
  if (!value || typeof value !== 'object') return
  const { name, dataUrl, opacity, visible } = value as Partial<TraceImage>
  if (
    typeof name !== 'string' ||
    typeof dataUrl !== 'string' ||
    dataUrl.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 24 ||
    !rasterData.test(dataUrl)
  )
    return
  return {
    name,
    dataUrl,
    opacity: traceImageOpacity(opacity),
    visible: visible !== false,
  }
}

export async function readTraceImage(file: File): Promise<string> {
  if (!TRACE_IMAGE_ACCEPT.split(',').includes(file.type))
    throw Error('Choose a PNG, JPEG, or WebP image.')
  if (file.size > MAX_IMAGE_BYTES)
    throw Error('Choose an image smaller than 16 MiB.')
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(Error('Could not read the image.'))
    reader.readAsDataURL(file)
  })
  const image = new Image()
  image.src = dataUrl
  try {
    await image.decode()
  } catch {
    throw Error(
      'Could not open the image. Choose a valid PNG, JPEG, or WebP file.',
    )
  }
  return dataUrl
}
