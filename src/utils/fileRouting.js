import { readMagicBytes } from './magic-bytes'

// Routing for the homepage "Drop anything" card.
// Instead of jumping straight to one tool, we return a ranked list of
// tools that can handle the dropped files so the user can choose.

const EXT_KIND = {
  pdf: 'pdf',
  jpg: 'image', jpeg: 'image', png: 'image', webp: 'image', avif: 'image',
  gif: 'image', bmp: 'image', tiff: 'image', svg: 'image', heic: 'heic', heif: 'heic',
  mp4: 'video', mov: 'mov', webm: 'video', mkv: 'video', avi: 'video', m4v: 'video',
  mp3: 'audio', wav: 'audio', m4a: 'audio', ogg: 'audio',
  doc: 'doc', docx: 'doc',
  csv: 'data', json: 'data', xlsx: 'data',
  zip: 'archive',
}

const TOOLS = {
  'compress-pdf': { route: '/compress-pdf', toolId: 'compress-pdf', label: 'Compress PDF', hint: 'Shrink the file, keep the quality' },
  'merge-pdf': { route: '/merge-pdf', toolId: 'merge-pdf', label: 'Merge PDFs', hint: 'Combine files into one document' },
  'split-pdf': { route: '/split-pdf', toolId: 'split-pdf', label: 'Split PDF', hint: 'Extract pages into separate files' },
  'pdf-to-jpg': { route: '/pdf-to-jpg', toolId: 'pdf-to-jpg', label: 'PDF to JPG', hint: 'Turn pages into images' },
  'pdf-to-word': { route: '/pdf-to-word', toolId: 'pdf-to-word', label: 'PDF to Word', hint: 'Editable .docx output' },
  'rotate-pdf': { route: '/rotate-pdf', toolId: 'rotate-pdf', label: 'Rotate PDF', hint: 'Fix sideways pages' },
  'protect-pdf': { route: '/protect-pdf', toolId: 'protect-pdf', label: 'Protect PDF', hint: 'Add a password' },
  'unlock-pdf': { route: '/unlock-pdf', toolId: 'unlock-pdf', label: 'Unlock PDF', hint: 'Remove a known password' },
  'sign-pdf': { route: '/sign-pdf', toolId: 'sign-pdf', label: 'Sign PDF', hint: 'Draw or place a signature' },
  'watermark-pdf': { route: '/watermark-pdf', toolId: 'watermark-pdf', label: 'Watermark PDF', hint: 'Stamp text across pages' },
  'number-pdf': { route: '/number-pdf', toolId: 'number-pdf', label: 'Add Page Numbers', hint: 'Number the pages' },
  'crop-pdf': { route: '/crop-pdf', toolId: 'crop-pdf', label: 'Crop PDF', hint: 'Trim page margins' },
  'resize-pdf': { route: '/resize-pdf', toolId: 'resize-pdf', label: 'Resize PDF', hint: 'Scale pages to a size' },

  compress: { route: '/compress', toolId: 'compress', label: 'Compress Image', hint: 'Smaller files for web and chat' },
  resize: { route: '/resize', toolId: 'resize', label: 'Resize Image', hint: 'Change pixel dimensions' },
  convert: { route: '/convert', toolId: 'convert', label: 'Convert Image', hint: 'WebP, JPG, PNG or AVIF' },
  'image-to-pdf': { route: '/image-to-pdf', toolId: 'image-to-pdf', label: 'Images to PDF', hint: 'Bundle images into one PDF' },
  'heic-to-jpg': { route: '/heic-to-jpg', toolId: 'heic-to-jpg', label: 'HEIC to JPG', hint: 'Convert iPhone photos' },
  'passport-photo': { route: '/passport-photo', toolId: 'passport-photo', label: 'Passport Photo', hint: 'Crop to official sizes' },
  'jpg-to-pdf': { route: '/jpg-to-pdf', toolId: 'jpg-to-pdf', label: 'JPG to PDF', hint: 'One JPG into a PDF' },
  'png-to-pdf': { route: '/png-to-pdf', toolId: 'png-to-pdf', label: 'PNG to PDF', hint: 'One PNG into a PDF' },

  'compress-video': { route: '/compress-video', toolId: 'compress-video', label: 'Compress Video', hint: 'Smaller video, same length' },
  'trim-video': { route: '/trim-video', toolId: 'trim-video', label: 'Trim Video', hint: 'Cut a clip to length' },
  'merge-video': { route: '/merge-video', toolId: 'merge-video', label: 'Merge Videos', hint: 'Join clips into one file' },
  'mov-to-mp4': { route: '/mov-to-mp4', toolId: 'mov-to-mp4', label: 'MOV to MP4', hint: 'Play anywhere' },
  'mp4-to-mp3': { route: '/mp4-to-mp3', toolId: 'mp4-to-mp3', label: 'MP4 to MP3', hint: 'Extract the audio track' },
  'mov-to-mp3': { route: '/mov-to-mp3', toolId: 'mov-to-mp3', label: 'MOV to MP3', hint: 'Audio from a MOV clip' },
  'repeat-video': { route: '/repeat-video', toolId: 'repeat-video', label: 'Repeat Video', hint: 'Loop a clip N times' },

  'word-to-pdf': { route: '/word-to-pdf', toolId: 'word-to-pdf', label: 'Word to PDF', hint: 'Convert a .docx document' },
  'video-converter': { route: '/video-converter', toolId: 'video-converter', label: 'Video Converter', hint: 'Any format to MP4, MOV, WebM or MKV' },
  'remove-background': { route: '/tools/remove-background', toolId: 'remove-background', label: 'Remove Background', hint: 'Transparent or white background' },
  'ocr-image-to-text': { route: '/tools/ocr-image-to-text', toolId: 'ocr-image-to-text', label: 'OCR Image to Text', hint: 'Extract editable text' },
  'create-zip': { route: '/tools/create-zip', toolId: 'create-zip', label: 'Create ZIP', hint: 'Bundle these files into one archive' },
  'extract-zip': { route: '/tools/extract-zip', toolId: 'extract-zip', label: 'Extract ZIP', hint: 'Open this archive' },
  share: { route: '/share', toolId: 'share', label: 'Share Directly', hint: 'Send peer-to-peer, no uploads' },
}

const KIND_BY_MIME = (mime = '') => mime === 'application/pdf' ? 'pdf' : mime.startsWith('image/') ? 'image' : mime === 'video/quicktime' ? 'mov' : mime.startsWith('video/') ? 'video' : mime.startsWith('audio/') ? 'audio' : mime.includes('zip') ? 'archive' : ''

function kindOf(file, detected) {
  if (detected) return detected
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  if (EXT_KIND[ext]) return EXT_KIND[ext]
  if (file.type.startsWith('image/')) return 'image'
  if (file.type.startsWith('video/')) return 'video'
  if (file.type.startsWith('audio/')) return 'audio'
  if (file.type === 'application/pdf') return 'pdf'
  return 'other'
}

function summarize(list, kinds) {
  const count = (k) => kinds.filter((x) => x === k).length
  const pdfs = count('pdf')
  const images = count('image') + count('heic')
  const videos = count('video') + count('mov')
  const docs = count('doc')
  const audio = count('audio')

  if (pdfs === list.length) return `${pdfs} PDF${pdfs === 1 ? '' : 's'}`
  if (images === list.length) return `${images} image${images === 1 ? '' : 's'}`
  if (videos === list.length) return `${videos} video${videos === 1 ? '' : 's'}`
  if (docs === list.length) return `${docs} document${docs === 1 ? '' : 's'}`
  if (audio === list.length) return `${audio} audio file${audio === 1 ? '' : 's'}`
  return `${list.length} file${list.length === 1 ? '' : 's'}`
}

// Returns { summary, options: [{ route, toolId, label, hint }] } or null.
export function suggestTools(files, detectedKinds = null) {
  const list = Array.from(files || []).filter(Boolean)
  if (!list.length) return null

  const kinds = list.map((file, index) => kindOf(file, detectedKinds?.[index]))
  const count = (k) => kinds.filter((x) => x === k).length

  const pdfs = count('pdf')
  const images = count('image') + count('heic')
  const heic = count('heic')
  const videos = count('video') + count('mov')
  const mov = count('mov')
  const audio = count('audio')
  const docs = count('doc')

  const pick = (keys) => keys.map((key) => TOOLS[key]).filter(Boolean)

  let options = []
  let summary = summarize(list, kinds)

  if (pdfs && pdfs === list.length) {
    options = pdfs >= 2
      ? pick(['merge-pdf', 'compress-pdf', 'split-pdf', 'pdf-to-jpg', 'resize-pdf', 'crop-pdf', 'rotate-pdf', 'share', 'create-zip'])
      : pick(['compress-pdf', 'split-pdf', 'pdf-to-jpg', 'resize-pdf', 'crop-pdf', 'rotate-pdf', 'number-pdf', 'watermark-pdf', 'protect-pdf', 'unlock-pdf', 'sign-pdf', 'pdf-to-word', 'share'])
  } else if (images && images === list.length && !videos) {
    options = heic === images
      ? pick(['heic-to-jpg', 'compress', 'resize', 'convert', 'remove-background', 'ocr-image-to-text', 'share'])
      : images >= 2
        ? pick(['image-to-pdf', 'compress', 'resize', 'convert', 'remove-background', 'ocr-image-to-text', 'share', 'create-zip'])
        : pick(['compress', 'resize', 'convert', 'image-to-pdf', 'passport-photo', 'jpg-to-pdf', 'png-to-pdf', 'remove-background', 'ocr-image-to-text', 'share'])
  } else if (videos && videos === list.length && !pdfs && !images) {
    options = videos >= 2
      ? pick(['merge-video', 'video-converter', 'compress-video', 'trim-video', 'share', 'create-zip'])
      : mov === videos
        ? pick(['video-converter', 'mov-to-mp4', 'compress-video', 'trim-video', 'mp4-to-mp3', 'mov-to-mp3', 'share'])
        : pick(['video-converter', 'compress-video', 'trim-video', 'mp4-to-mp3', 'repeat-video', 'share'])
  } else if (docs && docs === list.length) {
    options = pick(['word-to-pdf', 'share'])
  } else if (audio && audio === list.length) {
    options = pick(['mp4-to-mp3', 'share'])
  } else {
    options = pick(['share'])
  }

  if (!options.length) options = pick(['share'])

  return { summary, files: list, options }
}

export async function suggestToolsWithMagic(files) {
  const list = Array.from(files || []).filter(Boolean)
  if (!list.length) return null
  const detected = await Promise.all(list.map(async (file) => {
    try {
      const hit = await readMagicBytes(file)
      return hit ? (hit.extension === 'mov' ? 'mov' : hit.kind) : null
    } catch { return null }
  }))
  const plan = suggestTools(list, detected)
  const kinds = detected.map((kind) => kind || kindOf(list[detected.indexOf(kind)] || list[0]))
  if (new Set(kinds.filter(Boolean)).size > 1 || kinds.includes('archive')) {
    const zip = TOOLS['create-zip']
    if (zip && !plan.options.some((option) => option.toolId === 'create-zip')) plan.options.push(zip)
  }
  return plan
}

// Backwards-compatible single best target.
export function routeForFiles(files) {
  const plan = suggestTools(files)
  return plan ? plan.options[0] : null
}