import { workerTool } from '../helpers'
import type { ControlField } from '../types'
const bgControls: ControlField[] = [
  { type: 'select', id: 'backgroundMode', label: 'Background', defaultValue: 'transparent', options: [{ label: 'Transparent', value: 'transparent' }, { label: 'White', value: 'white' }, { label: 'Black', value: 'black' }, { label: 'Custom', value: 'custom' }] },
  { type: 'text', id: 'customColor', label: 'Custom color', placeholder: '#ffffff', defaultValue: '#ffffff' },
  { type: 'select', id: 'outputFormat', label: 'Output format', defaultValue: 'png', options: [{ label: 'PNG', value: 'png' }, { label: 'WebP', value: 'webp' }] },
]
const langControls: ControlField[] = [{ type: 'select', id: 'language', label: 'OCR language', defaultValue: 'eng', options: [{ label: 'English', value: 'eng' }, { label: 'Hindi', value: 'hin' }, { label: 'Marathi', value: 'mar' }, { label: 'Spanish', value: 'spa' }, { label: 'French', value: 'fra' }, { label: 'German', value: 'deu' }] }]
export const aiTools = [
  workerTool('remove-background', 'Background Remover', 'ai', 'ai-worker', 'remove-background', ['image/jpeg', 'image/png', 'image/webp'], bgControls, ['compress', 'passport-photo']),
  workerTool('white-background-maker', 'White Background Maker', 'ai', 'ai-worker', 'remove-background', ['image/jpeg', 'image/png', 'image/webp'], bgControls, ['passport-photo', 'compress'], { backgroundMode: 'white' }),
  workerTool('transparent-png-maker', 'Transparent PNG Maker', 'ai', 'ai-worker', 'remove-background', ['image/jpeg', 'image/png', 'image/webp'], bgControls, ['compress'], { backgroundMode: 'transparent', outputFormat: 'png' }),
  workerTool('ocr-image-to-text', 'Image to Text OCR', 'ai', 'ai-worker', 'ocr-image-to-text', ['image/'], langControls, ['word-counter', 'image-to-searchable-pdf']),
  workerTool('ocr-pdf-to-text', 'PDF to Text OCR', 'ai', 'ai-worker', 'ocr-pdf-to-text', ['application/pdf'], langControls, ['word-counter', 'text-to-pdf']),
  workerTool('image-to-searchable-pdf', 'Image to Searchable PDF', 'ai', 'ai-worker', 'image-to-searchable-pdf', ['image/'], langControls, ['compress-pdf', 'merge-pdf']),
  workerTool('audio-to-text', 'Audio to Text', 'ai', 'ai-worker', 'audio-to-text', ['audio/'], [], ['word-counter']),
  workerTool('video-to-subtitles', 'Video to Subtitles', 'ai', 'ai-worker', 'video-to-subtitles', ['video/'], [], ['word-counter']),
]
