import { useMemo } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import Navbar from '../components/shared/Navbar'
import DynamicToolRunner from '../components/DynamicToolRunner'
import { getToolBySlug } from '../registry/tools-registry'
import { getPersonalizedSeo } from '../registry/helpers'

export default function ToolPage() {
  const { slug = '' } = useParams()
  const tool = useMemo(() => getToolBySlug(slug), [slug])
  const copy = useMemo(() => (tool ? getPersonalizedSeo(tool) : null), [tool])

  if (tool?.legacyHref) return <Navigate to={tool.legacyHref} replace />

  if (!tool) {
    return (
      <div className="app-shell"><Navbar /><main className="tool-main container"><h1>Tool not found</h1><p>This tool does not exist yet.</p><Link to="/">Back home</Link></main></div>
    )
  }

  const appSchema = {
    '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: tool.title,
    description: copy?.description || tool.seo.metaDescription,
    applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    url: `https://fileora.tech/tools/${tool.slug}`,
  }
  const faqSchema = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: (copy?.faqs || tool.seo.faqs).map((faq: { q: string; a: string }) => ({ '@type': 'Question', name: faq.q, acceptedAnswer: { '@type': 'Answer', text: faq.a } })),
  }

  return (
    <div className="app-shell">
      <Navbar />
      <Helmet>
        <title>{tool.seo.metaTitle}</title>
        <meta name="description" content={copy?.description || tool.seo.metaDescription} />
        <link rel="canonical" href={`https://fileora.tech/tools/${tool.slug}`} />
        {(tool.searchHidden || tool.legacyHref || tool.hideFromDrawer || tool.seoOnly) && <meta name="robots" content="noindex,follow" />}
        <meta property="og:title" content={tool.seo.metaTitle} />
        <meta property="og:description" content={copy?.description || tool.seo.metaDescription} />
        <meta property="og:url" content={`https://fileora.tech/tools/${tool.slug}`} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={tool.seo.metaTitle} />
        <meta name="twitter:description" content={copy?.description || tool.seo.metaDescription} />
        <script type="application/ld+json">{JSON.stringify(appSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Helmet>
      <main className="tool-main">
        <section className="tool-hero container"><span className="eyebrow">{tool.category}</span><h1>{tool.title}</h1><p>{copy?.description || tool.shortDesc}</p></section>
        <section className="container" style={{ maxWidth: '900px', margin: '0 auto 3rem' }}><DynamicToolRunner tool={tool} /></section>
        <section className="container tool-description-section">
          <h2>How it works</h2>
          <ol>{(copy?.steps || tool.seo.howToSteps).map((step: string) => <li key={step}>{step}</li>)}</ol>
          <h2>Specifications</h2>
          <dl>{Object.entries(copy?.specs || tool.seo.specs).map(([key, value]: [string, string]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
        </section>
        <section className="container"><h2>FAQ</h2>{(copy?.faqs || tool.seo.faqs).map((faq: { q: string; a: string }) => <details key={faq.q}><summary>{faq.q}</summary><p>{faq.a}</p></details>)}</section>
      </main>
    </div>
  )
}
