export const STARTER_WORKFLOWS = [
  { name: 'Video ready for sharing', steps: ['mov-to-mp4', 'compress-video', 'mute-video'] },
  { name: 'PDF polished', steps: ['merge-pdf', 'compress-pdf', 'watermark-pdf'] },
  { name: 'Product photo pipeline', steps: ['remove-background', 'resize', 'convert'] },
  { name: 'OCR to document', steps: ['ocr-image-to-text', 'count-words', 'text-to-pdf'] },
  { name: 'CSV to JSON report', steps: ['csv-to-json', 'json-formatter', 'base64-encode'] },
  { name: 'Secure bundle', steps: ['create-zip', 'sha256-hash'] },
]
