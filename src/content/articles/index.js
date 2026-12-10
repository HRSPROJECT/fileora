import { filterPublished } from '../../lib/publish.mjs'
import { bundledArticles } from './bundled.js'

export const articles = filterPublished(bundledArticles)

export function getArticle(slug) {
  return articles.find((a) => a.slug === slug) || null
}

export function getArticlesSorted() {
  return [...articles].sort((a, b) => (b.publishAt || b.date).localeCompare(a.publishAt || a.date))
}
