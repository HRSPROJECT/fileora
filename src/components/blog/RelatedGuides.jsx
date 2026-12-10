import { Link } from 'react-router-dom'
import { getArticlesSorted } from '../../content/articles'

export default function RelatedGuides({ toolPath, limit = 3 }) {
  const posts = getArticlesSorted()
    .filter((a) => a.toolLink === toolPath)
    .slice(0, limit)

  if (posts.length === 0) return null

  return (
    <section className="related-guides">
      <h2 className="related-guides-title">Guides for this tool</h2>
      <ul className="related-guides-list">
        {posts.map((post) => (
          <li key={post.slug}>
            <Link to={`/blog/${post.slug}`}>{post.title}</Link>
          </li>
        ))}
      </ul>
      <Link to="/blog" className="related-guides-all">All guides →</Link>
    </section>
  )
}