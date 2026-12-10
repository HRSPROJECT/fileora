import { useNavigate } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { tools } from '../../../data/tools'
import { recordToolUse } from '../../../utils/recentTools'

const RAIL = [
  { id: 'pdf', label: 'PDF', blurb: 'Merge, split, compress, sign', href: '/merge-pdf' },
  { id: 'image', label: 'Images', blurb: 'Compress, convert, HEIC, resize', href: '/compress' },
  { id: 'video', label: 'Video', blurb: 'Trim, merge, convert, audio', href: '/compress-video' },
  { id: 'extra', label: 'Utilities', blurb: 'Scanner, passport, P2P share', href: '/scanner' },
]

const COUNTS = tools.reduce((acc, tool) => {
  acc[tool.category] = (acc[tool.category] || 0) + 1
  return acc
}, {})

export default function CategoryRail() {
  const navigate = useNavigate()

  const go = (href) => {
    recordToolUse(href)
    navigate(href)
  }

  return (
    <section className="hv-rail" aria-label="Browse by category">
      <div className="hv-section-head hv-rail-head">
        <span className="hv-eyebrow">Browse</span>
        <h2 className="hv-section-title">Categories</h2>
      </div>
      <div className="hv-rail-grid">
        {RAIL.map((cat, i) => (
          <button
            key={cat.id}
            type="button"
            className="hv-rail-card"
            onClick={() => go(cat.href)}
          >
            <span className="hv-rail-top">
              <span className="hv-rail-index">{String(i + 1).padStart(2, '0')}</span>
              <ArrowUpRight size={18} aria-hidden="true" className="hv-rail-arrow" />
            </span>
            <span className="hv-rail-count">{COUNTS[cat.id] || 0}</span>
            <span className="hv-rail-label">{cat.label}</span>
            <span className="hv-rail-blurb">{cat.blurb}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
