import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getPersonalizedSeo } from '../src/registry/personalized-copy.js'
import { bundledArticles } from '../src/content/articles/bundled.js'
import { filterPublished } from '../src/lib/publish.mjs'
import { getAllTags, getArticlesByTag, slugifyTag } from '../src/lib/articleHelpers.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const seoTools = JSON.parse(readFileSync(join(root, 'src/registry/seo-index.json'), 'utf8'))
const searchTools = JSON.parse(readFileSync(join(root, 'src/registry/search-index.json'), 'utf8'))
const publishedArticles = filterPublished(bundledArticles)
const template = readFileSync(join(dist, 'index.html'), 'utf8')
const esc = (s = '') => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
// SEO-only variants are intended search landing pages. Exclude only routes
// explicitly hidden from search and aliases that redirect to legacy pages.
const hiddenFromSearch = new Set(searchTools.filter(t => t.searchHidden || t.legacyHref || t.hideFromDrawer || t.seoOnly).map(t => t.slug))
const indexableTools = seoTools.filter(t => !hiddenFromSearch.has(t.slug))
const byCat = new Map()
for (const t of indexableTools) { if (!byCat.has(t.category)) byCat.set(t.category, []); byCat.get(t.category).push(t) }

function inject(template, tool) {
  const copy = getPersonalizedSeo(tool)
  const url = `https://fileora.tech/tools/${tool.slug}`
  const jsonLd = [
    { '@context':'https://schema.org', '@type':'SoftwareApplication', name: tool.title, description: copy.description, applicationCategory:'UtilitiesApplication', operatingSystem:'Any', isAccessibleForFree:true, offers:{'@type':'Offer',price:'0',priceCurrency:'USD'}, url },
    { '@context':'https://schema.org', '@type':'FAQPage', mainEntity: copy.faqs.map(f => ({ '@type':'Question', name:f.q, acceptedAnswer:{'@type':'Answer',text:f.a} })) },
  ]
  let html = template
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(tool.seo.metaTitle)}</title>`)
  html = html.replace(/<meta name="description"[^>]*>/i, `<meta name="description" content="${esc(copy.description || tool.seo.metaDescription)}" />`)
  html = html.replace(/<link rel="canonical"[^>]*>/i, `<link rel="canonical" href="${url}" />`)
  html = html.replace(/<meta property="og:title"[^>]*>/i, `<meta property="og:title" content="${esc(tool.seo.metaTitle)}" />`)
  html = html.replace(/<meta property="og:description"[^>]*>/i, `<meta property="og:description" content="${esc(copy.description || tool.seo.metaDescription)}" />`)
  html = html.replace(/<meta property="og:url"[^>]*>/i, `<meta property="og:url" content="${url}" />`)
  html = html.replace(/<meta name="twitter:title"[^>]*>/i, `<meta name="twitter:title" content="${esc(tool.seo.metaTitle)}" />`)
  html = html.replace(/<meta name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${esc(copy.description || tool.seo.metaDescription)}" />`)
  if (hiddenFromSearch.has(tool.slug)) {
    html = html.replace('</head>', '<meta name="robots" content="noindex,follow" /></head>')
  }
  const ld = jsonLd.map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g,'\\u003c')}</script>`).join('')
  const steps = copy.steps.map(s => `<li>${esc(s)}</li>`).join('')
  const faqs = copy.faqs.map(f => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')
  const links = tool.relatedSlugs.map(slug => indexableTools.find(t => t.slug === slug)).filter(Boolean).map(related => `<a href="/tools/${related.slug}">${esc(related.title)}</a>`).join(' ')
  const specs = Object.entries(copy.specs).map(([k,v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')
  const body = `<div class="seo-static"><h1>${esc(tool.title)}</h1><p>${esc(copy.description || tool.shortDesc)}</p><h2>How it works</h2><ol>${steps}</ol><h2>Specifications</h2><dl>${specs}</dl><h2>FAQ</h2>${faqs}<p>Related: ${links}</p></div>`
  html = html.replace('</head>', `${ld}</head>`)
  html = html.replace(/<div id="root">/, `<div id="root">${body}`)
  return html
}

const toolsCount = indexableTools.length
for (const tool of seoTools) {
  const dir = join(dist, 'tools', tool.slug)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), inject(template, tool))
}

const llmsHeader = `# Fileora\n\nMCP endpoint: https://fileora.tech/api/mcp\n${toolsCount} searchable tool pages for PDF, image, video, audio, data, text, and utility tasks. File processing stays on-device unless a tool explicitly connects devices for peer-to-peer sharing.\n`
const groupText = ([cat, tools]) => `\n## ${cat} (${tools.length})\n\n` + tools.map(t => `- [${t.title}](https://fileora.tech/tools/${t.slug}) — ${getPersonalizedSeo(t).description}`).join('\n')
writeFileSync(join(dist, 'llms.txt'), llmsHeader + [...byCat.entries()].map(groupText).join('\n') + '\n')
writeFileSync(join(dist, 'llms-full.txt'), llmsHeader + [...byCat.entries()].map(([cat, tools]) => `\n## ${cat}\n\n` + tools.map(t => `### ${t.title}\nURL: https://fileora.tech/tools/${t.slug}\nDescription: ${getPersonalizedSeo(t).description}\nFormats: ${t.acceptedMimes.join(', ')}\n`).join('\n')).join('\n'))

const urlset = (tools) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` + tools.map(t => `  <url><loc>https://fileora.tech/tools/${t.slug}</loc>${t.lastModified ? `<lastmod>${esc(t.lastModified)}</lastmod>` : ''}</url>`).join('\n') + '\n</urlset>\n'
for (const [cat, tools] of byCat) writeFileSync(join(dist, `sitemap-${cat}.xml`), urlset(tools))
const hubDir = join(dist, 'tools'); mkdirSync(hubDir, { recursive: true }); writeFileSync(join(hubDir, 'index.html'), template.replace(/<title>[\s\S]*?<\/title>/i, '<title>All Tools — Fileora</title>').replace(/<div id="root">/, '<div id="root"><div class="seo-static"><h1>All Fileora Tools</h1><p>Browse browser-based tools for image, document, video, audio, data, text, and everyday utility tasks.</p></div>'))
const sitemapPath = join(dist, 'sitemap.xml')
const staticSitemap = existsSync(sitemapPath) ? readFileSync(sitemapPath, 'utf8') : ''
const staticUrls = [...staticSitemap.matchAll(/<loc>(https:\/\/fileora\.tech\/[^<]*)<\/loc>/g)].map(([, loc]) => loc)
  .filter((loc) => !loc.includes('/tools/'))
const pageEntries = new Map()
const addPage = (loc, lastModified) => {
  const previous = pageEntries.get(loc)
  pageEntries.set(loc, { loc, lastModified: lastModified || previous?.lastModified })
}
for (const loc of [...new Set([...staticUrls, 'https://fileora.tech/tools'])]) addPage(loc)
const articleDates = publishedArticles.map((article) => article.publishAt || article.date).filter(Boolean).sort()
addPage('https://fileora.tech/blog', articleDates.at(-1))
for (const article of publishedArticles) {
  addPage(`https://fileora.tech/blog/${article.slug}`, article.publishAt || article.date)
}
for (const tag of getAllTags(publishedArticles)) {
  const taggedArticles = getArticlesByTag(publishedArticles, slugifyTag(tag))
  if (taggedArticles.length < 3) continue
  const lastModified = taggedArticles.map((article) => article.publishAt || article.date).filter(Boolean).sort().at(-1)
  addPage(`https://fileora.tech/blog/tag/${slugifyTag(tag)}`, lastModified)
}
const pageXml = [...pageEntries.values()].map(({ loc, lastModified }) => `  <url><loc>${esc(loc)}</loc>${lastModified ? `<lastmod>${esc(lastModified)}</lastmod>` : ''}</url>`).join('\n')
writeFileSync(join(dist, 'sitemap-pages.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pageXml}\n</urlset>\n`)
const sitemapNames = ['pages', ...byCat.keys()]
const catSitemaps = sitemapNames.map(name => `  <sitemap><loc>https://fileora.tech/sitemap-${name}.xml</loc></sitemap>`).join('\n')
writeFileSync(sitemapPath, `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${catSitemaps}\n</sitemapindex>\n`)
console.log(`SEO generated: ${seoTools.length} tool pages (${indexableTools.length} indexable), ${byCat.size + 1} sitemaps`)
