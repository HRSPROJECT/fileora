import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import Navbar from '../components/shared/Navbar'
import { STARTER_WORKFLOWS } from '../workflows/starters'
import { getToolBySlug } from '../registry/tools-registry'
import { pipelineStore } from '../store/pipeline-store'

export default function Workflows() {
  const navigate = useNavigate()
  const [saved, setSaved] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('fileora:workflows') || '[]') } catch { return [] } })
  const [file, setFile] = useState<File | null>(null)
  const workflows = useMemo(() => [...STARTER_WORKFLOWS, ...saved.map((name) => STARTER_WORKFLOWS.find((w) => w.name === name)).filter(Boolean) as typeof STARTER_WORKFLOWS], [saved])
  const start = (steps: string[]) => {
    const first = steps[0]; const tool = first ? getToolBySlug(first) : null
    if (!tool) return
    if (file) pipelineStore.setHandoff([file], tool.slug)
    navigate(tool.legacyHref || `/tools/${tool.slug}`)
  }
  const save = (name: string) => { const next = [...new Set([...saved, name])]; setSaved(next); localStorage.setItem('fileora:workflows', JSON.stringify(next)) }
  return (
    <div className="app-shell"><Navbar />
      <Helmet><title>Workflows — Fileora</title><meta name="description" content="Chain Fileora tools into reusable local pipelines." /></Helmet>
      <main className="tool-main container">
        <h1>Workflows</h1><p>Chain tools without re-uploading. Files stay in your browser.</p>
        <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} aria-label="Workflow input file" />
        <div style={{ display: 'grid', gap: 12, marginTop: 20 }}>
          {workflows.map((w) => (
            <article key={w.name} className="card" style={{ padding: 16 }}>
              <strong>{w.name}</strong>
              <p>{w.steps.map((slug) => getToolBySlug(slug)?.title || slug).join(' → ')}</p>
              <button type="button" className="btn btn-primary" onClick={() => start(w.steps)}>Start workflow</button>{' '}
              <button type="button" className="btn btn-secondary" onClick={() => save(w.name)}>Save</button>
            </article>
          ))}
        </div>
      </main>
    </div>
  )
}
