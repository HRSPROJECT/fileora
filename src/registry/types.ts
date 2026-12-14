export type ToolCategory =
  | 'pdf' | 'image' | 'video' | 'audio' | 'dev' | 'text'
  | 'data' | 'security' | 'archive' | 'design' | 'utilities' | 'ai'

export type EngineId =
  | 'media-worker' | 'image-worker' | 'pdf-worker'
  | 'archive-worker' | 'pure-ts' | 'ai-worker' | 'legacy-adapter'

export type ControlField =
  | { type: 'slider' | 'range'; id: string; label: string; min: number; max: number; step?: number; defaultValue: number; unit?: string }
  | { type: 'number'; id: string; label: string; min?: number; max?: number; step?: number; defaultValue?: number; unit?: string }
  | { type: 'select'; id: string; label: string; options: { label: string; value: string }[]; defaultValue: string }
  | { type: 'toggle'; id: string; label: string; defaultValue: boolean }
  | { type: 'text'; id: string; label: string; placeholder?: string; defaultValue?: string }

export interface MagicSignature {
  mime: string
  /** Hex bytes, with ?? as a single-byte wildcard. */
  bytes: string
  offset?: number
}

export interface ToolSEO {
  metaTitle: string
  metaDescription: string
  howToSteps: string[]
  faqs: { q: string; a: string }[]
  specs: Record<string, string>
}

export interface ToolDefinition {
  id: string
  slug: string
  title: string
  shortDesc: string
  category: ToolCategory
  engine: EngineId
  operation: string
  presetParams?: Record<string, unknown>
  controlsSchema?: ControlField[]
  acceptedMimes: string[]
  magicBytes?: MagicSignature[]
  relatedSlugs?: string[]
  inputMode?: 'file' | 'text' | 'file-or-text'
  uiVariant?: 'split-code' | 'live-generator' | 'color-studio' | 'unit-converter' | 'number-input' | 'date-input' | 'workspace'
  sampleInput?: string
  seo: ToolSEO
  /** Existing React route while a tool is being migrated into the registry. */
  legacyHref?: string
  hideFromDrawer?: boolean
  seoOnly?: boolean
  searchHidden?: boolean
  /** A truthful user-facing processing note for remote model or network dependencies. */
  processingNote?: string
  /** Date the public page content was materially updated (YYYY-MM-DD). */
  lastModified?: string
}
