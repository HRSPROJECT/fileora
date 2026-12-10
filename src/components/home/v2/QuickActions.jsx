import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Star } from 'lucide-react'
import { tools } from '../../../data/tools'
import { getFavorites, toggleFavorite, FAVORITES_EVENT } from '../../../utils/favorites'
import { recordToolUse } from '../../../utils/recentTools'

const FEATURED = [
  '/compress',
  '/convert',
  '/compress-pdf',
  '/merge-pdf',
  '/heic-to-jpg',
  '/image-to-pdf',
  '/word-to-pdf',
  '/split-pdf',
  '/compress-video',
  '/mp4-to-mp3',
  '/scanner',
  '/share',
]

const SHORT = {
  '/compress': 'Resize and shrink images',
  '/convert': 'PNG, JPG, WebP & more',
  '/compress-pdf': 'Shrink PDFs losslessly',
  '/merge-pdf': 'Combine PDFs into one',
  '/heic-to-jpg': 'Convert iPhone photos',
  '/image-to-pdf': 'Turn images into a PDF',
  '/word-to-pdf': 'Docs to clean PDFs',
  '/split-pdf': 'Split pages into files',
  '/compress-video': 'Shrink video files',
  '/mp4-to-mp3': 'Pull audio from video',
  '/scanner': 'Scan with your camera',
  '/share': 'Send files peer-to-peer',
}

const byHref = new Map(tools.map((t) => [t.href, t]))

export default function QuickActions() {
  const navigate = useNavigate()
  const [favorites, setFavorites] = useState(() => getFavorites())

  useEffect(() => {
    const sync = () => setFavorites(getFavorites())
    window.addEventListener(FAVORITES_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(FAVORITES_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const go = (href) => {
    recordToolUse(href)
    navigate(href)
  }

  return (
    <section className="hv-quick" aria-labelledby="hv-quick-title">
      <div className="hv-section-head">
        <span className="hv-eyebrow">Popular</span>
        <h2 id="hv-quick-title" className="hv-section-title">Quick actions</h2>
      </div>

      <div className="hv-qa-grid">
        {FEATURED.map((href) => {
          const tool = byHref.get(href)
          if (!tool) return null
          const pinned = favorites.includes(href)
          return (
            <article className="hv-qa" key={href}>
              <button type="button" className="hv-qa-main" onClick={() => go(href)}>
                <span className={`hv-ico hv-ico-lg hv-cat-${tool.category}`} aria-hidden="true">
                  {tool.icon}
                </span>
                <span className="hv-qa-body">
                  <span className="hv-qa-title">{tool.title}</span>
                  <span className="hv-qa-desc">{SHORT[href]}</span>
                </span>
              </button>
              <button
                type="button"
                className={`hv-star${pinned ? ' is-on' : ''}`}
                aria-label={pinned ? `Unpin ${tool.title}` : `Pin ${tool.title} to favorites`}
                aria-pressed={pinned}
                title={pinned ? 'Unpin from favorites' : 'Pin to favorites'}
                onClick={() => toggleFavorite(href)}
              >
                <Star size={15} aria-hidden="true" />
              </button>
            </article>
          )
        })}
      </div>
    </section>
  )
}
