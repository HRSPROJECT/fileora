import { describe, expect, it } from 'vitest'
import { getContinueOptions, toolAcceptsFile } from '../src/utils/workflowEngine'

describe('workflow file compatibility', () => {
  it('keeps P2P Share available for files without a browser MIME type', () => {
    const file = new File(['unknown format'], 'payload.unknown', { type: '' })

    expect(toolAcceptsFile('share', file)).toBe(true)
    expect(getContinueOptions('compress', file).map((option) => option.id)).toContain('share')
  })

  it('continues to filter typed files from tools that do not accept their MIME type', () => {
    const file = new File(['plain text'], 'notes.txt', { type: 'text/plain' })

    expect(toolAcceptsFile('share', file)).toBe(true)
    expect(toolAcceptsFile('compress', file)).toBe(false)
  })
})
