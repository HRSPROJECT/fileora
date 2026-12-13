import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { AlertTriangle, ArrowLeft, ArrowRightLeft, Download, Settings, Shield, Video } from 'lucide-react'
import Navbar from '../components/shared/Navbar'
import DropZone from '../components/shared/DropZone'
import SecureShareButton from '../components/shared/SecureShareButton'
import ContinueWithBlob from '../components/shared/ContinueWithBlob'
import { formatBytes } from '../utils/imageUtils'
import { normalizeVideoFormat, VIDEO_ACCEPT, VIDEO_OUTPUT_FORMATS, formatFromFilename } from '../utils/videoFormats'
import { convertVideo } from '../utils/videoConvert'

const OUTPUT_ORDER = ['mp4', 'mov', 'webm', 'mkv']
const QUALITY_OPTIONS = [
  { id: 'original', label: 'Original — instant remux' },
  { id: 'high', label: 'High quality — re-encode' },
  { id: 'medium', label: 'Medium — smaller file' },
  { id: 'low', label: 'Low — smallest file' },
]

export default function VideoConverter() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTo = VIDEO_OUTPUT_FORMATS[normalizeVideoFormat(searchParams.get('to'))] ? normalizeVideoFormat(searchParams.get('to')) : 'mp4'
  const [file, setFile] = useState(null)
  const [to, setTo] = useState(initialTo)
  const [quality, setQuality] = useState('original')
  const [error, setError] = useState('')
  const [processing, setProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [progressMsg, setProgressMsg] = useState('')
  const [result, setResult] = useState(null)
  const [resultUrl, setResultUrl] = useState('')

  useEffect(() => {
    if (!result) {
      setResultUrl('')
      return undefined
    }
    const url = URL.createObjectURL(result.blob)
    setResultUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [result])

  const from = file ? (formatFromFilename(file.name) || file.name.split('.').pop()?.toLowerCase() || 'video') : (normalizeVideoFormat(searchParams.get('from')) || 'video')
  const fromLabel = from.toUpperCase()
  const toLabel = VIDEO_OUTPUT_FORMATS[to]?.label || 'MP4'

  const setOutput = (next) => {
    setTo(next)
    const params = new URLSearchParams(searchParams)
    params.set('to', next)
    if (from && from !== 'video') params.set('from', from)
    setSearchParams(params, { replace: true })
  }

  const handleFiles = useCallback((incoming) => {
    const selected = incoming?.[0]
    if (!selected) return
    setError('')
    setResult(null)
    setFile(selected)
    const detected = formatFromFilename(selected.name)
    if (detected) {
      const params = new URLSearchParams(searchParams)
      params.set('from', detected)
      params.set('to', to)
      setSearchParams(params, { replace: true })
    }
  }, [searchParams, setSearchParams, to])

  const handleConvert = async () => {
    if (!file || processing) return
    setProcessing(true)
    setError('')
    setResult(null)
    setProgress(0)
    setProgressMsg('Inspecting video...')

    try {
      const output = await convertVideo(file, {
        to,
        quality,
        onProgress: ({ progress: nextProgress, message }) => {
          if (typeof nextProgress === 'number') setProgress(nextProgress)
          if (message) setProgressMsg(message)
        },
      })
      setResult(output)
      setProgress(100)
      setProgressMsg('Done')
    } catch (err) {
      console.error(err)
      setError(err?.message || 'Could not convert this video. Try another format or file.')
    } finally {
      setProcessing(false)
    }
  }

  const reset = () => {
    setFile(null)
    setResult(null)
    setError('')
    setProcessing(false)
    setProgress(0)
    setProgressMsg('')
  }

  const fromToSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: `${fromLabel} to ${toLabel} Video Converter`,
    url: 'https://fileora.tech/video-converter',
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Any',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  }

  return (
    <div className="app-shell">
      <Navbar />
      <Helmet>
        <title>{fromLabel} to {toLabel} Video Converter — Any Format | Fileora</title>
        <meta name="description" content={`Convert ${fromLabel} to ${toLabel} and any supported video format locally in your browser. Fast remuxing or hardware WebCodecs conversion with no upload.`} />
        <link rel="canonical" href="https://fileora.tech/video-converter" data-rh="true" />
        <meta property="og:title" content={`${fromLabel} to ${toLabel} Video Converter — Any Format | Fileora`} />
        <meta property="og:description" content="Convert any supported video format to MP4, MOV, WebM or MKV locally. No uploads, no signup." />
        <meta property="og:url" content="https://fileora.tech/video-converter" />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="https://fileora.tech/og-image.png" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={`${fromLabel} to ${toLabel} Video Converter | Fileora`} />
        <meta name="twitter:description" content="Convert any supported video format locally in your browser." />
        <meta name="twitter:image" content="https://fileora.tech/og-image.png" />
        <script type="application/ld+json">{JSON.stringify(fromToSchema)}</script>
      </Helmet>

      <main className="tool-main">
        <section className="tool-hero container">
          <span className="eyebrow">Video Utilities</span>
          <h1>{fromLabel === 'VIDEO' ? 'Any Video to Any Format' : `${fromLabel} to ${toLabel} Converter`}</h1>
          <p>Convert {fromLabel === 'VIDEO' ? 'any supported video' : fromLabel} to {toLabel} or another container. The fast path remuxes without re-encoding; hardware WebCodecs is used only when the format must change.</p>
        </section>

        <section className="container" style={{ maxWidth: '860px', margin: '0 auto 4rem auto' }}>
          {error && (
            <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', borderColor: 'var(--danger)', padding: '1rem', marginBottom: '1.5rem', background: 'rgba(239, 68, 68, 0.05)' }}>
              <AlertTriangle color="var(--danger)" size={20} style={{ flexShrink: 0 }} />
              <div style={{ fontSize: '14px', color: 'var(--text-primary)' }}>{error}</div>
            </div>
          )}

          {!file ? (
            <div className="card" style={{ padding: '2rem' }}>
              <DropZone
                accept={VIDEO_ACCEPT}
                maxSizeLabel=""
                helpText="MOV, MP4, MKV, WebM, AVI, M4V, TS and more"
                onFiles={handleFiles}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '1rem', flexWrap: 'wrap', fontSize: '13px', color: 'var(--text-secondary)' }}>
                <span>Output format</span>
                {OUTPUT_ORDER.map((id) => (
                  <button key={id} type="button" onClick={() => setOutput(id)} className={`btn ${to === id ? 'btn-primary' : 'btn-secondary'}`} style={{ minHeight: '38px', padding: '0 14px' }}>
                    {VIDEO_OUTPUT_FORMATS[id].label}
                  </button>
                ))}
              </div>
            </div>
          ) : processing ? (
            <div className="card" style={{ padding: '3rem 2rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem' }}>
              <div className="loading-spinner" style={{ width: '40px', height: '40px' }} />
              <div>
                <div style={{ fontSize: '1.25rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>{progressMsg || 'Converting video...'}</div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Processing locally with native browser media APIs.</p>
              </div>
              <div style={{ width: '100%', maxWidth: '320px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                  <span>Progress</span><span>{progress}%</span>
                </div>
                <div style={{ width: '100%', height: '6px', background: 'var(--bg-tertiary)', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{ width: `${progress}%`, height: '100%', background: 'var(--accent-primary)', transition: 'width 0.2s' }} />
                </div>
              </div>
            </div>
          ) : result ? (
            <div className="card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
                <button onClick={reset} className="btn btn-ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', fontSize: '13px' }}>
                  <ArrowLeft size={16} /> Convert Another Video
                </button>
                <div className="badge"><Shield size={12} style={{ marginRight: '4px' }} /> Processed Offline</div>
              </div>

              <div style={{ background: 'var(--bg-secondary)', borderRadius: '8px', overflow: 'hidden', display: 'flex', justifyContent: 'center' }}>
                {resultUrl ? (
                  <video src={resultUrl} controls playsInline style={{ width: '100%', maxHeight: '420px', display: 'block' }} />
                ) : (
                  <div className="tool-description-para-last" style={{ padding: '24px' }}>Preparing video preview...</div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    {file.name.replace(/\.[^/.]+$/, '')}.{result.ext}
                  </div>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {fromLabel} → {toLabel} · {formatBytes(result.blob.size)}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <a href={resultUrl} download={`${file.name.replace(/\.[^/.]+$/, '')}.${result.ext}`} className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '10px 20px' }}>
                    <Download size={18} /> Download {toLabel}
                  </a>
                  <SecureShareButton file={result.blob} fileName={`${file.name.replace(/\.[^/.]+$/, '')}.${result.ext}`} style={{ padding: '10px 20px' }} />
                </div>
              </div>

              <ContinueWithBlob
                sourceToolId="video-converter"
                blob={result.blob}
                fileName={`${file.name.replace(/\.[^/.]+$/, '')}.${result.ext}`}
                mimeType={result.mime}
                restoreFile={file}
                disabled={processing}
              />
            </div>
          ) : (
            <div className="card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
                <button onClick={reset} className="btn btn-ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', fontSize: '13px' }}>
                  <ArrowLeft size={16} /> Choose Different Video
                </button>
                <div className="badge"><Settings size={12} style={{ marginRight: '4px' }} /> Configure</div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', background: 'var(--bg-secondary)', padding: '1rem', borderRadius: '8px' }}>
                <Video size={36} color="var(--accent-primary)" style={{ flexShrink: 0 }} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{file.name}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{fromLabel} input · {formatBytes(file.size)}</div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Output format
                  <select value={to} onChange={(e) => setOutput(e.target.value)} style={{ minHeight: '44px', padding: '0 12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '16px' }}>
                    {OUTPUT_ORDER.map((id) => <option key={id} value={id}>{VIDEO_OUTPUT_FORMATS[id].label}</option>)}
                  </select>
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)' }}>
                  Quality mode
                  <select value={quality} onChange={(e) => setQuality(e.target.value)} style={{ minHeight: '44px', padding: '0 12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '16px' }}>
                    {QUALITY_OPTIONS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                  </select>
                </label>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--text-secondary)' }}>
                <ArrowRightLeft size={16} />
                {fromLabel} → {toLabel} {quality === 'original' ? '· lossless remux when possible' : '· hardware re-encode'}
              </div>

              <button type="button" className="btn btn-primary btn-gradient" onClick={handleConvert} style={{ minHeight: '52px', fontSize: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                Convert {fromLabel} to {toLabel}
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
