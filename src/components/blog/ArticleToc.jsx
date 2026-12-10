export default function ArticleToc({ items }) {
  if (!items?.length) return null

  return (
    <nav className="article-toc" aria-label="Table of contents">
      <p className="article-toc-title">On this page</p>
      <ol>
        {items.map((item) => (
          <li key={item.id} className={item.level === 3 ? 'article-toc-h3' : ''}>
            <a href={`#${item.id}`}>{item.text}</a>
          </li>
        ))}
      </ol>
    </nav>
  )
}