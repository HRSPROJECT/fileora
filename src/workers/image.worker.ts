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
    const filters = [options.grayscale ? 'grayscale(1)' : '', options.sepia ? 'sepia(1)' : '', options.invert ? 'invert(1)' : '', options.blur ? `blur(${options.blur}px)` : '', options.brightness ? `brightness(${options.brightness})` : '', options.contrast ? `contrast(${options.contrast})` : ''].filter(Boolean)
    if (filters.length) ctx.filter = filters.join(' ')
    ctx.drawImage(bitmap, -width / 2, -height / 2, width, height)
    bitmap.close?.()
    if (operation === 'inspect-metadata') {
      const info = { width, height, aspectRatio: Number((width / Math.max(1, height)).toFixed(4)), megapixels: Number((width * height / 1e6).toFixed(3)), mimeType: file.type, size: file.size }
      ctxWorker.postMessage({ type: 'done', blob: new Blob([JSON.stringify(info, null, 2)], { type: 'application/json' }), filename: 'image-metadata.json', mimeType: 'application/json' }); return
    }
    if (operation === 'sharpen') {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height); const src = data.data; const out = new ImageData(canvas.width, canvas.height); const dst = out.data
      for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) { const i = (y * canvas.width + x) * 4; let r = 0, g = 0, b = 0; const wts = [[0,-1,0],[-1,5,-1],[0,-1,0]]; for (let ky = -1; ky <= 1; ky++) for (let kx = -1; kx <= 1; kx++) { const xx = Math.min(canvas.width - 1, Math.max(0, x + kx)); const yy = Math.min(canvas.height - 1, Math.max(0, y + ky)); const j = (yy * canvas.width + xx) * 4; const w = wts[ky + 1][kx + 1]; r += src[j] * w; g += src[j + 1] * w; b += src[j + 2] * w } dst[i] = r; dst[i + 1] = g; dst[i + 2] = b; dst[i + 3] = 255 }
      ctx.putImageData(out, 0, 0)
    }
    if (operation === 'favicon-pack') {
      const { zipSync } = await import('fflate'); const payload: Record<string, Uint8Array> = {}
      for (const size of [16, 32, 48, 180, 512]) { const c = new OffscreenCanvas(size, size); const ch = c.getContext('2d')!; ch.drawImage(canvas, 0, 0, size, size); const blob = await c.convertToBlob({ type: 'image/png' }); payload[`favicon-${size}x${size}.png`] = new Uint8Array(await blob.arrayBuffer()) }
      const zipped = zipSync(payload); ctxWorker.postMessage({ type: 'done', blob: new Blob([zipped as unknown as BlobPart], { type: 'application/zip' }), filename: 'favicons.zip', mimeType: 'application/zip' }); return
    }
    ctxWorker.postMessage({ type: 'progress', progress: 65, message: 'Encoding image...' })
    const mimeType = mimeFor(options.format || (file.type.split('/')[1] || 'png'))
    const blob = await canvas.convertToBlob({ type: mimeType, quality: Math.max(0.05, Math.min(1, Number(options.quality || 80) / 100)) })
    const ext = mimeType.split('/')[1].replace('jpeg', 'jpg')
    ctxWorker.postMessage({ type: 'done', blob, filename: file.name.replace(/\.[^.]+$/, '') + `.${ext}`, mimeType })
  } catch (error) {
    ctxWorker.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'Image processing failed.' })
  }
}
