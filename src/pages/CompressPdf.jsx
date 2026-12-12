import { useState, useEffect, useCallback, useRef } from 'react'
import { useWorkflowHandoff } from '../hooks/useWorkflowHandoff'
import { WorkflowHandoffNotice } from '../components/shared/ContinueWithPanel'
import ContinueWithBlob from '../components/shared/ContinueWithBlob'
import { Helmet } from 'react-helmet-async'
import { FileDown, ArrowLeft, Shield, Sparkles, Download } from 'lucide-react'
import Navbar from '../components/shared/Navbar'
import Footer from '../components/shared/Footer'
import DropZone from '../components/shared/DropZone'
import HowItWorks from '../components/home/HowItWorks'
import FaqSection from '../components/home/FaqSection'
import { PDFDocument, PDFName, PDFRef, PDFDict, PDFArray, PDFRawStream, PDFStream } from 'pdf-lib'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import JSZip from 'jszip'
import { downloadBlob, formatBytes, basename } from '../utils/imageUtils'
import SecureShareButton from '../components/shared/SecureShareButton'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const TARGET_PRESETS = {
  '100kb': 100 * 1024,
  '200kb': 200 * 1024,
  '500kb': 500 * 1024,
}

const PDF_PRESETS = {
  recommended: {
    label: 'Recommended',
    desc: '144 DPI · Q75 · Vector text kept',
    dpi: 144,
    quality: 75,
    grayscale: false,
    stripMetadata: false,
    forceRasterize: false,
  },
  high: {
    label: 'High Quality',
    desc: '200 DPI · Q88 · Print-ready',
    dpi: 200,
    quality: 88,
    grayscale: false,
    stripMetadata: false,
    forceRasterize: false,
  },
  extreme: {
    label: 'Extreme',
    desc: '96 DPI · Q55 · Strip metadata',
    dpi: 96,
    quality: 55,
    grayscale: false,
    stripMetadata: true,
    forceRasterize: true,
  },
}

const MAX_RENDER_SCALE = 3
const MAX_PAGE_PIXELS = 4_000_000
const DEFAULT_QUALITY_STEPS = [0.78, 0.68, 0.58, 0.48, 0.38, 0.3]
const FALLBACK_QUALITY_STEPS = [0.62, 0.52, 0.42, 0.34, 0.26]

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

// Keep pages at a genuinely readable DPI. A 2200px long edge is roughly
// 190–220 DPI for A4/Letter, which stays sharp after JPEG encoding.
function targetLongEdge(numPages) {
  if (numPages <= 2) return 2200
  if (numPages <= 5) return 1900
  if (numPages <= 12) return 1600
  if (numPages <= 30) return 1300
  if (numPages <= 60) return 1100
  return 900
}

function createPassSpec(numPages, targetBytes, options = {}) {
  const requestedQuality = clamp((options.quality ?? 75) / 100, 0.15, 0.95)
  const requestedDpi = clamp(options.dpi ?? 144, 48, 600)
  const dpiLongEdge = Math.round(requestedDpi * 11.69)
  const steps = [requestedQuality, ...DEFAULT_QUALITY_STEPS.filter((q) => q < requestedQuality - 0.01)]
  return {
    // Reserve a little room for PDF structure. Spending the full budget on
    // page images would leave no space for the document itself.
    perPage: Math.max(2 * 1024, (targetBytes * 0.86) / Math.max(1, numPages)),
    longEdge: Math.min(targetLongEdge(numPages), dpiLongEdge),
    qualitySteps: steps,
    grayscale: Boolean(options.grayscale),
    stripMetadata: Boolean(options.stripMetadata),
  }
}

// Many PDFs repeat the same header/logo image object on every page. Those
// duplicate streams can dominate the file while the text itself is already
// compact. Collapsing identical image XObjects preserves selectable text and
// often reaches the requested size without rasterizing a single page.
const MAX_DEDUPE_IMAGE_BYTES = 4 * 1024 * 1024
const MAX_DEDUPE_SOURCE_BYTES = 50 * 1024 * 1024

async function digestHex(bytes) {
  if (!globalThis.crypto?.subtle) return null
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function dedupePdfImages(source) {
  if (source.size > MAX_DEDUPE_SOURCE_BYTES) return null
  let doc
  try {
    const sourceBytes = new Uint8Array(await source.arrayBuffer())
    doc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true, updateMetadata: false })
  } catch {
    return null
  }

  // Never strip encryption as a side effect of image deduplication.
  if (doc.isEncrypted) return null

  const context = doc.context
  const refKey = (ref) => ref.toString()
  const isStream = (value) => value instanceof PDFRawStream || value instanceof PDFStream
  const streamBytes = (stream) => stream?.contents

  const images = []
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (!isStream(object)) continue
    const dict = object.dict
    if (dict.get(PDFName.of('Subtype'))?.toString() !== '/Image') continue
    const contents = streamBytes(object)
    if (!contents?.length || contents.length > MAX_DEDUPE_IMAGE_BYTES) continue

    const mainHash = await digestHex(contents)
    if (!mainHash) return null

    const smaskRef = dict.get(PDFName.of('SMask'))
    let smaskHash = ''
    let smask = null
    if (smaskRef instanceof PDFRef) {
      try {
        const smaskObject = context.lookup(smaskRef)
        if (isStream(smaskObject) && streamBytes(smaskObject)?.length) {
          smaskHash = (await digestHex(streamBytes(smaskObject))) || ''
          smask = smaskRef
        }
      } catch {
        // An unreadable mask is not a reason to reject the whole optimizer.
      }
    }

    const identity = [
      mainHash,
      smaskHash,
      dict.get(PDFName.of('Width'))?.toString(),
      dict.get(PDFName.of('Height'))?.toString(),
      dict.get(PDFName.of('BitsPerComponent'))?.toString(),
      dict.get(PDFName.of('ColorSpace'))?.toString(),
    ].join('|')
    images.push({ ref, identity, smask })
  }

  if (images.length < 2) return null

  const groups = new Map()
  for (const image of images) {
    if (!groups.has(image.identity)) groups.set(image.identity, [])
    groups.get(image.identity).push(image)
  }

  const canonicalByRef = new Map()
  const keptRefs = new Set()
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const canonical = group[0].ref
    keptRefs.add(refKey(canonical))
    for (const image of group.slice(1)) canonicalByRef.set(refKey(image.ref), canonical)
  }

  if (!canonicalByRef.size) return null

  const replaceRefs = (object) => {
    if (!object) return
    if (object instanceof PDFDict) {
      for (const [key, value] of object.entries()) {
        if (value instanceof PDFRef) {
          const canonical = canonicalByRef.get(refKey(value))
          if (canonical) object.set(key, canonical)
        } else {
          replaceRefs(value)
        }
      }
    } else if (object instanceof PDFArray) {
      for (let index = 0; index < object.size(); index += 1) {
        const value = object.get(index)
        if (value instanceof PDFRef) {
          const canonical = canonicalByRef.get(refKey(value))
          if (canonical) object.set(index, canonical)
        } else {
          replaceRefs(value)
        }
      }
    } else if (isStream(object)) {
      replaceRefs(object.dict)
    }
  }

  for (const [, object] of context.enumerateIndirectObjects()) replaceRefs(object)

  for (const [duplicateKey, canonical] of canonicalByRef) {
    const [objectNumber, generationNumber] = duplicateKey.split(' ').map(Number)
    const duplicateRef = PDFRef.of(objectNumber, generationNumber)
    const duplicateObject = context.lookup(duplicateRef)
    if (isStream(duplicateObject)) {
      const smaskRef = duplicateObject.dict.get(PDFName.of('SMask'))
      if (smaskRef instanceof PDFRef && !keptRefs.has(refKey(smaskRef)) && refKey(smaskRef) !== refKey(canonical)) {
        context.delete(smaskRef)
      }
    }
    if (!keptRefs.has(duplicateKey)) context.delete(duplicateRef)
  }

  let bytes
  try {
    bytes = await doc.save({ useObjectStreams: true })
  } catch {
    return null
  }

  const originalSize = source.size
  if (bytes.byteLength >= originalSize) return null
  return {
    blob: new Blob([bytes], { type: 'application/pdf' }),
    size: bytes.byteLength,
    metTarget: false,
    preservedText: true,
    pageCount: doc.getPageCount(),
  }
}

function pdfErrorMessage(err) {
  if (err?.name === 'PasswordException' || err?.code === 1) {
    return 'This PDF is password-protected. Unlock it first, then try again.'
  }
  if (err?.name === 'InvalidPDFException') return 'This file is not a valid PDF.'
  return 'Could not read this PDF. It may be damaged or use an unsupported feature.'
}

async function rewritePdfMetadata(source, stripMetadata) {
  if (!stripMetadata) return null
  try {
    const doc = await PDFDocument.load(new Uint8Array(await source.arrayBuffer()), {
      ignoreEncryption: true,
      updateMetadata: false,
    })
    if (doc.isEncrypted) return null
    doc.setTitle('')
    doc.setSubject('')
    doc.setKeywords([])
    doc.setProducer('')
    doc.setCreator('')
    const bytes = await doc.save({ useObjectStreams: true })
    return {
      blob: new Blob([bytes], { type: 'application/pdf' }),
      size: bytes.byteLength,
      pageCount: doc.getPageCount(),
      preservedText: true,
      metTarget: false,
    }
  } catch {
    return null
  }
}

async function encodeCanvas(canvas, type, quality) {
  if (typeof canvas.toBlob === 'function') {
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, quality))
    if (blob) return new Uint8Array(await blob.arrayBuffer())
  }
  const dataUrl = canvas.toDataURL(type, quality)
  const binary = atob(dataUrl.split(',')[1])
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function downscaleCanvas(source, factor) {
  const scaled = document.createElement('canvas')
  scaled.width = Math.max(1, Math.round(source.width * factor))
  scaled.height = Math.max(1, Math.round(source.height * factor))
  const context = scaled.getContext('2d', { alpha: false })
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, scaled.width, scaled.height)
  context.drawImage(source, 0, 0, scaled.width, scaled.height)
  return scaled
}

async function buildRasterizedPdf(pdf, spec, { onPage, isCancelled } = {}) {
  const out = await PDFDocument.create()
  const total = pdf.numPages

  for (let index = 1; index <= total; index += 1) {
    if (isCancelled?.()) throw new DOMException('Cancelled', 'AbortError')
    const page = await pdf.getPage(index)
    const base = page.getViewport({ scale: 1, rotation: page.rotate })
    const pageWidth = Math.max(1, base.width)
    const pageHeight = Math.max(1, base.height)

    const scaleByEdge = spec.longEdge / Math.max(pageWidth, pageHeight)
    const scaleByCap = Math.sqrt(MAX_PAGE_PIXELS / (pageWidth * pageHeight))
    const scale = clamp(
      Math.min(scaleByEdge, scaleByCap, MAX_RENDER_SCALE),
      0.02,
      MAX_RENDER_SCALE,
    )
    const viewport = page.getViewport({ scale, rotation: page.rotate })

    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.floor(viewport.width))
    canvas.height = Math.max(1, Math.floor(viewport.height))
    const context = canvas.getContext('2d', { alpha: false })
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)

    try {
      await page.render({ canvasContext: context, viewport, background: '#ffffff' }).promise
      if (isCancelled?.()) throw new DOMException('Cancelled', 'AbortError')

      if (spec.grayscale) {
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
        const data = imageData.data
        for (let i = 0; i < data.length; i += 4) {
          const value = Math.round(data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114)
          data[i] = value
          data[i + 1] = value
          data[i + 2] = value
        }
        context.putImageData(imageData, 0, 0)
      }

      // Lossless PNG is often smaller than JPEG for clean text pages and
      // keeps glyph edges perfectly sharp. Use it whenever it fits the budget.
      const budget = spec.perPage * 1.15
      let pngBytes = await encodeCanvas(canvas, 'image/png')
      let extraCanvas = null

      if (pngBytes.byteLength > budget && spec.perPage >= 24 * 1024 && pngBytes.byteLength <= budget * 4.5) {
        for (const factor of [0.78, 0.62]) {
          const scaled = downscaleCanvas(canvas, factor)
          const scaledPng = await encodeCanvas(scaled, 'image/png')
          if (scaledPng.byteLength <= budget) {
            pngBytes = scaledPng
            extraCanvas = scaled
            break
          }
          scaled.width = 0
          scaled.height = 0
        }
      }

      let imageBytes
      let imageType
      if (pngBytes.byteLength <= budget) {
        imageBytes = pngBytes
        imageType = 'png'
      } else {
        imageType = 'jpg'
        for (const quality of spec.qualitySteps) {
          imageBytes = await encodeCanvas(canvas, 'image/jpeg', quality)
          if (imageBytes.byteLength <= budget) break
        }
      }

      const image = imageType === 'png'
        ? await out.embedPng(imageBytes)
        : await out.embedJpg(imageBytes)
      if (extraCanvas && extraCanvas !== canvas) {
        extraCanvas.width = 0
        extraCanvas.height = 0
      }
      const pageRef = out.addPage([pageWidth, pageHeight])
      pageRef.drawImage(image, { x: 0, y: 0, width: pageWidth, height: pageHeight })
    } finally {
      canvas.width = 0
      canvas.height = 0
      page.cleanup()
    }

    onPage?.(index, total)
  }

  if (spec.stripMetadata) {
    out.setTitle('')
    out.setSubject('')
    out.setKeywords([])
    out.setProducer('')
    out.setCreator('')
  } else {
    out.setTitle('Optimized by Fileora')
    out.setProducer('Fileora Online Compressor')
  }
  const bytes = await out.save({ useObjectStreams: true })
  return { blob: new Blob([bytes], { type: 'application/pdf' }), size: bytes.byteLength }
}

async function rasterizeToTarget(source, targetBytes, { onPage, isCancelled, options = {} } = {}) {
  const needsRaster = Boolean(options.forceRasterize || options.grayscale)
  if (source.size <= targetBytes && !needsRaster && !options.stripMetadata) {
    return { blob: source, size: source.size, metTarget: true, unchanged: true, withinTarget: true }
  }

  // First try the lossless path: collapse duplicate image objects and re-save
  // the document. This keeps every glyph selectable and is the correct path
  // for text-heavy PDFs that repeat a header/logo on every page.
  let optimized = null
  if (!needsRaster) {
    try {
      optimized = await dedupePdfImages(source)
    } catch {
      optimized = null
    }
    if (options.stripMetadata) {
      const stripped = await rewritePdfMetadata(optimized?.blob || source, true)
      if (stripped) optimized = { ...(optimized || {}), ...stripped }
    }
  }
  if (optimized) {
    onPage?.(1, 1)
    if (optimized.size <= targetBytes) {
      return { ...optimized, metTarget: true, withinTarget: true }
    }

    // For long, text-heavy PDFs the lossless result is already far smaller
    // than the original. Rasterizing dozens of pages at a tiny per-page budget
    // both wastes time and produces a worse, unsearchable document.
    if ((optimized.pageCount || 0) > 12 && optimized.size <= targetBytes * 2) {
      return { ...optimized, metTarget: false, withinTarget: false }
    }
  }

  let pdf
  try {
    const data = new Uint8Array(await source.arrayBuffer())
    pdf = await pdfjsLib.getDocument({ data, isEvalSupported: false }).promise
  } catch (err) {
    if (optimized && optimized.size < source.size) {
      return { ...optimized, metTarget: false, withinTarget: false }
    }
    return { error: pdfErrorMessage(err) }
  }

  try {
    const first = createPassSpec(pdf.numPages, targetBytes, options)
    const passes = [
      first,
      {
        ...first,
        longEdge: first.longEdge * 0.76,
        qualitySteps: FALLBACK_QUALITY_STEPS,
      },
    ]
    let best = optimized

    for (const spec of passes) {
      if (isCancelled?.()) throw new DOMException('Cancelled', 'AbortError')
      const result = await buildRasterizedPdf(pdf, spec, { onPage, isCancelled })
      if (!best || result.size < best.size) best = result
      if (result.size <= targetBytes) return { ...result, metTarget: true }
    }

    if (best && best.size < source.size) {
      return { ...best, metTarget: false }
    }
    return { blob: source, size: source.size, metTarget: false, unchanged: true, withinTarget: false }
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    if (optimized && optimized.size < source.size) {
      return { ...optimized, metTarget: false, withinTarget: false }
    }
    return { error: pdfErrorMessage(err) }
  } finally {
    await pdf.destroy()
  }
}


const faqs = [
  { q: 'How does the PDF Compressor work without uploading?', a: 'Everything runs directly in your browser. We load the PDF structure and optimize page streams using Javascript so your data remains completely private.' },
  { q: 'Can I really compress a PDF to 100KB?', a: 'Yes for image-heavy documents. Fileora progressively lowers page resolution and JPEG quality until the file fits 100KB, 200KB, or 500KB. Text-heavy or already-small PDFs may not shrink further, and we never return a file larger than the original.' },
  { q: 'Will my PDF lose text quality?', a: 'Fileora first removes duplicate embedded images, so many text PDFs shrink while keeping every word selectable. If that is not enough to reach the target, pages may be re-encoded as images. Use the Custom slider at a high quality when selectable text is important; Fileora never returns a file larger than the original.' },
  { q: 'Is there a page limit?', a: 'No. You can compress PDFs of any page length, completely free.' },
]

export default function CompressPdf() {
  const [files, setFiles] = useState([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [results, setResults] = useState([])
  const [error, setError] = useState('')
  const [pageCount, setPageCount] = useState(0)
  const [targetSize, setTargetSize] = useState('200kb') // '100kb', '200kb', '500kb', 'custom'
  const [customQuality, setCustomQuality] = useState(70)
  const [pdfPreset, setPdfPreset] = useState('recommended')
  const [pdfDpi, setPdfDpi] = useState(144)
  const [pdfQuality, setPdfQuality] = useState(75)
  const [pdfGrayscale, setPdfGrayscale] = useState(false)
  const [pdfStripMetadata, setPdfStripMetadata] = useState(false)
  const [pdfRasterize, setPdfRasterize] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [progress, setProgress] = useState(null)
  const runIdRef = useRef(0)

  const file = files[activeIndex] || null
  const activeResult = results[activeIndex] || null
  const compressedBlob = activeResult?.blob || null
  const compressedSize = activeResult?.size || 0
  const [previewImage, setPreviewImage] = useState('')
  const [previewError, setPreviewError] = useState('')

  useEffect(() => {
    let cancelled = false
    if (!compressedBlob) {
      setPreviewImage('')
      setPreviewError('')
      return undefined
    }

    ;(async () => {
      try {
        const data = new Uint8Array(await compressedBlob.arrayBuffer())
        const pdf = await pdfjsLib.getDocument({ data, isEvalSupported: false }).promise
        const page = await pdf.getPage(1)
        const base = page.getViewport({ scale: 1 })
        const scale = Math.min(2, 900 / Math.max(1, base.width))
        const viewport = page.getViewport({ scale })
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.floor(viewport.width))
        canvas.height = Math.max(1, Math.floor(viewport.height))
        const context = canvas.getContext('2d', { alpha: false })
        context.fillStyle = '#ffffff'
        context.fillRect(0, 0, canvas.width, canvas.height)
        await page.render({ canvasContext: context, viewport, background: '#ffffff' }).promise
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82)
        canvas.width = 0
        canvas.height = 0
        page.cleanup()
        await pdf.destroy()
        if (!cancelled) {
          setPreviewImage(dataUrl)
          setPreviewError('')
        }
      } catch {
        if (!cancelled) {
          setPreviewImage('')
          setPreviewError('Preview unavailable on this browser. Download the PDF to view it.')
        }
      }
    })()

    return () => { cancelled = true }
  }, [compressedBlob])

  const onHandoffFile = useCallback((next) => {
    if (!next || next.type !== 'application/pdf') return
    setFiles([next])
    setActiveIndex(0)
    setResults([])
    setError('')
  }, [])
  const onHandoffFiles = useCallback((nextFiles) => {
    const pdfs = (nextFiles || []).filter((f) => f && f.type === 'application/pdf')
    if (!pdfs.length) return
    setFiles(pdfs)
    setActiveIndex(0)
    setResults([])
    setError('')
  }, [])
  const { handoffNotice, clearHandoffNotice } = useWorkflowHandoff('compress-pdf', {
    onFile: onHandoffFile,
    onFiles: onHandoffFiles,
  })

  const addFiles = useCallback((incoming) => {
    const pdfs = (incoming || []).filter((f) => f && f.type === 'application/pdf')
    if (!pdfs.length) {
      setError('Please select valid PDF files.')
      return
    }
    setError('')
    setFiles((current) => [...current, ...pdfs])
    setResults((prev) => [...prev, ...pdfs.map(() => null)])
  }, [])

  const removeFile = useCallback((index) => {
    setFiles((current) => {
      const next = current.filter((_, i) => i !== index)
      setResults((prev) => prev.filter((_, i) => i !== index))
      setActiveIndex((cur) => {
        if (next.length === 0) return 0
        if (index < cur) return cur - 1
        return Math.min(cur, next.length - 1)
      })
      return next
    })
  }, [])

  const resetAll = useCallback(() => {
    runIdRef.current += 1
    setFiles([])
    setResults([])
    setActiveIndex(0)
    setPageCount(0)
    setError('')
    setProcessing(false)
    setProgress(null)
    setPreviewImage('')
    setPreviewError('')
  }, [])

  useEffect(() => {
    if (!file) return
    const readPdfInfo = async () => {
      try {
        const bytes = await file.arrayBuffer()
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
        setPageCount(doc.getPageCount())
      } catch (err) {
        console.error(err)
      }
    }
    readPdfInfo()
  }, [file])

  // Optimize and compress PDFs locally (batch)
  const runCompression = async () => {
    if (!files.length) return
    const runId = ++runIdRef.current
    setProcessing(true)
    setError('')
    setProgress({ percent: 0, label: 'Preparing PDF...' })

    try {
      const next = new Array(files.length).fill(null)

      for (let i = 0; i < files.length; i += 1) {
        const isCancelled = () => runId !== runIdRef.current
        if (isCancelled()) return

        const source = files[i]
        const targetBytes = targetSize === 'custom'
          ? Math.max(12 * 1024, Math.round(source.size * (customQuality / 100)))
          : TARGET_PRESETS[targetSize]

        try {
          const result = await rasterizeToTarget(source, targetBytes, {
            isCancelled,
            options: {
              dpi: pdfDpi,
              quality: pdfQuality,
              grayscale: pdfGrayscale,
              stripMetadata: pdfStripMetadata,
              forceRasterize: pdfRasterize,
            },
            onPage: (page, total) => {
              if (isCancelled()) return
              const fileShare = 100 / files.length
              const withinFile = total > 0 ? (page - 1) / total : 0
              setProgress({
                percent: Math.max(0, Math.min(99, Math.round(i * fileShare + withinFile * fileShare))),
                label: `Compressing file ${i + 1} of ${files.length} · page ${page} of ${total}`,
              })
            },
          })
          if (isCancelled()) return
          next[i] = result
        } catch (err) {
          if (err?.name === 'AbortError') return
          next[i] = { error: pdfErrorMessage(err) }
        }

        setResults([...next])
      }

      if (runId !== runIdRef.current) return
      const failures = next.filter((result) => result?.error)
      if (next.every((result) => !result?.blob)) {
        setError(failures[0]?.error || 'Could not compress PDF. Please try another file.')
      } else if (failures.length) {
        setError(`${failures.length} file${failures.length === 1 ? '' : 's'} could not be compressed. ${failures[0].error}`)
      }
    } catch (err) {
      if (runId === runIdRef.current && err?.name !== 'AbortError') {
        setError(pdfErrorMessage(err))
      }
    } finally {
      if (runId === runIdRef.current) {
        setProcessing(false)
        setProgress(null)
      }
    }
  }

  useEffect(() => {
    if (!files.length) return undefined
    const timer = setTimeout(() => {
      runCompression()
    }, 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, targetSize, customQuality, pdfDpi, pdfQuality, pdfGrayscale, pdfStripMetadata, pdfRasterize])

  const handleDownload = () => {
    if (!compressedBlob || !file) return
    const name = basename(file.name).replace(/\.pdf$/i, '')
    downloadBlob(compressedBlob, `${name}-compressed-${targetSize}.pdf`)
  }

  const handleDownloadAll = async () => {
    const zipped = results.filter((r) => r?.blob)
    if (!zipped.length) return
    const zip = new JSZip()
    results.forEach((result, i) => {
      if (!result?.blob) return
      const name = basename(files[i]?.name || `file-${i + 1}`).replace(/\.pdf$/i, '')
      zip.file(`${name}-compressed-${targetSize}.pdf`, result.blob)
    })
    const blob = await zip.generateAsync({ type: 'blob' })
    downloadBlob(blob, `fileora-compressed-${zipped.length}-pdfs.zip`)
  }

  const appSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Fileora PDF Compressor',
    url: 'https://fileora.tech/compress-pdf',
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Any',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
  }

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a }
    }))
  }

  return (
    <div className="app-shell">
      <Navbar />
      <Helmet>
        <title>Free PDF Compressor Online — Shrink PDF File Size | Fileora</title>
        <meta name="description" content="Compress PDF files for free online. Target exact sizes like 100KB, 200KB, or 500KB. Safe, browser-based local compression with zero loss in visual quality." />
        <link rel="canonical" href="https://fileora.tech/compress-pdf" data-rh="true" />

        {/* Open Graph */}
        <meta property="og:site_name" content="Fileora" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://fileora.tech/compress-pdf" />
        <meta property="og:title" content="Free PDF Compressor Online — Shrink PDF File Size | Fileora" />
        <meta property="og:description" content="Compress PDF files for free online. Target exact sizes like 100KB, 200KB, or 500KB. Safe, browser-based local compression with zero loss in visual quality." />
        <meta property="og:image" content="https://fileora.tech/og-image.png" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:type" content="image/png" />
        <meta property="og:image:alt" content="Fileora - Free Online Privacy-First File Tools" />

        {/* Twitter */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@fileora_tech" />
        <meta name="twitter:creator" content="@fileora_tech" />
        <meta name="twitter:title" content="Free PDF Compressor Online — Shrink PDF File Size | Fileora" />
        <meta name="twitter:description" content="Compress PDF files for free online. Target exact sizes like 100KB, 200KB, or 500KB. Safe, browser-based local compression with zero loss in visual quality." />
        <meta name="twitter:image" content="https://fileora.tech/og-image.png" />
        <meta name="twitter:image:alt" content="Fileora - Free Online Privacy-First File Tools" />
        <script type="application/ld+json">{JSON.stringify(appSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Helmet>

      <main className="tool-main">
        <section className="tool-hero container">
          <h1>Free Online PDF Compressor</h1>
          <p>Reduce PDF file size to 100KB, 200KB, or 500KB instantly. All operations run directly in your browser securely.</p>
        </section>
        <WorkflowHandoffNotice message={handoffNotice} onDismiss={clearHandoffNotice} />

        {!file ? (
          <div className="container container-narrow">
            <DropZone
              accept="application/pdf"
              multiple
              maxSizeLabel="100MB"
              helpText="Select one or more PDF files to compress"
              error={error}
              onFiles={addFiles}
            />
          </div>
        ) : (
          <section className="workspace-panel">
            {/* Left side preview */}
            <div className="workspace-preview pdf-preview" style={{ background: 'var(--bg-secondary)', borderRadius: '8px', minHeight: '400px', display: 'flex', flexDirection: 'column', position: 'relative' }}>
              {processing ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '14px', color: 'var(--text-secondary)', padding: '24px', textAlign: 'center' }}>
                  <div className="loading-spinner"></div>
                  <span>{progress?.label || 'Compressing and optimizing PDF...'}</span>
                  <div style={{ width: 'min(320px, 80%)', height: '6px', borderRadius: '999px', background: 'var(--border-color)', overflow: 'hidden' }}>
                    <div style={{ width: `${progress?.percent || 0}%`, height: '100%', background: 'var(--accent-primary)', transition: 'width 0.2s ease' }} />
                  </div>
                  <span style={{ fontSize: '12px' }}>{progress?.percent || 0}%</span>
                </div>
              ) : activeResult?.error ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '10px', color: 'var(--danger, #b91c1c)', padding: '24px', textAlign: 'center' }}>
                  <span style={{ fontWeight: 600 }}>Could not compress this PDF</span>
                  <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{activeResult.error}</span>
                </div>
              ) : compressedBlob ? (
                previewImage ? (
                  <img
                    src={previewImage}
                    alt="Compressed PDF preview"
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', background: '#fff' }}
                  />
                ) : (
                  <div className="tool-description-para-last" style={{ padding: '24px', textAlign: 'center' }}>
                    {previewError || 'Preparing preview...'}
                  </div>
                )
              ) : (
                <div className="tool-description-para-last">Preparation complete. Select preset to optimize.</div>
              )}
            </div>

            {/* Right side controls */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', background: 'var(--bg-secondary)', padding: '1.5rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <button onClick={resetAll} className="btn btn-ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', fontSize: '14px' }}>
                  <ArrowLeft size={16} /> Back
                </button>
                <div className="badge"><Shield size={12} style={{ marginRight: '4px' }} /> Private</div>
              </div>

              <div>
                <div style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>{file.name}</div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {files.length > 1 ? `File ${activeIndex + 1} of ${files.length} · ` : ''}Pages: {pageCount} · Original Size: {formatBytes(file.size)}
                </p>
              </div>

              {files.length > 1 && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Batch Queue ({files.length} PDFs)</label>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '190px', overflowY: 'auto' }}>
                    {files.map((f, i) => {
                      const r = results[i]
                      return (
                        <div
                          key={`${f.name}-${i}`}
                          style={{
                            display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px', borderRadius: '8px',
                            border: `1px solid ${i === activeIndex ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                            background: i === activeIndex ? 'var(--accent-subtle)' : 'var(--bg-primary)',
                            cursor: 'pointer',
                          }}
                          onClick={() => setActiveIndex(i)}
                        >
                          <FileDown size={15} color="var(--accent-primary)" style={{ flexShrink: 0 }} />
                          <span style={{ flex: 1, minWidth: 0, fontSize: '13px', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.name}</span>
                          <span style={{ fontSize: '11px', color: 'var(--text-tertiary)', flexShrink: 0 }}>
                            {formatBytes(f.size)}{r?.error ? ' → Failed' : r?.blob ? ` → ${formatBytes(r.size)}` : ''}
                          </span>
                          {r?.blob && (
                            <button
                              type="button"
                              className="btn btn-ghost"
                              title="Download this PDF"
                              style={{ padding: '4px', flexShrink: 0, color: 'var(--accent-primary)' }}
                              onClick={(e) => { e.stopPropagation(); downloadBlob(r.blob, `${basename(f.name).replace(/\.pdf$/i, '')}-compressed-${targetSize}.pdf`) }}
                            >
                              <Download size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-ghost"
                            title="Remove from queue"
                            style={{ padding: '4px', flexShrink: 0, color: 'var(--text-tertiary)' }}
                            onClick={(e) => { e.stopPropagation(); removeFile(i) }}
                          >
                            ×
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Compression presets */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px', textTransform: 'uppercase' }}>Quality Preset</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
                  {Object.entries(PDF_PRESETS).map(([key, preset]) => {
                    const active = pdfPreset === key
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setPdfPreset(key)
                          setPdfDpi(preset.dpi)
                          setPdfQuality(preset.quality)
                          setPdfGrayscale(preset.grayscale)
                          setPdfStripMetadata(preset.stripMetadata)
                          setPdfRasterize(preset.forceRasterize)
                        }}
                        style={{
                          padding: '10px',
                          borderRadius: '6px',
                          backgroundColor: active ? 'var(--accent-subtle)' : 'var(--bg-primary)',
                          border: `2px solid ${active ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                          color: 'var(--text-primary)',
                          textAlign: 'left',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '13px' }}>{preset.label}</div>
                        <div style={{ fontSize: '10px', lineHeight: 1.35, color: 'var(--text-secondary)', marginTop: '2px' }}>{preset.desc}</div>
                      </button>
                    )
                  })}
                </div>
              </div>

              <details open style={{ background: 'var(--bg-primary)', borderRadius: '6px', border: '1px solid var(--border-color)', padding: '10px 12px' }}>
                <summary style={{ cursor: 'pointer', fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Advanced options (DPI, quality, grayscale, rasterize)
                </summary>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
                  <div>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>Image resolution (DPI)</div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {[72, 100, 144, 200, 300].map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => { setPdfDpi(value); setPdfPreset('custom') }}
                          style={{
                            minWidth: '48px',
                            minHeight: '40px',
                            borderRadius: '6px',
                            border: `2px solid ${pdfDpi === value ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                            background: pdfDpi === value ? 'var(--accent-subtle)' : 'var(--bg-secondary)',
                            color: 'var(--text-primary)',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          {value}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>Image quality</span>
                      <span style={{ fontWeight: 700 }}>{pdfQuality}%</span>
                    </div>
                    <input
                      type="range"
                      min="30"
                      max="95"
                      value={pdfQuality}
                      onChange={(e) => { setPdfQuality(parseInt(e.target.value)); setPdfPreset('custom') }}
                      className="slider"
                      style={{ width: '100%' }}
                    />
                  </div>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: '40px', fontSize: '13px', color: 'var(--text-primary)' }}>
                    <input type="checkbox" checked={pdfGrayscale} onChange={(e) => { setPdfGrayscale(e.target.checked); setPdfPreset('custom') }} />
                    Grayscale (black &amp; white, extra size reduction)
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: '40px', fontSize: '13px', color: 'var(--text-primary)' }}>
                    <input type="checkbox" checked={pdfStripMetadata} onChange={(e) => { setPdfStripMetadata(e.target.checked); setPdfPreset('custom') }} />
                    Strip metadata (author, title, software tags)
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: '40px', fontSize: '13px', color: 'var(--text-primary)' }}>
                    <input type="checkbox" checked={pdfRasterize} onChange={(e) => { setPdfRasterize(e.target.checked); setPdfPreset('custom') }} />
                    Rasterize pages (turns text into images — best for scans or extreme size)
                  </label>
                </div>
              </details>

              {/* Targets grid */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px', textTransform: 'uppercase' }}>Target Size Preset</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                  {[
                    { id: '100kb', label: 'Max 100KB', desc: 'Extreme compression' },
                    { id: '200kb', label: 'Max 200KB', desc: 'Govt Portal Size' },
                    { id: '500kb', label: 'Max 500KB', desc: 'Email Optimization' },
                    { id: 'custom', label: 'Custom Slider', desc: 'Adjust Quality' },
                  ].map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => setTargetSize(preset.id)}
                      style={{
                        padding: '12px',
                        borderRadius: '6px',
                        backgroundColor: targetSize === preset.id ? 'var(--bg-tertiary)' : 'var(--bg-primary)',
                        border: `2px solid ${targetSize === preset.id ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                        color: 'var(--text-primary)',
                        textAlign: 'left',
                        cursor: 'pointer',
                        transition: 'all 0.2s'
                      }}
                    >
                      <div style={{ fontWeight: 600, fontSize: '14px' }}>{preset.label}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{preset.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {targetSize === 'custom' && (
                <div className="animate-fade-in" style={{ backgroundColor: 'var(--bg-primary)', padding: '12px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '12px' }}>
                    <span className="tool-description-para-last">Compression Level</span>
                    <span style={{ fontWeight: 600 }}>{customQuality}%</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="90"
                    value={customQuality}
                    onChange={(e) => setCustomQuality(parseInt(e.target.value))}
                    className="slider"
                    style={{ width: '100%' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', fontSize: '10px', color: 'var(--text-tertiary)' }}>
                    <span>Tiny Size</span>
                    <span>High Quality</span>
                  </div>
                </div>
              )}

              {/* Compressed statistics */}
              {!processing && activeResult?.error && (
                <div style={{ padding: '12px', backgroundColor: 'var(--bg-tertiary)', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '13px', color: 'var(--danger, #b91c1c)' }}>
                  {activeResult.error}
                </div>
              )}

              {!processing && compressedSize > 0 && (
                <div style={{ padding: '12px', backgroundColor: 'var(--bg-tertiary)', borderRadius: '6px', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px 16px', fontSize: '14px' }}>
                  <div>
                    <span className="tool-description-para-last">Optimized Size</span>
                    <div style={{ fontWeight: 700, color: 'var(--accent-primary)', fontSize: '16px' }}>{formatBytes(compressedSize)}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span className="tool-description-para-last">Savings</span>
                    <div style={{ fontWeight: 700, color: 'var(--success)', fontSize: '16px' }}>
                      -{Math.max(0, Math.round(((file.size - compressedSize) / file.size) * 100))}%
                    </div>
                  </div>
                  {activeResult?.unchanged && (
                    <div style={{ flexBasis: '100%', fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '6px' }}>
                      {activeResult.withinTarget ? 'Already within target — original kept.' : 'Original kept because recompressing would make it larger.'}
                    </div>
                  )}
                  {activeResult?.preservedText && !activeResult.unchanged && (
                    <div style={{ flexBasis: '100%', fontSize: '11px', color: 'var(--success)', marginTop: '6px' }}>
                      Text stays selectable · repeated page images were merged.
                    </div>
                  )}
                  {activeResult && !activeResult.unchanged && !activeResult.metTarget && (
                    <div style={{ flexBasis: '100%', fontSize: '11px', color: 'var(--warning, #b45309)', marginTop: '6px' }}>
                      Closest size reached without making the document unreadable.
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', gap: '12px', width: '100%', marginTop: '16px' }}>
                <button
                  className="btn btn-primary btn-gradient"
                  onClick={handleDownload}
                  disabled={processing || !compressedBlob}
                  style={{ flex: 1, padding: '14px', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '16px' }}
                >
                  <Download size={18} /> {files.length > 1 ? 'Download This PDF' : 'Download Optimized PDF'}
                </button>
                {compressedBlob && (
                  <SecureShareButton 
                    file={compressedBlob} 
                    fileName={`${file ? file.name.replace(/\.pdf$/i, '') : 'document'}-compressed-${targetSize}.pdf`} 
                  />
                )}
              </div>
              {files.length > 1 && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleDownloadAll}
                  disabled={processing || !results.some((r) => r?.blob)}
                  style={{ width: '100%', padding: '12px', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '14px' }}
                >
                  <Download size={16} /> Download all {results.filter((r) => r?.blob).length} as ZIP
                </button>
              )}
              <ContinueWithBlob
                sourceToolId="compress-pdf"
                blob={compressedBlob}
                fileName={file ? `${basename(file.name)}-compressed-${targetSize}.pdf` : 'compressed.pdf'}
                mimeType="application/pdf"
                    restoreFile={file}
                disabled={processing || !compressedBlob}
              />
            </div>
          </section>
        )}

        <section className="container tool-description-section">
          <h2>State-of-the-Art Browser-Based PDF Compressor</h2>
          <p className="tool-description-para">
            Perfect for Indian students and government portals that enforce strict upload limits like 100KB, 200KB or 500KB.
            Because pages are rendered locally in your browser, it works instantly on your phone or computer with zero server roundtrips.
          </p>
          <p className="tool-description-para-last">
            ✓ Real target-size compression · ✓ Never inflates your file · ✓ Perfect for passport submissions and tax portals.
          </p>
        </section>

        <HowItWorks steps={[
          ['Upload PDF File', 'Drag or select a PDF file up to 100MB.'],
          ['Choose Size Preset', 'Select 100KB, 200KB, 500KB or customize using the slider.'],
          ['Download Optimized PDF', 'Instantly save the smaller, clean PDF in your browser.']
        ]} />
        <FaqSection faqs={faqs} />

        <section className="container related-tools-section">
          <h3 className="related-tools-title">Related PDF Tools</h3>
          <div className="related-tools-links">
            <a href="/split-pdf" className="btn btn-secondary btn-related">Split PDF</a>
            <a href="/merge-pdf" className="btn btn-secondary btn-related">Merge PDF</a>
            <a href="/resize-pdf" className="btn btn-secondary btn-related">Resize PDF</a>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
