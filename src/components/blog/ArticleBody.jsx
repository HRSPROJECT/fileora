import { Link } from 'react-router-dom'
import { headingId } from '../../lib/articleHelpers'

export default function ArticleBody({ sections }) {
  return (
    <div className="article-body">
      {sections.map((block, i) => {
        if (block.type === 'p') {
          return <p key={i} className="article-para">{block.text}</p>
        }
        if (block.type === 'h2') {
          const id = headingId(block.text)
          return (
            <h2 key={i} id={id} className="article-h2">
              {block.text}
            </h2>
          )
        }
        if (block.type === 'h3') {
          const id = headingId(block.text)
          return (
            <h3 key={i} id={id} className="article-h3">
              {block.text}
            </h3>
          )
        }
        if (block.type === 'ul') {
          return (
            <ul key={i} className="article-list">
              {block.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </ul>
          )
        }
        if (block.type === 'ol') {
          return (
            <ol key={i} className="article-list article-list-ordered">
              {block.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </ol>
          )
        }
        return null
      })}
    </div>
  )
}

export function ArticleCta({ toolLink, toolLabel }) {
  return (
    <div className="article-cta">
      <Link to={toolLink} className="btn btn-primary">
        {toolLabel}
      </Link>
      <Link to="/blog" className="btn btn-secondary">
        More guides
      </Link>
    </div>
  )
}