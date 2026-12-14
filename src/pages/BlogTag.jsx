import { Link, useParams, Navigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { Clock, ArrowRight } from 'lucide-react'
import Navbar from '../components/shared/Navbar'
import Footer from '../components/shared/Footer'
import BlogBreadcrumbs from '../components/blog/BlogBreadcrumbs'
import { getArticlesSorted } from '../content/articles'
import {
  getArticlesByTag,
  getAllTags,
  getTagLabel,
  slugifyTag,
  buildBreadcrumbSchema,
  buildItemListSchema,
} from '../lib/articleHelpers'

export default function BlogTag() {
  const { tag } = useParams()
  const allPosts = getArticlesSorted()
  const posts = getArticlesByTag(allPosts, tag)
  const tagLabel = getTagLabel(allPosts, tag)

  if (!posts.length) return <Navigate to="/blog" replace />

  const canonical = `https://fileora.tech/blog/tag/${tag}`
  const title = `${tagLabel} Guides — Free Private Browser Tools | Fileora`
  const description = `Browse ${posts.length} free ${tagLabel} guides. Compress, convert, and edit files in your browser — no upload, no account.`

  const breadcrumbs = [
    { label: 'Home', to: '/' },
    { label: 'Guides', to: '/blog' },
    { label: tagLabel },
  ]

  const schema = [
    buildBreadcrumbSchema([
      { name: 'Home', url: 'https://fileora.tech/' },
      { name: 'Guides', url: 'https://fileora.tech/blog' },
      { name: tagLabel, url: canonical },
    ]),
    buildItemListSchema(posts),
  ]

  const allTags = getAllTags(allPosts)

  return (
    <div className="app-shell">
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta name="keywords" content={`${tagLabel}, fileora, ${tagLabel.toLowerCase()} guide, free online, no upload`} />
        {posts.length < 3 && <meta name="robots" content="noindex,follow" data-thin-tag="true" />}
        <link rel="canonical" href={canonical} data-rh="true" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={canonical} />
        <meta property="og:type" content="website" />
        {schema.map((s, i) => (
          <script key={i} type="application/ld+json">{JSON.stringify(s)}</script>
        ))}
      </Helmet>
      <Navbar />
      <main className="tool-main container blog-index">
        <BlogBreadcrumbs items={breadcrumbs} />
        <header className="blog-header">
          <p className="eyebrow">{tagLabel} guides</p>
          <h1>{tagLabel} tutorials & tips</h1>
          <p className="blog-header-copy">{description}</p>
        </header>

        <nav className="blog-tag-nav" aria-label="Browse by topic">
          <Link to="/blog" className="blog-tag-pill">All</Link>
          {allTags.map((t) => (
            <Link
              key={t}
              to={`/blog/tag/${slugifyTag(t)}`}
              className={`blog-tag-pill${slugifyTag(t) === tag ? ' active' : ''}`}
            >
              {t}
            </Link>
          ))}
        </nav>

        <div className="blog-grid">
          {posts.map((post) => (
            <article key={post.slug} className="blog-card">
              <div className="blog-card-tags">
                {post.tags.map((t) => (
                  <Link key={t} to={`/blog/tag/${slugifyTag(t)}`} className="blog-tag">
                    {t}
                  </Link>
                ))}
              </div>
              <h2>
                <Link to={`/blog/${post.slug}`}>{post.title}</Link>
              </h2>
              <p className="blog-card-desc">{post.description}</p>
              <div className="blog-card-meta">
                <span><Clock size={14} /> {post.readMinutes} min read</span>
                <time dateTime={post.date}>{post.date}</time>
              </div>
              <Link to={`/blog/${post.slug}`} className="blog-card-link">
                Read guide <ArrowRight size={16} />
              </Link>
            </article>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  )
}
