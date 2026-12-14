import searchIndex from '../../src/registry/search-index.json'
import seoIndex from '../../src/registry/seo-index.json'

const tools = (searchIndex as any[]).map((tool: any) => ({ name: tool.slug, title: tool.title, description: tool.shortDesc, category: tool.category, engine: tool.engine, acceptedMimes: tool.acceptedMimes, url: `https://fileora.tech/tools/${tool.slug}` }))
const details = new Map((seoIndex as any[]).map((tool: any) => [tool.slug, tool]))

const result = (id: unknown, data: unknown) => Response.json({ jsonrpc: '2.0', id, result: data })
const error = (id: unknown, code: number, message: string) => Response.json({ jsonrpc: '2.0', id, error: { code, message } })

export const onRequestPost = async ({ request }: { request: Request }) => {
  let body: any
  try { body = await request.json() } catch { return error(null, -32700, 'Parse error') }
  const { id, method, params = {} } = body
  if (method === 'initialize') return result(id, { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'fileora', version: '1.0.0' } })
  if (method === 'tools/list') return result(id, { tools: [
    { name: 'search_fileora_tools', description: 'Search Fileora tools by query and category.', inputSchema: { type: 'object', properties: { query: { type: 'string' }, category: { type: 'string' } } } },
    { name: 'get_fileora_tool_details', description: 'Get full specs for a Fileora tool slug.', inputSchema: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] } },
  ] })
  if (method === 'tools/call') {
    const name = params.name
    const args = params.arguments || {}
    if (name === 'search_fileora_tools') {
      const q = String(args.query || '').toLowerCase(); const cat = String(args.category || '').toLowerCase()
      const matches = tools.filter((tool) => (!cat || tool.category === cat) && `${tool.title} ${tool.name} ${tool.description}`.toLowerCase().includes(q)).slice(0, 50)
      return result(id, { content: [{ type: 'text', text: JSON.stringify(matches) }] })
    }
    if (name === 'get_fileora_tool_details') {
      const slug = String(args.slug || ''); const detail = details.get(slug)
      if (!detail) return error(id, -32602, `Unknown tool: ${slug}`)
      return result(id, { content: [{ type: 'text', text: JSON.stringify({ ...detail, privacy: '100% client-side, zero uploads', url: `https://fileora.tech/tools/${slug}` }) }] })
    }
    return error(id, -32601, `Unknown tool: ${name}`)
  }
  if (method === 'ping') return result(id, {})
  return error(id, -32601, `Method not found: ${method}`)
}
export const onRequestGet = async () => Response.json({ name: 'fileora', endpoint: 'https://fileora.tech/api/mcp', transport: 'http' })
