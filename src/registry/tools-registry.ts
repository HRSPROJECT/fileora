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
