import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeftRight, ArrowUpRight, Archive, Clock, FileText, Film, Gauge, HardDrive, Image as ImageIcon, KeyRound, Palette, Percent, Ruler, Scale, Shuffle, Sparkles, Thermometer, Type, Wrench } from 'lucide-react'
import { tools } from '../../../data/tools'
import { TOOL_CATEGORIES } from '../../../utils/toolCategories'
import { recordToolUse } from '../../../utils/recentTools'
import { getPersonalizedSeo } from '../../../registry/personalized-copy'

const FEATURED = [
  '/compress',
  '/compress-pdf',
  '/merge-pdf',
  '/image-to-pdf',
  '/convert',
  '/heic-to-jpg',
  '/compress-video',
  '/share',
]

const TABS = [
  { id: 'popular', label: 'Popular', blurb: 'The eight tools people reach for most, in one place.' },
  ...TOOL_CATEGORIES.map((c) => ({ id: c.id, label: c.label, blurb: `${c.label} tools that run locally in this tab.` })),
]


export default function ToolDeck() {
  const navigate = useNavigate()
  const [active, setActive] = useState('popular')
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [registryTools, setRegistryTools] = useState([])

  useEffect(() => {
    let cancelled = false
    import('../../../registry/search-index.json').then(({ default: index }) => { if (!cancelled) setRegistryTools(index.map((tool) => ({ href: tool.legacyHref || `/tools/${tool.slug}`, category: tool.category, title: tool.title, description: getPersonalizedSeo(tool).description, hideFromDrawer: tool.hideFromDrawer, seoOnly: tool.seoOnly, formats: tool.acceptedMimes.join(' · ') }))) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  const allTools = useMemo(() => [...tools, ...registryTools].filter((tool, index, list) => list.findIndex((item) => item.href === tool.href) === index), [registryTools])
  const byHref = useMemo(() => new Map(allTools.map((tool) => [tool.href, tool])), [allTools])
  const countFor = (id) => (id === 'popular' ? FEATURED.length : allTools.filter((tool) => tool.category === id && !tool.hideFromDrawer && !tool.seoOnly).length)

  const allRows = useMemo(() => {
    const rows = active === 'popular' ? FEATURED.map((href) => byHref.get(href)).filter(Boolean) : allTools.filter((tool) => tool.category === active)
    const q = query.trim().toLowerCase()
    return q ? rows.filter((tool) => `${tool.title} ${tool.href} ${tool.description || ''}`.toLowerCase().includes(q)) : rows
  }, [active, allTools, byHref, query])
  const visibleRows = expanded || query ? allRows : allRows.filter((tool) => !tool.hideFromDrawer)
  const rows = expanded || query ? allRows : visibleRows.slice(0, 24)
  const iconFor = (tool) => tool.icon || (() => { const slug = tool.href || ''; if (slug.includes('length')) return <Ruler size={18} />; if (slug.includes('weight')) return <Scale size={18} />; if (slug.includes('data-storage') || slug.includes('unit-data')) return <HardDrive size={18} />; if (slug.includes('temperature')) return <Thermometer size={18} />; if (slug.includes('speed')) return <Gauge size={18} />; if (slug.includes('time-converter') || slug.includes('unit-time')) return <Clock size={18} />; if (slug.includes('percentage')) return <Percent size={18} />; return null })() || (tool.category === 'pdf' ? <FileText size={18} /> : tool.category === 'image' ? <ImageIcon size={18} /> : tool.category === 'video' || tool.category === 'audio' ? <Film size={18} /> : tool.category === 'archive' ? <Archive size={18} /> : tool.category === 'ai' ? <Sparkles size={18} /> : tool.category === 'security' ? <KeyRound size={18} /> : tool.category === 'design' ? <Palette size={18} /> : tool.category === 'text' ? <Type size={18} /> : tool.category === 'dev' || tool.category === 'data' ? <Shuffle size={18} /> : <Wrench size={18} />)

  const tab = TABS.find((item) => item.id === active) || TABS[0]

  const go = (href) => {
    recordToolUse(href)
    navigate(href)
  }

  return (
    <section className="fx-deck" aria-labelledby="fx-deck-title">
      <div className="fx-section-head">
        <span className="fx-kicker">02 / Tool deck</span>
        <h2 id="fx-deck-title" className="fx-section-title">Open a drawer.</h2>
        <p className="fx-section-sub">
          Every tool runs in this tab. Pick one, bring a file, keep the output.
        </p>
      </div>

      <div className="fx-folder">
        <div className="fx-tabs" role="tablist" aria-label="Tool categories">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`fx-tab-${item.id}`}
              aria-selected={active === item.id}
              aria-controls="fx-tool-panel"
              className={`fx-tab${active === item.id ? ' is-active' : ''}`}
              onClick={() => setActive(item.id)}
            >
              {item.label}
              <span>{String(countFor(item.id)).padStart(2, '0')}</span>
            </button>
          ))}
        </div>

        <div
          className="fx-folder-body"
          id="fx-tool-panel"
          role="tabpanel"
          aria-labelledby={`fx-tab-${active}`}
        >
          <div className="fx-folder-meta">
            <input className="fx-deck-filter" value={query} onChange={(e) => { setQuery(e.target.value); setExpanded(false) }} placeholder="Filter this category..." aria-label="Filter tools" />
            <span className="fx-folder-count">{String(allRows.length).padStart(2, '0')}</span>
            <p>{tab.blurb}</p>
            <span className="fx-folder-note"><i aria-hidden="true" /> On-device only</span>
          </div>

          <div className="fx-tool-list">
            {rows.map((tool, index) => (
              <button
                key={tool.href}
                type="button"
                className="fx-tool-row"
                onClick={() => go(tool.href)}
              >
                <span className="fx-tool-num">{String(index + 1).padStart(2, '0')}</span>
                <span className={`fx-tool-ico fx-cat-${tool.category}`} aria-hidden="true">
                  {iconFor(tool)}
                </span>
                <span className="fx-tool-name">{tool.title}</span>
                <span className="fx-tool-meta">{tool.category === 'utilities' ? 'LIVE CALC' : String(tool.formats || '').includes('application/pdf') ? 'PDF' : String(tool.formats || '').includes('video/') ? 'MP4 · MOV · WebM' : String(tool.formats || '').includes('image/') ? 'JPG · PNG · WebP' : String(tool.formats || '').includes('text/plain') ? 'INSTANT' : tool.formats || tool.description}</span>
                <ArrowUpRight size={16} aria-hidden="true" className="fx-tool-arrow" />
              </button>
            ))}
          </div>
          {!expanded && allRows.length > 12 && <button type="button" className="fx-deck-more" onClick={() => setExpanded(true)}>Show all {allRows.length} in this category</button>}
          <a className="fx-deck-more" href={`/tools?category=${active === 'popular' ? 'all' : active}`}>Open full directory →</a>
        </div>
      </div>
    </section>
  )
}
