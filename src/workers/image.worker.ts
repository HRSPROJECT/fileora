export {}
/// <reference lib="webworker" />
const ctxWorker = self as unknown as DedicatedWorkerGlobalScope
const mimeFor = (f: string) => f === 'jpg' ? 'image/jpeg' : f === 'avif' ? 'image/avif' : `image/${f || 'png'}`

ctxWorker.onmessage = async (event: MessageEvent) => {
  const { file, operation = 'compress', options = {} } = event.data as { file: File; operation?: string; options?: Record<string, any> }
  try {
    ctxWorker.postMessage({ type: 'progress', progress: 5, message: 'Decoding image...' })
    const bitmap = await createImageBitmap(file)
    let width = options.width ? Number(options.width) : bitmap.width
    let height = options.height ? Number(options.height) : bitmap.height
    if (options.maxWidth && width > Number(options.maxWidth)) { height = Math.round(height * Number(options.maxWidth) / width); width = Number(options.maxWidth) }
    const rotation = Number(options.rotate || 0)
    const swap = rotation === 90 || rotation === 270
    const canvas = new OffscreenCanvas(swap ? height : width, swap ? width : height)
    const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.translate(canvas.width / 2, canvas.height / 2)
    ctx.rotate((rotation * Math.PI) / 180)
    ctx.scale(options.flipH ? -1 : 1, options.flipV ? -1 : 1)
    if (options.grayscale || options.invert) ctx.filter = [options.grayscale ? 'grayscale(1)' : '', options.invert ? 'invert(1)' : '', options.blur ? `blur(${options.blur}px)` : ''].filter(Boolean).join(' ')
    ctx.drawImage(bitmap, -width / 2, -height / 2, width, height)
    bitmap.close?.()
    ctxWorker.postMessage({ type: 'progress', progress: 65, message: 'Encoding image...' })
    const mimeType = mimeFor(options.format || (file.type.split('/')[1] || 'png'))
    const blob = await canvas.convertToBlob({ type: mimeType, quality: Math.max(0.05, Math.min(1, Number(options.quality || 80) / 100)) })
    const ext = mimeType.split('/')[1].replace('jpeg', 'jpg')
    ctxWorker.postMessage({ type: 'done', blob, filename: file.name.replace(/\.[^.]+$/, '') + `.${ext}`, mimeType })
  } catch (error) {
    ctxWorker.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'Image processing failed.' })
  }
}
