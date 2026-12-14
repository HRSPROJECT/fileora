import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CornerDownLeft, Search, X } from 'lucide-react'
import { tools } from '../../data/tools'
import { getRecentTools } from '../../utils/recentTools'
import { OPEN_PALETTE_EVENT } from '../../utils/palette'
import { videoIntentHref } from '../../utils/videoFormats'

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'pdf', label: 'PDF' },
  { id: 'image', label: 'Images' },
  { id: 'video', label: 'Video' },
  { id: 'extra', label: 'More' },
]

const CATEGORY_LABEL = {
  pdf: 'PDF',
  image: 'Image',
  video: 'Video',
  extra: 'Utility',
}

function score(tool, query) {
  const q = query.trim().toLowerCase()
  if (!q) return 1
  const title = tool.title.toLowerCase()
  const rest = `${tool.description} ${tool.formats} ${CATEGORY_LABEL[tool.category] || ''}`.toLowerCase()
  if (title === q) return 100
  if (title.startsWith(q)) return 80
  if (title.includes(q)) return 60
  if (rest.includes(q)) return 25
  return 0
}

export default function ToolPalette() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [active, setActive] = useState(0)
  const [recents, setRecents] = useState([])
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const navigate = useNavigate()

  const results = useMemo(() => {
    if (videoIntentHref(query) && (category === 'all' || category === 'video')) {
      const converter = tools.find((tool) => tool.href === '/video-converter')
      return converter ? [converter] : []
    }
    const filtered = tools
      .filter((tool) => category === 'all' || tool.category === category)
      .map((tool) => ({ tool, points: score(tool, query) }))
      .filter((item) => item.points > 0)
      .sort((a, b) => b.points - a.points)
      .map((item) => item.tool)

    if (!query.trim() && category === 'all' && recents.length) {
      const recentTools = recents
        .map((href) => tools.find((tool) => tool.href === href))
        .filter(Boolean)
      const seen = new Set()
      return [...recentTools, ...filtered].filter((tool) => {
        if (seen.has(tool.href)) return false
        seen.add(tool.href)
        return true
      })
    }
    return filtered
  }, [category, query, recents])

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName || '')) { event.preventDefault(); setOpen(true); return }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((value) => !value)
      }
      if (event.key === 'Escape') setOpen(false)
    }
    const onOpen = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener(OPEN_PALETTE_EVENT, onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpen)
    }
  }, [])

  useEffect(() => {
    if (!open) return undefined
    setRecents(getRecentTools())
    setQuery('')
    setCategory('all')
    setActive(0)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30)
    return () => {
      document.body.style.overflow = previousOverflow
      window.clearTimeout(timer)
    }
  }, [open])

  useEffect(() => {
    setActive(0)
  }, [query, category])

  useEffect(() => {
    const row = listRef.current?.querySelector(`[data-index="${active}"]`)
    if (row) row.scrollIntoView({ block: 'nearest' })
  }, [active])

  if (!open) return null

  const choose = (tool) => {
    if (!tool) return
    setOpen(false)
    const target = tool.href === '/video-converter' ? (videoIntentHref(query) || tool.href) : tool.href
    navigate(target)
  }

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((i) => Math.min(i + 1, results.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      choose(results[active])
    }
  }

  return (
    <div className="tp-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div className="tp-panel" role="dialog" aria-modal="true" aria-label="Tool launcher">
        <div className="tp-search">
          <Search size={18} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            placeholder={`Search ${tools.length} tools…`}
            aria-label="Search tools"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-controls="tp-list"
            aria-activedescendant={results[active] ? `tp-opt-${active}` : undefined}
          />
          <button type="button" className="tp-close" onClick={() => setOpen(false)} aria-label="Close tool launcher">
            <X size={16} />
          </button>
        </div>

        <div className="tp-cats" role="tablist" aria-label="Filter by category">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={category === cat.id}
              className={`tp-cat${category === cat.id ? ' is-on' : ''}`}
              onClick={() => setCategory(cat.id)}
            >
              {cat.label}
            </button>
          ))}
          <span className="tp-count">{results.length} {results.length === 1 ? 'tool' : 'tools'}</span>
        </div>

        <ul className="tp-list" id="tp-list" role="listbox" ref={listRef}>
          {results.length === 0 && (
            <li className="tp-empty">No tool matches “{query.trim()}”. Try “pdf”, “image” or “video”.</li>
          )}
          {results.map((tool, index) => {
            const isRecent = !query.trim() && category === 'all' && recents.includes(tool.href)
            return (
              <li
                key={tool.href}
                id={`tp-opt-${index}`}
                data-index={index}
                role="option"
                aria-selected={index === active}
                className={`tp-row${index === active ? ' is-active' : ''}`}
                onMouseEnter={() => setActive(index)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(tool)}
              >
                <span className="tp-ico">{tool.icon}</span>
                <span className="tp-body">
                  <span className="tp-title">
                    {tool.title}
                    {isRecent && <em>recent</em>}
                  </span>
                  <span className="tp-desc">{tool.description}</span>
                </span>
                <span className="tp-meta">{tool.formats || CATEGORY_LABEL[tool.category]}</span>
                {index === active && <CornerDownLeft size={15} className="tp-enter" aria-hidden="true" />}
              </li>
            )
          })}
        </ul>

        <div className="tp-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
          <span><kbd>↵</kbd> open</span>
          <span><kbd>esc</kbd> close</span>
          <span className="tp-privacy">Every tool runs on your device</span>
        </div>
      </div>
    </div>
  )
}
