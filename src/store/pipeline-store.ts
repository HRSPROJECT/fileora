export type PipelineOutput = {
  sourceToolId: string
  blobs: Blob[]
  names: string[]
  mimeType: string
  createdAt: number
}

type Listener = (output: PipelineOutput | null) => void

let current: PipelineOutput | null = null
let handoff: { files: File[]; targetSlug: string } | null = null
const listeners = new Set<Listener>()

const emit = () => listeners.forEach((listener) => listener(current))

export const pipelineStore = {
  get: () => current,
  set: (output: Omit<PipelineOutput, 'createdAt'>) => {
    current = { ...output, createdAt: Date.now() }
    emit()
    return current
  },
  clear: () => {
    current = null
    emit()
  },
  setHandoff: (files: File[], targetSlug: string) => { handoff = { files, targetSlug } },
  takeHandoff: (targetSlug: string) => {
    if (!handoff || handoff.targetSlug !== targetSlug) return []
    const files = handoff.files
    handoff = null
    return files
  },
  subscribe: (listener: Listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}

export const createObjectUrl = (blob: Blob) => URL.createObjectURL(blob)
