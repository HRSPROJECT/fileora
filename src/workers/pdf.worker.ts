export {}
/// <reference lib="webworker" />
const ctxWorker = self as unknown as DedicatedWorkerGlobalScope
const parsePages = (spec: string, total: number) => {
  const out = new Set<number>()
  for (const part of String(spec || '').split(',')) {
    const range = part.trim(); if (!range) continue
    if (range.includes('-')) { const [a, b] = range.split('-').map(Number); for (let i = Math.min(a, b); i <= Math.max(a, b); i++) if (i >= 1 && i <= total) out.add(i - 1) }
    else { const n = Number(range); if (n >= 1 && n <= total) out.add(n - 1) }
  }
  return [...out].sort((a, b) => a - b)
}
ctxWorker.onmessage = async (event: MessageEvent) => {
  const { files, operation = 'merge', options = {} } = event.data as { files: File[]; operation?: string; options?: Record<string, any> }
  try {
    const { PDFDocument, StandardFonts, degrees, rgb } = await import('pdf-lib')
    const blobOf = (bytes: Uint8Array) => new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' })
    const done = (outputs: { blob: Blob; filename: string }[]) => ctxWorker.postMessage({ type: 'done', outputs })
    ctxWorker.postMessage({ type: 'progress', progress: 8, message: 'Reading document…' })
    if (operation === 'merge') {
      const out = await PDFDocument.create()
      for (let fileIndex = 0; fileIndex < files.length; fileIndex += 1) { const file = files[fileIndex]; const source = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true }); const pages = await out.copyPages(source, source.getPageIndices()); pages.forEach((p) => out.addPage(p)); ctxWorker.postMessage({ type: 'progress', progress: 10 + Math.round((fileIndex + 1) / files.length * 80), message: `Merged ${fileIndex + 1} of ${files.length} PDFs…` }) }
      done([{ blob: blobOf(await out.save({ useObjectStreams: true })), filename: 'fileora-merged.pdf' }]); return
    }
    if (operation === 'text-to-pdf') {
      const doc = await PDFDocument.create(); const font = await doc.embedFont(StandardFonts.Helvetica); const text = String(options.text || (files[0] ? await files[0].text() : 'Fileora'))
      const lines = text.split(/\r?\n/).flatMap((line) => {
        let value = line
        let size = 11
        if (options.markdown) {
          if (/^#{1,2}\s/.test(value)) { size = value.startsWith('# ') ? 20 : 16; value = value.replace(/^#{1,2}\s+/, '') }
          else if (/^#{3,6}\s/.test(value)) { size = 13; value = value.replace(/^#{3,6}\s+/, '') }
          else if (/^\s*[-*+]\s/.test(value)) value = `• ${value.replace(/^\s*[-*+]\s+/, '')}`
          else value = value.replace(/^\s*\d+\.\s+/, '• ')
          value = value.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').replace(/`([^`]+)`/g, '$1')
        }
        const words = value.split(' '); const out: { text: string; size: number }[] = []; let cur = ''
        for (const word of words) { if ((cur + ' ' + word).length > 90) { out.push({ text: cur, size }); cur = word } else cur = cur ? `${cur} ${word}` : word }
        if (cur) out.push({ text: cur, size })
        return out.length ? out : [{ text: '', size: 11 }]
      })
      for (let i = 0; i < lines.length; i += 45) { const page = doc.addPage([595, 842]); lines.slice(i, i + 45).forEach((line, j) => page.drawText(line.text.slice(0, 120), { x: 48, y: 780 - j * 16, size: line.size, font, color: rgb(0,0,0) })) }
      done([{ blob: blobOf(await doc.save({ useObjectStreams: true })), filename: 'fileora-text.pdf' }]); return
    }
    if (operation === 'images-to-pdf') {
      const doc = await PDFDocument.create()
      for (const file of files) {
        const data = new Uint8Array(await file.arrayBuffer())
        let image
        if (file.type === 'image/png') image = await doc.embedPng(data)
        else if (file.type === 'image/jpeg' || file.type === 'image/jpg') image = await doc.embedJpg(data)
        else {
          const bitmap = await createImageBitmap(file)
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
          const context = canvas.getContext('2d')!
          context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height)
          context.drawImage(bitmap, 0, 0); bitmap.close?.()
          image = await doc.embedJpg(new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 })).arrayBuffer()))
        }
        const page = doc.addPage([image.width, image.height]); page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height })
      }
      done([{ blob: blobOf(await doc.save({ useObjectStreams: true })), filename: 'fileora-images.pdf' }]); return
    }
    const source = await PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true })
    const name = files[0].name.replace(/\.pdf$/i, '')
    if (operation === 'inspect-metadata') {
      const info = { pages: source.getPageCount(), title: source.getTitle() || '', author: source.getAuthor() || '', subject: source.getSubject() || '', producer: source.getProducer() || '', pageSizesPt: source.getPages().map((p) => ({ width: p.getWidth(), height: p.getHeight() })) }
      done([{ blob: new Blob([JSON.stringify(info, null, 2)], { type: 'application/json' }), filename: `${name}-info.json` }]); return
    }
    if (operation === 'compress') {
      const saved = await source.save({ useObjectStreams: true, objectsPerTick: 50 })
      const inputBytes = files[0].size
      const outputBytes = saved.byteLength
      done([{ blob: blobOf(saved), filename: `${name}-optimized.pdf` }]);
      if (outputBytes >= inputBytes) ctxWorker.postMessage({ type: 'notice', message: 'This PDF was already optimized; its file size may not decrease.' })
      return
    }
    if (operation === 'strip-metadata') { source.setTitle(''); source.setAuthor(''); source.setSubject(''); source.setKeywords([]); source.setProducer(''); source.setCreator('') }
    if (operation === 'flatten-pdf') { const form = source.getForm(); form.flatten() }
    if (operation === 'rotate') source.getPages().forEach((p) => p.setRotation(degrees(Number(options.angle || 90))))
    if (operation === 'delete-pages') { const remove = new Set(parsePages(String(options.pages || options.spec || ''), source.getPageCount())); const out = await PDFDocument.create(); const keep = source.getPageIndices().filter((i) => !remove.has(i)); if (!keep.length) throw new Error('At least one page must remain in the PDF.'); (await out.copyPages(source, keep)).forEach((p) => out.addPage(p)); done([{ blob: blobOf(await out.save({ useObjectStreams: true })), filename: `${name}-pages-removed.pdf` }]); return }
    if (operation === 'extract-pages') { const idx = parsePages(String(options.pages || options.spec || '1'), source.getPageCount()); if (!idx.length) throw new Error('Choose at least one valid page number.'); const out = await PDFDocument.create(); (await out.copyPages(source, idx)).forEach((p) => out.addPage(p)); done([{ blob: blobOf(await out.save({ useObjectStreams: true })), filename: `${name}-extracted.pdf` }]); return }
    if (operation === 'reverse-pages') { const out = await PDFDocument.create(); (await out.copyPages(source, [...source.getPageIndices()].reverse())).forEach((p) => out.addPage(p)); done([{ blob: blobOf(await out.save({ useObjectStreams: true })), filename: `${name}-reversed.pdf` }]); return }
    if (operation === 'duplicate-pages') { const out = await PDFDocument.create(); for (const i of source.getPageIndices()) { const [a] = await out.copyPages(source, [i]); const [b] = await out.copyPages(source, [i]); out.addPage(a); out.addPage(b) } done([{ blob: blobOf(await out.save({ useObjectStreams: true })), filename: `${name}-duplicated.pdf` }]); return }
    if (operation === 'split') {
      const outputs = []
      for (let i = 0; i < source.getPageCount(); i++) { const out = await PDFDocument.create(); const [p] = await out.copyPages(source, [i]); out.addPage(p); outputs.push({ blob: blobOf(await out.save({ useObjectStreams: true })), filename: `page-${i + 1}.pdf` }) }
      done(outputs); return
    }
    if (operation === 'split-every-n') {
      const every = Math.max(1, Number(options.every || 1)); const outputs = []
      for (let start = 0; start < source.getPageCount(); start += every) { const idx = source.getPageIndices().slice(start, start + every); const out = await PDFDocument.create(); (await out.copyPages(source, idx)).forEach((p) => out.addPage(p)); outputs.push({ blob: blobOf(await out.save({ useObjectStreams: true })), filename: `pages-${start + 1}-${start + idx.length}.pdf` }) }
      done(outputs); return
    }
    if (operation === 'extract-text') {
      const pdfjs = await import('pdfjs-dist'); pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@5.7.284/build/pdf.worker.min.mjs'
      const data = new Uint8Array(await files[0].arrayBuffer()); const pdf = await pdfjs.getDocument({ data }).promise; const texts: string[] = []
      for (let i = 1; i <= pdf.numPages; i++) { const page = await pdf.getPage(i); const tc = await page.getTextContent(); texts.push(tc.items.map((item: any) => item.str).join(' ')); page.cleanup() }
      await pdf.destroy(); done([{ blob: new Blob([texts.join('\n\n')], { type: 'text/plain' }), filename: `${name}-text.txt` }]); return
    }
    if (operation === 'pdf-to-image') {
      const pdfjs = await import('pdfjs-dist'); pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@5.7.284/build/pdf.worker.min.mjs'
      const data = new Uint8Array(await files[0].arrayBuffer()); const pdf = await pdfjs.getDocument({ data }).promise; const outputs = []
      const format = String(options.format || 'png').toLowerCase()
      const mime = format === 'webp' ? 'image/webp' : format === 'jpg' || format === 'jpeg' ? 'image/jpeg' : 'image/png'
      const dpi = Math.max(72, Math.min(300, Number(options.dpi || 108)))
      const scale = Math.min(4.2, dpi / 72)
      for (let i = 1; i <= pdf.numPages; i++) { const page = await pdf.getPage(i); const viewport = page.getViewport({ scale }); const canvas = new OffscreenCanvas(Math.floor(viewport.width), Math.floor(viewport.height)); const context = canvas.getContext('2d')!; context.fillStyle = '#fff'; context.fillRect(0,0,canvas.width,canvas.height); await page.render({ canvasContext: context, viewport, background: '#ffffff' } as any).promise; const blob = await canvas.convertToBlob({ type: mime, quality: 0.92 }); outputs.push({ blob, filename: `${name}-page-${i}.${format === 'jpeg' ? 'jpg' : format}` }); page.cleanup(); ctxWorker.postMessage({ type: 'progress', progress: 10 + Math.round(i / pdf.numPages * 85), message: `Rendered page ${i} of ${pdf.numPages}…` }) }
      await pdf.destroy()
      if (options.zip) {
        const { zipSync } = await import('fflate')
        const payload: Record<string, Uint8Array> = {}
        for (const item of outputs) payload[item.filename] = new Uint8Array(await item.blob.arrayBuffer())
        done([{ blob: new Blob([zipSync(payload) as unknown as BlobPart], { type: 'application/zip' }), filename: `${name}-pages.zip` }]); return
      }
      done(outputs); return
    }
    done([{ blob: blobOf(await source.save({ useObjectStreams: true })), filename: `${name}-optimized.pdf` }])
  } catch (error) {
    ctxWorker.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'PDF processing failed.' })
  }
}
