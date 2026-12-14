import { describe, expect, it } from 'vitest'
import { toolsRegistry } from '../src/registry/tools-registry'

const count = (engine: string) => toolsRegistry.filter((tool) => tool.engine === engine).length

describe('worker multiplier coverage', () => {
  it('registers image, PDF, and media/audio workers', () => {
    expect(count('image-worker')).toBeGreaterThanOrEqual(75)
    expect(count('pdf-worker')).toBeGreaterThanOrEqual(48)
    expect(count('media-worker')).toBeGreaterThanOrEqual(25)
  })
  it('has preset parameters for multiplier tools', () => {
    const presets = toolsRegistry.filter((tool) => tool.engine !== 'pure-ts' && tool.engine !== 'legacy-adapter' && Object.keys(tool.presetParams || {}).length > 0)
    expect(presets.length).toBeGreaterThan(125)
  })
  it('keeps every related slug valid', () => {
    const slugs = new Set(toolsRegistry.map((tool) => tool.slug))
    for (const tool of toolsRegistry) for (const related of tool.relatedSlugs || []) expect(slugs.has(related), `${tool.slug}->${related}`).toBe(true)
  })
})
