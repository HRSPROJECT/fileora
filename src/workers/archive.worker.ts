export {}
/// <reference lib="webworker" />
const ctxWorker = self as unknown as DedicatedWorkerGlobalScope
ctxWorker.onmessage = async (event: MessageEvent) => {
  const { files, operation = 'create-zip', options = {} } = event.data as { files: File[]; operation?: string; options?: Record<string, any> }
  try {
    const { zipSync, unzipSync, gzipSync, gunzipSync, strToU8 } = await import('fflate')
    if (operation === 'extract-zip') {
      const entries = unzipSync(new Uint8Array(await files[0].arrayBuffer()))
      const outputs = Object.entries(entries)
        .filter(([name]) => !name.startsWith('__MACOSX/') && !name.split('/').some((part) => part.startsWith('.')))
        .map(([filename, data]) => ({ blob: new Blob([data]), filename }))
      ctxWorker.postMessage({ type: 'done', outputs }); return
    }
    if (operation === 'gzip' || operation === 'gunzip') {
      const data = new Uint8Array(await files[0].arrayBuffer())
      const result = operation === 'gzip' ? gzipSync(data) : gunzipSync(data)
      const ext = operation === 'gzip' ? '.gz' : ''
      ctxWorker.postMessage({ type: 'done', outputs: [{ blob: new Blob([result]), filename: (operation === 'gzip' ? files[0].name : files[0].name.replace(/\.gz$/i, '')) + ext }] }); return
    }
    const payload: Record<string, Uint8Array> = {}
    for (const file of files) payload[file.name] = new Uint8Array(await file.arrayBuffer())
    const zipped = zipSync(payload, { level: Math.max(0, Math.min(9, Number(options.level ?? 6))) as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 })
    ctxWorker.postMessage({ type: 'done', outputs: [{ blob: new Blob([zipped], { type: 'application/zip' }), filename: 'fileora-archive.zip' }] })
  } catch (error) {
    ctxWorker.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'Archive processing failed.' })
  }
}
