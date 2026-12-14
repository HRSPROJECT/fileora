// Shared by src/registry/helpers.ts (React) and scripts/generate-seo.mjs (static SEO).
// Plain JS so Node can import it directly and Vite can bundle it for the app.
// No DOM globals — must stay importable outside the browser.

// Operation-specific copy keyed by a keyword found in the tool's title/slug/operation.
// Order matters: specific rules must come before the broad convert/to rule.
export const STEP_RULES = [
  { match: /background/, steps: ['Upload a portrait or product photo', 'Choose transparent, white, black, or a custom color', 'Download a clean cut-out image'] },
  { match: /\bocr|recogni[sz]e\b/, steps: ['Upload the image or scanned page', 'Pick the OCR language', 'Run OCR and copy or download the text'] },
  { match: /\btranscri|subtitle|caption|to text\b|whisper\b/, steps: ['Upload audio or video', 'Wait for the local speech model on first use', 'Download the transcript or subtitles'] },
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
  const specs = { ...(tool.seo?.specs || {}), privacy: '100% client-side', uploads: 'None' }
  if (tool.category === 'pdf') specs.pages = 'Rendered locally with pdf-lib/pdf.js'
  if (tool.category === 'image' && tool.acceptedMimes) specs.output = tool.acceptedMimes.join(', ')
  if (tool.engine === 'media-worker') specs.engine = 'WebCodecs + Mediabunny'
  if (tool.engine === 'pure-ts') specs.speed = 'Instant'
  const existingFaqs = tool.seo?.faqs || []
  const hasUploadFaq = existingFaqs.some((f) => /upload/i.test(f.q))
  const faqs = hasUploadFaq
    ? existingFaqs
    : [...existingFaqs, { q: `Does ${tool.title} upload my file?`, a: 'No. It runs locally in your browser.' }]
  return { steps, specs, faqs }
}
