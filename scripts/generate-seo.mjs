import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getPersonalizedSeo } from '../src/registry/personalized-copy.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const seoTools = JSON.parse(readFileSync(join(root, 'src/registry/seo-index.json'), 'utf8'))
const template = readFileSync(join(dist, 'index.html'), 'utf8')
const esc = (s = '') => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
const today = new Date().toISOString().slice(0,10)

const byCat = new Map()
for (const t of seoTools) { if (!byCat.has(t.category)) byCat.set(t.category, []); byCat.get(t.category).push(t) }

function inject(template, tool) {
  const copy = getPersonalizedSeo(tool)
  const url = `https://fileora.tech/tools/${tool.slug}`
  const jsonLd = [
    { '@context':'https://schema.org', '@type':'SoftwareApplication', name: tool.title, applicationCategory:'UtilitiesApplication', operatingSystem:'Any', offers:{'@type':'Offer',price:'0',priceCurrency:'USD'}, url },
    { '@context':'https://schema.org', '@type':'FAQPage', mainEntity: copy.faqs.map(f => ({ '@type':'Question', name:f.q, acceptedAnswer:{'@type':'Answer',text:f.a} })) },
  ]
  let html = template
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(tool.seo.metaTitle)}</title>`)
  html = html.replace(/<meta name="description"[^>]*>/i, `<meta name="description" content="${esc(copy.description || tool.seo.metaDescription)}" />`)
  html = html.replace(/<link rel="canonical"[^>]*>/i, `<link rel="canonical" href="${url}" />`)
  html = html.replace(/<meta property="og:title"[^>]*>/i, `<meta property="og:title" content="${esc(tool.seo.metaTitle)}" />`)
  html = html.replace(/<meta property="og:description"[^>]*>/i, `<meta property="og:description" content="${esc(copy.description || tool.seo.metaDescription)}" />`)
  html = html.replace(/<meta property="og:url"[^>]*>/i, `<meta property="og:url" content="${url}" />`)
  const ld = jsonLd.map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g,'\\u003c')}</script>`).join('')
  const steps = copy.steps.map(s => `<li>${esc(s)}</li>`).join('')
  const faqs = copy.faqs.map(f => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')
  const links = tool.relatedSlugs.filter(s => seoTools.some(t => t.slug === s)).map(s => `<a href="/tools/${s}">${s}</a>`).join(' ')
  const specs = Object.entries(copy.specs).map(([k,v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')
  const body = `<div class="seo-static"><h1>${esc(tool.title)}</h1><p>${esc(copy.description || tool.shortDesc)}</p><h2>How it works</h2><ol>${steps}</ol><h2>Specifications</h2><dl>${specs}</dl><h2>FAQ</h2>${faqs}<p>Related: ${links}</p></div>`
  html = html.replace('</head>', `${ld}</head>`)
  html = html.replace(/<div id="root">/, `<div id="root">${body}`)
  return html
}

const toolsCount = seoTools.length
for (const tool of seoTools) {
  const dir = join(dist, 'tools', tool.slug)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), inject(template, tool))
}

const llmsHeader = '# Fileora\n\nMCP endpoint: https://fileora.tech/api/mcp\nFree, private, 100% client-side tools. No uploads.\n'
const groupText = ([cat, tools]) => `\n## ${cat} (${tools.length})\n\n` + tools.map(t => `- [${t.title}](https://fileora.tech/tools/${t.slug}) — ${t.shortDesc}`).join('\n')
writeFileSync(join(dist, 'llms.txt'), llmsHeader + [...byCat.entries()].map(groupText).join('\n') + '\n')
writeFileSync(join(dist, 'llms-full.txt'), llmsHeader + [...byCat.entries()].map(([cat, tools]) => `\n## ${cat}\n\n` + tools.map(t => `### ${t.title}\nURL: https://fileora.tech/tools/${t.slug}\nDescription: ${t.shortDesc}\nFormats: ${t.acceptedMimes.join(', ')}\n`).join('\n')).join('\n'))

const urlset = (tools) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` + tools.map(t => `  <url><loc>https://fileora.tech/tools/${t.slug}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`).join('\n') + '\n</urlset>\n'
for (const [cat, tools] of byCat) writeFileSync(join(dist, `sitemap-${cat}.xml`), urlset(tools))
const hubDir = join(dist, 'tools'); mkdirSync(hubDir, { recursive: true }); writeFileSync(join(hubDir, 'index.html'), template.replace(/<title>[\s\S]*?<\/title>/i, '<title>All Tools — Fileora</title>').replace(/<div id="root">/, `<div id="root"><div class="seo-static"><h1>All Fileora Tools</h1><p>${toolsCount} client-side tools.</p></div>`))
const catSitemaps = [...byCat.keys()].map(cat => `  <sitemap><loc>https://fileora.tech/sitemap-${cat}.xml</loc><lastmod>${today}</lastmod></sitemap>`).join('\n')
writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${catSitemaps}\n</sitemapindex>\n`)
console.log(`SEO generated: ${seoTools.length} tool pages, ${byCat.size} category sitemaps`)
