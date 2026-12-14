// Shared by src/registry/helpers.ts (React) and scripts/generate-seo.mjs (static SEO).
// Plain JS so Node can import it directly and Vite can bundle it for the app.
// No DOM globals — must stay importable outside the browser.

// Operation-specific copy keyed by a keyword found in the tool's title/slug/operation.
// Order matters: specific rules must come before the broad convert/to rule.
export const STEP_RULES = [
  { match: /background/, steps: ['Upload a portrait or product photo', 'Choose transparent, white, black, or a custom color', 'Download a clean cut-out image'] },
  { match: /\bocr|recogni[sz]e\b/, steps: ['Upload the image or scanned page', 'Pick the OCR language', 'Run OCR and copy or download the text'] },
  { match: /video-to-subtitles|subtitle|caption/, steps: ['Upload a video with speech', 'Wait for the local speech model on first use', 'Download timestamped SRT or WebVTT captions'] },
  { match: /audio-to-text|transcri|whisper/, steps: ['Choose an audio recording', 'Wait for the local speech model on first use', 'Copy or download the transcript'] },
  { match: /\bpassword|uuid|nanoid|random\b/, steps: ['Set length and character options', 'Generate a fresh result', 'Copy it before closing the tab'] },
  { match: /\bqr\b/, steps: ['Type the text or URL', 'Adjust size and error correction', 'Download the QR code image'] },
  { match: /\bhash|checksum|digest\b/, steps: ['Paste the text or load a file', 'Choose the algorithm', 'Copy or download the digest'] },
  { match: /\bunit\b|unit-/, steps: ['Type a value', 'Swap units if needed', 'Copy the live result'] },
  { match: /\bjson\b/, steps: ['Paste or drop JSON', 'Fix any highlighted syntax problem', 'Copy, download, or chain the result'] },
  { match: /\bcsv|excel|spreadsheet\b/, steps: ['Upload your spreadsheet', 'Choose delimiter and columns', 'Convert and download the result'] },
  { match: /\bmerge|combine|join\b/, steps: ['Add your files in the order you want', 'Check what will be combined', 'Merge and download one result'] },
  { match: /\bsplit|extract|separate\b/, steps: ['Load the file', 'Choose the parts or split size', 'Download the extracted pieces'] },
  { match: /\bcompress|shrink|reduce\b/, steps: ['Load your file', 'Pick a target size or quality', 'Compress and check the saved size before downloading'] },
  { match: /\bresize|scale|crop|rotate\b/, steps: ['Upload your image', 'Set the dimensions or crop area', 'Apply and download the edited image'] },
  { match: /\bconvert|export|to \w+\b/, steps: ['Load the source file', 'Confirm the output format', 'Convert and preview the result'] },
]

// Category-level fallbacks so no tool ever gets factory-generic copy.
export const CATEGORY_FALLBACK = {
  pdf: ['Load your PDF', 'Adjust the settings for this task', 'Process and download the result'],
  image: ['Upload your image', 'Tune the options', 'Apply and download the edited image'],
  video: ['Add your video', 'Choose the output settings', 'Render and download the result'],
  audio: ['Load your audio', 'Set the output options', 'Process and download the result'],
  text: ['Paste or drop your text', 'Pick an option', 'Run and copy the result'],
  data: ['Load your data file', 'Choose the format', 'Convert and download the result'],
  dev: ['Paste your input', 'Adjust the settings', 'Generate and copy the result'],
  security: ['Enter the value to process', 'Choose the options', 'Run and copy the result'],
  design: ['Upload or pick a color/image', 'Adjust the options', 'Export the result'],
  archive: ['Add your files', 'Set compression options', 'Archive and download the result'],
  utilities: ['Enter a value or load a file', 'Adjust the controls', 'Run and copy the result'],
  ai: ['Upload your file', 'Pick the AI options', 'Run and download the result'],
}

const MIME_LABELS = {
  'application/pdf': 'PDF', 'application/json': 'JSON', 'text/plain': 'Text',
  'text/csv': 'CSV', 'text/xml': 'XML', 'image/jpeg': 'JPG', 'image/png': 'PNG',
  'image/webp': 'WebP', 'image/avif': 'AVIF', 'video/mp4': 'MP4',
  'video/quicktime': 'MOV', 'video/webm': 'WebM', 'audio/mpeg': 'MP3',
}

function personalizedDescription(tool) {
  const title = tool.title
  const lower = title.toLowerCase()
  const original = tool.shortDesc || ''
  if (original && !/runs locally with the .* engine|existing specialized Fileora tool/i.test(original)) return original
  if (/video to subtitles|subtitle|caption/.test(lower)) return 'Turn spoken audio in a video into timestamped subtitles. Export SRT and WebVTT captions for your editor.'
  if (/audio to text|transcri/.test(lower)) return 'Transcribe speech from an audio file into editable text, processed on your device.'
  if (/ocr|image to text|pdf to text/.test(lower)) return 'Recognize text in a scan or document, then copy or download the extracted text.'
  if (tool.slug === 'remove-background') return 'Remove a photo background online with a free AI background remover. Create a transparent PNG or add a white, black, or custom color background; your image is processed in the browser and never uploaded.'
  if (/background/.test(lower)) return 'Remove or replace the background of a photo and download the cut-out image.'
  if (/merge|combine/.test(lower)) return `Combine ${tool.category === 'pdf' ? 'PDFs' : 'files'} in the order you choose, then download the finished file.`
  if (/split|extract pages/.test(lower)) return 'Choose the pages or sections to keep and download the extracted files.'
  if (/compress|reduce file/.test(lower)) return `Reduce ${tool.category === 'pdf' ? 'PDF' : tool.category} file size and review the result before downloading.`
  if (/resize|crop|rotate/.test(lower)) return `Adjust your ${tool.category === 'pdf' ? 'document page' : tool.category} dimensions or orientation, then export the result.`
  if (/word counter|character counter|sentence counter|paragraph counter/.test(lower)) return 'See a live count as you type or paste, with no upload and no Run step.'
  if (/\s+to\s+/i.test(title)) {
    const parts = title.split(/\s+to\s+/i)
    return `Convert ${parts[0]} to ${parts[1]?.replace(/\s+converter$/i, '') || 'the selected format'} in your browser, then download the result.`
  }
  if (/generator|generate/.test(lower)) return `Create a ${title.replace(/\s+generator/i, '').toLowerCase()} with the options you choose and copy or download it.`
  if (tool.category === 'data' || tool.category === 'dev') return `${title} works on your input in this tab. Review the result as it updates, then copy or download it.`
  if (tool.category === 'utilities') return `${title} calculates a result as you adjust the values. Change the inputs to compare options.`
  return `${title} runs in your browser. Add your input, adjust the available options, and download the result.`
}

/**
 * Personalized how-it-works steps, specs and FAQ for one tool.
 * @param {{ title: string, slug?: string, operation?: string, category: string, engine?: string, acceptedMimes?: string[], seo?: { howToSteps?: string[], specs?: Record<string,string>, faqs?: Array<{q:string,a:string}> } }} tool
 */
export function getPersonalizedSeo(tool) {
  const text = `${tool.title} ${tool.slug || ''} ${tool.operation || ''} ${tool.category}`.toLowerCase()
  const rule = STEP_RULES.find((r) => r.match.test(text))
  // Hand-written howToSteps win over derived copy; the factory default does not.
  const factoryDefault = 'Choose a file or paste input,Adjust the settings,Run and download the result'
  const customSteps = tool.seo?.howToSteps
  const steps = (Array.isArray(customSteps) && customSteps.join(',') !== factoryDefault && customSteps.every((s) => typeof s === 'string' && s.trim()))
    ? customSteps
    : rule?.steps ?? CATEGORY_FALLBACK[tool.category] ?? [
      `Load your input for ${tool.title}`,
      'Adjust the controls shown above',
      'Run it and download the result',
    ]
  const { private: privateFlag, ...providedSpecs } = tool.seo?.specs || {}
  const remoteModel = /ai-worker/.test(tool.engine || '')
  const localProcessing = tool.engine !== 'legacy-adapter'
  const specs = { ...providedSpecs, privacy: remoteModel ? 'Processed in browser; model loads from a third-party CDN' : localProcessing ? '100% client-side' : 'Runs on Fileora', uploads: remoteModel ? 'Input stays in browser; model downloaded on first use' : localProcessing ? 'None' : 'Handled by Fileora tool' }
  if (privateFlag && !specs.privacy) specs.privacy = '100% client-side'
  if (tool.acceptedMimes?.length && !specs.formats) {
    const formats = [...new Set(tool.acceptedMimes.map((mime) => MIME_LABELS[mime]).filter(Boolean))]
    if (formats.length) specs.formats = formats.join(' · ')
  }
  const existingFaqs = tool.seo?.faqs || []
  const hasUploadFaq = existingFaqs.some((f) => /upload/i.test(f.q))
  const uploadFaq = { q: `Does ${tool.title} upload my file?`, a: remoteModel ? 'Your input is processed in your browser and is not uploaded to Fileora. The AI model is downloaded from a third-party CDN and may require an internet connection on first use.' : localProcessing ? 'No. It runs locally in your browser.' : 'This specialized Fileora tool processes the file through its dedicated interface.' }
  const faqs = hasUploadFaq ? existingFaqs : [...existingFaqs, uploadFaq]
  const description = personalizedDescription(tool)
  return { steps, specs, faqs, description }
}
