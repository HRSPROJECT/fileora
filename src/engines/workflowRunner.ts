import { getToolBySlug, toolsRegistry } from '../registry/tools-registry'
import type { ToolDefinition } from '../registry/types'

export type WorkflowStep = { slug: string; params?: Record<string, unknown> }
export type StepStatus = 'pending' | 'running' | 'completed' | 'error'
export type StepEvent = { index: number; slug: string; status: StepStatus; progress?: number; durationMs?: number; outputBytes?: number; message?: string }

const toFiles = (items: { name: string; blob: Blob }[]) => items.map((item) => new File([item.blob], item.name, { type: item.blob.type || 'application/octet-stream' }))

export const outputMimeForTool = (tool: ToolDefinition): string => {
  const p = tool.presetParams || {}
  if (tool.category === 'pdf') return 'application/pdf'
  if (tool.category === 'archive') return 'application/zip'
  if (tool.category === 'image') return `image/${String(p.format || 'webp').replace('jpg', 'jpeg')}`
  if (tool.category === 'video') return `video/${String(p.to || 'mp4')}`
  if (tool.category === 'audio') return `audio/${String(p.format || p.to || 'mpeg')}`
  if (tool.slug.includes('json')) return 'application/json'
  return 'text/plain'
}

const accepts = (tool: ToolDefinition, mime: string) => tool.acceptedMimes.some((m) => m === '*/*' || m === mime || (m.endsWith('/') && mime.startsWith(m)) || (m === 'image/' && mime.startsWith('image/')))

export const compatibleNextTools = (previousSlug?: string): ToolDefinition[] => {
  const previous = previousSlug ? getToolBySlug(previousSlug) : null
  if (!previous) return toolsRegistry
  const mime = outputMimeForTool(previous)
  return toolsRegistry.filter((tool) => tool.slug !== previous.slug && accepts(tool, mime))
}

async function executeTool(tool: ToolDefinition, files: File[], params: Record<string, unknown>, onProgress?: (p: number) => void) {
  const merged = { ...(tool.presetParams || {}), ...params }
  if (tool.engine === 'pure-ts') {
    const { runPureTsTool } = await import('./pureTsEngine')
    const out: { name: string; blob: Blob }[] = []
    for (let i = 0; i < files.length; i++) {
      const text = await files[i].text()
      const result = await runPureTsTool(tool, merged, text)
      const ext = tool.slug.includes('json') ? 'json' : 'txt'
      out.push({ name: files[i].name.replace(/\.[^.]+$/, '') + `.${ext}`, blob: new Blob([result], { type: ext === 'json' ? 'application/json' : 'text/plain' }) })
      onProgress?.(Math.round(((i + 1) / files.length) * 100))
    }
    return out
  }
  if (tool.engine === 'media-worker') {
    const { runMediaInWorker } = await import('./mediaClient')
    const out: { name: string; blob: Blob }[] = []
    for (let i = 0; i < files.length; i++) {
      const result = await runMediaInWorker(files[i], { operation: tool.operation, ...merged }, ({ progress }) => onProgress?.(Math.round(((i + ((progress || 0) / 100)) / files.length) * 100)))
      out.push({ name: `${files[i].name.replace(/\.[^/.]+$/, '')}.${result.ext}`, blob: result.blob })
    }
    return out
  }
  if (tool.engine === 'image-worker') {
    const { runImageInWorker } = await import('./imageClient')
    const out: { name: string; blob: Blob }[] = []
    for (const file of files) out.push(...(await runImageInWorker(file, tool.operation, merged, ({ progress }) => onProgress?.(progress || 0))).map((item) => ({ name: item.filename, blob: item.blob })))
    return out
  }
  if (tool.engine === 'pdf-worker') {
    const { runPdfInWorker } = await import('./pdfClient')
    return (await runPdfInWorker(files, tool.operation, merged, ({ progress }) => onProgress?.(progress || 0))).map((item) => ({ name: item.filename, blob: item.blob }))
  }
  if (tool.engine === 'archive-worker') {
    const { runArchiveInWorker } = await import('./archiveClient')
    return (await runArchiveInWorker(files, tool.operation, merged, ({ progress }) => onProgress?.(progress || 0))).map((item) => ({ name: item.filename, blob: item.blob }))
  }
  if (tool.engine === 'ai-worker') {
    const { runAiInWorker } = await import('./aiClient')
    return (await runAiInWorker(files, tool.operation, merged, ({ progress }) => onProgress?.(progress || 0))).map((item) => ({ name: item.filename, blob: item.blob }))
  }
  throw new Error(`${tool.title} is a legacy tool and cannot run inside a pipeline yet.`)
}

export const runWorkflow = async (files: File[], steps: WorkflowStep[], onStep?: (event: StepEvent) => void) => {
  let current = files
  const stepOutputs: File[][] = []
  const started = performance.now()
  for (let index = 0; index < steps.length; index++) {
    const step = steps[index]
    const tool = getToolBySlug(step.slug)
    if (!tool) throw new Error(`Unknown workflow step: ${step.slug}`)
    const stepStart = performance.now()
    onStep?.({ index, slug: step.slug, status: 'running', progress: 0 })
    try {
      const outputs = await executeTool(tool, current, step.params || {}, (progress) => onStep?.({ index, slug: step.slug, status: 'running', progress }))
      current = toFiles(outputs)
      stepOutputs.push(current)
      const bytes = outputs.reduce((sum, item) => sum + item.blob.size, 0)
      onStep?.({ index, slug: step.slug, status: 'completed', progress: 100, durationMs: Math.round(performance.now() - stepStart), outputBytes: bytes })
    } catch (error) {
      onStep?.({ index, slug: step.slug, status: 'error', message: error instanceof Error ? error.message : 'Step failed.' })
      throw error
    }
  }
  return { files: current, durationMs: Math.round(performance.now() - started), stepOutputs }
}
