import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, CornerDownLeft, Sparkles } from 'lucide-react'
import { tools } from '../../../data/tools'
import { recordToolUse } from '../../../utils/recentTools'
import { videoIntentHref } from '../../../utils/videoFormats'

const compact = (tool) => ({
  href: tool.legacyHref || `/tools/${tool.slug}`,
  category: tool.category,
  title: tool.title,
  description: tool.shortDesc,
  formats: Array.isArray(tool.acceptedMimes) ? tool.acceptedMimes.join(' ') : '',
})

const QUICK = ['/compress-pdf', '/merge-pdf', '/image-to-pdf', '/compress']

const QUICK_LABEL = {
  '/compress-pdf': 'Compress PDF',
  '/merge-pdf': 'Merge PDF',
  '/image-to-pdf': 'Image to PDF',
  '/compress': 'Compress Image',
}

const INTENT_WORDS = {
  smaller: ['compress', 'shrink'],
  reduce: ['compress'],
  shrink: ['compress'],
  combine: ['merge'],
  join: ['merge'],
  merge: ['merge'],
  photo: ['image', 'jpg'],
  photos: ['image'],
  iphone: ['heic'],
  audio: ['mp3'],
  sound: ['mp3'],
  scan: ['scanner', 'ocr'],
  receipt: ['scanner'],
  sign: ['sign'],
  signature: ['sign'],
  secure: ['protect'],
  lock: ['protect'],
  unlock: ['unlock'],
  rotate: ['rotate'],
  trim: ['trim'],
  make: [],
  this: [],
  my: [],
  a: [],
  to: [],
  into: [],
}

function score(tool, query) {
  const title = tool.title.toLowerCase()
  const formats = (tool.formats || '').toLowerCase()
  const desc = (tool.description || '').toLowerCase()
  const words = query.split(/\s+/).filter(Boolean)
  const expanded = new Set(words)
  words.forEach((word) => {
    const extras = INTENT_WORDS[word]
    if (extras) extras.forEach((extra) => expanded.add(extra))
  })

  let s = 0
  if (title === query) s += 120
  else if (title.startsWith(query)) s += 70
  else if (title.includes(query)) s += 45

  expanded.forEach((word) => {
    if (word.length < 2 && !['a', 'to'].includes(word)) return
    if (title.includes(word)) s += 14
    else if (formats.includes(word)) s += 6
    else if (desc.includes(word)) s += 3
  })
  return s
}

export default function FindToolCard() {
  const navigate = useNavigate()
  const inputRef = useRef(null)
  const blurTimer = useRef(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [registrySearchTools, setRegistrySearchTools] = useState([])

  useEffect(() => {
    let cancelled = false
    import('../../../registry/search-index.json').then(({ default: index }) => {
      if (!cancelled) setRegistrySearchTools(index.map(compact))
    }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  const allTools = [...tools, ...registrySearchTools].filter((tool, index, list) => list.findIndex((item) => item.href === tool.href) === index)
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
        inputRef.current?.select()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    if (videoIntentHref(q)) {
      const converter = allTools.find((tool) => tool.href === '/video-converter')
      return converter ? [converter] : []
    }
    return allTools
      .map((t) => ({ tool: t, s: score(t, q) }))
      .filter((r) => r.s > 0)
      .sort((a, b) => b.s - a.s || a.tool.title.localeCompare(b.tool.title))
      .slice(0, 6)
      .map((r) => r.tool)
  }, [query])

  const go = (href, searchQuery = query) => {
    const target = href === '/video-converter' ? (videoIntentHref(searchQuery) || href) : href
    recordToolUse(target)
    navigate(target)
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((i) => (results.length ? (i + 1) % results.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => (results.length ? (i - 1 + results.length) % results.length : 0))
    } else if (e.key === 'Enter') {
      if (results[active]) {
        e.preventDefault()
        go(results[active].href, query)
      }
    } else if (e.key === 'Escape') {
      setOpen(false)
      inputRef.current?.blur()
    }
  }

  return (
    <section className="fx-search-panel" aria-labelledby="fx-search-title">
      <div className="fx-panel-top">
        <span className="fx-panel-kicker">01 / Find a tool</span>
      </div>

      <h1 id="fx-search-title" className="fx-panel-title">What do you need to do?</h1>
      <p className="fx-panel-sub">
        Search by tool, file type or plain words. {allTools.length} tools are ready in this tab.
      </p>

      <div className="hv-search">
        <Search size={19} aria-hidden="true" className="hv-search-icon" />
        <input
          ref={inputRef}
          type="text"
          className="hv-search-input"
          placeholder="Search or describe a task"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
            setOpen(true)
          }}
          onFocus={() => query.trim() && setOpen(true)}
          onBlur={() => {
            blurTimer.current = setTimeout(() => setOpen(false), 120)
          }}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls="hv-search-list"
          aria-autocomplete="list"
          aria-activedescendant={open && results[active] ? `hv-opt-${active}` : undefined}
        />
        <kbd className="hv-kbd" aria-hidden="true">⌘K</kbd>

        {open && query.trim() && (
          <ul className="hv-suggest" id="hv-search-list" role="listbox" aria-label="Matching tools">
            {results.length === 0 && <li className="hv-suggest-empty">No tools match “{query.trim()}”.</li>}
            {results.map((tool, i) => (
              <li
                key={tool.href}
                id={`hv-opt-${i}`}
                role="option"
                aria-selected={i === active}
                className={`hv-suggest-row${i === active ? ' is-active' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault()
                  clearTimeout(blurTimer.current)
                  go(tool.href, query)
                }}
                onMouseEnter={() => setActive(i)}
              >
                <span className={`hv-ico hv-cat-${tool.category}`}>{tool.icon}</span>
                <span className="hv-suggest-text">
                  <span className="hv-suggest-title">{tool.title}</span>
                  <span className="hv-suggest-meta">{tool.formats || tool.description}</span>
                </span>
                {i === active && <CornerDownLeft size={15} className="hv-suggest-enter" />}
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="fx-search-example">
        <Sparkles size={13} aria-hidden="true" />
        Try “make this PDF smaller” or “scan a receipt” — plain words work.
      </p>

      <div className="fx-quick-row">
        <span>Popular</span>
        <div className="hv-chips hv-chips-find">
          {QUICK.map((href) => (
            <button key={href} type="button" className="hv-chip" onClick={() => go(href)}>
              {QUICK_LABEL[href]}
            </button>
          ))}
        </div>
      </div>

      <div className="fx-panel-foot">
        <span>{allTools.length} tools</span>
        <span>4 categories</span>
        <span>Works offline</span>
        <kbd>⌘K</kbd>
      </div>
    </section>
  )
}
