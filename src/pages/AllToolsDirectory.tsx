import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import Navbar from '../components/shared/Navbar'
import { toolsRegistry } from '../registry/tools-registry'
import { getPersonalizedSeo } from '../registry/helpers'

const CATEGORIES = ['all','pdf','image','video','audio','ai','dev','data','text','security','design','archive','utilities'] as const
export default function AllToolsDirectory() {
  const [searchParams] = useSearchParams()
  const initialCategory = (CATEGORIES as readonly string[]).includes(searchParams.get('category') || '') ? (searchParams.get('category') as (typeof CATEGORIES)[number]) : 'all'
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>(initialCategory)
  const [query, setQuery] = useState('')
  const [showPermutations, setShowPermutations] = useState(false)
  const descriptions = useMemo(() => new Map(toolsRegistry.map((tool) => [tool.slug, getPersonalizedSeo(tool).description])), [])
  const visibleTools = useMemo(() => toolsRegistry.filter((tool) => !tool.hideFromDrawer && !tool.seoOnly), [])
  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c, c === 'all' ? visibleTools.length : visibleTools.filter((t) => t.category === c).length])), [visibleTools])
  const filtered = toolsRegistry.filter((tool) => (showPermutations || (!tool.hideFromDrawer && !tool.seoOnly)) && (category === 'all' || tool.category === category) && `${tool.title} ${tool.slug} ${descriptions.get(tool.slug) || ''}`.toLowerCase().includes(query.toLowerCase()))
  return (
    <div className="app-shell"><Navbar />
      <Helmet><title>All Tools — Fileora</title><meta name="description" content="Browse all Fileora client-side tools." /><link rel="canonical" href="https://fileora.tech/tools" /></Helmet>
      <main className="tool-main container">
        <h1>All Fileora Tools</h1><p>{visibleTools.length} tools, with file processing kept in your browser wherever the tool supports it.</p>
        <input className="hv-search-input" style={{ width: '100%', margin: '16px 0' }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter tools..." aria-label="Filter tools" />
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}><input type="checkbox" checked={showPermutations} onChange={(e) => setShowPermutations(e.target.checked)} /> Show all format permutations</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>{CATEGORIES.map((c) => <button key={c} type="button" className={`btn ${category === c ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setCategory(c)}>{c.toUpperCase()} ({counts[c]})</button>)}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))', gap: 12 }}>
          {filtered.map((tool) => <Link key={tool.slug} to={tool.legacyHref || `/tools/${tool.slug}`} className="card" style={{ padding: 16, textDecoration: 'none' }}><strong>{tool.title}</strong><p>{descriptions.get(tool.slug)}</p><small>{tool.category}</small></Link>)}
        </div>
      </main>
    </div>
  )
}
