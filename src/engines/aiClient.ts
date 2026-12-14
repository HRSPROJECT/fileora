import { runWorker, type WorkerOutput, type WorkerProgress } from './workerClient'
export const runAiInWorker = (files: File[], operation: string, options: Record<string, unknown>, onProgress?: (p: WorkerProgress & { stage?: string; detail?: string }) => void): Promise<WorkerOutput[]> =>
  runWorker(new Worker(new URL('../workers/ai.worker.ts', import.meta.url), { type: 'module' }), { files, operation, options }, onProgress as never)
