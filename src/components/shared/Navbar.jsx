import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, X, Sun, Moon, Search, ChevronDown, Wrench } from 'lucide-react'
import { tools as catalogTools } from '../../data/tools'
import { useTheme } from '../../context/ThemeContext'
import { WorkflowBackBar } from './ContinueWithPanel'
import { TOOL_CATEGORIES } from '../../utils/toolCategories'
import { openToolPalette } from '../../utils/palette'

function Logo() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <span>F</span>
    </span>
  )
}

function GithubIcon() {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5a5.4 5.4 0 0 0-1-3.5c.3-1.2.3-2.4 0-3.5 0 0-1 0-3 1.5a12.4 12.4 0 0 0-8 0C6 2 5 2 5 2c-.3 1.1-.3 2.3 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.5.6-.8 1.4-.9 2.2" />
      <path d="M9 18c-4.5 2-5-2-7-2" />
    </svg>
  )
}

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const { toggleTheme } = useTheme()
  const isHome = location.pathname === '/'
  const toolsHref = isHome ? '#tools' : '/#tools'

  const iconByHref = new Map(catalogTools.map((t) => [t.href, t.icon]))
  const toolIcon = (to, fallback) => iconByHref.get(to) || fallback

  const close = () => {
    setOpen(false)
    setShowDropdown(false)
  }

  const [showDropdown, setShowDropdown] = useState(false)
  const [megaCategory, setMegaCategory] = useState('ai')
  const [mobileCategory, setMobileCategory] = useState('')
  const [registryTools, setRegistryTools] = useState([])

  useEffect(() => {
    if ((!showDropdown && !open) || registryTools.length) return undefined
    let cancelled = false
    import('../../registry/search-index.json').then(({ default: index }) => { if (!cancelled) setRegistryTools(index) }).catch(() => {})
    return () => { cancelled = true }
  }, [showDropdown, open, registryTools.length])

  const megaTools = useMemo(() => [...catalogTools, ...registryTools.filter((tool) => !tool.hideFromDrawer && !tool.seoOnly).map((tool) => ({ href: tool.legacyHref || `/tools/${tool.slug}`, category: tool.category, title: tool.title }))].filter((tool, index, list) => list.findIndex((item) => item.href === tool.href) === index), [registryTools])
  const megaCounts = useMemo(() => Object.fromEntries(TOOL_CATEGORIES.map((c) => [c.id, megaTools.filter((t) => t.category === c.id).length])), [megaTools])
  const megaCategoryTools = megaTools.filter((t) => t.category === megaCategory).slice(0, 18)
  const mobileToolsByCategory = useMemo(() => Object.fromEntries(TOOL_CATEGORIES.map((category) => [
    category.id,
    megaTools.filter((tool) => tool.category === category.id).slice(0, 12),
  ])), [megaTools])

  return (
    <>
    <header className="site-header site-header-sticky">
      <nav className="site-nav" aria-label="Primary navigation">
        <Link to="/" className="brand" onClick={close}>
          <Logo />
          <span>Fileora</span>
          <span className="brand-version">v1.0</span>
        </Link>

        <div className="nav-links nav-links-relative">
          <div 
            className="dropdown-trigger dropdown-trigger-inline"
            onMouseEnter={() => setShowDropdown(true)}
            onMouseLeave={() => setShowDropdown(false)}
          >
            <a 
              className={`nav-link nav-link-alltools ${isHome ? 'active' : ''}`}
              href={toolsHref}
              onClick={(e) => {
                e.preventDefault()
                setShowDropdown(!showDropdown)
              }}
            >
              All Tools <span className={`alltools-arrow ${showDropdown ? 'rotate' : ''}`}>▼</span>
            </a>
            
            {showDropdown && (
              <div className="dropdown-menu-premium mega-menu">
                <div className="mega-rail">
                  {TOOL_CATEGORIES.map((cat) => (
                    <button key={cat.id} type="button" className={`mega-tab${megaCategory === cat.id ? ' is-active' : ''}`} onMouseEnter={() => setMegaCategory(cat.id)} onClick={() => setMegaCategory(cat.id)}>
                      <span>{cat.label}</span><small>{megaCounts[cat.id] || 0}</small>
                    </button>
                  ))}
                </div>
                <div className="mega-panel">
                  <div className="mega-grid">
                    {megaCategoryTools.map((t) => (
                      <Link key={t.href} to={t.href} onClick={close} className="nav-dropdown-item">
                        <span className="nav-item-icon">{toolIcon(t.href, <Wrench size={15} />)}</span>{t.title}
                      </Link>
                    ))}
                  </div>
                  <Link to={`/tools?category=${megaCategory}`} onClick={close} className="mega-all">View all {megaCounts[megaCategory] || 0} {megaCategory} tools →</Link>
                </div>
              </div>
            )}
          </div>

          <NavLink className="nav-link" to="/workflows">Workflows</NavLink>
          <NavLink className="nav-link" to="/scanner">
            AI Scanner
          </NavLink>
          <NavLink
            className="nav-link nav-link-share-pulsing"
            to="/share"
            title="Requires internet to pair devices. Files are not uploaded."
            style={{ color: 'var(--accent-primary)', fontWeight: '600' }}
          >
            P2P Share
            <span className="network-share-hint">Wi‑Fi</span>
          </NavLink>
          <NavLink className="nav-link" to="/blog">
            Guides
          </NavLink>

          <a
            className="nav-link"
            href="https://github.com/HRSPROJECT/fileora"
            target="_blank"
            rel="noreferrer"
          >
            <GithubIcon />
            Open Source
          </a>
        </div>

        <button
          className="palette-trigger"
          type="button"
          onClick={openToolPalette}
          aria-label="Search all tools (Command K)"
        >
          <Search size={16} aria-hidden="true" />
          <span>Search tools</span>
          <kbd>⌘K</kbd>
        </button>

        <label className="lang-pill" title="Language">
          <span className="sr-only">Language</span>
          <select className="lang-select" defaultValue="en" aria-label="Language">
            <option value="en">EN</option>
          </select>
          <span className="lang-caret" aria-hidden="true">▾</span>
        </label>

        <button
          className="icon-button toggle-theme-button"
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          suppressHydrationWarning
        >
          <span className="theme-icon theme-icon-sun"><Sun size={20} /></span>
          <span className="theme-icon theme-icon-moon"><Moon size={20} /></span>
        </button>

        <button
          className="icon-button mobile-menu-button"
          type="button"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>

      {open && typeof document !== 'undefined' && createPortal((
        <>
        <button type="button" className="mobile-menu-backdrop" aria-label="Close navigation menu" onClick={close} />
        <div className="mobile-drawer mobile-drawer-scrollable">
          <button
            type="button"
            className="mobile-palette-btn"
            onClick={() => { close(); openToolPalette() }}
          >
            <Search size={16} aria-hidden="true" /> Search all tools
          </button>
          <Link to="/tools" onClick={close} className="mobile-drawer-header">Browse all tools <span>Open the full catalog →</span></Link>
          <NavLink to="/share" onClick={close} className="mobile-nav-link" style={{ fontWeight: '700', color: 'var(--accent-primary)', borderBottom: '1px dashed var(--border-color)', paddingBottom: '12px', marginBottom: '8px' }}>
            🔒 P2P Share <span className="network-share-hint">Wi‑Fi required</span>
          </NavLink>
          <NavLink to="/blog" onClick={close} className="mobile-nav-link" style={{ fontWeight: '600' }}>
            Guides & Articles
          </NavLink>

          <div className="mobile-catalog-label">Browse by category</div>
          <div className="mobile-category-list">
            {TOOL_CATEGORIES.map((category) => {
              const categoryTools = mobileToolsByCategory[category.id] || []
              const expanded = mobileCategory === category.id
              return (
                <section className={`mobile-category${expanded ? ' is-open' : ''}`} key={category.id}>
                  <button type="button" className="mobile-category-toggle" aria-expanded={expanded} onClick={() => setMobileCategory(expanded ? '' : category.id)}>
                    <span>{category.label}</span><small>{megaCounts[category.id] || 0}</small><ChevronDown size={17} aria-hidden="true" />
                  </button>
                  {expanded && <div className="mobile-category-tools">
                    {categoryTools.map((tool) => <Link key={tool.href} to={tool.href} onClick={close} className="mobile-nav-link">{tool.title}</Link>)}
                    <Link to={`/tools?category=${category.id}`} onClick={close} className="mobile-category-all">View all {megaCounts[category.id] || 0} {category.label} tools →</Link>
                  </div>}
                </section>
              )
            })}
          </div>

          <a href="https://github.com/HRSPROJECT/fileora" target="_blank" rel="noreferrer" onClick={close} className="mobile-github-link">
            GitHub / Open Source
          </a>
          <a href="https://www.producthunt.com/products/fileora-free-online-file-tools" target="_blank" rel="noopener noreferrer" onClick={close} className="mobile-ph-link">
            Product Hunt
          </a>
        </div>
        </>
      ), document.body)}
      <style>{`
        .site-header-sticky {
          position: sticky;
          top: 0;
          z-index: 100;
        }
        .nav-links-relative {
          position: relative;
        }
        .dropdown-trigger-inline {
          display: inline-block;
        }
        .nav-link-alltools {
          display: flex !important;
          align-items: center;
          gap: 4px;
          cursor: pointer;
        }
        .alltools-arrow {
          font-size: 10px;
          transition: transform 0.2s;
        }
        .alltools-arrow.rotate {
          transform: rotate(180deg);
        }
        .nav-dropdown-item {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 12px;
          border-radius: 6px;
          color: var(--text-primary);
          text-decoration: none;
          font-size: 13px;
          transition: background 0.2s;
        }
        .nav-dropdown-item.active {
          color: var(--accent-primary);
        }
        .mobile-tools-group {
          padding: 8px 0;
        }
        .mobile-nav-link {
          font-size: 14px;
          padding: 12px 16px;
          display: block;
          color: var(--text-primary);
          text-decoration: none;
          min-height: 48px;
        }
        .mega-menu { grid-template-columns: 210px minmax(0, 1fr) !important; width: min(860px, calc(100vw - 32px)); }
        .mega-rail { display: flex; flex-direction: column; gap: 4px; max-height: 520px; overflow-y: auto; }
        .mega-tab { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 8px; border: 1px solid transparent; background: transparent; color: var(--text-primary); cursor: pointer; text-align: left; font-weight: 600; }
        .mega-tab small { color: var(--text-secondary); font-weight: 700; }
        .mega-tab.is-active { background: var(--bg-tertiary); border-color: var(--border-color); }
        .mega-panel { min-width: 0; }
        .mega-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2px; }
        .mega-all { display: block; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--border-color); font-weight: 700; color: var(--accent-primary); text-decoration: none; }
        .dropdown-menu-premium {
          position: absolute;
          top: 100%;
          left: 0;
          background: var(--bg-secondary, #111827);
          border: 1px solid var(--border-color, #1F2937);
          border-radius: 12px;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 10px 10px -5px rgba(0, 0, 0, 0.4);
          padding: 16px;
          display: grid;
          grid-template-columns: 200px 200px 200px;
          gap: 16px;
          z-index: 200;
          max-height: min(72vh, 620px);
          overflow-y: auto;
          backdrop-filter: blur(12px);
          margin-top: 4px;
        }
        .dropdown-category-title {
          font-size: 11px;
          font-weight: bold;
          color: var(--accent-primary);
          letter-spacing: 0.05em;
          margin-bottom: 8px;
          padding-left: 8px;
        }
        .toggle-theme-button {
          background: transparent;
          color: var(--text-primary);
          margin-left: 0.25rem;
          margin-right: 0.5rem;
          padding: 0.5rem;
        }
        .brand-version {
          margin-left: 8px;
          padding: 2px 7px;
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 0.02em;
          color: var(--text-secondary);
          background: var(--bg-tertiary);
          border: 1px solid var(--border-color);
          border-radius: 999px;
          line-height: 1.3;
        }
        .lang-pill {
          position: relative;
          display: inline-flex;
          align-items: center;
          margin-left: auto;
          height: 34px;
          padding: 0 10px;
          border: 1px solid var(--border-color);
          border-radius: 9px;
          background: var(--bg-secondary);
          color: var(--text-secondary);
        }
        .lang-select {
          appearance: none;
          -webkit-appearance: none;
          border: 0;
          background: transparent;
          color: var(--text-secondary);
          font: inherit;
          font-size: 12.5px;
          font-weight: 600;
          letter-spacing: 0.03em;
          cursor: pointer;
          padding-right: 14px;
          outline: none;
        }
        .lang-caret {
          position: absolute;
          right: 9px;
          font-size: 9px;
          color: var(--text-tertiary);
          pointer-events: none;
        }
        @media (max-width: 900px) {
          .lang-pill { display: none; }
          .brand-version { display: none; }
        }
        .mobile-drawer-scrollable {
          position: fixed;
          top: 64px;
          left: 12px;
          right: 12px;
          z-index: 1000;
          overflow-y: auto;
          max-height: calc(100dvh - 72px);
          padding-bottom: 32px;
          background-color: var(--bg-secondary) !important;
          opacity: 1 !important;
          isolation: isolate;
        }
        .mobile-menu-backdrop {
          display: block;
          position: fixed;
          inset: 56px 0 0;
          z-index: 999;
          width: 100%;
          border: 0;
          background: rgba(15, 23, 42, 0.18);
        }
        .mobile-drawer-header {
          font-weight: bold;
          border-bottom: 1px solid var(--border-color);
          padding: 12px 16px;
          display: block;
          min-height: 48px;
          flex-direction: column;
          align-items: flex-start !important;
          gap: 3px;
          text-decoration: none;
        }
        .mobile-drawer-header span { font-size: 12px; font-weight: 500; color: var(--text-secondary); }
        .mobile-catalog-label { padding: 8px 4px 2px; color: var(--text-tertiary); font-size: 11px; font-weight: 800; letter-spacing: .09em; text-transform: uppercase; }
        .mobile-category-list { display: grid; gap: 7px; }
        .mobile-category { overflow: hidden; border: 1px solid var(--border-color); border-radius: 13px; background: var(--bg-secondary); }
        .mobile-category-toggle { width: 100%; min-height: 52px; display: flex; align-items: center; gap: 10px; padding: 0 14px; border: 0; background: transparent; color: var(--text-primary); text-align: left; font: inherit; font-weight: 700; cursor: pointer; }
        .mobile-category-toggle span { flex: 1; }
        .mobile-category-toggle small { min-width: 28px; padding: 3px 7px; border-radius: 999px; background: var(--bg-tertiary); color: var(--text-secondary); text-align: center; font-size: 11px; }
        .mobile-category-toggle svg { color: var(--text-secondary); transition: transform .18s ease; }
        .mobile-category.is-open .mobile-category-toggle svg { transform: rotate(180deg); }
        .mobile-category-tools { padding: 0 8px 8px; border-top: 1px solid var(--border-color); }
        .mobile-category-tools .mobile-nav-link { min-height: 44px; padding: 10px 12px; border-radius: 9px; font-size: 14px; }
        .mobile-category-all { display: block; margin: 5px 8px 2px; padding: 10px 4px; color: var(--accent-primary); font-size: 13px; font-weight: 700; text-decoration: none;
        }
        .mobile-category-title {
          font-size: 11px;
          font-weight: bold;
          color: var(--accent-primary);
          letter-spacing: 0.05em;
          display: block;
          margin: 8px 0 4px 8px;
        }
        .mobile-github-link {
          border-top: 1px solid var(--border-color);
          margin-top: 8px;
          padding: 12px 16px;
          display: block;
          min-height: 48px;
        }
        .mobile-ph-link {
          margin-top: 4px;
          padding: 12px 16px;
          display: block;
          color: var(--text-secondary);
          text-decoration: none;
          font-size: 14px;
          min-height: 48px;
        }
        .nav-item-icon { display: inline-flex; flex: 0 0 18px; justify-content: center; color: var(--accent-primary); }
        .nav-dropdown-item:hover {
          background: var(--bg-tertiary, #1F2937);
        }
      `}</style>
    </header>
    <WorkflowBackBar />
    </>
  )
}

