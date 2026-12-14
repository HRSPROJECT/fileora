export {}
/// <reference lib="webworker" />
const ctxWorker = self as unknown as DedicatedWorkerGlobalScope
const mimeFor = (f: string) => f === 'jpg' ? 'image/jpeg' : f === 'avif' ? 'image/avif' : `image/${f || 'png'}`

ctxWorker.onmessage = async (event: MessageEvent) => {
  const { file, operation = 'compress', options = {} } = event.data as { file: File; operation?: string; options?: Record<string, any> }
  try {
    ctxWorker.postMessage({ type: 'progress', progress: 5, message: 'Decoding image...' })
    const bitmap = await createImageBitmap(file)
    if (operation === 'inspect-metadata') {
      const info = { width: bitmap.width, height: bitmap.height, aspectRatio: Number((bitmap.width / Math.max(1, bitmap.height)).toFixed(4)), megapixels: Number((bitmap.width * bitmap.height / 1e6).toFixed(3)), mimeType: file.type, size: file.size }
      bitmap.close?.()
      ctxWorker.postMessage({ type: 'done', blob: new Blob([JSON.stringify(info, null, 2)], { type: 'application/json' }), filename: 'image-metadata.json', mimeType: 'application/json' }); return
    }
    let width = options.width ? Number(options.width) : bitmap.width
    let height = options.height ? Number(options.height) : bitmap.height
    const isCrop = operation === 'crop'
    if (isCrop) {
      width = Math.max(1, Math.min(bitmap.width, Number(options.width) || bitmap.width))
      height = Math.max(1, Math.min(bitmap.height, Number(options.height) || bitmap.height))
    }
    let contentWidth = width
    let contentHeight = height
    if (options.fit === 'contain' && options.width && options.height) {
      const scale = Math.min(Number(options.width) / bitmap.width, Number(options.height) / bitmap.height)
      contentWidth = Math.max(1, Math.round(bitmap.width * scale))
      contentHeight = Math.max(1, Math.round(bitmap.height * scale))
      width = Number(options.width)
      height = Number(options.height)
    }
    if (options.maxWidth && width > Number(options.maxWidth)) { height = Math.round(height * Number(options.maxWidth) / width); width = Number(options.maxWidth) }
    const rotation = Number(options.rotate || 0)
    const swap = rotation === 90 || rotation === 270
    const canvas = new OffscreenCanvas(swap ? height : width, swap ? width : height)
    const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D
    const requested = String(options.format || (file.type.split('/')[1] || 'png')).toLowerCase()
    if (['jpg', 'jpeg', 'bmp', 'ico'].includes(requested)) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height) }
    else ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.translate(canvas.width / 2, canvas.height / 2)
    ctx.rotate((rotation * Math.PI) / 180)
    ctx.scale(options.flipH ? -1 : 1, options.flipV ? -1 : 1)
    const filters = [options.grayscale ? 'grayscale(1)' : '', options.sepia ? 'sepia(1)' : '', options.invert ? 'invert(1)' : '', options.blur ? `blur(${options.blur}px)` : '', options.brightness ? `brightness(${options.brightness})` : '', options.contrast ? `contrast(${options.contrast})` : ''].filter(Boolean)
    if (filters.length) ctx.filter = filters.join(' ')
    if (isCrop) {
      const sx = Math.max(0, Math.min(bitmap.width - width, Number(options.x ?? (bitmap.width - width) / 2)))
      const sy = Math.max(0, Math.min(bitmap.height - height, Number(options.y ?? (bitmap.height - height) / 2)))
      ctx.drawImage(bitmap, sx, sy, width, height, -width / 2, -height / 2, width, height)
    } else {
      ctx.drawImage(bitmap, -contentWidth / 2, -contentHeight / 2, contentWidth, contentHeight)
    }
    bitmap.close?.()
    if (operation === 'sharpen' || options.sharpen) {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height); const src = data.data; const out = new ImageData(canvas.width, canvas.height); const dst = out.data
      for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) { const i = (y * canvas.width + x) * 4; let r = 0, g = 0, b = 0; const wts = [[0,-1,0],[-1,5,-1],[0,-1,0]]; for (let ky = -1; ky <= 1; ky++) for (let kx = -1; kx <= 1; kx++) { const xx = Math.min(canvas.width - 1, Math.max(0, x + kx)); const yy = Math.min(canvas.height - 1, Math.max(0, y + ky)); const j = (yy * canvas.width + xx) * 4; const w = wts[ky + 1][kx + 1]; r += src[j] * w; g += src[j + 1] * w; b += src[j + 2] * w } dst[i] = r; dst[i + 1] = g; dst[i + 2] = b; dst[i + 3] = 255 }
      ctx.putImageData(out, 0, 0)
    }
    if (options.faviconPack || operation === 'favicon-pack') {
      const { zipSync } = await import('fflate'); const payload: Record<string, Uint8Array> = {}
      for (const size of [16, 32, 48, 180, 512]) { const c = new OffscreenCanvas(size, size); const ch = c.getContext('2d')!; ch.drawImage(canvas, 0, 0, size, size); const blob = await c.convertToBlob({ type: 'image/png' }); payload[`favicon-${size}x${size}.png`] = new Uint8Array(await blob.arrayBuffer()) }
      const zipped = zipSync(payload); ctxWorker.postMessage({ type: 'done', blob: new Blob([zipped as unknown as BlobPart], { type: 'application/zip' }), filename: 'favicons.zip', mimeType: 'application/zip' }); return
    }
    ctxWorker.postMessage({ type: 'progress', progress: 65, message: 'Encoding image...' })
    if (requested === 'ico') {
      const size = Math.min(256, canvas.width, canvas.height)
      const c = new OffscreenCanvas(size, size); const ch = c.getContext('2d')!; ch.drawImage(canvas, 0, 0, size, size)
      const png = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer())
      const header = new Uint8Array(22); const view = new DataView(header.buffer)
      view.setUint16(0, 0, true); view.setUint16(2, 1, true); view.setUint16(4, 1, true)
      header[6] = size >= 256 ? 0 : size; header[7] = size >= 256 ? 0 : size
      view.setUint16(10, 1, true); view.setUint16(12, 32, true); view.setUint32(14, png.length, true); view.setUint32(18, 22, true)
      const ico = new Uint8Array(22 + png.length); ico.set(header, 0); ico.set(png, 22)
      ctxWorker.postMessage({ type: 'done', blob: new Blob([ico as unknown as BlobPart], { type: 'image/x-icon' }), filename: file.name.replace(/\.[^.]+$/, '') + '.ico', mimeType: 'image/x-icon' }); return
    }
    if (requested === 'bmp') {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
      const rowSize = Math.ceil(canvas.width * 3 / 4) * 4; const pixelBytes = rowSize * canvas.height
      const buffer = new ArrayBuffer(54 + pixelBytes); const view = new DataView(buffer); const bytes = new Uint8Array(buffer)
      bytes[0] = 66; bytes[1] = 77; view.setUint32(2, buffer.byteLength, true); view.setUint32(10, 54, true)
      view.setUint32(14, 40, true); view.setInt32(18, canvas.width, true); view.setInt32(22, canvas.height, true)
      view.setUint16(26, 1, true); view.setUint16(28, 24, true); view.setUint32(34, pixelBytes, true)
      for (let y = 0; y < canvas.height; y++) { const row = canvas.height - 1 - y; for (let x = 0; x < canvas.width; x++) { const i = (y * canvas.width + x) * 4; const o = 54 + row * rowSize + x * 3; bytes[o] = data[i + 2]; bytes[o + 1] = data[i + 1]; bytes[o + 2] = data[i] } }
      ctxWorker.postMessage({ type: 'done', blob: new Blob([buffer], { type: 'image/bmp' }), filename: file.name.replace(/\.[^.]+$/, '') + '.bmp', mimeType: 'image/bmp' }); return
    }
    let mimeType = mimeFor(requested)
    let blob = await canvas.convertToBlob({ type: mimeType, quality: Math.max(0.05, Math.min(1, Number(options.quality || 80) / 100)) })
    if (mimeType === 'image/avif' && blob.type !== 'image/avif') throw new Error('AVIF export is not supported by this browser. Choose WebP, JPG, or PNG.')
    const ext = mimeType.split('/')[1].replace('jpeg', 'jpg')
    ctxWorker.postMessage({ type: 'done', blob, filename: file.name.replace(/\.[^.]+$/, '') + `.${ext}`, mimeType })
  } catch (error) {
    ctxWorker.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'Image processing failed.' })
  }
}
