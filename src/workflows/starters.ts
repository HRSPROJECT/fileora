export const STARTER_WORKFLOWS = [
  { name: 'Video for Discord', steps: ['mov-to-mp4', 'compress-video', 'mute-video'] },
  { name: 'Clean & Compress PDF Pack', steps: ['merge-pdf', 'compress-pdf', 'watermark-pdf'] },
  { name: 'E-Commerce Product Photo Prep', steps: ['remove-background', 'resize', 'convert'] },
  { name: 'Scanned Receipt OCR', steps: ['ocr-image-to-text', 'count-words', 'text-to-pdf'] },
  { name: 'CSV to JSON report', steps: ['csv-to-json', 'json-formatter', 'base64-encode'] },
  { name: 'Secure Archive Bundle', steps: ['create-zip', 'sha256-hash'] },
]
