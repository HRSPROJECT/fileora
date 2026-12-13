import type { ControlField } from '../types'
import { legacyAdapter, workerTool } from '../helpers'

const pdfMimes = ['application/pdf']
const target: ControlField[] = [{ type: 'select', id: 'target', label: 'Target size', defaultValue: '200kb', options: [
  { label: '100 KB', value: '100kb' }, { label: '200 KB', value: '200kb' }, { label: '500 KB', value: '500kb' }, { label: '1 MB', value: '1mb' },
] }]
const rotate: ControlField[] = [{ type: 'select', id: 'angle', label: 'Rotation', defaultValue: '90', options: [
  { label: '90°', value: '90' }, { label: '180°', value: '180' }, { label: '270°', value: '270' },
] }]

export const pdfTools = [
  workerTool('compress-pdf', 'Compress PDF', 'pdf', 'pdf-worker', 'compress', pdfMimes, target, ['merge-pdf', 'split-pdf', 'pdf-to-jpg']),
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
