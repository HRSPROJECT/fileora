import { useRef, useState } from 'react'
import { UploadCloud } from 'lucide-react'
import { useBlobUrl } from '../../utils/useBlobUrl'

export default function DropZone({
  accept,
  multiple = false,
  maxSizeLabel = '',
  helpText,
  onFiles,
  previewFile,
  error,
}) {
  const inputRef = useRef(null)
  const [isDragging, setIsDragging] = useState(false)
  const [localError, setLocalError] = useState('')
  const previewUrl = useBlobUrl(previewFile)

  const handleFiles = (fileList) => {
    if (!fileList || fileList.length === 0) return
    const incoming = Array.from(fileList)
    const sizeMatch = maxSizeLabel.match(/([\d.]+)\s*(KB|MB|GB)/i)
    if (!sizeMatch) { setLocalError(''); onFiles(incoming); return }
    const units = { kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3 }
    const limit = Number(sizeMatch[1]) * units[sizeMatch[2].toLowerCase()]
    const isTotal = /\btotal\b/i.test(maxSizeLabel)
    if (isTotal && incoming.reduce((sum, file) => sum + file.size, 0) > limit) {
      setLocalError(`The selected files exceed the ${maxSizeLabel} limit.`)
      return
    }
    const accepted = incoming.filter((file) => file.size <= limit)
    const rejected = incoming.filter((file) => file.size > limit)
    setLocalError(rejected.length ? `${rejected.map((file) => file.name).join(', ')} exceed the ${maxSizeLabel} limit.` : '')
    if (accepted.length) onFiles(accepted)
  }

  return (
    <div
      className={`drop-zone ${isDragging ? 'dragging' : ''}`}
      onDragOver={(event) => {
        event.preventDefault()
        setIsDragging(true)
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setIsDragging(false)
        handleFiles(event.dataTransfer.files)
      }}
      onClick={(event) => {
        if (event.target !== inputRef.current) inputRef.current?.click()
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); inputRef.current?.click() }
      }}
    >
      {previewUrl ? (
        <img className="drop-preview" src={previewUrl} alt="Selected preview" />
      ) : (
        <UploadCloud size={46} />
      )}
      <strong>Drop files here or tap to browse</strong>
      <span>{helpText}</span>
      <small>Accepted: {accept || 'any'}{maxSizeLabel ? ` · Limit: ${maxSizeLabel}` : ''}</small>
      {(error || localError) && <p className="error-message">{error || localError}</p>}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={(event) => { handleFiles(event.target.files); event.target.value = '' }}
      />
    </div>
  )
}
