import type { ControlField, EngineId, ToolCategory, ToolDefinition, ToolSEO } from './types'

export const makeSeo = (title: string, description: string, specs: Record<string, string> = {}): ToolSEO => ({
  metaTitle: `${title} — Fileora`,
  metaDescription: description,
  howToSteps: ['Choose a file or paste input', 'Adjust the settings', 'Run and download the result'],
  faqs: [
    { q: `Is ${title} free?`, a: `Yes. ${title} is free and runs locally in your browser.` },
    { q: 'Are my files uploaded?', a: 'No. Processing stays on your device unless you explicitly use P2P Share.' },
  ],
  specs: { privacy: '100% client-side', ...specs },
})

export const defineTool = (tool: Partial<ToolDefinition> & Pick<ToolDefinition, 'id' | 'slug' | 'title' | 'shortDesc' | 'category'>): ToolDefinition => ({
  engine: 'pure-ts',
  operation: 'noop',
  controlsSchema: [],
  acceptedMimes: ['*/*'],
  relatedSlugs: [],
  seo: makeSeo(tool.title, tool.shortDesc),
  ...tool,
})

export const legacyAdapter = (
  id: string,
  title: string,
  category: ToolCategory,
  legacyHref: string,
  acceptedMimes: string[],
  relatedSlugs: string[] = [],
  controlsSchema: ControlField[] = [],
): ToolDefinition => defineTool({
  id,
  slug: id,
  title,
  shortDesc: `${title} — existing specialized Fileora tool.`,
  category,
  engine: 'legacy-adapter',
  operation: 'legacy',
  legacyHref,
  acceptedMimes,
  relatedSlugs,
  controlsSchema,
  seo: makeSeo(title, `${title} keeps its dedicated Fileora interface and runs locally.`),
})

export const workerTool = (
  id: string,
  title: string,
  category: ToolCategory,
  engine: EngineId,
  operation: string,
  acceptedMimes: string[],
  controlsSchema: ControlField[] = [],
  relatedSlugs: string[] = [],
  presetParams: Record<string, unknown> = {},
): ToolDefinition => defineTool({
  id,
  slug: id,
  title,
  shortDesc: `${title} runs locally with the ${engine} engine.`,
  category,
  engine,
  operation,
  acceptedMimes,
  controlsSchema,
  relatedSlugs,
  presetParams,
})

// Shared with scripts/generate-seo.mjs so static pages and React show identical copy.
export { getPersonalizedSeo } from './personalized-copy'
