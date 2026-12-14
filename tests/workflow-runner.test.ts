import { describe, expect, it } from 'vitest'
import { compatibleNextTools, runWorkflow } from '../src/engines/workflowRunner'

describe('workflow runner', () => {
  it('chains pure-ts steps end to end', async () => {
    const file = new File(['{"b":2,"a":1}'], 'data.json', { type: 'application/json' })
    const result = await runWorkflow([file], [{ slug: 'json-formatter' }, { slug: 'base64-encode' }])
    expect(result.files).toHaveLength(1)
    const text = await result.files[0].text()
    expect(Buffer.from(text, 'base64').toString('utf8')).toContain('"a": 1')
  })

  it('filters compatible next steps', () => {
    const next = compatibleNextTools('merge-pdf')
    expect(next.some((tool) => tool.slug === 'compress-pdf')).toBe(true)
    expect(next.some((tool) => tool.slug === 'audio-trimmer')).toBe(false)
  })

})
