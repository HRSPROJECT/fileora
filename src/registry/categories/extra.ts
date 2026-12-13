import type { ToolDefinition } from '../types'
const seo = (title: string) => ({ metaTitle: `${title} — Fileora`, metaDescription: `${title} runs locally in your browser.`, howToSteps: ['Choose a file', 'Configure', 'Run and download'], faqs: [{ q: `Is ${title} free?`, a: 'Yes, and it never uploads your file.' }], specs: { privacy: '100% client-side' } })
export const extraTools: ToolDefinition[] = [
  { id: 'image-compressor', slug: 'image-compressor', title: 'Image Compressor', shortDesc: 'Compress images in a worker.', category: 'image', engine: 'image-worker', operation: 'compress', acceptedMimes: ['image/'], controlsSchema: [{ type: 'range', id: 'quality', label: 'Quality', min: 10, max: 95, defaultValue: 80 }], seo: seo('Image Compressor') },
  { id: 'merge-pdf', slug: 'merge-pdf', title: 'Merge PDF', shortDesc: 'Merge PDFs in a worker.', category: 'pdf', engine: 'pdf-worker', operation: 'merge', acceptedMimes: ['application/pdf'], seo: seo('Merge PDF') },
  { id: 'create-zip', slug: 'create-zip', title: 'Create ZIP', shortDesc: 'Bundle files into a ZIP.', category: 'archive', engine: 'archive-worker', operation: 'create-zip', acceptedMimes: ['*/*'], seo: seo('Create ZIP') },
  { id: 'extract-zip', slug: 'extract-zip', title: 'Extract ZIP', shortDesc: 'Extract a ZIP archive.', category: 'archive', engine: 'archive-worker', operation: 'extract-zip', acceptedMimes: ['application/zip'], seo: seo('Extract ZIP') },
]
