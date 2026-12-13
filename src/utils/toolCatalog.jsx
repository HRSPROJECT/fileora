import { Archive, FileText, Image as ImageIcon, Video, Wrench } from 'lucide-react'
import { tools } from '../data/tools'
import { toolsRegistry } from '../registry/tools-registry'

const iconFor = (category) => {
  if (category === 'image') return <ImageIcon size={22} />
  if (category === 'video') return <Video size={22} />
  if (category === 'pdf') return <FileText size={22} />
  if (category === 'archive') return <Archive size={22} />
  return <Wrench size={22} />
}

const registryTools = toolsRegistry.map((tool) => ({
  href: tool.legacyHref || `/tools/${tool.slug}`,
  category: tool.category,
  icon: iconFor(tool.category),
  title: tool.title,
  description: tool.shortDesc,
  formats: Object.values(tool.seo.specs || {}).join(' · '),
}))

export const allViewTools = [...tools, ...registryTools].filter(
  (tool, index, list) => list.findIndex((item) => item.href === tool.href) === index,
)

export const byHref = new Map(allViewTools.map((tool) => [tool.href, tool]))
