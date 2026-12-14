export {}
/// <reference lib="webworker" />
const ctxWorker = self as unknown as DedicatedWorkerGlobalScope
const post = (data: Record<string, unknown>) => ctxWorker.postMessage(data)
const blobOf = (data: unknown, type: string) => new Blob([data as unknown as BlobPart], { type })

const captionTime = (seconds: number, decimal = ',') => {
  const value = Math.max(0, Math.floor(seconds * 1000))
  const hours = Math.floor(value / 3_600_000)
  const minutes = Math.floor((value % 3_600_000) / 60_000)
  const wholeSeconds = Math.floor((value % 60_000) / 1000)
  const millis = value % 1000
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(wholeSeconds).padStart(2, '0')}${decimal}${String(millis).padStart(3, '0')}`
}

async function recognize(file: Blob, lang = 'eng') {
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker(lang)
  try { const { data } = await worker.recognize(file); return data.text || '' }
  finally { await worker.terminate() }
}

async function background(file: Blob, options: Record<string, any>): Promise<Blob> {
  const { removeBackground } = await import('@imgly/background-removal')
  const result: Blob = await removeBackground(file)
  const mode = String(options.backgroundMode || 'transparent')
  if (mode === 'transparent') return result
  const bitmap = await createImageBitmap(result)
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = options.customColor && mode === 'custom' ? String(options.customColor) : mode === 'black' ? '#000000' : '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0)
  const type = options.outputFormat === 'webp' ? 'image/webp' : 'image/png'
  return canvas.convertToBlob({ type })
}

async function audioFloat32(file: Blob): Promise<Float32Array> {
  const { Input, ALL_FORMATS, BlobSource, AudioSampleSink } = await import('mediabunny')
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) })
  const track = await input.getPrimaryAudioTrack()
  if (!track) throw new Error('No audio track found.')
  const sink = new AudioSampleSink(track)
  const chunks: Float32Array[] = []
  let total = 0
  for await (const sample of sink.samples()) {
    const channels = sample.numberOfChannels
    const frames = sample.numberOfFrames
    const mono = new Float32Array(frames)
    for (let ch = 0; ch < channels; ch++) {
      const plane = new Float32Array(frames)
      sample.copyTo(plane, { format: 'f32-planar', planeIndex: ch })
      for (let i = 0; i < frames; i++) mono[i] += plane[i] / Math.max(1, channels)
    }
    const sourceRate = sample.sampleRate || 48000
    if (sourceRate === 16000) { chunks.push(mono); total += mono.length }
    else {
      const out = new Float32Array(Math.max(0, Math.floor(mono.length * 16000 / sourceRate)))
      for (let i = 0; i < out.length; i++) { const pos = i * sourceRate / 16000; const a = mono[Math.floor(pos)] || 0; const b = mono[Math.min(mono.length - 1, Math.floor(pos) + 1)] || 0; out[i] = a + (b - a) * (pos % 1) }
      chunks.push(out); total += out.length
    }
    sample.close()
  }
  input.dispose?.()
  const merged = new Float32Array(total); let offset = 0
  for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.length }
  return merged
}

ctxWorker.onmessage = async (event: MessageEvent) => {
  const { files = [], operation = 'remove-background', options = {} } = event.data as { files: File[]; operation?: string; options?: Record<string, any> }
  try {
    if (operation === 'remove-background') {
      const outputs = []
      for (let i = 0; i < files.length; i++) {
        let progress = 10
        post({ type: 'stage', stage: 'downloading-model', progress, detail: 'Loading the background model and preparing your image. First use can take a minute…' })
        const timer = setInterval(() => {
          progress = Math.min(88, progress + 2)
          post({ type: 'stage', stage: 'processing', progress, detail: 'Still working locally. Larger photos can take longer…' })
        }, 1600)
        let blob: Blob
        try { blob = await background(files[i], options) }
        finally { clearInterval(timer) }
        outputs.push({ blob, filename: files[i].name.replace(/\.[^.]+$/, '') + (options.outputFormat === 'webp' ? '.webp' : '.png') })
        post({ type: 'progress', stage: 'processing', progress: Math.round(10 + (i + 1) * 80 / Math.max(1, files.length)), detail: 'Background removed.' })
      }
      post({ type: 'done', outputs }); return
    }
    if (operation === 'ocr-image-to-text') {
      post({ type: 'stage', stage: 'downloading-model', progress: 5, detail: 'Loading OCR model...' })
      const outputs = []
      for (const file of files) { const text = await recognize(file, String(options.language || 'eng')); outputs.push({ blob: blobOf(text, 'text/plain'), filename: file.name.replace(/\.[^.]+$/, '') + '.txt' }) }
      post({ type: 'done', outputs }); return
    }
    if (operation === 'image-to-searchable-pdf') {
      const { PDFDocument } = await import('pdf-lib'); const text = await recognize(files[0], String(options.language || 'eng'))
      const doc = await PDFDocument.create()
      let image
      if (files[0].type === 'image/png') image = await doc.embedPng(new Uint8Array(await files[0].arrayBuffer()))
      else if (files[0].type === 'image/jpeg' || files[0].type === 'image/jpg') image = await doc.embedJpg(new Uint8Array(await files[0].arrayBuffer()))
      else {
        const bitmap = await createImageBitmap(files[0]); const canvas = new OffscreenCanvas(bitmap.width, bitmap.height); const context = canvas.getContext('2d')!; context.drawImage(bitmap, 0, 0); bitmap.close?.()
        image = await doc.embedPng(new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer()))
      }
      const page = doc.addPage([image.width, image.height]); page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height })
      const { StandardFonts } = await import('pdf-lib'); const font = await doc.embedFont(StandardFonts.Helvetica)
      const wrapped = text.split(/\s+/).join(' ').slice(0, 20000)
      page.drawText(wrapped, { x: 0, y: image.height - 12, size: 12, font, opacity: 0 })
      post({ type: 'done', outputs: [{ blob: blobOf(await doc.save(), 'application/pdf'), filename: 'searchable.pdf' }] }); return
    }
    if (operation === 'audio-to-text' || operation === 'video-to-subtitles') {
      post({ type: 'stage', stage: 'downloading-model', progress: 5, detail: 'Downloading Whisper model...' })
      // @ts-expect-error - remote ESM, loaded lazily to keep WASM out of dist
      const { pipeline } = await import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js')
      const transcriber: any = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', { dtype: 'q8' })
      post({ type: 'stage', stage: 'processing', progress: 40, detail: 'Transcribing audio...' })
      const audio = await audioFloat32(files[0])
      const result: any = await transcriber(audio, { return_timestamps: true, language: String(options.language || 'en'), task: 'transcribe' })
      const text = Array.isArray(result) ? result.map((item: any) => item.text).join(' ') : result.text || ''
      const outputs = [{ blob: blobOf(text, 'text/plain'), filename: 'transcript.txt' }]
      if (operation === 'video-to-subtitles') {
        const chunks = (Array.isArray(result) ? result.flatMap((item: any) => item.chunks || []) : result.chunks || [])
          .filter((chunk: any) => Array.isArray(chunk.timestamp) && Number.isFinite(chunk.timestamp[0]) && Number.isFinite(chunk.timestamp[1]) && String(chunk.text || '').trim())
        if (chunks.length) {
          const srt = chunks.map((chunk: any, index: number) => `${index + 1}\n${captionTime(chunk.timestamp[0])} --> ${captionTime(chunk.timestamp[1])}\n${String(chunk.text).trim()}`).join('\n\n')
          const vtt = `WEBVTT\n\n${chunks.map((chunk: any) => `${captionTime(chunk.timestamp[0], '.')} --> ${captionTime(chunk.timestamp[1], '.')}\n${String(chunk.text).trim()}`).join('\n\n')}`
          outputs.push({ blob: blobOf(srt, 'text/plain'), filename: 'subtitles.srt' }, { blob: blobOf(vtt, 'text/vtt'), filename: 'subtitles.vtt' })
        }
      }
      post({ type: 'done', outputs }); return
    }
    if (operation === 'ocr-pdf-to-text') {
      const pdfjs = await import('pdfjs-dist'); pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@5.7.284/build/pdf.worker.min.mjs'
      const data = new Uint8Array(await files[0].arrayBuffer()); const pdf = await pdfjs.getDocument({ data }).promise; const texts: string[] = []
      for (let i = 1; i <= pdf.numPages; i++) { const page = await pdf.getPage(i); const tc = await page.getTextContent(); const direct = tc.items.map((item: any) => item.str).join(' '); if (direct.trim()) texts.push(direct); else { const viewport = page.getViewport({ scale: 2 }); const canvas = new OffscreenCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height)); const context = canvas.getContext('2d')!; context.fillStyle = '#fff'; context.fillRect(0,0,canvas.width,canvas.height); await page.render({ canvasContext: context, viewport } as any).promise; const blob = await canvas.convertToBlob({ type: 'image/png' }); texts.push(await recognize(blob, String(options.language || 'eng'))) } page.cleanup() }
      await pdf.destroy(); post({ type: 'done', outputs: [{ blob: blobOf(texts.join('\n\n'), 'text/plain'), filename: 'pdf-text.txt' }] }); return
    }
    throw new Error(`Unsupported AI operation: ${operation}`)
  } catch (error) {
    post({ type: 'error', message: error instanceof Error ? error.message : 'AI processing failed.' })
  }
}
