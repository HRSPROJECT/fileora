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
  { href: '/tools/csv-to-json', category: 'data', icon: iconFor('data'), title: 'CSV to JSON', description: 'Convert CSV data to JSON.', formats: 'text/csv' },
  { href: '/tools/json-formatter', category: 'dev', icon: iconFor('dev'), title: 'JSON Formatter', description: 'Format JSON instantly.', formats: 'application/json' },
  { href: '/tools/password-16', category: 'security', icon: iconFor('security'), title: '16-Character Password Generator', description: 'Generate strong passwords.', formats: 'text' },
  { href: '/tools/unit-length-m-to-cm', category: 'utilities', icon: iconFor('utilities'), title: 'Meter to Centimeter Converter', description: 'Convert units.', formats: 'text' },
  { href: '/tools/count-words', category: 'text', icon: iconFor('text'), title: 'Word Counter', description: 'Count words and characters.', formats: 'text' },
  { href: '/tools/qr-code-generator', category: 'design', icon: iconFor('design'), title: 'QR Code Generator', description: 'Generate QR codes.', formats: 'text' },
  { href: '/tools/audio-trimmer', category: 'audio', icon: iconFor('audio'), title: 'Audio Trimmer', description: 'Trim audio locally.', formats: 'audio/' },
  { href: '/tools/remove-background', category: 'ai', icon: iconFor('ai'), title: 'Background Remover', description: 'Remove image backgrounds.', formats: 'image/' },
]

export const allViewTools = [...tools, ...registryTools].filter(
  (tool, index, list) => list.findIndex((item) => item.href === tool.href) === index,
)

export const byHref = new Map(allViewTools.map((tool) => [tool.href, tool]))
