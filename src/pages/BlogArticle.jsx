import { Link, useParams, Navigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { Clock } from 'lucide-react'
import Navbar from '../components/shared/Navbar'
import Footer from '../components/shared/Footer'
import BlogBreadcrumbs from '../components/blog/BlogBreadcrumbs'
import ArticleToc from '../components/blog/ArticleToc'
import ArticleFaq from '../components/blog/ArticleFaq'
import ArticleBody, { ArticleCta } from '../components/blog/ArticleBody'
import { getArticle, getArticlesSorted } from '../content/articles'
import {
  extractToc,
  getRelatedByTags,
  slugifyTag,
  buildBreadcrumbSchema,
  buildFaqSchema,
} from '../lib/articleHelpers'

export default function BlogArticle() {
  const { slug } = useParams()
  const article = getArticle(slug)

  if (!article) return <Navigate to="/blog" replace />

  const canonical = `https://fileora.tech/blog/${article.slug}`
  const related = getRelatedByTags(getArticlesSorted(), article, 4)
  const toc = extractToc(article.sections)
  const faqs = article.faqs || []
  const keywords = [
    article.keyword,
    ...(article.tags || []),
    'fileora',
    'free',
    'no upload',
    'browser',
  ].filter(Boolean).join(', ')

  const breadcrumbs = [
    { label: 'Home', to: '/' },
    { label: 'Guides', to: '/blog' },
    { label: article.title },
  ]

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.description,
    datePublished: article.date,
    dateModified: article.publishAt || article.date,
    author: { '@type': 'Organization', name: 'Fileora' },
    publisher: {
      '@type': 'Organization',
      name: 'Fileora',
      logo: { '@type': 'ImageObject', url: 'https://fileora.tech/favicon.svg' },
    },
    mainEntityOfPage: canonical,
    keywords,
  }

  const schemas = [
    articleSchema,
    buildBreadcrumbSchema([
      { name: 'Home', url: 'https://fileora.tech/' },
      { name: 'Guides', url: 'https://fileora.tech/blog' },
      { name: article.title, url: canonical },
    ]),
    buildFaqSchema(faqs),
  ].filter(Boolean)

  return (
    <div className="app-shell">
      <Helmet>
        <title>{`${article.title} | Fileora`}</title>
        <meta name="description" content={article.description} />
        <meta name="keywords" content={keywords} />
        <link rel="canonical" href={canonical} data-rh="true" />
        <meta property="og:title" content={article.title} />
        <meta property="og:description" content={article.description} />
        <meta property="og:url" content={canonical} />
        <meta property="og:type" content="article" />
        <meta property="og:image" content="https://fileora.tech/og-image.png" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@fileora_tech" />
        {schemas.map((s, i) => (
          <script key={i} type="application/ld+json">{JSON.stringify(s)}</script>
        ))}
      </Helmet>
      <Navbar />
      <main className="tool-main container blog-article">
        <BlogBreadcrumbs items={breadcrumbs} />
        <header className="blog-article-header">
          <div className="blog-card-tags">
            {article.tags.map((tag) => (
              <Link key={tag} to={`/blog/tag/${slugifyTag(tag)}`} className="blog-tag">
                {tag}
              </Link>
            ))}
          </div>
          <h1>{article.title}</h1>
          <p className="blog-article-lead">{article.description}</p>
          <div className="blog-card-meta">
            <span><Clock size={14} /> {article.readMinutes} min read</span>
            <time dateTime={article.date}>{article.date}</time>
          </div>
        </header>

        <div className="blog-article-layout">
          {toc.length > 0 && <ArticleToc items={toc} />}
          <div className="blog-article-content">
            <ArticleBody sections={article.sections} />
            <ArticleFaq faqs={faqs} />
            <ArticleCta toolLink={article.toolLink} toolLabel={article.toolLabel} />
          </div>
        </div>

        {related.length > 0 && (
          <section className="blog-related">
            <h2>Related guides</h2>
            <ul>
              {related.map((r) => (
                <li key={r.slug}>
                  <Link to={`/blog/${r.slug}`}>{r.title}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}