import { runWorker, type WorkerOutput, type WorkerProgress } from './workerClient'
export const runArchiveInWorker = (files: File[], operation: string, options: Record<string, unknown>, onProgress?: (p: WorkerProgress) => void): Promise<WorkerOutput[]> =>
  runWorker(new Worker(new URL('../workers/archive.worker.ts', import.meta.url), { type: 'module' }), { files, operation, options }, onProgress)
