import { describe, expect, it } from 'vitest'
import { toolsRegistry } from '../src/registry/tools-registry'
import type { ControlField } from '../src/registry/types'

const categories = new Set(['pdf', 'image', 'video', 'audio', 'dev', 'text', 'data', 'security', 'archive', 'design', 'utilities', 'ai'])
const engines = new Set(['media-worker', 'image-worker', 'pdf-worker', 'archive-worker', 'pure-ts', 'ai-worker', 'legacy-adapter'])

describe('registry invariants', () => {
  it('has the complete original catalog', () => {
    expect(toolsRegistry.length).toBeGreaterThanOrEqual(800)
  })

  it('has unique ids and slugs', () => {
    expect(new Set(toolsRegistry.map((tool) => tool.id)).size).toBe(toolsRegistry.length)
    expect(new Set(toolsRegistry.map((tool) => tool.slug)).size).toBe(toolsRegistry.length)
  })

  it('has complete metadata and valid references', () => {
    const slugs = new Set(toolsRegistry.map((tool) => tool.slug))
    for (const tool of toolsRegistry) {
      expect(categories.has(tool.category), tool.slug).toBe(true)
      expect(engines.has(tool.engine), tool.slug).toBe(true)
      expect(tool.seo.metaTitle.length, tool.slug).toBeGreaterThan(0)
      expect(tool.seo.metaDescription.length, tool.slug).toBeGreaterThan(0)
      expect(tool.seo.howToSteps.length, tool.slug).toBeGreaterThan(0)
      expect(tool.seo.faqs.length, tool.slug).toBeGreaterThan(0)
      expect(Object.keys(tool.seo.specs).length, tool.slug).toBeGreaterThan(0)
      for (const related of tool.relatedSlugs || []) expect(slugs.has(related), `${tool.slug} -> ${related}`).toBe(true)
      for (const control of tool.controlsSchema as ControlField[]) {
        expect(control.id.length, tool.slug).toBeGreaterThan(0)
        expect(['slider', 'range', 'number', 'select', 'toggle', 'text']).toContain(control.type)
      }
    }
  })
})
