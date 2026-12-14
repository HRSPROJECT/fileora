import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import JSZip from 'jszip'
import { ArrowLeftRight, Download, FileArchive, Loader, Play, Share2, Shield, X } from 'lucide-react'
import type { ControlField, ToolDefinition } from '../registry/types'
import { getRegistryContinueTools } from '../registry/tools-registry'
import { getPersonalizedSeo } from '../registry/personalized-copy'
import { pipelineStore } from '../store/pipeline-store'
import { downloadZip } from '../utils/batch-zip'
import { formatBytes } from '../utils/imageUtils'
import { runMediaInWorker } from '../engines/mediaClient'
import { runImageInWorker } from '../engines/imageClient'
import { runPdfInWorker } from '../engines/pdfClient'
import { runArchiveInWorker } from '../engines/archiveClient'
import { runAiInWorker } from '../engines/aiClient'
import DropZone from './shared/DropZone'
import PdfPreviewCanvas from './shared/PdfPreviewCanvas'
import { useShare } from '../context/ShareContext'
import { useWorkflow } from '../context/WorkflowContext'
import { useWorkflowHandoff } from '../hooks/useWorkflowHandoff'

type RunnerProps = { tool: ToolDefinition; initialFiles?: File[] }
type Output = { name: string; blob: Blob }
const EMPTY_FILES: File[] = []

const initialValues = (tool: ToolDefinition) => {
  const values: Record<string, unknown> = { ...(tool.presetParams || {}) }
  for (const control of tool.controlsSchema || []) {
    if (!(control.id in values)) values[control.id] = control.defaultValue
  }
  return values
}

const Control = ({ control, value, onChange }: { control: ControlField; value: unknown; onChange: (value: unknown) => void }) => {
  if (control.type === 'select') {
    return (
      <label className="registry-control">
        <span>{control.label}</span>
        <select value={String(value ?? control.defaultValue)} onChange={(event) => onChange(event.target.value)}>
          {control.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
    )
  }
  if (control.type === 'toggle') {
    return (
      <label className="registry-control registry-toggle">
        <input type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} />
        <span>{control.label}</span>
      </label>
    )
  }
  if (control.type === 'text') {
    return (
      <label className="registry-control">
        <span>{control.label}</span>
        <input type="text" value={String(value ?? '')} placeholder={control.placeholder} onChange={(event) => onChange(event.target.value)} />
      </label>
    )
  }
  const numeric = typeof value === 'number' ? value : Number(value ?? control.defaultValue ?? 0)
  return (
    <label className="registry-control">
      <span>{control.label}{control.type !== 'number' && `: ${numeric}${control.unit || ''}`}</span>
      <input
        type={control.type === 'number' ? 'number' : 'range'}
        min={control.min}
        max={control.max}
        step={control.step || 1}
        value={numeric}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

const UNIT_GROUPS: Record<string, { id: string; label: string; factor: number }[]> = {
  length: [{id:'mm',label:'Millimeter',factor:0.001},{id:'cm',label:'Centimeter',factor:0.01},{id:'m',label:'Meter',factor:1},{id:'km',label:'Kilometer',factor:1000},{id:'in',label:'Inch',factor:0.0254},{id:'ft',label:'Foot',factor:0.3048},{id:'yd',label:'Yard',factor:0.9144},{id:'mi',label:'Mile',factor:1609.344}],
  weight: [{id:'mg',label:'Milligram',factor:0.000001},{id:'g',label:'Gram',factor:0.001},{id:'kg',label:'Kilogram',factor:1},{id:'t',label:'Metric ton',factor:1000},{id:'oz',label:'Ounce',factor:0.0283495},{id:'lb',label:'Pound',factor:0.453592},{id:'st',label:'Stone',factor:6.35029},{id:'ct',label:'Carat',factor:0.0002}],
  data: [{id:'b',label:'Byte',factor:1},{id:'kb',label:'Kilobyte',factor:1000},{id:'kib',label:'Kibibyte',factor:1024},{id:'mb',label:'Megabyte',factor:1e6},{id:'mib',label:'Mebibyte',factor:1048576},{id:'gb',label:'Gigabyte',factor:1e9},{id:'gib',label:'Gibibyte',factor:1073741824},{id:'tb',label:'Terabyte',factor:1e12}],
  speed: [{id:'mps',label:'Meter/second',factor:1},{id:'kph',label:'Kilometer/hour',factor:0.277778},{id:'mph',label:'Mile/hour',factor:0.44704},{id:'knot',label:'Knot',factor:0.514444},{id:'fps',label:'Foot/second',factor:0.3048},{id:'mach',label:'Mach',factor:343}],
  area: [{id:'mm2',label:'Square millimeter',factor:0.000001},{id:'cm2',label:'Square centimeter',factor:0.0001},{id:'m2',label:'Square meter',factor:1},{id:'km2',label:'Square kilometer',factor:1e6},{id:'in2',label:'Square inch',factor:0.00064516},{id:'ft2',label:'Square foot',factor:0.092903},{id:'yd2',label:'Square yard',factor:0.836127},{id:'acre',label:'Acre',factor:4046.86}],
  time: [{id:'ms',label:'Millisecond',factor:0.001},{id:'s',label:'Second',factor:1},{id:'min',label:'Minute',factor:60},{id:'h',label:'Hour',factor:3600},{id:'day',label:'Day',factor:86400},{id:'week',label:'Week',factor:604800}],
  temperature: [{id:'c',label:'Celsius',factor:1},{id:'f',label:'Fahrenheit',factor:1},{id:'k',label:'Kelvin',factor:1},{id:'r',label:'Rankine',factor:1},{id:'re',label:'Réaumur',factor:1}],
}

function OutputPreview({ output }: { output: Output }) {
  const [url, setUrl] = useState('')
  const [text, setText] = useState('')
  useEffect(() => {
    const objectUrl = URL.createObjectURL(output.blob)
    setUrl(objectUrl)
    if (output.blob.type.startsWith('text/') || output.blob.type === 'application/json') {
      output.blob.text().then((value) => setText(value.slice(0, 2000))).catch(() => {})
    }
    return () => URL.revokeObjectURL(objectUrl)
  }, [output.blob])

  if (output.blob.type.startsWith('image/')) return <img className="registry-output-preview" src={url} alt={output.name} />
  if (output.blob.type.startsWith('video/')) return <video className="registry-output-preview" src={url} controls playsInline />
  if (output.blob.type.startsWith('audio/')) return <audio className="registry-output-preview" src={url} controls />
  if (output.blob.type === 'application/pdf') return <div className="registry-pdf-preview"><PdfPreviewCanvas url={url} alt={output.name} style={{}} /></div>
  if (text) return <pre className="registry-output-text">{text}</pre>
  return <div className="registry-output-preview registry-output-generic">Preview available after download</div>
}

function OutputDownload({ blob, name }: { blob: Blob; name: string }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const nextUrl = URL.createObjectURL(blob)
    setUrl(nextUrl)
    return () => URL.revokeObjectURL(nextUrl)
  }, [blob])
  return <a className="btn btn-secondary" href={url || undefined} download={name}><Download size={15} /> Download</a>
}

export default function DynamicToolRunner({ tool, initialFiles = EMPTY_FILES }: RunnerProps) {
  const navigate = useNavigate()
  const { setFileToShare } = useShare() as { setFileToShare: (file: File) => void }
  const { startHandoff } = useWorkflow() as { startHandoff: (payload: Record<string, unknown>) => void }
  const variant = tool.uiVariant || (tool.operation === 'unit' ? 'unit-converter' : ['color','contrast','css-gradient','box-shadow','radius'].includes(tool.operation) ? 'color-studio' : ['password','pin','uuid','ulid','nanoid','qr-svg','lorem','hash'].includes(tool.operation) ? 'live-generator' : tool.engine === 'pure-ts' ? 'split-code' : 'workspace')
  const [files, setFiles] = useState<File[]>(initialFiles)
  const [values, setValues] = useState<Record<string, unknown>>(() => initialValues(tool))
  const [outputs, setOutputs] = useState<Output[]>([])
  const [running, setRunning] = useState(false)
  const [progressDetail, setProgressDetail] = useState('')
  const [notices, setNotices] = useState<string[]>([])
  const [error, setError] = useState('')
  const [progress, setProgress] = useState(0)
  const [textInput, setTextInput] = useState(tool.sampleInput || '')
  const [textOutput, setTextOutput] = useState('')
  const [generatedReady, setGeneratedReady] = useState(false)
  const [unitFrom, setUnitFrom] = useState(String(tool.presetParams?.from || 'm'))
  const [unitTo, setUnitTo] = useState(String(tool.presetParams?.to || 'cm'))
  const helpText = useMemo(() => getPersonalizedSeo(tool).description, [tool])
  const outputFiles = useMemo(() => {
    const next = outputs.map(({ name, blob }) => new File([blob], name, { type: blob.type || 'application/octet-stream' }))
    if (!next.length && textOutput && (!['password', 'pin', 'uuid', 'ulid', 'nanoid'].includes(tool.operation) || generatedReady)) {
      const ext = tool.operation === 'format-convert' ? String(tool.presetParams?.to || 'txt') : 'txt'
      const type = ext === 'json' ? 'application/json' : ext === 'csv' ? 'text/csv' : ext === 'xml' ? 'application/xml' : 'text/plain'
      next.push(new File([textOutput], `${tool.slug}.${ext}`, { type }))
    }
    return next
  }, [outputs, textOutput, tool, generatedReady])
  const related = useMemo(() => getRegistryContinueTools(tool, outputFiles), [tool, outputFiles])

  const receiveHandoff = useCallback(async (incoming: File[]) => {
    setFiles(incoming)
    if ((tool.engine === 'pure-ts' || tool.inputMode === 'text') && incoming[0]) setTextInput(await incoming[0].text())
  }, [tool.engine, tool.inputMode])
  useWorkflowHandoff(tool.slug, { onFiles: receiveHandoff })

  useEffect(() => {
    setValues(initialValues(tool))
    setUnitFrom(String(tool.presetParams?.from || 'm'))
    setUnitTo(String(tool.presetParams?.to || 'cm'))
    setFiles(initialFiles)
    setOutputs([])
    setError('')
    setProgress(0)
    setProgressDetail('')
    setNotices([])
    setTextInput(tool.sampleInput || '')
    setTextOutput('')
    setGeneratedReady(false)
  }, [tool, initialFiles])

  useEffect(() => {
    const handedOff = pipelineStore.takeHandoff(tool.slug)
    if (handedOff.length) setFiles(handedOff)
  }, [tool.slug])

  const addFiles = useCallback((incoming: File[]) => {
    const accepted: File[] = []
    const rejected: string[] = []
    const extensionMimes: Record<string, string> = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', heic: 'image/heic', heif: 'image/heif', bmp: 'image/bmp', ico: 'image/x-icon', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg', flac: 'audio/flac', zip: 'application/zip', txt: 'text/plain', csv: 'text/csv', json: 'application/json' }
    for (const file of incoming) {
      const extension = file.name.split('.').pop()?.toLowerCase() || ''
      const mime = file.type || extensionMimes[extension] || ''
      const matches = tool.acceptedMimes.some((pattern) => pattern === '*' || pattern === '*/*' || pattern === mime || (pattern.endsWith('/') && mime.startsWith(pattern)))
      if (!matches) rejected.push(file.name)
      else if (!file.size) rejected.push(`${file.name} (empty file)`)
      else accepted.push(file)
    }
    if (accepted.length) {
      setFiles((current) => (tool.engine === 'pure-ts' || tool.operation === 'text-to-pdf' || tool.operation === 'markdown-to-pdf' ? accepted.slice(-1) : [...current, ...accepted]))
      setOutputs([])
    }
    setError(rejected.length ? `These files are not supported: ${rejected.join(', ')}` : '')
  }, [tool.acceptedMimes])

  const removeFile = (index: number) => {
    setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))
    setOutputs([])
    setError('')
  }

  const reset = () => { setFiles([]); setOutputs([]); setError(''); setProgress(0); setTextOutput(''); setGeneratedReady(false); setTextInput(tool.sampleInput || ''); setNotices([]) }


  const shareResult = async () => {
    const resultFiles = outputFiles
    if (!resultFiles.length) return

    let fileToShare = resultFiles[0]
    if (resultFiles.length > 1) {
      const zip = new JSZip()
      const usedNames = new Set<string>()
      resultFiles.forEach((file, index) => {
        let name = file.name || `file-${index + 1}`
        if (usedNames.has(name)) name = `${index + 1}-${name}`
        usedNames.add(name)
        zip.file(name, file)
      })
      const blob = await zip.generateAsync({ type: 'blob' })
      fileToShare = new File([blob], 'fileora-files.zip', { type: 'application/zip' })
    }
    setFileToShare(fileToShare)
    navigate('/share')
  }

  const continueWithTool = (target: ToolDefinition) => {
    if (!outputFiles.length) return
    const accepts = (file: File) => target.acceptedMimes.some((pattern) =>
      pattern === '*' || pattern === '*/*' || pattern === file.type || (pattern.endsWith('/') && file.type.startsWith(pattern)),
    )
    const acceptedFiles = outputFiles.filter(accepts)
    const handoffFiles = target.engine === 'pure-ts' ? acceptedFiles.slice(0, 1) : acceptedFiles
    if (!handoffFiles.length || !handoffFiles.every(accepts)) return
    setOutputs([])
    setError('')
    setProgress(0)
    setProgressDetail('')
    setNotices([])
    setTextOutput('')
    setGeneratedReady(false)
    startHandoff({ files: handoffFiles, sourceToolId: tool.slug, sourceTitle: tool.title, targetToolId: target.slug })
    navigate(`/tools/${target.slug}`, { state: { workflowHandoff: true } })
  }

  const executePure = useCallback(async () => {
    if (tool.engine !== 'pure-ts') return
    try {
      const { runPureTsTool } = await import('../engines/pureTsEngine')
      const unitParams = tool.operation === 'unit' ? (() => { const group = UNIT_GROUPS[String(tool.presetParams?.group || 'length')] || UNIT_GROUPS.length; const fromUnit = group.find((u) => u.id === unitFrom) || group[0]; const toUnit = group.find((u) => u.id === unitTo) || group[1]; return { group: String(tool.presetParams?.group || 'length'), from: fromUnit.id, to: toUnit.id, factor: fromUnit.factor / Math.max(toUnit.factor, 1e-12) } })() : {}
      const result = await runPureTsTool(tool, { ...values, ...unitParams }, textInput)
      setTextOutput(result)
      if (['password', 'pin', 'uuid', 'ulid', 'nanoid'].includes(tool.operation)) setGeneratedReady(true)
      setError('')
      pipelineStore.set({ sourceToolId: tool.id, blobs: [new Blob([result], { type: 'text/plain' })], names: [`${tool.slug}.txt`], mimeType: 'text/plain' })
    } catch (err) {
      setTextOutput('')
      setError(err instanceof Error ? err.message : 'Could not run this tool.')
    }
  }, [tool, values, textInput, unitFrom, unitTo])

  useEffect(() => {
    if (tool.engine !== 'pure-ts' || variant === 'live-generator') return undefined
    const id = window.setTimeout(() => { executePure() }, 80)
    return () => window.clearTimeout(id)
  }, [executePure, tool.engine, variant, textInput])

  useEffect(() => {
    if (tool.engine === 'pure-ts' && variant === 'live-generator') { executePure() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool.slug])

  const swap = () => {
    if (tool.operation === 'unit') { setUnitFrom(unitTo); setUnitTo(unitFrom); return }
    if (tool.operation === 'format-convert') {
      const from = String(tool.presetParams?.from || ''); const to = String(tool.presetParams?.to || '')
      if (from && to) { navigate(`/tools/${to}-to-${from}`); return }
    }
    if (tool.operation === 'unit') {
      const group = String(tool.presetParams?.group || ''); const from = String(tool.presetParams?.from || ''); const to = String(tool.presetParams?.to || '')
      if (group && from && to) pipelineStore.setHandoff([], `unit-${group}-${to}-to-${from}`), navigate(`/tools/unit-${group}-${to}-to-${from}`)
      return
    }
    if (textOutput) setTextInput(textOutput)
  }

  const run = async () => {
    if (running) return
    const textOnly = tool.inputMode === 'text'
    if (tool.engine !== 'pure-ts' && !files.length && (!textOnly || !textInput.trim())) return
    setRunning(true); setError(''); setOutputs([]); setTextOutput(''); setProgress(0); setProgressDetail('Preparing…'); setNotices([])
    try {
      if (tool.engine === 'pure-ts') {
        const { runPureTsTool } = await import('../engines/pureTsEngine')
        const unitParams = tool.operation === 'unit' ? (() => { const group = UNIT_GROUPS[String(tool.presetParams?.group || 'length')] || UNIT_GROUPS.length; const fromUnit = group.find((u) => u.id === unitFrom) || group[0]; const toUnit = group.find((u) => u.id === unitTo) || group[1]; return { group: String(tool.presetParams?.group || 'length'), from: fromUnit.id, to: toUnit.id, factor: fromUnit.factor / Math.max(toUnit.factor, 1e-12) } })() : {}
      const result = await runPureTsTool(tool, { ...values, ...unitParams }, textInput)
        setTextOutput(result)
        setGeneratedReady(true)
        pipelineStore.set({ sourceToolId: tool.id, blobs: [new Blob([result], { type: 'text/plain' })], names: [`${tool.slug}.txt`], mimeType: 'text/plain' })
      } else if (tool.engine === 'media-worker') {
        const next: Output[] = []
        for (let index = 0; index < files.length; index += 1) {
          const file = files[index]
          const operationParams = { ...tool.presetParams, ...values }
          const mediaOperation = String(operationParams.operation || tool.operation)
          const isAudio = mediaOperation.startsWith('audio-') || mediaOperation === 'extract-audio'
          const outputFormat = String(operationParams.to || operationParams.format || (isAudio ? 'm4a' : 'mp4'))
          const result = await runMediaInWorker(file, {
            ...operationParams,
            operation: mediaOperation,
            to: outputFormat,
            format: String(operationParams.format || outputFormat),
            quality: String(operationParams.quality || (mediaOperation.includes('compress') ? 'medium' : 'original')),
          }, ({ progress: p, message }) => { setProgress(Math.round(((index + (p || 0) / 100) / files.length) * 100)); setProgressDetail(message || 'Processing media locally…') })
          if (result.notice) setNotices((current) => [...current, result.notice!])
          next.push({ name: `${file.name.replace(/\.[^/.]+$/, '')}.${result.ext}`, blob: result.blob })
        }
        setOutputs(next)
        pipelineStore.set({ sourceToolId: tool.id, blobs: next.map((item) => item.blob), names: next.map((item) => item.name), mimeType: next[0]?.blob.type || 'application/octet-stream' })
      } else if (tool.engine === 'image-worker') {
        const next: Output[] = []
        for (const file of files) {
          const operationParams = { ...tool.presetParams, ...values }
          const result = await runImageInWorker(file, tool.operation, { ...operationParams, quality: Number(operationParams.quality || 80), faviconPack: tool.slug === 'app-icon' }, ({ progress: p, message }) => { setProgress(p || 0); setProgressDetail(message || 'Processing image locally…') })
          next.push(...result.map((item) => ({ name: item.filename, blob: item.blob })))
        }
        setOutputs(next)
        pipelineStore.set({ sourceToolId: tool.id, blobs: next.map((item) => item.blob), names: next.map((item) => item.name), mimeType: next[0]?.blob.type || 'application/octet-stream' })
      } else if (tool.engine === 'pdf-worker') {
        const next = (await runPdfInWorker(files, tool.operation, { ...tool.presetParams, ...values, ...(textOnly ? { text: textInput } : {}) }, ({ progress: p, message }) => { setProgress(p || 0); setProgressDetail(message || 'Processing PDF locally…') })).map((item) => ({ name: item.filename, blob: item.blob }))
        setOutputs(next)
        pipelineStore.set({ sourceToolId: tool.id, blobs: next.map((item) => item.blob), names: next.map((item) => item.name), mimeType: next[0]?.blob.type || 'application/pdf' })
      } else if (tool.engine === 'ai-worker') {
        const next = (await runAiInWorker(files, tool.operation, values, ({ progress: p, stage, detail }) => { setProgress(p || 0); setProgressDetail(detail || (stage === 'downloading-model' ? 'Loading the model for first use…' : 'Processing locally…')) })).map((item) => ({ name: item.filename, blob: item.blob }))
        setOutputs(next)
        pipelineStore.set({ sourceToolId: tool.id, blobs: next.map((item) => item.blob), names: next.map((item) => item.name), mimeType: next[0]?.blob.type || 'application/octet-stream' })
      } else if (tool.engine === 'archive-worker') {
        const next = (await runArchiveInWorker(files, tool.operation, values, ({ progress: p }) => setProgress(p || 0))).map((item) => ({ name: item.filename, blob: item.blob }))
        setOutputs(next)
        pipelineStore.set({ sourceToolId: tool.id, blobs: next.map((item) => item.blob), names: next.map((item) => item.name), mimeType: next[0]?.blob.type || 'application/zip' })
      } else {
        throw new Error(`Unsupported engine: ${tool.engine}`)
      }
      setProgress(100)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run this tool.')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="registry-runner">
      <div className="card registry-drop">
        {tool.engine === 'pure-ts' ? (
          variant === 'unit-converter' ? (
            <div className="registry-unit-card">
              <label className="registry-control"><span>From</span><input type="number" inputMode="decimal" value={textInput} onChange={(event) => setTextInput(event.target.value)} aria-label="Input value" /><select value={unitFrom} onChange={(event) => setUnitFrom(event.target.value)} aria-label="From unit">{(UNIT_GROUPS[String(tool.presetParams?.group || 'length')] || UNIT_GROUPS.length).map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}</select></label>
              <button type="button" className="btn btn-secondary" onClick={swap}><ArrowLeftRight size={16} /> ⇄</button>
              <div className="registry-unit-result"><span>To</span><select value={unitTo} onChange={(event) => setUnitTo(event.target.value)} aria-label="To unit">{(UNIT_GROUPS[String(tool.presetParams?.group || 'length')] || UNIT_GROUPS.length).map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}</select><strong>{textOutput || '—'}</strong>{textOutput && <button type="button" className="btn btn-secondary" onClick={() => navigator.clipboard?.writeText(textOutput)}>Copy Result</button>}</div>
            </div>
          ) : variant === 'color-studio' ? (
            <div>
              <label className="registry-control"><span>Color input</span><input value={textInput} onChange={(event) => setTextInput(event.target.value)} placeholder="#ff0000" aria-label="Color input" /></label>
              <div className="registry-color-preview" style={{ background: tool.operation === 'css-gradient' ? textOutput || '#111827' : textInput.trim().startsWith('#') ? textInput.trim() : '#111827' }}><span>Aa — preview</span></div>
              {textOutput && <p className="registry-color-output">{textOutput}</p>}
            </div>
          ) : variant === 'date-input' ? (
            <label className="registry-control"><span>Date of birth</span><input type="date" value={textInput} onChange={(event) => setTextInput(event.target.value)} max={new Date().toISOString().slice(0, 10)} /></label>
          ) : variant === 'number-input' ? (
            <label className="registry-control"><span>{tool.title}</span><input type="number" inputMode="decimal" value={textInput} onChange={(event) => setTextInput(event.target.value)} placeholder={tool.sampleInput || 'Enter a value'} /></label>
          ) : variant === 'split-code' ? (
            <div className="registry-split">
              <label className="registry-control"><span>{tool.operation === 'age' ? 'Date of birth' : `Input · ${textInput.length} chars · ${new Blob([textInput]).size} bytes`}</span>{tool.operation === 'age' ? <input type="date" value={textInput} onChange={(event) => setTextInput(event.target.value)} max={new Date().toISOString().slice(0, 10)} /> : <textarea value={textInput} onChange={(event) => setTextInput(event.target.value)} rows={10} placeholder={tool.sampleInput || 'Paste text or code...'} />}</label>
              <button type="button" className="btn btn-secondary registry-swap" onClick={swap}><ArrowLeftRight size={16} /> Swap Input ↔ Output</button>
              <label className="registry-control"><span>Output · {textOutput.length} chars</span><textarea value={textOutput} readOnly rows={10} placeholder="Live output..." /></label>
            </div>
          ) : (
            <label className="registry-control">
              <span>{tool.inputMode === 'text' ? 'Input value' : 'Text or code input'}</span>
              <textarea value={textInput} onChange={(event) => setTextInput(event.target.value)} rows={8} placeholder={tool.sampleInput || 'Paste text or enter a value...'} />
            </label>
          )
        ) : tool.inputMode === 'text' ? (
          <label className="registry-control"><span>Text to turn into a PDF</span><textarea value={textInput} onChange={(event) => setTextInput(event.target.value)} rows={12} placeholder="Paste or type the text you want in the PDF…" /></label>
        ) : (
          <>
            <DropZone
              accept={tool.acceptedMimes.join(',')}
              multiple={(tool.engine === 'pdf-worker' && tool.operation === 'merge') || (tool.engine === 'archive-worker' && tool.operation === 'create-zip') || tool.slug === 'compress' || tool.slug.startsWith('bulk-image-') || tool.slug === 'image-compress-bulk'}
              helpText={helpText}
              onFiles={addFiles}
              previewFile={undefined}
              error={error || undefined}
            />
            {tool.processingNote && <p className="registry-processing-note">{tool.processingNote}</p>}
          </>
        )}
        {files.length > 0 && (
          <div className="registry-files">
            {files.map((file, index) => (
              <div key={`${file.name}-${index}`} className="registry-file-row">
                <span>{file.name}</span><small>{formatBytes(file.size)}</small><button type="button" className="btn btn-ghost" aria-label={`Remove ${file.name}`} onClick={() => removeFile(index)}><X size={15} /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      {(files.length > 0 || tool.engine === 'pure-ts' || variant === 'unit-converter' || tool.inputMode === 'text') && (
        <div className="card registry-config">
          {(tool.controlsSchema || []).map((control) => (
            <Control key={control.id} control={control} value={values[control.id]} onChange={(value) => setValues((current) => ({ ...current, [control.id]: value }))} />
          ))}
          <div className="registry-actions">
            {tool.sampleInput && <button type="button" className="btn btn-secondary" onClick={() => setTextInput(tool.sampleInput || '')}>Try realistic sample</button>}
            <button type="button" className="btn btn-primary btn-gradient" onClick={run} disabled={running}>
              {running ? <Loader size={18} className="spinner" /> : <Play size={18} />} {running ? `${progressDetail} ${progress}%` : `Run ${tool.title}`}
            </button>
            <button type="button" className="btn btn-secondary" onClick={reset}>Clear</button>
          </div>
          {running && <div className="registry-progress"><div style={{ width: `${progress}%` }} /></div>}
          {error && <p className="error-message">{error}</p>}
          {notices.map((notice) => <p className="notice-message" key={notice}>{notice}</p>)}
        </div>
      )}

      {textOutput && (
        <div className="card registry-output">
          <div className="registry-output-head"><Shield size={15} /> Result</div>
          {textOutput.trim().startsWith('<svg') ? <div className="registry-qr-preview" dangerouslySetInnerHTML={{ __html: textOutput }} /> : <textarea readOnly value={textOutput} rows={8} />}
          <div className="registry-actions">
            <button type="button" className="btn btn-secondary" onClick={() => navigator.clipboard?.writeText(textOutput)}>Copy Output</button>
            <OutputDownload blob={new Blob([textOutput], { type: 'text/plain' })} name={`${tool.slug}.txt`} />
            <button type="button" className="btn btn-secondary" onClick={() => void shareResult()}><Share2 size={15} /> Share via P2P</button>
          </div>
        </div>
      )}

      {outputs.length > 0 && (
        <div className="card registry-output">
          <div className="registry-output-head"><Shield size={15} /> Result ready on this device</div>
          {outputs.map((output) => {
            return (
              <div key={output.name} className="registry-file-row">
                <span>{output.name} · {formatBytes(output.blob.size)}</span><small>{output.blob.type || 'file'}</small><OutputPreview output={output} />
                <OutputDownload blob={output.blob} name={output.name} />
              </div>
            )
          })}
          {outputs.length > 1 && (
            <button type="button" className="btn btn-primary" onClick={() => downloadZip(outputs)}>
              <FileArchive size={16} /> Download All (.zip)
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={() => void shareResult()}><Share2 size={15} /> Share via P2P</button>
          {related.length > 0 && (
            <div className="registry-related">
              <strong>Next steps for this result</strong>
              <div>
                {related.map((item) => <button key={item.slug} type="button" className="continue-with-chip" onClick={() => continueWithTool(item)}>{item.title} <ArrowLeftRight size={14} /></button>)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
