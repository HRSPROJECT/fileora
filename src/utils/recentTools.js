// Tracks the last tools a visitor actually opened in this browser (localStorage
// only — never uploaded). Used by the homepage "Recently Used" quick-start
// strip. Everything is best-effort: private/incognito or blocked storage must
// never break rendering.

const STORAGE_KEY = 'fileora:recent-tools'
const MAX_RECENT = 6
export const RECENT_EVENT = 'fileora:recent-tools'

// The canonical set of tool routes. Only these are recorded so landing /
// legal / comparison pages never pollute the strip.
export const TOOL_HREFS = new Set([
  '/compress', '/resize', '/convert', '/image-to-pdf', '/merge-pdf',
  '/compress-pdf', '/split-pdf', '/unlock-pdf', '/resize-pdf', '/crop-pdf',
  '/png-to-pdf', '/pdf-to-jpg', '/heic-to-jpg', '/jpg-to-pdf', '/rotate-pdf',
  '/watermark-pdf', '/number-pdf', '/passport-photo', '/protect-pdf', '/sign-pdf',
  '/pdf-to-word', '/word-to-pdf', '/scanner', '/share', '/mov-to-mp4',
  '/compress-video', '/mp4-to-mp3', '/trim-video', '/merge-video', '/mov-to-mp3',
  '/repeat-video',
])

export function getRecentTools() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((href) => typeof href === 'string' && (TOOL_HREFS.has(href) || href.startsWith('/tools/')))
      .slice(0, MAX_RECENT)
  } catch {
    return []
  }
}

export function clearRecentTools() {
  try {
    localStorage.removeItem(STORAGE_KEY)
    window.dispatchEvent(new CustomEvent(RECENT_EVENT))
  } catch {
    // Storage blocked — silently ignore.
  }
}

export function recordToolUse(href) {
  if (!href || (!TOOL_HREFS.has(href) && !href.startsWith('/tools/'))) return
  try {
    const previous = getRecentTools().filter((item) => item !== href)
    const next = [href, ...previous].slice(0, MAX_RECENT)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    window.dispatchEvent(new CustomEvent(RECENT_EVENT))
  } catch {
    // Storage blocked or full — silently ignore.
  }
}
