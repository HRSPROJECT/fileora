import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { ArrowDown, ArrowUp, Download, Play, Plus, Save, Share2, Trash2, X } from 'lucide-react'
import Navbar from '../components/shared/Navbar'
import { STARTER_WORKFLOWS } from '../workflows/starters'
import { compatibleNextTools, runWorkflow, type StepEvent, type WorkflowStep } from '../engines/workflowRunner'
import { getToolBySlug } from '../registry/tools-registry'
import { downloadZip } from '../utils/batch-zip'
import { formatBytes } from '../utils/imageUtils'

const slugSteps = (value: string) => value.split(',').map((s) => s.trim()).filter(Boolean).map((slug) => ({ slug, params: {} }))

export default function Workflows() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initial = searchParams.get('steps') ? slugSteps(searchParams.get('steps') || '') : STARTER_WORKFLOWS[0].steps.map((slug) => ({ slug, params: {} }))
  const [steps, setSteps] = useState<WorkflowStep[]>(initial)
  const [files, setFiles] = useState<File[]>([])
  const [events, setEvents] = useState<Record<number, StepEvent>>({})
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const [finalFiles, setFinalFiles] = useState<File[]>([])
  const [name, setName] = useState('My workflow')
  const [saved, setSaved] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('fileora:workflows') || '[]') } catch { return [] } })
  const nextTools = useMemo(() => compatibleNextTools(steps.at(-1)?.slug), [steps])
  const inputBytes = files.reduce((s, f) => s + f.size, 0)
  const outputBytes = finalFiles.reduce((s, f) => s + f.size, 0)

  const updateParam = (index: number, key: string, value: unknown) => setSteps((current) => current.map((step, i) => i === index ? { ...step, params: { ...step.params, [key]: value } } : step))
  const move = (index: number, delta: number) => setSteps((current) => { const next = [...current]; const target = index + delta; if (target < 0 || target >= next.length) return current; [next[index], next[target]] = [next[target], next[index]]; return next })
  const remove = (index: number) => setSteps((current) => current.filter((_, i) => i !== index))
  const addStep = (slug: string) => setSteps((current) => [...current, { slug, params: {} }])

  const runAll = async () => {
    if (!files.length || running) return
    setRunning(true); setError(''); setEvents({}); setFinalFiles([])
    try {
      const result = await runWorkflow(files, steps, (event) => setEvents((current) => ({ ...current, [event.index]: event })))
      setFinalFiles(result.files)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Workflow failed.')
    } finally { setRunning(false) }
  }

  const saveWorkflow = () => {
    const next = [...new Set([...saved, name])]; setSaved(next); localStorage.setItem('fileora:workflows', JSON.stringify(next)); localStorage.setItem(`fileora:workflow:${name}`, JSON.stringify(steps))
  }
  const share = () => {
    const params = new URLSearchParams(searchParams); params.set('steps', steps.map((s) => s.slug).join(',')); setSearchParams(params, { replace: true })
    navigator.clipboard?.writeText(`${location.origin}/workflows?steps=${params.get('steps')}`)
  }

  return (
    <div className="app-shell"><Navbar />
      <Helmet><title>Workflows — Chain Fileora Tools | Fileora</title><meta name="description" content="Build and run multi-step local pipelines with Fileora tools." /></Helmet>
      <main className="tool-main container">
        <h1>Workflow Studio</h1>
        <p>Drop a file, build a chain, and run it end-to-end without re-uploading between steps.</p>

        <section className="card" style={{ padding: 16, marginBottom: 16 }}>
          <label className="registry-control"><span>Input files</span><input type="file" multiple onChange={(e) => setFiles(Array.from(e.target.files || []))} /></label>
          {files.map((f) => <div key={f.name} className="registry-file-row"><span>{f.name}</span><small>{formatBytes(f.size)}</small></div>)}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            {STARTER_WORKFLOWS.map((w) => <button key={w.name} type="button" className="btn btn-secondary" onClick={() => setSteps(w.steps.map((slug) => ({ slug, params: {} })))}>{w.name}</button>)}
          </div>
        </section>

        <section className="workflow-canvas">
          <div className="workflow-node"><strong>Input Files</strong><small>{files.length} file(s)</small></div>
          {steps.map((step, index) => {
            const tool = getToolBySlug(step.slug); const event = events[index]
            return (
              <div key={`${step.slug}-${index}`} style={{ display: 'contents' }}>
                <div className="workflow-arrow">→</div>
                <article className="card workflow-step">
                  <div className="workflow-step-head"><strong>{tool?.title || step.slug}</strong><span>{event?.status || 'pending'}{event?.progress ? ` · ${event.progress}%` : ''}{event?.outputBytes ? ` · ${formatBytes(event.outputBytes)}` : ''}</span></div>
                  {(tool?.controlsSchema || []).map((control: any) => (
                    <label key={control.id} className="registry-control"><span>{control.label}</span>
                      {control.type === 'select' ? <select value={String(step.params?.[control.id] ?? control.defaultValue)} onChange={(e) => updateParam(index, control.id, e.target.value)}>{control.options.map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                      : control.type === 'toggle' ? <input type="checkbox" checked={Boolean(step.params?.[control.id] ?? control.defaultValue)} onChange={(e) => updateParam(index, control.id, e.target.checked)} />
                      : <input type={control.type === 'text' ? 'text' : 'number'} value={String(step.params?.[control.id] ?? control.defaultValue ?? '')} min={control.min} max={control.max} onChange={(e) => updateParam(index, control.id, control.type === 'text' ? e.target.value : Number(e.target.value))} />}
                    </label>
                  ))}
                  {event?.message && <small>{event.message}</small>}
                  <div className="registry-actions">
                    <button type="button" className="btn btn-secondary" onClick={() => move(index, -1)} aria-label="Move up"><ArrowUp size={15} /></button>
                    <button type="button" className="btn btn-secondary" onClick={() => move(index, 1)} aria-label="Move down"><ArrowDown size={15} /></button>
                    <button type="button" className="btn btn-secondary" onClick={() => remove(index)} aria-label="Delete step"><Trash2 size={15} /> <X size={13} /></button>
                  </div>
                </article>
              </div>
            )
          })}
          <div className="workflow-arrow">→</div>
          <div className="workflow-node"><strong>Final Output</strong>{finalFiles.length > 0 && <small>{formatBytes(outputBytes)}{inputBytes ? ` · ${Math.round(((inputBytes - outputBytes) / inputBytes) * 100)}%` : ''}</small>}</div>
        </section>

        <div className="card" style={{ padding: 16, marginTop: 16 }}>
          <label className="registry-control"><span>Add compatible next step</span>
            <select defaultValue="" onChange={(e) => { if (e.target.value) addStep(e.target.value); e.target.value = '' }}>
              <option value="">Choose a tool…</option>
              {nextTools.slice(0, 80).map((tool) => <option key={tool.slug} value={tool.slug}>{tool.title}</option>)}
            </select>
          </label>
          <div className="registry-actions" style={{ marginTop: 12 }}>
            <button type="button" className="btn btn-primary btn-gradient" disabled={running || !files.length || !steps.length} onClick={runAll}><Play size={16} /> Run All {steps.length} Steps</button>
            <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Workflow name" />
            <button type="button" className="btn btn-secondary" onClick={saveWorkflow}><Save size={15} /> Save</button>
            <button type="button" className="btn btn-secondary" onClick={share}><Share2 size={15} /> Copy Shareable URL</button>
          </div>
          {error && <p className="error-message">{error}</p>}
          {finalFiles.length > 0 && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              {finalFiles.map((file) => <a key={file.name} className="btn btn-secondary" href={URL.createObjectURL(file)} download={file.name}><Download size={15} /> Download {file.name}</a>)}
              {finalFiles.length > 1 && <button type="button" className="btn btn-primary" onClick={() => downloadZip(finalFiles.map((f) => ({ name: f.name, blob: f })))}>Download All (.zip)</button>}
            </div>
          )}
          {saved.length > 0 && <p style={{ marginTop: 10 }}>Saved: {saved.join(', ')}</p>}
        </div>
      </main>
    </div>
  )
}
