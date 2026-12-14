export const TOOL_CATEGORIES = [
  { id: 'ai', label: 'AI Studio' },
  { id: 'pdf', label: 'PDF' },
  { id: 'image', label: 'Image' },
  { id: 'video', label: 'Video' },
  { id: 'audio', label: 'Audio' },
  { id: 'dev', label: 'Developer' },
  { id: 'data', label: 'Data' },
  { id: 'text', label: 'Text & Writing' },
  { id: 'security', label: 'Security & Crypto' },
  { id: 'design', label: 'Design & CSS' },
  { id: 'archive', label: 'Archive' },
  { id: 'utilities', label: 'Utilities & Converters' },
]
export const categoryLabel = (id) => TOOL_CATEGORIES.find((c) => c.id === id)?.label || id
export const countByCategory = (tools) => Object.fromEntries(TOOL_CATEGORIES.map((c) => [c.id, tools.filter((t) => t.category === c.id).length]))
