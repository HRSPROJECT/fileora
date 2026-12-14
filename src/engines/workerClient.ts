export type WorkerOutput = { blob: Blob; filename: string }
export type WorkerProgress = { progress?: number; message?: string; detail?: string; stage?: string }

export const runWorker = (
  worker: Worker,
  payload: Record<string, unknown>,
  onProgress?: (progress: WorkerProgress) => void,
): Promise<WorkerOutput[]> => new Promise((resolve, reject) => {
  const done = (fn: () => void) => { worker.terminate(); fn() }
  worker.onmessage = (event) => {
    const data = event.data
    if (data?.type === 'progress' || data?.type === 'stage') onProgress?.(data)
    else if (data?.type === 'done') done(() => resolve(data.outputs || [{ blob: data.blob, filename: data.filename }]))
    else if (data?.type === 'error') done(() => reject(new Error(data.message)))
  }
  worker.onerror = (event) => done(() => reject(new Error(event.message || 'Worker failed.')))
  worker.postMessage(payload)
})
