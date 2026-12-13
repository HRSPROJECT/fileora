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
