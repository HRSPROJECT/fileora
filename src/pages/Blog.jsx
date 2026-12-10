import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { Clock, ArrowRight } from 'lucide-react'
import Navbar from '../components/shared/Navbar'
import Footer from '../components/shared/Footer'
import BlogBreadcrumbs from '../components/blog/BlogBreadcrumbs'
import { getArticlesSorted } from '../content/articles'
import { getAllTags, slugifyTag, buildBreadcrumbSchema, buildItemListSchema } from '../lib/articleHelpers'

const blogSchema = {
  '@context': 'https://schema.org',
  '@type': 'Blog',
  name: 'Fileora Guides',
  url: 'https://fileora.tech/blog',
  description: 'Privacy-first guides for PDF, image, and document workflows in your browser.',
  publisher: {
    '@type': 'Organization',
    name: 'Fileora',
    url: 'https://fileora.tech',
  },
}

export default function Blog() {
  const posts = getArticlesSorted()
  const allTags = getAllTags(posts)

  const breadcrumbs = [
    { label: 'Home', to: '/' },
    { label: 'Guides' },
  ]

  const schemas = [
    blogSchema,
    buildBreadcrumbSchema([
      { name: 'Home', url: 'https://fileora.tech/' },
      { name: 'Guides', url: 'https://fileora.tech/blog' },
    ]),
    buildItemListSchema(posts),
  ]

  return (
    <div className="app-shell">
      <Helmet>
        <title>Guides & Articles — PDF, Image & Privacy Tips | Fileora</title>
        <meta
          name="description"
          content="Free guides: compress PDF without uploading, merge files offline, convert HEIC, sign documents, and choose private browser tools. Learn how Fileora works."
        />
        <meta
          name="keywords"
          content="compress pdf without uploading, merge pdf offline, heic to jpg, sign pdf free, private pdf tools, browser file tools, fileora guides"
        />
        <link rel="canonical" href="https://fileora.tech/blog" data-rh="true" />
        <link rel="alternate" type="application/rss+xml" title="Fileora Guides" href="https://fileora.tech/feed.xml" />
        <meta property="og:title" content="Guides & Articles — PDF, Image & Privacy Tips | Fileora" />
        <meta property="og:url" content="https://fileora.tech/blog" />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="https://fileora.tech/og-image.png" />
        {schemas.map((s, i) => (
          <script key={i} type="application/ld+json">{JSON.stringify(s)}</script>
        ))}
      </Helmet>
      <Navbar />
      <main className="tool-main container blog-index">
        <BlogBreadcrumbs items={breadcrumbs} />
        <header className="blog-header">
          <p className="eyebrow">Fileora guides</p>
          <h1>Learn private file workflows</h1>
          <p className="blog-header-copy">
            Step-by-step articles on PDF, image, and scanning — all doable in your browser without uploading files to a server.
          </p>
        </header>

        {allTags.length > 0 && (
          <nav className="blog-tag-nav" aria-label="Browse by topic">
            <span className="blog-tag-pill active">All</span>
            {allTags.map((tag) => (
              <Link key={tag} to={`/blog/tag/${slugifyTag(tag)}`} className="blog-tag-pill">
                {tag}
              </Link>
            ))}
          </nav>
        )}

        <div className="blog-grid">
          {posts.map((post) => (
            <article key={post.slug} className="blog-card">
              <div className="blog-card-tags">
                {post.tags.map((tag) => (
                  <Link key={tag} to={`/blog/tag/${slugifyTag(tag)}`} className="blog-tag">
                    {tag}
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