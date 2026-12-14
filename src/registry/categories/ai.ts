import { workerTool } from '../helpers'
import type { ControlField } from '../types'
const bgControls: ControlField[] = [
  { type: 'select', id: 'backgroundMode', label: 'Background', defaultValue: 'transparent', options: [{ label: 'Transparent', value: 'transparent' }, { label: 'White', value: 'white' }, { label: 'Black', value: 'black' }, { label: 'Custom', value: 'custom' }] },
  { type: 'text', id: 'customColor', label: 'Custom color', placeholder: '#ffffff', defaultValue: '#ffffff' },
  { type: 'select', id: 'outputFormat', label: 'Output format', defaultValue: 'png', options: [{ label: 'PNG', value: 'png' }, { label: 'WebP', value: 'webp' }] },
]
const langControls: ControlField[] = [{ type: 'select', id: 'language', label: 'OCR language', defaultValue: 'eng', options: [{ label: 'English', value: 'eng' }, { label: 'Hindi', value: 'hin' }, { label: 'Marathi', value: 'mar' }, { label: 'Spanish', value: 'spa' }, { label: 'French', value: 'fra' }, { label: 'German', value: 'deu' }] }]
const speechControls: ControlField[] = [{ type: 'select', id: 'language', label: 'Speech language', defaultValue: 'en', options: [{ label: 'English', value: 'en' }, { label: 'Hindi', value: 'hi' }, { label: 'Spanish', value: 'es' }, { label: 'French', value: 'fr' }, { label: 'German', value: 'de' }, { label: 'Italian', value: 'it' }, { label: 'Portuguese', value: 'pt' }, { label: 'Japanese', value: 'ja' }, { label: 'Chinese', value: 'zh' }] }]
export const aiTools = [
  {
    ...workerTool('remove-background', 'Background Remover', 'ai', 'ai-worker', 'remove-background', ['image/jpeg', 'image/png', 'image/webp'], bgControls, ['compress', 'passport-photo']),
    lastModified: '2026-12-14',
    seo: {
      metaTitle: 'Free AI Background Remover Online | Fileora',
      metaDescription: 'Remove or replace a photo background with a transparent PNG or WebP. Free AI background remover for JPG, PNG, and WebP images; processed in your browser.',
      howToSteps: [
        'Choose a JPG, PNG, or WebP photo with a clear subject.',
        'Wait for the AI model to load, then choose transparent, white, black, or a custom background.',
        'Preview and download the cutout as a PNG or WebP image.',
      ],
      faqs: [
        { q: 'Is this background remover free?', a: 'Yes. You can remove or replace image backgrounds without an account or subscription.' },
        { q: 'Why can the first background removal take longer?', a: 'The browser may need to load the AI model the first time. Model loading and image processing can take a little while, especially on slower devices.' },
        { q: 'Are my photos uploaded?', a: 'No. The image is processed in your browser and is not uploaded to Fileora. The browser may need an internet connection to load the AI model the first time.' },
        { q: 'Which image formats can I use?', a: 'Upload JPG, PNG, or WebP. The cutout can be saved as PNG or WebP.' },
        { q: 'Can I add a white or custom background?', a: 'Yes. Choose transparent, white, black, or a custom color before downloading.' },
      ],
      specs: { processing: 'In your browser', uploads: 'No image upload', output: 'PNG or WebP' },
    },
  },
  workerTool('white-background-maker', 'White Background Maker', 'ai', 'ai-worker', 'remove-background', ['image/jpeg', 'image/png', 'image/webp'], bgControls, ['passport-photo', 'compress'], { backgroundMode: 'white' }),
  workerTool('transparent-png-maker', 'Transparent PNG Maker', 'ai', 'ai-worker', 'remove-background', ['image/jpeg', 'image/png', 'image/webp'], bgControls, ['compress'], { backgroundMode: 'transparent', outputFormat: 'png' }),
  { ...workerTool('ocr-image-to-text', 'Image to Text OCR', 'ai', 'ai-worker', 'ocr-image-to-text', ['image/'], langControls, ['word-counter', 'image-to-searchable-pdf']), processingNote: 'The OCR model loads from a third-party CDN. Your image is processed in your browser after the model loads.' },
  { ...workerTool('ocr-pdf-to-text', 'PDF to Text OCR', 'ai', 'ai-worker', 'ocr-pdf-to-text', ['application/pdf'], langControls, ['word-counter', 'text-to-pdf']), processingNote: 'Scanned pages use an OCR model loaded from a third-party CDN. Your PDF is processed in your browser after the model loads.' },
  workerTool('image-to-searchable-pdf', 'Image to Searchable PDF', 'ai', 'ai-worker', 'image-to-searchable-pdf', ['image/'], langControls, ['compress-pdf', 'merge-pdf']),
  { ...workerTool('audio-to-text', 'Audio to Text', 'ai', 'ai-worker', 'audio-to-text', ['audio/'], speechControls, ['word-counter']), processingNote: 'The multilingual speech model loads from a third-party CDN. Audio is processed in your browser after the model loads.' },
  { ...workerTool('video-to-subtitles', 'Video to Subtitles', 'ai', 'ai-worker', 'video-to-subtitles', ['video/'], speechControls, ['word-counter']), processingNote: 'The multilingual speech model loads from a third-party CDN. Video audio is processed in your browser after the model loads.' },
]
