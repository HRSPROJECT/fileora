import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { tools } from '../../../data/tools'
import {
  getRecentTools,
  RECENT_EVENT,
  clearRecentTools,
  recordToolUse,
} from '../../../utils/recentTools'
import ToolRow from './ToolRow'

const byHref = new Map(tools.map((t) => [t.href, t]))

export default function RecentPanel() {
  const navigate = useNavigate()
  const [recent, setRecent] = useState(() => getRecentTools())

  useEffect(() => {
    const sync = () => setRecent(getRecentTools())
    window.addEventListener(RECENT_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(RECENT_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const rows = recent.map((href) => byHref.get(href)).filter(Boolean).slice(0, 5)

  const open = (href) => {
    recordToolUse(href)
    navigate(href)
  }

  return (
    <section className="hv-card hv-panel" aria-labelledby="hv-recent-title">
      <div className="hv-panel-head">
        <div>
          <span className="hv-eyebrow">Local history</span>
          <h2 id="hv-recent-title" className="hv-panel-title">Recent tools</h2>
        </div>
        {rows.length > 0 && (
          <button type="button" className="hv-link" onClick={clearRecentTools}>
            Clear
          </button>
        )}
      </div>

      {rows.length > 0 ? (
        <ul className="hv-rows">
          {rows.map((tool) => (
            <ToolRow key={tool.href} tool={tool} onOpen={() => open(tool.href)} />
          ))}
        </ul>
      ) : (
        <p className="hv-panel-empty">
          Tools you open will appear here — stored only in this browser.
        </p>
      )}
    </section>
  )
}