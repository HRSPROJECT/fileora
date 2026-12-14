import type { ControlField } from '../types'
import { legacyAdapter, workerTool } from '../helpers'

const pdfMimes = ['application/pdf']
const rotate: ControlField[] = [{ type: 'select', id: 'angle', label: 'Rotation', defaultValue: '90', options: [
  { label: '90°', value: '90' }, { label: '180°', value: '180' }, { label: '270°', value: '270' },
] }]
const pages: ControlField[] = [{ type: 'text', id: 'pages', label: 'Pages or ranges', placeholder: '1, 3-5, 8', defaultValue: '1' }]
const splitEvery: ControlField[] = [{ type: 'number', id: 'every', label: 'Pages per file', min: 1, max: 100, defaultValue: 2 }]

export const pdfTools = [
  legacyAdapter('compress-pdf', 'Compress PDF', 'pdf', '/compress-pdf', pdfMimes, ['merge-pdf', 'split-pdf', 'pdf-to-jpg']),
  workerTool('merge-pdf', 'Merge PDF', 'pdf', 'pdf-worker', 'merge', pdfMimes, [], ['compress-pdf', 'split-pdf', 'watermark-pdf']),
  workerTool('split-pdf', 'Split PDF', 'pdf', 'pdf-worker', 'split', pdfMimes, [], ['merge-pdf', 'compress-pdf']),
  workerTool('rotate-pdf', 'Rotate PDF', 'pdf', 'pdf-worker', 'rotate', pdfMimes, rotate, ['crop-pdf', 'resize-pdf']),
  legacyAdapter('number-pdf', 'Add Page Numbers', 'pdf', '/number-pdf', pdfMimes, ['watermark-pdf', 'sign-pdf']),
  legacyAdapter('watermark-pdf', 'Watermark PDF', 'pdf', '/watermark-pdf', pdfMimes, ['number-pdf', 'sign-pdf']),
  legacyAdapter('crop-pdf', 'Crop PDF', 'pdf', '/crop-pdf', pdfMimes, ['resize-pdf', 'rotate-pdf']),
  legacyAdapter('resize-pdf', 'Resize PDF', 'pdf', '/resize-pdf', pdfMimes, ['crop-pdf', 'rotate-pdf']),
  legacyAdapter('pdf-to-jpg', 'PDF to JPG', 'pdf', '/pdf-to-jpg', pdfMimes, ['compress-pdf', 'pdf-to-word']),
  legacyAdapter('pdf-to-word', 'PDF to Word', 'pdf', '/pdf-to-word', pdfMimes, ['word-to-pdf', 'compress-pdf']),
  legacyAdapter('word-to-pdf', 'Word to PDF', 'pdf', '/word-to-pdf', ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'], ['pdf-to-word', 'compress-pdf']),
  legacyAdapter('sign-pdf', 'Sign PDF', 'pdf', '/sign-pdf', pdfMimes, ['protect-pdf', 'watermark-pdf']),
  legacyAdapter('protect-pdf', 'Protect PDF', 'pdf', '/protect-pdf', pdfMimes, ['unlock-pdf', 'sign-pdf']),
  legacyAdapter('unlock-pdf', 'Unlock PDF', 'pdf', '/unlock-pdf', pdfMimes, ['protect-pdf', 'compress-pdf']),
]


const conversionSpecs = [
  ['pdf-to-png','PDF to PNG','pdf-to-image',{format:'png'}], ['pdf-to-webp','PDF to WebP','pdf-to-image',{format:'webp'}],
  ['webp-to-pdf','WebP to PDF','images-to-pdf',{format:'webp'}], ['bmp-to-pdf','BMP to PDF','images-to-pdf',{format:'bmp'}],
  ['tiff-to-pdf','TIFF to PDF','images-to-pdf',{format:'tiff'}], ['text-to-pdf','Text to PDF','text-to-pdf',{}],
  ['markdown-to-pdf','Markdown to PDF','text-to-pdf',{markdown:true}], ['extract-text-pdf','Extract Text from PDF','extract-text',{}],
  ['extract-images-pdf','Export PDF Pages as Images','pdf-to-image',{format:'png'}], ['pdf-to-image-zip','PDF Pages to Images ZIP','pdf-to-image',{zip:true}],
  ['pdf-to-png-1','PDF to PNG 150 DPI','pdf-to-image',{format:'png',dpi:150}], ['pdf-to-png-2','PDF to PNG 300 DPI','pdf-to-image',{format:'png',dpi:300}],
  ['pdf-to-webp-1','PDF to WebP 150 DPI','pdf-to-image',{format:'webp',dpi:150}], ['pdf-to-webp-2','PDF to WebP 300 DPI','pdf-to-image',{format:'webp',dpi:300}],
  ['pdf-to-jpg-zip','PDF to JPG ZIP','pdf-to-image',{format:'jpg',zip:true}],
] as const
const utilitySpecs = [
  ['delete-pages','Delete PDF Pages','delete-pages',{}], ['extract-pages','Extract PDF Pages','extract-pages',{}],
  ['reverse-pages','Reverse PDF Pages','reverse-pages',{}], ['duplicate-pages','Duplicate PDF Pages','duplicate-pages',{}],
  ['flatten-pdf','Flatten PDF','flatten-pdf',{}], ['strip-pdf-metadata','Remove PDF Metadata','strip-metadata',{}],
  ['inspect-pdf','PDF Metadata Inspector','inspect-metadata',{}], ['split-every-n','Split PDF Every N Pages','split-every-n',{every:1}],
  ['compress-100kb','Compress PDF to 100KB','compress',{target:'100kb'}], ['compress-200kb','Compress PDF to 200KB','compress',{target:'200kb'}],
  ['compress-500kb','Compress PDF to 500KB','compress',{target:'500kb'}], ['compress-1mb','Compress PDF to 1MB','compress',{target:'1mb'}],
  ['delete-pages-2','Remove PDF Pages','delete-pages',{}], ['extract-pages-2','Extract Specific Pages','extract-pages',{}],
  ['reverse-pages-2','Reverse Page Order','reverse-pages',{}], ['duplicate-pages-2','Duplicate PDF Pages Pro','duplicate-pages',{}],
  ['flatten-pdf-2','Flatten PDF Pro','flatten-pdf',{}], ['strip-metadata-2','Strip PDF Metadata','strip-metadata',{}],
  ['inspect-pdf-2','PDF Page Count Inspector','inspect-metadata',{}], ['split-every-1','Split Every 1 Page','split-every-n',{every:1}],
  ['split-every-2','Split Every 2 Pages','split-every-n',{every:2}], ['split-every-5','Split Every 5 Pages','split-every-n',{every:5}],
  ['split-every-10','Split Every 10 Pages','split-every-n',{every:10}], ['compress-100kb-2','PDF to 100KB','compress',{target:'100kb'}],
  ['compress-200kb-2','PDF to 200KB','compress',{target:'200kb'}], ['compress-500kb-2','PDF to 500KB','compress',{target:'500kb'}],
  ['compress-1mb-2','PDF to 1MB','compress',{target:'1mb'}], ['pdf-inspector','PDF Inspector','inspect-metadata',{}],
  ['pdf-cleaner','PDF Metadata Cleaner','strip-metadata',{}], ['pdf-page-extractor','PDF Page Extractor','extract-pages',{}],
] as const
pdfTools.push(
  ...conversionSpecs.map(([id,title,operation,presetParams]) => ({
    ...workerTool(id,title,'pdf','pdf-worker',operation, operation === 'images-to-pdf' ? ['image/'] : operation === 'text-to-pdf' ? ['text/plain'] : ['application/pdf'], [], ['compress-pdf','merge-pdf'], presetParams),
    ...(operation === 'text-to-pdf' ? { inputMode: 'text' as const } : {}),
  })),
  ...utilitySpecs.map(([id,title,operation,presetParams]) => workerTool(id,title,'pdf','pdf-worker',operation,['application/pdf'], operation === 'delete-pages' || operation === 'extract-pages' ? pages : operation === 'split-every-n' ? splitEvery : [], ['compress-pdf','split-pdf'], presetParams)),
)
