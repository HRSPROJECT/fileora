import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import JSZip from 'jszip'
import { ArrowRight, ChevronDown, UploadCloud, X, FileText, FileImage, Video, FileSpreadsheet, ClipboardPaste } from 'lucide-react'
import { useWorkflow } from '../../context/WorkflowContext'
import { useShare } from '../../context/ShareContext'

// ---------------------------------------------------------------------------
// Extension → recommended actions routing table
// Each action references a toolId from workflowEngine TOOLS (so the landing
// tool consumes the dropped files via its existing useWorkflowHandoff hook).
// ---------------------------------------------------------------------------
const PDF_ACTIONS = [
  'compress-pdf', 'merge-pdf', 'split-pdf', 'pdf-to-word', 'pdf-to-jpg',
  'sign-pdf', 'protect-pdf', 'unlock-pdf', 'rotate-pdf', 'crop-pdf',
  'resize-pdf', 'watermark-pdf', 'number-pdf',
]
const IMAGE_ACTIONS = [
  'compress', 'resize', 'convert', 'image-to-pdf', 'passport-photo', 'scanner',
]
const HEIC_ACTIONS = ['heic-to-jpg', 'image-to-pdf']
const MOV_ACTIONS = ['mov-to-mp4', 'mov-to-mp3', 'compress-video', 'trim-video']
const VIDEO_ACTIONS = ['compress-video', 'trim-video', 'mp4-to-mp3', 'merge-video', 'repeat-video']
const DOC_ACTIONS = ['word-to-pdf']

// toolId → display label (kept local so the hero never needs the full TOOLS map)
const ACTION_LABELS = {
  'compress-pdf': 'Compress PDF',
  'merge-pdf': 'Merge PDF',
  'split-pdf': 'Split PDF',
  'pdf-to-word': 'PDF to Word',
  'pdf-to-jpg': 'PDF to JPG',
  'sign-pdf': 'Sign PDF',
  'protect-pdf': 'Protect PDF',
  'unlock-pdf': 'Unlock PDF',
  'rotate-pdf': 'Rotate PDF',
  'crop-pdf': 'Crop PDF',
  'resize-pdf': 'Resize PDF',
  'watermark-pdf': 'Watermark PDF',
  'number-pdf': 'Add Page Numbers',
  'compress': 'Compress Image',
  'resize': 'Resize Image',
  'convert': 'Convert Format',
  'image-to-pdf': 'Image to PDF',
  'passport-photo': 'Passport Photo',
  'scanner': 'AI Document Scanner',
  'heic-to-jpg': 'HEIC to JPG/PNG',
  'mov-to-mp4': 'MOV to MP4',
  'mov-to-mp3': 'MOV to MP3',
  'compress-video': 'Compress Video',
  'trim-video': 'Trim Video',
  'mp4-to-mp3': 'Extract MP3 Audio',
  'merge-video': 'Merge Video',
  'repeat-video': 'Video Repeater',
  'word-to-pdf': 'Word to PDF',
}

// toolId → route
const ACTION_ROUTES = {
  'compress-pdf': '/compress-pdf', 'merge-pdf': '/merge-pdf', 'split-pdf': '/split-pdf',
  'pdf-to-word': '/pdf-to-word', 'pdf-to-jpg': '/pdf-to-jpg', 'sign-pdf': '/sign-pdf',
  'protect-pdf': '/protect-pdf', 'unlock-pdf': '/unlock-pdf', 'rotate-pdf': '/rotate-pdf',
  'crop-pdf': '/crop-pdf', 'resize-pdf': '/resize-pdf', 'watermark-pdf': '/watermark-pdf',
  'number-pdf': '/number-pdf', 'compress': '/compress', 'resize': '/resize',
  'convert': '/convert', 'image-to-pdf': '/image-to-pdf', 'passport-photo': '/passport-photo',
  'scanner': '/scanner', 'heic-to-jpg': '/heic-to-jpg', 'mov-to-mp4': '/mov-to-mp4',
  'mov-to-mp3': '/mov-to-mp3', 'compress-video': '/compress-video', 'trim-video': '/trim-video',
  'mp4-to-mp3': '/mp4-to-mp3', 'merge-video': '/merge-video', 'repeat-video': '/repeat-video',
  'word-to-pdf': '/word-to-pdf',
}

const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'bmp', 'tiff']
const VIDEO_EXTS = ['mp4', 'webm', 'mkv', 'avi']
const HEIC_EXTS = ['heic', 'heif']
const DOC_EXTS = ['doc', 'docx']

// Batch actions, ordered with the most useful multi-file tool first so a batch
// drop lands on Merge / Image-to-PDF / Merge-video straight away.
const BATCH_PDF_ACTIONS = ['merge-pdf', ...PDF_ACTIONS.filter((a) => a !== 'merge-pdf')]
const BATCH_IMAGE_ACTIONS = ['image-to-pdf', 'compress', 'resize', 'convert', 'passport-photo', 'scanner']
const BATCH_VIDEO_ACTIONS = ['merge-video', 'compress-video', 'trim-video', 'repeat-video', 'mp4-to-mp3']

function kindOf(file) {
  const name = file?.name || ''
  const dotIdx = name.lastIndexOf('.')
  const ext = dotIdx > 0 ? name.slice(dotIdx + 1).toLowerCase() : ''
  const mime = (file?.type || '').toLowerCase()
  if (ext === 'pdf' || mime === 'application/pdf') return 'pdf'
  if (HEIC_EXTS.includes(ext) || mime === 'image/heic' || mime === 'image/heif') return 'heic'
  if (IMAGE_EXTS.includes(ext) || mime.startsWith('image/')) return 'image'
  if (ext === 'mov' || mime === 'video/quicktime') return 'mov'
  if (VIDEO_EXTS.includes(ext) || mime.startsWith('video/')) return 'video'
  if (
    DOC_EXTS.includes(ext) ||
    mime === 'application/msword' ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) return 'doc'
  return 'other'
}

function classify(files) {
  if (!files || files.length === 0) return null
  const list = Array.from(files)
  const total = list.length
  const counts = { pdf: 0, heic: 0, image: 0, mov: 0, video: 0, doc: 0, other: 0 }
  list.forEach((file) => { counts[kindOf(file)] += 1 })

  // Multi-file smart routing: a batch of the same broad type is treated as a
  // batch job, not as "whichever file happened to be first".
  if (total >= 2) {
    if (counts.pdf >= 2) {
      return { actions: BATCH_PDF_ACTIONS, accent: 'pdf', label: `${total} PDF documents`, ext: 'pdf' }
    }
    if (counts.image + counts.heic >= 2) {
      return { actions: BATCH_IMAGE_ACTIONS, accent: 'image', label: `${total} images`, ext: 'image' }
    }
    if (counts.mov + counts.video >= 2) {
      return { actions: BATCH_VIDEO_ACTIONS, accent: 'video', label: `${total} videos`, ext: 'video' }
    }
  }

  // Single file (or a mixed bag) — route by the first file's type.
  const first = list[0]
  const name = first.name || ''
  const dotIdx = name.lastIndexOf('.')
  const ext = dotIdx > 0 ? name.slice(dotIdx + 1).toLowerCase() : ''
  const kind = kindOf(first)
  if (kind === 'pdf') return { actions: PDF_ACTIONS, accent: 'pdf', label: 'PDF document', ext }
  if (kind === 'heic') return { actions: HEIC_ACTIONS, accent: 'image', label: 'Apple HEIC photo', ext }
  if (kind === 'image') return { actions: IMAGE_ACTIONS, accent: 'image', label: 'Image file', ext }
  if (kind === 'mov') return { actions: MOV_ACTIONS, accent: 'video', label: 'QuickTime video', ext }
  if (kind === 'video') return { actions: VIDEO_ACTIONS, accent: 'video', label: 'Video file', ext }
  if (kind === 'doc') return { actions: DOC_ACTIONS, accent: 'pdf', label: 'Word document', ext }
  return { actions: [], accent: 'share', label: 'file', ext }
}

const formatSize = (bytes) => {
  if (!bytes || bytes < 1) return '0 KB'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const value = bytes / 1024 ** i
  // Whole numbers for bytes, one decimal for larger units, drop trailing .0
  const decimals = i === 0 ? 0 : 1
  return `${parseFloat(value.toFixed(decimals))} ${units[i]}`
}

// True when focus is inside a text field, so pasted clipboard files should not
// hijack the dropzone (e.g. paste inside the tool search box).
const isEditableTarget = (el) =>
  !!el && (el.isContentEditable ||
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT')

// --- Drag/drop helpers -----------------------------------------------------
// Chrome only exposes folder contents through FileSystemEntry APIs, and
// readEntries returns batches (usually 100), so keep reading until empty.
const readAllDirectoryEntries = (dirEntry) =>
  new Promise((resolve) => {
    const reader = dirEntry.createReader()
    const entries = []
    const readBatch = () => {
      reader.readEntries(
        (batch) => {
          if (!batch.length) {
            resolve(entries)
            return
          }
          entries.push(...batch)
          readBatch()
        },
        () => resolve(entries),
      )
    }
    readBatch()
  })

const entriesToFiles = async (entries) => {
  const files = []
  for (const entry of entries) {
    if (entry.isFile) {
      const file = await new Promise((resolve) => entry.file(resolve, () => resolve(null)))
      if (file) files.push(file)
    } else if (entry.isDirectory) {
      const children = await readAllDirectoryEntries(entry)
      files.push(...(await entriesToFiles(children)))
    }
  }
  return files
}

// Returns a flat File[] whether the user dropped loose files or a whole
// folder (recursively). Falls back to dataTransfer.files when the entry API
// is unavailable (e.g. some browsers).
const filesFromDataTransfer = async (dataTransfer) => {
  const items = dataTransfer?.items
  if (items && items.length) {
    const entries = []
    for (const item of items) {
      if (item.kind === 'file' && typeof item.webkitGetAsEntry === 'function') {
        const entry = item.webkitGetAsEntry()
        if (entry) entries.push(entry)
      }
    }
    if (entries.length) {
      const walked = await entriesToFiles(entries)
      if (walked.length) return walked
    }
  }
  return Array.from(dataTransfer?.files || [])
}

export default function HeroSection() {
  const navigate = useNavigate()
  const { startHandoff } = useWorkflow()
  const { setFileToShare } = useShare()
  const [dragging, setDragging] = useState(false)
  const [overlayDrag, setOverlayDrag] = useState(false)
  const [dropped, setDropped] = useState(null) // { files, actions, accent, label, ext }
  const [sharingZip, setSharingZip] = useState(false)
  const depthRef = useRef(0)
  const overlayDepthRef = useRef(0)
  const dropzoneRef = useRef(null)
  const fileInputRef = useRef(null)
  const folderInputRef = useRef(null)

  const acceptFiles = useCallback((fileList) => {
    const files = Array.from(fileList || [])
    if (files.length === 0) return
    const info = classify(files)
    if (!info) return
    setDropped({ files, ...info })
  }, [])

  const handleDrop = async (e) => {
    e.preventDefault()
    depthRef.current = 0
    overlayDepthRef.current = 0
    setDragging(false)
    setOverlayDrag(false)
    const files = await filesFromDataTransfer(e.dataTransfer)
    if (files.length) acceptFiles(files)
  }

  const loadSample = async (kind) => {
    try {
      let file
      if (kind === 'pdf') {
        const { jsPDF } = await import('jspdf')
        const doc = new jsPDF({ unit: 'pt', format: 'a4' })
        doc.setFillColor(14, 165, 233)
        doc.rect(0, 0, 595, 120, 'F')
        doc.setTextColor(255, 255, 255)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(24)
        doc.text('Fileora sample PDF', 48, 72)
        doc.setTextColor(30, 41, 59)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(12)
        doc.text('This file was generated in your browser.', 48, 168)
        doc.text('Drop your own PDF to try compression or merging.', 48, 190)
        file = new File([doc.output('blob')], 'fileora-sample.pdf', { type: 'application/pdf' })
      } else {
        const canvas = document.createElement('canvas')
        canvas.width = 1200
        canvas.height = 800
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        const grad = ctx.createLinearGradient(0, 0, 1200, 800)
        grad.addColorStop(0, '#0ea5e9')
        grad.addColorStop(1, '#10b981')
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, 1200, 800)
        ctx.fillStyle = 'rgba(255,255,255,0.94)'
        ctx.textAlign = 'center'
        ctx.font = 'bold 72px system-ui, sans-serif'
        ctx.fillText('Fileora sample image', 600, 380)
        ctx.font = '36px system-ui, sans-serif'
        ctx.fillText('Drop your own file to try it for real', 600, 450)
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
        if (!blob) return
        file = new File([blob], 'fileora-sample.png', { type: 'image/png' })
      }
      acceptFiles([file])
      requestAnimationFrame(() =>
        dropzoneRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      )
    } catch {
      // Canvas / jsPDF failure — the real dropzone still works.
    }
  }

  // Window-wide drag: show a "drop anywhere" overlay and accept drops even if
  // the user misses the hero dropzone.
  useEffect(() => {
    const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files')

    const onDragEnter = (e) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      overlayDepthRef.current += 1
      setOverlayDrag(true)
    }
    const onDragOver = (e) => {
      if (!hasFiles(e)) return
      e.preventDefault()
    }
    const onDragLeave = (e) => {
      if (!hasFiles(e)) return
      overlayDepthRef.current -= 1
      if (overlayDepthRef.current <= 0) {
        overlayDepthRef.current = 0
        setOverlayDrag(false)
      }
    }
    const onDrop = async (e) => {
      if (!hasFiles(e)) return
      // Let the hero dropzone's own handler own drops inside it.
      if (dropzoneRef.current && dropzoneRef.current.contains(e.target)) return
      e.preventDefault()
      overlayDepthRef.current = 0
      setOverlayDrag(false)
      const files = await filesFromDataTransfer(e.dataTransfer)
      if (files.length) {
        acceptFiles(files)
        requestAnimationFrame(() =>
          dropzoneRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
        )
      }
    }

    window.addEventListener('dragenter', onDragEnter)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onDragEnter)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [acceptFiles])

  // Global paste: Cmd+V / Ctrl+V with a file or screenshot in the clipboard
  useEffect(() => {
    const onPaste = (e) => {
      // Let text fields (search box, future inputs) keep their native paste.
      if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return
      const items = e.clipboardData?.items
      if (!items) return
      const files = []
      for (const item of items) {
        if (item.kind === 'file') {
          const f = item.getAsFile()
          if (f) files.push(f)
        }
      }
      if (files.length) {
        e.preventDefault()
        acceptFiles(files)
        dropzoneRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [acceptFiles])

  const reset = () => {
    setDropped(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
    requestAnimationFrame(() => dropzoneRef.current?.focus())
  }

  const goShare = async () => {
    if (!dropped?.files?.length || sharingZip) return
    if (dropped.files.length === 1) {
      setFileToShare(dropped.files[0])
      navigate('/share')
      return
    }
    setSharingZip(true)
    try {
      const zip = new JSZip()
      dropped.files.forEach((f, idx) => {
        const name = f.name || `file-${idx + 1}`
        zip.file(name, f)
      })
      const blob = await zip.generateAsync({ type: 'blob' })
      setFileToShare(new File([blob], 'fileora-files.zip', { type: 'application/zip' }))
      navigate('/share')
    } finally {
      setSharingZip(false)
    }
  }

  const goTool = (toolId) => {
    const files = dropped.files
    // Tools that accept a single file only get the first; multi tools get all.
    startHandoff({
      files,
      file: files[0],
      sourceToolId: 'hero-dropzone',
      sourceTitle: 'the homepage dropzone',
      targetToolId: toolId,
    })
    navigate(ACTION_ROUTES[toolId], { state: { workflowHandoff: true } })
  }

  const summary = dropped
    ? dropped.files.length === 1
      ? dropped.files[0].name
      : `${dropped.files.length} files`
    : ''
  const totalSize = dropped
    ? dropped.files.reduce((sum, f) => sum + (f.size || 0), 0)
    : 0

  return (
    <section className="hero-section hero-compact">
      <div className="container hero-inner hero-inner-compact">
        <p className="eyebrow">Fileora for file work that stays yours</p>
        <h1 className="hero-headline-compact">
          Private file tools that run{' '}
          <span className="hero-headline-accent">100% in your browser.</span>
        </h1>
        <p className="hero-subheadline">
          Compress, convert, merge, and share PDFs, images, and videos locally —
          zero uploads, no limits, works offline.
        </p>

        <div className="hero-actions">
          <Link className="btn btn-primary" to="/compress">
            Compress Image <ArrowRight size={18} />
          </Link>
          <a className="btn btn-secondary" href="#tools">
            View All Tools <ChevronDown size={18} />
          </a>
        </div>

        {/* Universal smart dropzone */}
        <div
          ref={dropzoneRef}
          className={`hero-dropzone${dragging ? ' dragging' : ''}${dropped ? ' has-file' : ''}`}
          onClick={() => !dropped && fileInputRef.current?.click()}
          onDragEnter={(e) => {
            e.preventDefault()
            depthRef.current += 1
            setDragging(true)
          }}
          onDragOver={(e) => e.preventDefault()}
          onDragLeave={(e) => {
            e.preventDefault()
            depthRef.current -= 1
            if (depthRef.current <= 0) {
              depthRef.current = 0
              setDragging(false)
            }
          }}
          onDrop={handleDrop}
          {...(!dropped && {
            role: 'button',
            tabIndex: 0,
            onKeyDown: (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                fileInputRef.current?.click()
              }
            },
            'aria-label': 'Drop, paste, or choose any file',
          })}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="visually-hidden"
            onChange={(e) => acceptFiles(e.target.files)}
            aria-hidden="true"
            tabIndex={-1}
          />
          <input
            ref={folderInputRef}
            type="file"
            multiple
            webkitdirectory=""
            directory=""
            className="visually-hidden"
            onChange={(e) => acceptFiles(e.target.files)}
            aria-hidden="true"
            tabIndex={-1}
          />

          {!dropped ? (
            <>
              <UploadCloud size={30} className="hero-dropzone-icon" />
              <p className="hero-dropzone-title">
                <strong>Drop, paste, or click to choose</strong> any file
              </p>
              <p className="hero-dropzone-sub">
                PDF · JPG · PNG · HEIC · MP4 · MOV · DOCX — we route you to the
                right tool instantly. Nothing is uploaded.
              </p>
              <p className="hero-dropzone-hint">
                <ClipboardPaste size={13} /> Tip: paste a screenshot with ⌘V / Ctrl+V
              </p>
              <div className="hero-dropzone-links">
                <button
                  type="button"
                  className="hero-inline-link"
                  onClick={(e) => { e.stopPropagation(); loadSample('pdf') }}
                >
                  Try a sample PDF
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  className="hero-inline-link"
                  onClick={(e) => { e.stopPropagation(); loadSample('image') }}
                >
                  Try a sample image
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  className="hero-inline-link"
                  onClick={(e) => { e.stopPropagation(); folderInputRef.current?.click() }}
                >
                  Choose a folder
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Active state: file summary bar */}
              <div className="hero-file-bar">
                <span className={`tool-icon-badge cat-${dropped.accent}`} aria-hidden="true">
                  {dropped.accent === 'pdf' ? <FileText size={16} />
                    : dropped.accent === 'video' ? <Video size={16} />
                    : dropped.accent === 'share' ? <FileSpreadsheet size={16} />
                    : <FileImage size={16} />}
                </span>
                <span className="hero-file-name" title={summary}>{summary}</span>
                <span className="hero-file-size">{formatSize(totalSize)}</span>
                <button type="button" className="hero-file-reset" onClick={reset} aria-label="Clear files">
                  <X size={16} />
                </button>
              </div>

              {/* Recommended actions for the dropped type */}
              {dropped.actions.length > 0 && (
                <div className="hero-actions-grid">
                  {dropped.actions.map((toolId) => (
                    <button
                      type="button"
                      key={toolId}
                      className={`hero-action-chip cat-${dropped.accent}`}
                      onClick={() => goTool(toolId)}
                    >
                      {ACTION_LABELS[toolId] || toolId} <ArrowRight size={14} />
                    </button>
                  ))}
                </div>
              )}

              <div className="hero-actions-grid">
                <button type="button" className="hero-action-chip cat-extra" onClick={goShare} disabled={sharingZip}>
                  {sharingZip ? 'Packaging ZIP…' : dropped.files.length > 1 ? 'P2P File Share (ZIP)' : 'P2P File Share'} <ArrowRight size={14} />
                </button>
              </div>
              <p className="hero-dropzone-hint">
                Files stay in memory — handed straight to the tool you pick.
              </p>
            </>
          )}
        </div>

        {/* Compact trust strip, directly below the dropzone */}
        <ul className="hero-trust-bar" aria-label="Key benefits">
          <li>Files Never Uploaded</li>
          <li>WebAssembly Powered</li>
          <li>Offline Ready</li>
          <li>Free Forever</li>
        </ul>

        {/* Product Hunt Featured Badge */}
        <div className="hero-badge-container">
          <a
            href="https://www.producthunt.com/products/fileora-free-online-file-tools?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-fileora-free-online-file-tools"
            target="_blank"
            rel="noopener noreferrer"
            className="hero-badge-link"
          >
            <img
              src="/product-hunt-badge.svg"
              alt="Fileora — Free Online File Tools - Free file tools that run entirely in your browser  | Product Hunt"
              width="250"
              height="54"
              loading="lazy"
              decoding="async"
            />
          </a>
        </div>
      </div>

      {overlayDrag && (
        <div className="drop-overlay" aria-hidden="true">
          <div className="drop-overlay-card">
            <UploadCloud size={40} />
            <p>Drop anywhere on Fileora to start</p>
            <span>Your file stays on your device — nothing is uploaded.</span>
          </div>
        </div>
      )}
    </section>
  )
}
