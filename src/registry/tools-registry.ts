import type { ToolCategory, ToolDefinition } from './types'
import { videoTools } from './categories/video'
import { pdfTools } from './categories/pdf'
import { imageTools } from './categories/image'
import { legacyTools } from './categories/legacy'
import { extraTools } from './categories/extra'
import { utilityTools } from './categories/utilities'

export const toolsRegistry: ToolDefinition[] = [...pdfTools, ...imageTools, ...videoTools, ...legacyTools, ...extraTools, ...utilityTools]

const bySlug = new Map(toolsRegistry.map((tool) => [tool.slug, tool]))
const byId = new Map(toolsRegistry.map((tool) => [tool.id, tool]))

export const getToolBySlug = (slug: string) => bySlug.get(slug)
export const getToolById = (id: string) => byId.get(id)

export const toolsByCategory = (category: ToolCategory) =>
  toolsRegistry.filter((tool) => tool.category === category)

export const relatedTools = (tool: ToolDefinition) =>
  (tool.relatedSlugs || []).map(getToolBySlug).filter((item): item is ToolDefinition => Boolean(item))
