import { Archive, FileText, Image as ImageIcon, Video, Wrench } from 'lucide-react'
import { tools } from '../data/tools'

const iconFor = (category) => {
  if (category === 'image') return <ImageIcon size={22} />
  if (category === 'video') return <Video size={22} />
  if (category === 'pdf') return <FileText size={22} />
  if (category === 'archive') return <Archive size={22} />
  return <Wrench size={22} />
}

const registryTools = [
  { href: '/tools/create-zip', category: 'archive', icon: iconFor('archive'), title: 'Create ZIP', description: 'Bundle files into a ZIP.', formats: 'any' },
  { href: '/tools/extract-zip', category: 'archive', icon: iconFor('archive'), title: 'Extract ZIP', description: 'Extract a ZIP archive.', formats: 'application/zip' },
  { href: '/tools/image-compressor', category: 'image', icon: iconFor('image'), title: 'Image Compressor', description: 'Compress images in a worker.', formats: 'image/' },
  { href: '/video-converter', category: 'video', icon: iconFor('video'), title: 'Video Converter', description: 'Convert any video format.', formats: 'video/' },
]

export const allViewTools = [...tools, ...registryTools].filter(
  (tool, index, list) => list.findIndex((item) => item.href === tool.href) === index,
)

export const byHref = new Map(allViewTools.map((tool) => [tool.href, tool]))
