export {}
/// <reference lib="webworker" />
const ctxWorker = self as unknown as DedicatedWorkerGlobalScope
ctxWorker.onmessage = async (event: MessageEvent) => {
  const { files, operation = 'merge', options = {} } = event.data as { files: File[]; operation?: string; options?: Record<string, any> }
  try {
    const { PDFDocument, degrees } = await import('pdf-lib')
    if (operation === 'merge') {
      const out = await PDFDocument.create()
      for (const file of files) {
        const source = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
        const pages = await out.copyPages(source, source.getPageIndices())
        pages.forEach((page) => out.addPage(page))
      }
      const bytes = await out.save({ useObjectStreams: true })
      ctxWorker.postMessage({ type: 'done', outputs: [{ blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), filename: 'fileora-merged.pdf' }] })
      return
    }
    const source = await PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true })
    if (operation === 'rotate') source.getPages().forEach((page) => page.setRotation(degrees(Number(options.angle || 90))))
    if (operation === 'split') {
      const outputs = []
      for (let index = 0; index < source.getPageCount(); index += 1) {
        const out = await PDFDocument.create(); const [page] = await out.copyPages(source, [index]); out.addPage(page)
        outputs.push({ blob: new Blob([await out.save({ useObjectStreams: true }) as unknown as BlobPart], { type: 'application/pdf' }), filename: `page-${index + 1}.pdf` })
      }
      ctxWorker.postMessage({ type: 'done', outputs }); return
    }
    const bytes = await source.save({ useObjectStreams: true })
    ctxWorker.postMessage({ type: 'done', outputs: [{ blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), filename: files[0].name.replace(/\.pdf$/i, '') + '-optimized.pdf' }] })
  } catch (error) {
    ctxWorker.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'PDF processing failed.' })
  }
}
