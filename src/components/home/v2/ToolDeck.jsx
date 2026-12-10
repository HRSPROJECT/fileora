import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { tools } from '../../../data/tools'
import { recordToolUse } from '../../../utils/recentTools'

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
  { id: 'pdf', label: 'PDF', blurb: 'Merge, split, compress, sign and secure documents.' },
  { id: 'image', label: 'Images', blurb: 'Compress, convert, resize and crop photos.' },
  { id: 'video', label: 'Video', blurb: 'Trim, merge, convert and pull audio from video.' },
  { id: 'extra', label: 'More', blurb: 'Scan paper or send a file straight to another device.' },
]

const byHref = new Map(tools.map((tool) => [tool.href, tool]))

const COUNTS = tools.reduce((acc, tool) => {
  acc[tool.category] = (acc[tool.category] || 0) + 1
  return acc
}, {})

const countFor = (id) => {
  if (id === 'popular') return FEATURED.length
  return COUNTS[id] || 0
}

export default function ToolDeck() {
  const navigate = useNavigate()
  const [active, setActive] = useState('popular')

  const rows = useMemo(() => {
    if (active === 'popular') return FEATURED.map((href) => byHref.get(href)).filter(Boolean)
    return tools.filter((tool) => tool.category === active)
  }, [active])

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
            <span className="fx-folder-count">{String(rows.length).padStart(2, '0')}</span>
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
                  {tool.icon}
                </span>
                <span className="fx-tool-name">{tool.title}</span>
                <span className="fx-tool-meta">{tool.formats || tool.description}</span>
                <ArrowUpRight size={16} aria-hidden="true" className="fx-tool-arrow" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
