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
    if (operation === 'merge') {
      const out = await PDFDocument.create()
      for (const file of files) { const source = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true }); const pages = await out.copyPages(source, source.getPageIndices()); pages.forEach((p) => out.addPage(p)) }
      done([{ blob: blobOf(await out.save({ useObjectStreams: true })), filename: 'fileora-merged.pdf' }]); return
    }
    if (operation === 'text-to-pdf') {
      const doc = await PDFDocument.create(); const font = await doc.embedFont(StandardFonts.Helvetica); const text = options.markdown ? String(files[0] ? await files[0].text() : '') : String(options.text || files[0]?.name || 'Fileora')
      const lines = text.split(/\r?\n/).flatMap((line) => { const words = line.split(' '); const out: string[] = []; let cur = ''; for (const w of words) { if ((cur + ' ' + w).length > 90) { out.push(cur); cur = w } else cur = cur ? cur + ' ' + w : w } if (cur) out.push(cur); return out })
      for (let i = 0; i < lines.length; i += 45) { const page = doc.addPage([595, 842]); lines.slice(i, i + 45).forEach((line, j) => page.drawText(line.slice(0, 120), { x: 48, y: 780 - j * 16, size: 11, font, color: rgb(0,0,0) })) }
      done([{ blob: blobOf(await doc.save({ useObjectStreams: true })), filename: 'fileora-text.pdf' }]); return
    }
    if (operation === 'images-to-pdf') {
      const doc = await PDFDocument.create()
      for (const file of files) { const data = new Uint8Array(await file.arrayBuffer()); const img = file.type.includes('png') ? await doc.embedPng(data) : await doc.embedJpg(data); const page = doc.addPage([img.width, img.height]); page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height }) }
      done([{ blob: blobOf(await doc.save({ useObjectStreams: true })), filename: 'fileora-images.pdf' }]); return
    }
    const source = await PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true })
    const name = files[0].name.replace(/\.pdf$/i, '')
    if (operation === 'inspect-metadata') {
      const info = { pages: source.getPageCount(), title: source.getTitle() || '', author: source.getAuthor() || '', subject: source.getSubject() || '', producer: source.getProducer() || '', pageSizesPt: source.getPages().map((p) => ({ width: p.getWidth(), height: p.getHeight() })) }
      done([{ blob: new Blob([JSON.stringify(info, null, 2)], { type: 'application/json' }), filename: `${name}-info.json` }]); return
    }
    if (operation === 'strip-metadata') { source.setTitle(''); source.setAuthor(''); source.setSubject(''); source.setKeywords([]); source.setProducer(''); source.setCreator('') }
    if (operation === 'flatten-pdf') { const form = source.getForm(); form.flatten() }
    if (operation === 'rotate') source.getPages().forEach((p) => p.setRotation(degrees(Number(options.angle || 90))))
    if (operation === 'delete-pages') { const remove = new Set(parsePages(String(options.pages || options.spec || ''), source.getPageCount())); const out = await PDFDocument.create(); const keep = source.getPageIndices().filter((i) => !remove.has(i)); (await out.copyPages(source, keep)).forEach((p) => out.addPage(p)); done([{ blob: blobOf(await out.save({ useObjectStreams: true })), filename: `${name}-pages-removed.pdf` }]); return }
    if (operation === 'extract-pages') { const idx = parsePages(String(options.pages || options.spec || '1'), source.getPageCount()); const out = await PDFDocument.create(); (await out.copyPages(source, idx.length ? idx : [0])).forEach((p) => out.addPage(p)); done([{ blob: blobOf(await out.save({ useObjectStreams: true })), filename: `${name}-extracted.pdf` }]); return }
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
      for (let i = 1; i <= pdf.numPages; i++) { const page = await pdf.getPage(i); const viewport = page.getViewport({ scale: 1.5 }); const canvas = new OffscreenCanvas(Math.floor(viewport.width), Math.floor(viewport.height)); const context = canvas.getContext('2d')!; context.fillStyle = '#fff'; context.fillRect(0,0,canvas.width,canvas.height); await page.render({ canvasContext: context, viewport, background: '#ffffff' } as any).promise; const blob = await canvas.convertToBlob({ type: options.format === 'webp' ? 'image/webp' : 'image/png' }); outputs.push({ blob, filename: `${name}-page-${i}.${options.format === 'webp' ? 'webp' : 'png'}` }); page.cleanup() }
      await pdf.destroy(); done(outputs); return
    }
    done([{ blob: blobOf(await source.save({ useObjectStreams: true })), filename: `${name}-optimized.pdf` }])
  } catch (error) {
    ctxWorker.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'PDF processing failed.' })
  }
}
