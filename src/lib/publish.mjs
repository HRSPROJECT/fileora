const today = () => new Date().toISOString().slice(0, 10)

/** Article visible when publishAt/date is today or earlier */
export function isPublished(article) {
  const d = article.publishAt || article.date
  if (!d) return true
  return d <= today()
}

export function filterPublished(list) {
  return list.filter(isPublished)
}