import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import JSZip from 'jszip'
import {
  UploadCloud, X, ChevronRight, Minimize2, Merge, Scissors, FileImage,
  FileText, RotateCw, Lock, LockOpen, PenLine, Droplets, Hash, Crop,
  Maximize2, Repeat, Music, Film, Image as ImageIcon, Share2, FileType,
  Sparkles,
} from 'lucide-react'
import { useWorkflow } from '../../../context/WorkflowContext'
import { useShare } from '../../../context/ShareContext'
import { suggestToolsWithMagic } from '../../../utils/fileRouting'
import { pipelineStore } from '../../../store/pipeline-store'

const FORMAT_CHIPS = ['PDF', 'JPG', 'PNG', 'HEIC', 'MP4', 'DOCX', 'MP3', 'ZIP', 'ANY']

const ICONS = {
  'compress-pdf': Minimize2,
  'merge-pdf': Merge,
  'split-pdf': Scissors,
  'pdf-to-jpg': FileImage,
  'pdf-to-word': FileText,
  'rotate-pdf': RotateCw,
  'protect-pdf': Lock,
  'unlock-pdf': LockOpen,
  'sign-pdf': PenLine,
  'watermark-pdf': Droplets,
  'number-pdf': Hash,
  'crop-pdf': Crop,
  'resize-pdf': Maximize2,
  compress: Minimize2,
  resize: Maximize2,
  convert: FileType,
  'image-to-pdf': FileText,
  'heic-to-jpg': ImageIcon,
  'passport-photo': ImageIcon,
  'jpg-to-pdf': FileText,
  'png-to-pdf': FileText,
  'compress-video': Film,
  'trim-video': Scissors,
  'merge-video': Merge,
  'mov-to-mp4': Film,
  'mp4-to-mp3': Music,
  'mov-to-mp3': Music,
  'repeat-video': Repeat,
  'word-to-pdf': FileText,
  share: Share2,
}

const isEditableTarget = (el) =>
  !!el &&
  (el.isContentEditable ||
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT')

export default function DropCard() {
  const navigate = useNavigate()
  const { startHandoff } = useWorkflow()
  const { setFileToShare } = useShare()
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState(null)
  const [preparingShare, setPreparingShare] = useState(false)

  const acceptFiles = async (files) => {
    const list = Array.from(files || []).filter(Boolean)
    if (!list.length) return
    const plan = await suggestToolsWithMagic(list)
    if (!plan) return
    setStatus('')
    setPending(plan)
  }

  const openTool = async (option) => {
    if (option.toolId === 'share') {
      const files = pending.files
      if (!files.length) return
      setPreparingShare(true)
      setStatus('Preparing P2P share…')
      try {
        let shareFile = files[0]
        if (files.length > 1) {
          const zip = new JSZip()
          files.forEach((file, index) => {
            zip.file(file.name || `file-${index + 1}`, file)
          })
          const blob = await zip.generateAsync({ type: 'blob' })
          shareFile = new File([blob], 'fileora-files.zip', { type: 'application/zip' })
        }
        setFileToShare(shareFile)
        setPending(null)
        setStatus('')
        navigate('/share')
      } catch (err) {
        console.error('[Drop] P2P share preparation failed:', err)
        setStatus('Could not prepare those files for sharing. Please try again.')
      } finally {
        setPreparingShare(false)
      }
      return
    }

    if (option.route.startsWith('/tools/')) {
      const targetSlug = option.route.split('/tools/')[1]?.split('?')[0]
      if (targetSlug) pipelineStore.setHandoff(pending.files, targetSlug)
      setPending(null)
      setStatus('')
      navigate(option.route)
      return
    }

    setStatus(`Opening ${option.label}…`)
    startHandoff({
      files: pending.files,
      file: pending.files[0],
      sourceToolId: 'home-drop',
      sourceTitle: 'the homepage',
      targetToolId: option.toolId,
    })
    navigate(option.route, { state: { workflowHandoff: true } })
  }

  const reset = () => {
    setPending(null)
    setStatus('')
    if (inputRef.current) inputRef.current.value = ''
  }

  useEffect(() => {
    const onPaste = (e) => {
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
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])

  const onDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    acceptFiles(e.dataTransfer?.files)
  }

  return (
    <section
      className={`fx-drop-panel${dragging ? ' is-dragging' : ''}${pending ? ' has-suggestions' : ''}`}
      aria-labelledby="fx-drop-title"
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false)
      }}
      onDrop={onDrop}
    >
      {pending ? (
        <div className="fx-suggest" aria-live="polite">
          <div className="fx-suggest-head">
            <div>
              <span className="fx-panel-kicker">02 / Universal drop</span>
              <h2 id="fx-drop-title" className="fx-suggest-title">
                {pending.summary} <em>ready.</em>
              </h2>
              <p className="fx-suggest-sub">Pick a path. The file never leaves this browser.</p>
            </div>
            <button type="button" className="fx-suggest-close" onClick={reset} aria-label="Clear files">
              <X size={18} />
            </button>
          </div>

          <div className="fx-suggest-list">
            {pending.options.map((option, index) => {
              const Icon = ICONS[option.toolId] || FileText
              return (
                <button
                  key={option.toolId}
                  type="button"
                  className={`fx-suggest-item${index === 0 ? ' is-rec' : ''}`}
                  onClick={() => openTool(option)}
                  disabled={preparingShare}
                >
                  <span className="fx-suggest-ico"><Icon size={18} /></span>
                  <span className="fx-suggest-body">
                    <span className="fx-suggest-label">{option.label}</span>
                    <span className="fx-suggest-hint">{option.hint}</span>
                  </span>
                  {index === 0 && (
                    <span className="fx-suggest-badge"><Sparkles size={11} /> Suggested</span>
                  )}
                  <ChevronRight size={17} className="fx-suggest-arrow" />
                </button>
              )
            })}
          </div>

          <p className="fx-suggest-foot">
            <button type="button" className="fx-link" onClick={() => inputRef.current?.click()}>
              Choose different files
            </button>
            <span>or drop more here</span>
          </p>
        </div>
      ) : (
        <>
          <div className="fx-panel-top">
            <span className="fx-panel-kicker">02 / Universal drop</span>
            <span className="fx-panel-live"><i aria-hidden="true" /> Zero upload</span>
          </div>

          <h2 id="fx-drop-title" className="fx-panel-title">Drop a file. Get the right tool.</h2>
          <p className="fx-panel-sub">
            Images, PDFs, video, docs, audio, archives — Fileora reads the type and suggests a path.
          </p>

          <div className="fx-intake-formats" aria-label="Supported formats">
            {FORMAT_CHIPS.map((f) => (
              <span key={f}>{f}</span>
            ))}
          </div>

          <button
            type="button"
            className={`fx-dropwell${dragging ? ' is-drag' : ''}`}
            onClick={() => inputRef.current?.click()}
          >
            <UploadCloud size={24} aria-hidden="true" />
            <strong>{dragging ? 'Release to open' : 'Choose a file'}</strong>
            <span>or drag &amp; drop · paste with ⌘V</span>
          </button>

          <div className="fx-drop-foot">
            <span><i aria-hidden="true" /> Stays in this tab</span>
            <span>No account needed</span>
          </div>
        </>
      )}

      {status && <p className="fx-intake-status" role="status">{status}</p>}

      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          acceptFiles(e.target.files)
          e.target.value = ''
        }}
      />
    </section>
  )
}
