import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Star } from 'lucide-react'
import { tools } from '../../../data/tools'
import { getFavorites, toggleFavorite, FAVORITES_EVENT } from '../../../utils/favorites'
import { recordToolUse } from '../../../utils/recentTools'
import ToolRow from './ToolRow'

const byHref = new Map(tools.map((t) => [t.href, t]))

export default function FavoritesPanel() {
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

  const rows = favorites.map((href) => byHref.get(href)).filter(Boolean).slice(0, 5)

  const open = (href) => {
    recordToolUse(href)
    navigate(href)
  }

  return (
    <section className="hv-card hv-panel" aria-labelledby="hv-favorites-title">
      <div className="hv-panel-head">
        <div>
          <span className="hv-eyebrow">Pinned</span>
          <h2 id="hv-favorites-title" className="hv-panel-title">Favorites</h2>
        </div>
      </div>

      {rows.length > 0 ? (
        <ul className="hv-rows">
          {rows.map((tool) => (
            <ToolRow
              key={tool.href}
              tool={tool}
              onOpen={() => open(tool.href)}
              action={
                <button
                  type="button"
                  className="hv-star is-on hv-star-inline"
                  aria-label={`Unpin ${tool.title}`}
                  aria-pressed="true"
                  title="Unpin from favorites"
                  onClick={() => toggleFavorite(tool.href)}
                >
                  <Star size={15} aria-hidden="true" />
                </button>
              }
            />
          ))}
        </ul>
      ) : (
        <div className="hv-fav-empty">
          <span className="hv-fav-star" aria-hidden="true"><Star size={22} /></span>
          <p>Tap the star on any tool to pin it here.</p>
          <span className="hv-fav-note">Favorites stay in this browser.</span>
        </div>
      )}
    </section>
  )
}