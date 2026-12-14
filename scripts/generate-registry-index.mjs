import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createServer } from 'vite'

const root = resolve(new URL('..', import.meta.url).pathname)
const server = await createServer({
  configFile: false,
  root,
  server: { middlewareMode: true, hmr: false, watch: { ignored: ['**/*'] } },
  appType: 'custom',
})

try {
  const { toolsRegistry } = await server.ssrLoadModule('/src/registry/tools-registry.ts')
  const searchIndex = toolsRegistry.map((tool) => ({
    id: tool.id,
    slug: tool.slug,
    title: tool.title,
    shortDesc: tool.shortDesc,
    category: tool.category,
    engine: tool.engine,
    acceptedMimes: tool.acceptedMimes,
    legacyHref: tool.legacyHref || null,
    hideFromDrawer: Boolean(tool.hideFromDrawer),
    seoOnly: Boolean(tool.seoOnly),
    searchHidden: Boolean(tool.searchHidden),
    relatedSlugs: tool.relatedSlugs || [],
    seo: tool.seo,
  }))
  const seoIndex = toolsRegistry.map((tool) => ({
    slug: tool.slug,
    title: tool.title,
    shortDesc: tool.shortDesc,
    category: tool.category,
    acceptedMimes: tool.acceptedMimes,
    legacyHref: tool.legacyHref || null,
    hideFromDrawer: Boolean(tool.hideFromDrawer),
    seoOnly: Boolean(tool.seoOnly),
    searchHidden: Boolean(tool.searchHidden),
    relatedSlugs: tool.relatedSlugs || [],
    lastModified: tool.lastModified,
    seo: tool.seo,
  }))
  writeFileSync(resolve(root, 'src/registry/search-index.json'), `${JSON.stringify(searchIndex)}\n`)
  writeFileSync(resolve(root, 'src/registry/seo-index.json'), `${JSON.stringify(seoIndex)}\n`)
  console.log(`Registry indexes generated from ${toolsRegistry.length} tool definitions.`)
} finally {
  await server.close()
}
