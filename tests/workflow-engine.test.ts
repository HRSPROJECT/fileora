import { describe, expect, it } from 'vitest'
import { getContinueOptions, toolAcceptsFile } from '../src/utils/workflowEngine'
import { getRegistryContinueTools, getToolBySlug } from '../src/registry/tools-registry'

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

  it('offers a compatible next step for timestamped transcript output', () => {
    const source = getToolBySlug('video-to-subtitles')!
    const next = getRegistryContinueTools(source, [new File(['caption'], 'transcript.txt', { type: 'text/plain' })])
    expect(next.map((tool) => tool.slug)).toContain('word-counter')
  })

  it('keeps P2P Share visible but disabled while offline', () => {
    const options = getContinueOptions('compress', new File(['image'], 'photo.png', { type: 'image/png' }), false)
    expect(options.find((option) => option.id === 'share')).toMatchObject({ disabled: true, hint: 'Wi‑Fi required' })
  })

  it('has a continuation path for the video converter landing page', () => {
    const options = getContinueOptions('video-converter', new File(['video'], 'clip.mp4', { type: 'video/mp4' }))
    expect(options.map((option) => option.id)).toContain('share')
  })
})
