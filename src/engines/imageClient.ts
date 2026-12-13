import { runWorker, type WorkerOutput, type WorkerProgress } from './workerClient'
export const runImageInWorker = (file: File, operation: string, options: Record<string, unknown>, onProgress?: (p: WorkerProgress) => void): Promise<WorkerOutput[]> =>
  runWorker(new Worker(new URL('../workers/image.worker.ts', import.meta.url), { type: 'module' }), { file, operation, options }, onProgress)
