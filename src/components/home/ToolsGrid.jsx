import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Search, X, Zap, History, CornerDownLeft } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import ToolCard from '../shared/ToolCard'
import { getRecentTools, RECENT_EVENT } from '../../utils/recentTools'
import { tools } from '../../data/tools'

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'pdf', label: 'PDF' },
  { id: 'image', label: 'Image' },
  { id: 'video', label: 'Video' },
  { id: 'extra', label: 'Scanner & Share' },
]

const MOST_USED = ['/compress', '/merge-pdf', '/compress-pdf', '/heic-to-jpg', '/share', '/word-to-pdf']

// Helper for standard Levenshtein distance between two strings
function getLevenshteinDistance(a, b) {
  const matrix = [];
  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          Math.min(
            matrix[i][j - 1] + 1, // insertion
            matrix[i - 1][j] + 1  // deletion
          )
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

// Helper to find the minimum edit distance of any substring of target matching the query's length
function getMinSubstringLevenshtein(query, target) {
  let minDistance = Infinity;
  const qLen = query.length;
  const tLen = target.length;

  if (tLen < qLen) {
    return getLevenshteinDistance(query, target);
  }

  const minLen = Math.max(1, qLen - 1);
  const maxLen = Math.min(tLen, qLen + 2);

  for (let len = minLen; len <= maxLen; len++) {
    for (let start = 0; start <= tLen - len; start++) {
      const sub = target.substring(start, start + len);
      const dist = getLevenshteinDistance(query, sub);
      if (dist < minDistance) {
        minDistance = dist;
      }
    }
  }
  return minDistance;
}

// Calculate match strength score of a tool for a given query
function getFuzzyScore(query, tool) {
  const q = query.toLowerCase().trim();
  if (!q) return 100;

  const title = tool.title.toLowerCase();
  const desc = tool.description.toLowerCase();
  const formats = (tool.formats || '').toLowerCase();

  const qClean = q.replace(/[^a-z0-9]/g, '');
  const titleClean = title.replace(/[^a-z0-9]/g, '');
  const descClean = desc.replace(/[^a-z0-9]/g, '');
  const formatsClean = formats.replace(/[^a-z0-9]/g, '');

  let score = 0;

  if (qClean && titleClean.includes(qClean)) {
    score += 150 + (qClean.length * 5);
  } else if (qClean && formatsClean.includes(qClean)) {
    score += 120 + (qClean.length * 3);
  } else if (qClean && descClean.includes(qClean)) {
    score += 80 + (qClean.length * 2);
  }

  const qTokens = q.split(/\s+/).filter(Boolean);
  const titleTokens = title.split(/[^a-z0-9]+/).filter(Boolean);

  for (const qt of qTokens) {
    for (const tt of titleTokens) {
      if (tt.startsWith(qt)) {
        score += 50 * (qt.length / tt.length);
      } else if (tt.includes(qt)) {
        score += 25 * (qt.length / tt.length);
      } else {
        if (qt.length > 2 && tt.length > 2) {
          const dist = getLevenshteinDistance(qt, tt);
          const maxLen = Math.max(qt.length, tt.length);
          if (dist <= 2) {
            const sim = 1 - (dist / maxLen);
            score += 35 * sim;
          }
        }
      }
    }
  }

  if (q.length >= 3) {
    const minDistance = getMinSubstringLevenshtein(q, title);
    if (minDistance <= 2) {
      const sim = 1 - (minDistance / q.length);
      score += 45 * sim;
    }
  }

  return score;
}

export default function ToolsGrid(props) {
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('all')
  const [recentHrefs, setRecentHrefs] = useState(() => getRecentTools())
  const [searchOpen, setSearchOpen] = useState(false)
  const [activeSuggestion, setActiveSuggestion] = useState(0)
  const searchInputRef = useRef(null)
  const tabRefs = useRef([])

  // Keep the "Recently Used" strip in sync when tools are opened in other tabs
  // and when this tab records a new tool.
  useEffect(() => {
    const sync = () => setRecentHrefs(getRecentTools())
    window.addEventListener(RECENT_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(RECENT_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  // WAI-ARIA tabs keyboard model: Left/Right move between category pills,
  // Home/End jump to the ends. Selection follows focus.
  const onTabKeyDown = (e, index) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']
    if (!keys.includes(e.key)) return
    e.preventDefault()
    const n = CATEGORIES.length
    let next = index
    if (e.key === 'ArrowRight') next = (index + 1) % n
    else if (e.key === 'ArrowLeft') next = (index - 1 + n) % n
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = n - 1
    setActiveCategory(CATEGORIES[next].id)
    setSearchQuery('')
    tabRefs.current[next]?.focus()
  }

  // ⌘K / Ctrl+K focuses the tool search from anywhere on the page
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const counts = useMemo(() => {
    const c = { all: tools.length, pdf: 0, image: 0, video: 0, extra: 0 }
    tools.forEach((t) => { c[t.category] = (c[t.category] || 0) + 1 })
    return c
  }, [])

  const mostUsed = useMemo(
    () => MOST_USED.map((href) => tools.find((t) => t.href === href)).filter(Boolean),
    []
  )

  // Real usage beats a static "most used" list once the visitor has opened 2+
  // tools. Order is newest-first (see recentTools.recordToolUse).
  const recentTools = useMemo(
    () => recentHrefs.map((href) => tools.find((t) => t.href === href)).filter(Boolean),
    [recentHrefs]
  )
  const showRecent = recentTools.length >= 2
  const quickTools = showRecent ? recentTools : mostUsed

  // Calculate scores and sort/filter tools if query is active
  const searching = searchQuery.trim().length > 0
  const filteredTools = searching
    ? tools
        .map((tool) => ({ ...tool, score: getFuzzyScore(searchQuery, tool) }))
        .filter((tool) => tool.score >= 15)
        .sort((a, b) => b.score - a.score)
    : tools.filter((t) => activeCategory === 'all' || t.category === activeCategory)

  // Top matches shown in the ⌘K command dropdown while typing.
  const suggestions = searching ? filteredTools.slice(0, 6) : []

  const launchTool = useCallback((href) => {
    if (!href) return
    setSearchQuery('')
    setSearchOpen(false)
    navigate(href)
  }, [navigate])

  const handleSearchKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      if (suggestions.length === 0) return
      e.preventDefault()
      setSearchOpen(true)
      setActiveSuggestion((i) => (i + 1) % suggestions.length)
    } else if (e.key === 'ArrowUp') {
      if (suggestions.length === 0) return
      e.preventDefault()
      setSearchOpen(true)
      setActiveSuggestion((i) => (i - 1 + suggestions.length) % suggestions.length)
    } else if (e.key === 'Enter') {
      if (!searching) return
      e.preventDefault()
      launchTool(suggestions[activeSuggestion]?.href || suggestions[0]?.href)
    } else if (e.key === 'Escape') {
      if (searchQuery) {
        e.preventDefault()
        setSearchQuery('')
      } else if (searchOpen) {
        setSearchOpen(false)
      }
    }
  }

  return (
    <section className="section container" {...props}>
      <div className="section-heading">
        <p className="eyebrow">All tools</p>
        <h2>Everything useful, nothing invasive</h2>
        <p>Every tool runs locally. All work offline after load — except P2P Share, which only needs internet to pair devices.</p>
      </div>

      <div className="tools-toolbar">
        <div className="search-wrapper">
          <Search className="search-icon" size={20} />
          <input
            ref={searchInputRef}
            type="text"
            className="search-input"
            placeholder="Search tools (e.g. compress, word, heic)…"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setActiveSuggestion(0)
              setSearchOpen(true)
            }}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => {
              // Delay so an option's onMouseDown/onClick can win the race.
              window.setTimeout(() => setSearchOpen(false), 120)
            }}
            onKeyDown={handleSearchKeyDown}
            aria-label="Search tools"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={searchOpen && suggestions.length > 0}
            aria-controls="tool-search-listbox"
            aria-activedescendant={
              searchOpen && suggestions.length > 0 ? `tool-option-${activeSuggestion}` : undefined
            }
          />
          {!searching && (
            <kbd className="search-kbd" title="Press ⌘K or Ctrl+K">⌘K</kbd>
          )}
          {searching && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="search-clear-btn"
              aria-label="Clear search"
            >
              <X size={18} />
            </button>
          )}

          {searchOpen && suggestions.length > 0 && (
            <ul className="search-dropdown" id="tool-search-listbox" role="listbox" aria-label="Matching tools">
              {suggestions.map((tool, index) => (
                <li key={tool.href} role="none">
                  <button
                    type="button"
                    id={`tool-option-${index}`}
                    role="option"
                    aria-selected={index === activeSuggestion}
                    className={`search-option${index === activeSuggestion ? ' active' : ''}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActiveSuggestion(index)}
                    onClick={() => launchTool(tool.href)}
                  >
                    <span className={`search-option-dot cat-${tool.category}`} aria-hidden="true" />
                    <span className="search-option-title">{tool.title}</span>
                    <span className="search-option-formats">{tool.formats}</span>
                    {index === activeSuggestion ? <CornerDownLeft size={14} /> : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="category-pills" role="tablist" aria-label="Tool categories">
          {CATEGORIES.map((cat, index) => (
            <button
              type="button"
              key={cat.id}
              ref={(el) => { tabRefs.current[index] = el }}
              id={`tools-tab-${cat.id}`}
              role="tab"
              aria-selected={activeCategory === cat.id && !searching}
              aria-controls="tools-panel"
              tabIndex={activeCategory === cat.id ? 0 : -1}
              className={`category-pill${activeCategory === cat.id && !searching ? ' active' : ''}`}
              onClick={() => {
                setActiveCategory(cat.id)
                setSearchQuery('')
              }}
              onKeyDown={(e) => onTabKeyDown(e, index)}
            >
              {cat.label}
              <span className="category-pill-count">{counts[cat.id] ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Quick-start strip: real "Recently Used" once 2+ tools were opened,
          otherwise a curated "Most Used" set. */}
      {!searching && activeCategory === 'all' && quickTools.length > 0 && (
        <div className="most-used-strip" aria-label={showRecent ? 'Recently used tools' : 'Most used tools'}>
          <span className="most-used-label">
            {showRecent ? <History size={14} /> : <Zap size={14} />}
            {showRecent ? 'Recently Used' : 'Most Used'}
          </span>
          <div className="most-used-row">
            {quickTools.map((tool) => (
              <Link
                key={tool.title}
                to={tool.href}
                className={`most-used-chip cat-${tool.category}`}
              >
                <span className="most-used-dot" aria-hidden="true" />
                {tool.title.replace('AI Document ', '')}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div
        id="tools-panel"
        role="tabpanel"
        aria-labelledby={`tools-tab-${activeCategory}`}
        tabIndex={-1}
      >
        {filteredTools.length > 0 ? (
          <div className="tools-grid">
            {filteredTools.map((tool) => (
              <ToolCard key={tool.title} {...tool} />
            ))}
          </div>
        ) : (
          <div className="search-empty-state">
            <div className="empty-icon-wrap">
              <Search size={28} />
            </div>
            <h3>No matching tools found</h3>
            <p>We couldn't find anything matching "{searchQuery}". Try adjusting your keywords or spelling.</p>
            <button type="button" className="reset-search-btn" onClick={() => setSearchQuery('')}>
              Reset Search
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
