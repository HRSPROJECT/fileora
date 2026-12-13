import type { ControlField } from '../types'
import { legacyAdapter, workerTool } from '../helpers'

const imageMimes = ['image/']
const quality: ControlField[] = [{ type: 'range', id: 'quality', label: 'Quality', min: 10, max: 95, defaultValue: 80 }]
const maxWidth: ControlField[] = [{ type: 'number', id: 'maxWidth', label: 'Max width', min: 1, defaultValue: 1920, unit: 'px' }]
const format: ControlField[] = [{ type: 'select', id: 'format', label: 'Output format', defaultValue: 'webp', options: [
  { label: 'WebP', value: 'webp' }, { label: 'JPG', value: 'jpg' }, { label: 'PNG', value: 'png' }, { label: 'AVIF', value: 'avif' },
] }]

export const imageTools = [
  workerTool('compress', 'Image Compressor', 'image', 'image-worker', 'compress', imageMimes, quality, ['resize', 'convert', 'image-to-pdf']),
  workerTool('resize', 'Image Resizer', 'image', 'image-worker', 'resize', imageMimes, maxWidth, ['compress', 'convert', 'passport-photo']),
  workerTool('convert', 'Image Converter', 'image', 'image-worker', 'convert', imageMimes, format, ['compress', 'resize', 'image-to-pdf']),
  legacyAdapter('heic-to-jpg', 'HEIC to JPG', 'image', '/heic-to-jpg', ['image/heic', 'image/heif'], ['compress', 'convert']),
  legacyAdapter('jpg-to-pdf', 'JPG to PDF', 'image', '/jpg-to-pdf', ['image/jpeg'], ['image-to-pdf', 'compress']),
  legacyAdapter('png-to-pdf', 'PNG to PDF', 'image', '/png-to-pdf', ['image/png'], ['image-to-pdf', 'compress']),
  legacyAdapter('image-to-pdf', 'Image to PDF', 'image', '/image-to-pdf', imageMimes, ['compress', 'merge-pdf']),
  legacyAdapter('passport-photo', 'Passport Photo', 'image', '/passport-photo', imageMimes, ['resize', 'compress']),
]
