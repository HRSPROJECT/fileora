import type { ToolDefinition, ToolCategory } from '../types'

const legacy = (slug: string, title: string, category: ToolCategory, legacyHref: string): ToolDefinition => ({
  id: slug,
  slug,
  title,
  shortDesc: `${title} — existing Fileora tool.`,
  category,
  engine: 'pure-ts',
  operation: 'legacy',
  legacyHref,
  acceptedMimes: category === 'pdf' ? ['application/pdf'] : category === 'image' ? ['image/'] : ['video/'],
  seo: {
    metaTitle: `${title} — Fileora`,
    metaDescription: `${title} runs locally in your browser with no uploads.`,
    howToSteps: ['Choose a file', 'Adjust settings', 'Process and download'],
    faqs: [{ q: `Is ${title} free?`, a: 'Yes, it is free and runs locally in your browser.' }],
    specs: { privacy: '100% client-side' },
  },
})

export const legacyTools: ToolDefinition[] = [
  ...([
    ['compress', 'Image Compressor'], ['resize', 'Image Resizer'], ['convert', 'Image Converter'],
    ['heic-to-jpg', 'HEIC to JPG'], ['jpg-to-pdf', 'JPG to PDF'], ['png-to-pdf', 'PNG to PDF'],
    ['image-to-pdf', 'Image to PDF'], ['passport-photo', 'Passport Photo'],
  ] as const).map(([slug, title]) => legacy(slug, title, 'image', `/${slug}`)),
  ...([
    ['compress-pdf', 'PDF Compressor'], ['merge-pdf', 'Merge PDF'], ['split-pdf', 'Split PDF'],
    ['pdf-to-word', 'PDF to Word'], ['word-to-pdf', 'Word to PDF'], ['resize-pdf', 'Resize PDF'],
    ['crop-pdf', 'Crop PDF'], ['rotate-pdf', 'Rotate PDF'], ['number-pdf', 'Add Page Numbers'],
    ['sign-pdf', 'Sign PDF'], ['protect-pdf', 'Protect PDF'], ['unlock-pdf', 'Unlock PDF'],
    ['watermark-pdf', 'Watermark PDF'], ['pdf-to-jpg', 'PDF to JPG'],
  ] as const).map(([slug, title]) => legacy(slug, title, 'pdf', `/${slug}`)),
  ...([
    ['compress-video', 'Video Compressor'], ['mp4-to-mp3', 'MP4 to MP3'], ['trim-video', 'Trim Video'],
    ['merge-video', 'Merge Video'], ['mov-to-mp3', 'MOV to MP3'], ['repeat-video', 'Video Repeater'],
  ] as const).map(([slug, title]) => legacy(slug, title, 'video', `/${slug}`)),
]
