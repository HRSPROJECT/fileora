type MediaOptions = { to?: string; quality?: string; operation?: string; [key: string]: unknown }

export type MediaResult = { blob: Blob; ext: string; mime: string; notice?: string }

export const runMediaInWorker = (
  file: File,
  options: MediaOptions,
  onProgress?: (progress: { progress?: number; message?: string }) => void,
): Promise<MediaResult> => new Promise((resolve, reject) => {
  const worker = new Worker(new URL('../workers/media.worker.ts', import.meta.url), { type: 'module' })
  const finish = (callback: () => void) => { worker.terminate(); callback() }

  worker.onmessage = (event: MessageEvent) => {
    const data = event.data
    if (data?.type === 'progress') onProgress?.({ progress: data.progress, message: data.message })
    else if (data?.type === 'done') finish(() => resolve({ blob: data.blob, ext: data.ext, mime: data.mime, notice: data.notice }))
    else if (data?.type === 'error') finish(() => reject(new Error(data.message || 'Video conversion failed.')))
  }
  worker.onerror = (event) => finish(() => reject(new Error(event.message || 'Media worker failed.')))
  worker.postMessage({ file, options })
})
