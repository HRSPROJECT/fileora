/// <reference lib="webworker" />
import { convertVideo } from '../utils/videoConvert'

type Request = {
  file: File
  options: { to?: string; quality?: string }
}

const scope = self as unknown as DedicatedWorkerGlobalScope

scope.onmessage = async (event: MessageEvent<Request>) => {
  const { file, options } = event.data
  try {
    const result = await (convertVideo as (f: File, options: Record<string, unknown>) => Promise<{ blob: Blob; ext: string; mime: string }>)(file, {
      ...options,
      onProgress: (progress: { progress?: number; message?: string }) => scope.postMessage({ type: 'progress', ...progress }),
    })
    scope.postMessage({ type: 'done', blob: result.blob, ext: result.ext, mime: result.mime })
  } catch (error) {
    scope.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'Video conversion failed.' })
  }
}
