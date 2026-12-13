import { describe, expect, it } from 'vitest'
import { toolsRegistry } from '../src/registry/tools-registry'
import { runPureTsTool } from '../src/engines/pureTsEngine'

const pureTools = toolsRegistry.filter((tool) => tool.engine === 'pure-ts')

describe('pure-ts execution', () => {
  it('executes every registered pure-ts tool', async () => {
    expect(pureTools.length).toBeGreaterThan(0)
    for (const tool of pureTools) {
      const output = await runPureTsTool(tool, {}, tool.sampleInput || '1')
      expect(typeof output, tool.slug).toBe('string')
      expect(output.length, tool.slug).toBeGreaterThan(0)
    }
  })
})

import { getToolBySlug } from '../src/registry/tools-registry'

describe('representative pure-ts behavior', () => {
  const run = async (slug: string) => {
    const tool = getToolBySlug(slug)
    if (!tool) throw new Error(`missing ${slug}`)
    return runPureTsTool(tool, {}, tool.sampleInput || '1')
  }
  it('hardens the high-intent families', async () => {
    expect(await run('qr-code-generator')).toMatch(/^<svg/)
    expect(await run('hmac-sha256')).toMatch(/^[a-f0-9]{64}$/)
    expect(await run('ulid-generator')).toHaveLength(26)
    expect((await run('nanoid-generator')).length).toBeGreaterThan(10)
    expect(await run('sql-formatter')).toMatch(/SELECT/)
    expect(await run('yaml-to-json')).toContain('{')
    expect(await run('xml-to-json')).toContain('{')
    expect(await run('wcag-contrast-checker')).toContain('Contrast ratio')
  })
})
