import type { ToolCategory, ToolDefinition } from './types'
import { videoTools } from './categories/video'
import { pdfTools } from './categories/pdf'
import { imageTools } from './categories/image'
import { legacyTools } from './categories/legacy'
import { extraTools } from './categories/extra'
import { utilityTools } from './categories/utilities'
import { devTools } from './categories/dev'
import { dataTools } from './categories/data'
import { textTools } from './categories/text'
import { securityTools } from './categories/security'
import { designTools } from './categories/design'
import { audioTools } from './categories/audio'
import { aiTools } from './categories/ai'

const FLAGSHIP_SLUGS = new Set(['video-converter','compress-video','video-compressor','video-resizer','trim-video','merge-video','repeat-video','mp4-to-mp3','mov-to-mp3','compress-pdf','merge-pdf','split-pdf','pdf-to-jpg','compress','resize','convert','csv-to-json','json-formatter'])
const isClone = (tool: ToolDefinition) => {
  const slug = tool.slug
  if (FLAGSHIP_SLUGS.has(slug)) return false
  if (slug.startsWith('unit-')) return true
  if (slug.startsWith('image-') && slug.includes('-to-')) return true
  if (/instagram|youtube|linkedin|twitter|facebook|pinterest|tiktok|favicon-|app-icon|whatsapp-dp|telegram-dp|discord-avatar|github-avatar|zoom-background|teams-background|shopify|etsy/.test(slug)) return true
  if (/resize-(1080p|720p|480p|360p)|resize-video|video-(720p|1080p|480p|360p)-resizer|rotate-video|speed-|inspector|mute-video-2|discord-10mb|whatsapp-video|email-25mb/.test(slug)) return true
  if (/compress-(100kb|200kb|500kb|1mb)/.test(slug) || /pdf-to-(png|webp)-[0-9]/.test(slug) || /compress-pdf-(100kb|200kb|500kb|1mb)/.test(slug)) return true
  if (tool.presetParams && ('format' in tool.presetParams || 'to' in tool.presetParams) && slug.includes('-to-') && !FLAGSHIP_SLUGS.has(slug)) return true
  return false
}
export const toolsRegistry: ToolDefinition[] = [...pdfTools, ...imageTools, ...videoTools, ...legacyTools, ...extraTools, ...utilityTools, ...devTools, ...dataTools, ...textTools, ...securityTools, ...designTools, ...audioTools, ...aiTools].map((tool) => (isClone(tool) ? { ...tool, hideFromDrawer: true, seoOnly: true } : tool))

const bySlug = new Map(toolsRegistry.map((tool) => [tool.slug, tool]))
const byId = new Map(toolsRegistry.map((tool) => [tool.id, tool]))

export const getToolBySlug = (slug: string) => bySlug.get(slug)
export const getToolById = (id: string) => byId.get(id)

export const toolsByCategory = (category: ToolCategory) =>
  toolsRegistry.filter((tool) => tool.category === category)

export const relatedTools = (tool: ToolDefinition) =>
  (tool.relatedSlugs || []).map(getToolBySlug).filter((item): item is ToolDefinition => Boolean(item))

const NEXT_BY_MIME: Record<string, string[]> = {
  'application/pdf': ['compress-pdf', 'merge-pdf', 'sign-pdf', 'pdf-to-jpg'],
  'image/': ['compress', 'resize', 'image-to-pdf', 'remove-background'],
  'video/': ['compress-video', 'trim-video', 'video-converter', 'video-to-subtitles'],
  'audio/': ['audio-compressor', 'audio-trimmer', 'audio-converter', 'audio-to-text'],
  'text/': ['word-counter', 'json-formatter', 'csv-to-json', 'text-to-pdf'],
  'application/json': ['json-formatter', 'word-counter', 'csv-to-json'],
  'application/zip': ['extract-zip', 'file-compressor', 'file-converter'],
}

const outputMime = (file: File) => {
  if (file.type) return file.type
  const ext = file.name.split('.').pop()?.toLowerCase()
  if (ext === 'pdf') return 'application/pdf'
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'heic'].includes(ext || '')) return 'image/'
  if (['mp4', 'mov', 'webm', 'mkv', 'avi'].includes(ext || '')) return 'video/'
  if (['mp3', 'wav', 'm4a', 'ogg', 'flac'].includes(ext || '')) return 'audio/'
  if (['txt', 'srt', 'vtt', 'csv', 'tsv'].includes(ext || '')) return 'text/plain'
  if (ext === 'json') return 'application/json'
  return 'application/octet-stream'
}

const acceptsOutput = (tool: ToolDefinition, file: File) => {
  const mime = outputMime(file)
  return tool.acceptedMimes.some((pattern) =>
    pattern === '*' || pattern === '*/*' || pattern === mime ||
    (pattern.endsWith('/') && mime.startsWith(pattern)) ||
    (pattern === 'image/' && mime.startsWith('image/')),
  )
}

/** Curated, MIME-compatible next steps for registry outputs. */
export const getRegistryContinueTools = (tool: ToolDefinition, files: File[], limit = 4) => {
  if (!files.length) return []
  const mimeKeys = new Set(files.map(outputMime).flatMap((mime) => {
    const keys = [mime]
    if (mime.startsWith('image/')) keys.push('image/')
    if (mime.startsWith('video/')) keys.push('video/')
    if (mime.startsWith('audio/')) keys.push('audio/')
    if (mime.startsWith('text/')) keys.push('text/')
    return keys
  }))
  const fallback = [...mimeKeys].flatMap((mime) => NEXT_BY_MIME[mime] || [])
  const seen = new Set<string>([tool.slug])
  const compatible = (slugs: string[]) => {
    const next: ToolDefinition[] = []
    for (const slug of slugs) {
      if (seen.has(slug)) continue
      seen.add(slug)
      const candidate = getToolBySlug(slug)
      if (!candidate || candidate.hideFromDrawer || candidate.seoOnly) continue
      if (!files.every((file) => acceptsOutput(candidate, file))) continue
      next.push(candidate)
      if (next.length === limit) break
    }
    return next
  }
  const explicit = compatible(tool.relatedSlugs || [])
  return explicit.length ? explicit : compatible(fallback)
}
