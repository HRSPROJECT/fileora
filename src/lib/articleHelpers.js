export function slugifyTag(tag) {
  return tag.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

export function headingId(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

export function getAllTags(articles) {
  const set = new Set()
  for (const article of articles) {
    for (const tag of article.tags || []) set.add(tag)
  }
  return [...set].sort()
}

export function getArticlesByTag(articles, tagSlug) {
  return articles.filter((a) => (a.tags || []).some((t) => slugifyTag(t) === tagSlug))
}

export function getTagLabel(articles, tagSlug) {
  for (const article of articles) {
    for (const tag of article.tags || []) {
      if (slugifyTag(tag) === tagSlug) return tag
    }
  }
  return tagSlug
}

export function getRelatedByTags(articles, article, limit = 4) {
  const tags = new Set(article.tags || [])
  const scored = articles
    .filter((a) => a.slug !== article.slug)
    .map((a) => ({
      article: a,
      score: (a.tags || []).filter((t) => tags.has(t)).length,
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)

  const picked = []
  const seen = new Set()
  for (const { article: a } of scored) {
    if (seen.has(a.slug)) continue
    seen.add(a.slug)
    picked.push(a)
    if (picked.length >= limit) break
  }

  if (picked.length < limit) {
    for (const a of articles) {
      if (a.slug === article.slug || seen.has(a.slug)) continue
      picked.push(a)
      if (picked.length >= limit) break
    }
  }

  return picked
}

export function extractToc(sections) {
  return (sections || [])
    .filter((s) => s.type === 'h2' || s.type === 'h3')
    .map((s) => ({
      level: s.type === 'h2' ? 2 : 3,
      text: s.text,
      id: headingId(s.text),
    }))
}

export function buildBreadcrumbSchema(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  }
}

export function buildFaqSchema(faqs) {
  if (!faqs?.length) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  }
}

export function buildItemListSchema(articles) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Fileora Guides',
    itemListElement: articles.map((a, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `https://fileora.tech/blog/${a.slug}`,
      name: a.title,
    })),
  }
}