import { ChevronRight } from 'lucide-react'

export default function ToolRow({ tool, onOpen, action }) {
  return (
    <li className={`hv-row${action ? ' hv-row-action' : ''}`}>
      <button type="button" className="hv-row-btn" onClick={onOpen}>
        <span className={`hv-ico hv-cat-${tool.category}`} aria-hidden="true">{tool.icon}</span>
        <span className="hv-row-title">{tool.title}</span>
        <ChevronRight size={16} className="hv-row-go" aria-hidden="true" />
      </button>
      {action}
    </li>
  )
}