import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, CornerDownLeft, Sparkles, FileText, Image as ImageIcon, Video, Archive, Wrench } from 'lucide-react'
import { tools } from '../../../data/tools'
import { recordToolUse } from '../../../utils/recentTools'
import { videoIntentHref } from '../../../utils/videoFormats'
import { getPersonalizedSeo } from '../../../registry/personalized-copy'

const cleanFormats = (tool) => {
  const mimes = Array.isArray(tool.acceptedMimes) ? tool.acceptedMimes : []
  if (mimes.includes('application/pdf')) return 'PDF'
  if (mimes.some((m) => m.startsWith('video/'))) return 'MP4 · MOV · WebM'
  if (mimes.some((m) => m.startsWith('image/'))) return 'JPG · PNG · WebP'
  if (mimes.some((m) => m.includes('zip'))) return 'ZIP'
  if (mimes.includes('text/plain')) return 'INSTANT'
  return tool.shortDesc || ''
}
const iconForCategory = (category) => category === 'image' ? <ImageIcon size={18} /> : category === 'video' || category === 'audio' ? <Video size={18} /> : category === 'pdf' ? <FileText size={18} /> : category === 'archive' ? <Archive size={18} /> : <Wrench size={18} />
const compact = (tool) => ({
  icon: iconForCategory(tool.category),
  href: tool.legacyHref || `/tools/${tool.slug}`,
  category: tool.category,
  title: tool.title,
  description: getPersonalizedSeo(tool).description,
  formats: cleanFormats(tool), seoOnly: Boolean(tool.seoOnly), hideFromDrawer: Boolean(tool.hideFromDrawer),
})

const QUICK = ['/compress', '/tools/remove-background', '/convert', '/merge-pdf', '/split-pdf', '/tools/pdf-to-png', '/video-converter?from=mov&to=mp4', '/compress-video', '/tools/ocr-image-to-text', '/tools/audio-to-text', '/tools/csv-to-json', '/tools/json-formatter', '/tools/password-16', '/tools/create-zip', '/tools/count-words', '/tools/qr-code-generator']

const QUICK_LABEL = {
  '/compress': 'Image Compressor',
  '/tools/remove-background': 'Remove Background',
  '/convert': 'Image Converter',
  '/merge-pdf': 'Merge PDF',
  '/split-pdf': 'Split PDF',
  '/tools/pdf-to-png': 'PDF to PNG',
  '/video-converter?from=mov&to=mp4': 'MOV to MP4',
  '/compress-video': 'Video Compressor',
  '/tools/ocr-image-to-text': 'OCR Image to Text',
  '/tools/audio-to-text': 'Audio to Text',
  '/tools/csv-to-json': 'CSV to JSON',
  '/tools/json-formatter': 'JSON Formatter',
  '/tools/password-16': 'Password Generator',
  '/tools/create-zip': 'Create ZIP',
  '/tools/count-words': 'Word Counter',
  '/tools/qr-code-generator': 'QR Code Generator',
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
  const readyTools = allTools.filter((tool) => !tool.seoOnly && !tool.hideFromDrawer)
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
      .filter((r) => r.s > 0 && ((!r.tool.seoOnly && !r.tool.hideFromDrawer) || q === r.tool.slug))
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
        Search by tool, file type or plain words. {readyTools.length} ready-to-use tools across {new Set(readyTools.map((tool) => tool.category)).size} categories.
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
        <span>{readyTools.length} tools</span>
        <span>{new Set(readyTools.map((tool) => tool.category)).size} categories</span>
        <span>No file uploads</span>
        <kbd>⌘K</kbd>
      </div>
    </section>
  )
}
