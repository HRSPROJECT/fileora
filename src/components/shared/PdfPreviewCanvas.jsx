import { useEffect, useState } from 'react'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

/**
 * Mobile-safe first-page PDF preview.
 *
 * Safari (especially iOS) often renders blob: PDFs in an <iframe> as blank or
 * with an oversized native viewer. Rendering page 1 to an image keeps the
 * preview inside its container and avoids creating a new blob URL on every
 * render.
 */
export default function PdfPreviewCanvas({ blob = null, url = '', alt = 'PDF preview', style }) {
  const [image, setImage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    let objectUrl = ''

    if (!blob && !url) {
      setImage('')
      setError('')
      return undefined
    }

    ;(async () => {
      try {
        const pdfjs = await import('pdfjs-dist')
        pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl
        const sourceUrl = blob ? (objectUrl = URL.createObjectURL(blob)) : url
        const response = await fetch(sourceUrl)
        if (!response.ok) throw new Error('Could not read PDF')
        const data = new Uint8Array(await response.arrayBuffer())
        const pdf = await pdfjs.getDocument({ data, isEvalSupported: false }).promise
        const page = await pdf.getPage(1)
        const base = page.getViewport({ scale: 1 })
        const scale = Math.min(2, 1000 / Math.max(1, base.width))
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
          setImage(dataUrl)
          setError('')
        }
      } catch {
        if (!cancelled) {
          setImage('')
          setError('Preview unavailable in this browser. Download the PDF to view it.')
        }
      } finally {
        if (objectUrl) URL.revokeObjectURL(objectUrl)
      }
    })()

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [blob, url])

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: 0,
        flex: 1,
        overflow: 'hidden',
        background: '#fff',
        ...style,
      }}
    >
      {image ? (
        <img
          src={image}
          alt={alt}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', background: '#fff' }}
        />
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '24px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px' }}>
          {error || 'Preparing PDF preview...'}
        </div>
      )}
    </div>
  )
}
