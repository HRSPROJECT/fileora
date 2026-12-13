// Pinned "Favorites" for the homepage dashboard. Stored per-browser only.
import { TOOL_HREFS } from './recentTools'

const STORAGE_KEY = 'fileora:favorites'
export const FAVORITES_EVENT = 'fileora:favorites'

export function getFavorites() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((href) => typeof href === 'string' && (TOOL_HREFS.has(href) || href.startsWith('/tools/')))
  } catch {
    return []
  }
}

export function isFavorite(href) {
  return getFavorites().includes(href)
}

export function toggleFavorite(href) {
  if (!href || (!TOOL_HREFS.has(href) && !href.startsWith('/tools/'))) return getFavorites()
  try {
    const current = getFavorites()
    const next = current.includes(href)
      ? current.filter((item) => item !== href)
      : [href, ...current].slice(0, 12)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    window.dispatchEvent(new CustomEvent(FAVORITES_EVENT))
    return next
  } catch {
    return getFavorites()
  }
}
