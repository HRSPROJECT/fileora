import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Star } from 'lucide-react'
import { allViewTools } from '../../../utils/toolCatalog'
import { getFavorites, toggleFavorite, FAVORITES_EVENT } from '../../../utils/favorites'
import { recordToolUse } from '../../../utils/recentTools'

const FEATURED = [
  '/compress',
  '/convert',
  '/merge-pdf',
  '/split-pdf',
  '/tools/csv-to-json',
  '/tools/json-formatter',
  '/tools/password-16',
  '/tools/unit-length-m-to-cm',
  '/tools/create-zip',
  '/tools/count-words',
  '/tools/qr-code-generator',
  '/tools/audio-trimmer',
  '/tools/remove-background',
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
  '/tools/csv-to-json': 'CSV, TSV and data files',
  '/tools/json-formatter': 'Format JSON instantly',
  '/tools/password-16': 'Generate strong passwords',
  '/tools/unit-length-m-to-cm': 'Convert measurements',
  '/tools/create-zip': 'Bundle files into ZIP',
  '/tools/count-words': 'Count words and characters',
  '/tools/qr-code-generator': 'Create downloadable QR codes',
  '/tools/audio-trimmer': 'Trim audio locally',
  '/tools/remove-background': 'Transparent or white background',
  '/compress-video': 'Shrink video files',
  '/mp4-to-mp3': 'Pull audio from video',
  '/scanner': 'Scan with your camera',
  '/share': 'Send files peer-to-peer',
}

const byHref = new Map(allViewTools.map((t) => [t.href, t]))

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
