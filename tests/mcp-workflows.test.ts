import { describe, expect, it } from 'vitest'
import { onRequestPost } from '../functions/api/mcp'
import { STARTER_WORKFLOWS } from '../src/workflows/starters'
import { toolsRegistry } from '../src/registry/tools-registry'
import { readFileSync } from 'node:fs'

const call = async (method: string, params: Record<string, unknown> = {}) => {
  const res = await onRequestPost({ request: new Request('http://localhost/api/mcp', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }) as any })
  return res.json()
}

describe('mcp and workflows', () => {
  it('handles initialize and tools/list', async () => {
    expect((await call('initialize')).result.serverInfo.name).toBe('fileora')
    const list = await call('tools/list')
    expect(list.result.tools.map((t: any) => t.name)).toContain('search_fileora_tools')
  })
  it('searches tools', async () => {
    const res = await call('tools/call', { name: 'search_fileora_tools', arguments: { query: 'mov to mp4' } })
    expect(res.result.content[0].text).toContain('mov-to-mp4')
  })
  it('starter workflows resolve', () => {
    const slugs = new Set(toolsRegistry.map((t) => t.slug))
    for (const workflow of STARTER_WORKFLOWS) for (const step of workflow.steps) expect(slugs.has(step), `${workflow.name}:${step}`).toBe(true)
  })
  it('headers allow AI CDNs', () => {
    const headers = readFileSync('public/_headers', 'utf8')
    expect(headers).toContain('huggingface.co')
    expect(headers).toContain('Cross-Origin-Embedder-Policy: credentialless')
  })
})
