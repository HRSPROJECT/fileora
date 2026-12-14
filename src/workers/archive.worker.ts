export {}
/// <reference lib="webworker" />
const ctxWorker = self as unknown as DedicatedWorkerGlobalScope
ctxWorker.onmessage = async (event: MessageEvent) => {
  const { files, operation = 'create-zip', options = {} } = event.data as { files: File[]; operation?: string; options?: Record<string, any> }
  try {
    const { zipSync, unzipSync, gzipSync, gunzipSync, strToU8 } = await import('fflate')
    if (operation === 'extract-zip') {
      const entries = unzipSync(new Uint8Array(await files[0].arrayBuffer()))
      const usedNames = new Set<string>()
      const outputs = Object.entries(entries)
        .filter(([name]) => !name.startsWith('/') && !name.split('/').some((part) => part === '..' || part.startsWith('.') || part === '__MACOSX'))
        .map(([entryName, data]) => {
          const baseName = entryName.split('/').filter(Boolean).at(-1) || 'file'
          let filename = baseName; let suffix = 2
          while (usedNames.has(filename)) { const dot = baseName.lastIndexOf('.'); filename = dot > 0 ? `${baseName.slice(0, dot)}-${suffix}${baseName.slice(dot)}` : `${baseName}-${suffix}`; suffix += 1 }
          usedNames.add(filename)
          const extension = filename.split('.').pop()?.toLowerCase() || ''
          const mime = ({ txt: 'text/plain', csv: 'text/csv', json: 'application/json', pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp3: 'audio/mpeg', wav: 'audio/wav', mp4: 'video/mp4' } as Record<string, string>)[extension] || 'application/octet-stream'
          return { blob: new Blob([data], { type: mime }), filename }
        })
      ctxWorker.postMessage({ type: 'done', outputs }); return
    }
    if (operation === 'gzip' || operation === 'gunzip') {
      const data = new Uint8Array(await files[0].arrayBuffer())
      const result = operation === 'gzip' ? gzipSync(data) : gunzipSync(data)
      const ext = operation === 'gzip' ? '.gz' : ''
      ctxWorker.postMessage({ type: 'done', outputs: [{ blob: new Blob([result]), filename: (operation === 'gzip' ? files[0].name : files[0].name.replace(/\.gz$/i, '')) + ext }] }); return
    }
    const payload: Record<string, Uint8Array> = {}
    const usedNames = new Set<string>()
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index]
      const baseName = file.name.replace(/[\\/]/g, '_').replace(/^\.+/, '') || `file-${index + 1}`
      let filename = baseName; let suffix = 2
      while (usedNames.has(filename)) { const dot = baseName.lastIndexOf('.'); filename = dot > 0 ? `${baseName.slice(0, dot)}-${suffix}${baseName.slice(dot)}` : `${baseName}-${suffix}`; suffix += 1 }
      usedNames.add(filename)
      payload[filename] = new Uint8Array(await file.arrayBuffer())
    }
    const zipped = zipSync(payload, { level: Math.max(0, Math.min(9, Number(options.level ?? 6))) as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 })
    ctxWorker.postMessage({ type: 'done', outputs: [{ blob: new Blob([zipped], { type: 'application/zip' }), filename: 'fileora-archive.zip' }] })
  } catch (error) {
    ctxWorker.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'Archive processing failed.' })
  }
}
