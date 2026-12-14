import { describe, expect, it } from 'vitest'
import { getPersonalizedSeo } from '../src/registry/personalized-copy'

const base = { category: 'utilities', seo: { specs: {}, faqs: [] } }

describe('personalized tool copy', () => {
  it('matches merge tools', () => {
    const { steps } = getPersonalizedSeo({ ...base, title: 'Merge PDF', slug: 'merge-pdf' })
    expect(steps[0]).toContain('order you want')
  })

  it('sends audio-to-text to speech copy, not generic convert copy', () => {
    const { steps } = getPersonalizedSeo({ ...base, title: 'Audio to Text', slug: 'audio-to-text' })
    expect(steps.join(' ')).toContain('speech model')
  })

  it('distinguishes timestamped video subtitles from audio transcription', () => {
    const { steps, description } = getPersonalizedSeo({ ...base, category: 'ai', title: 'Video to Subtitles', slug: 'video-to-subtitles' })
    expect(steps.join(' ')).toMatch(/timestamped SRT or WebVTT/i)
    expect(description).toMatch(/timestamped subtitles/i)
  })

  it('sends unit converters to the live calculator copy', () => {
    const { steps } = getPersonalizedSeo({ ...base, title: 'Millimeter to Centimeter Converter', slug: 'unit-length-mm-to-cm' })
    expect(steps[0]).toBe('Type a value')
  })

  it('does not give every converter unit-calculator copy', () => {
    const video = getPersonalizedSeo({ ...base, category: 'video', title: 'Any Video Converter', slug: 'video-converter', operation: 'convert' })
    expect(video.steps[0]).not.toBe('Type a value')
    const csv = getPersonalizedSeo({ ...base, category: 'data', title: 'CSV to JSON Converter', slug: 'csv-to-json', operation: 'format-convert' })
    expect(csv.steps[0]).not.toBe('Type a value')
  })

  it('keeps hand-written howToSteps over derived copy', () => {
    const { steps } = getPersonalizedSeo({ ...base, title: 'CSV to JSON Converter', seo: { howToSteps: ['Paste input', 'Run', 'Copy output'], specs: {}, faqs: [] } })
    expect(steps).toEqual(['Paste input', 'Run', 'Copy output'])
  })

  it('falls back to category copy, never factory copy', () => {
    const { steps } = getPersonalizedSeo({ ...base, category: 'design', title: 'Palette Generator', slug: 'palette' })
    expect(steps.join(' ')).not.toContain('Adjust the settings')
    expect(steps.join(' ')).toContain('color/image')
  })

  it('adds privacy specs and avoids duplicate upload FAQs', () => {
    const withUploadFaq = getPersonalizedSeo({
      ...base,
      title: 'JSON Formatter',
      seo: { specs: {}, faqs: [{ q: 'Are my files uploaded?', a: 'No.' }] },
    })
    expect(withUploadFaq.specs.privacy).toBe('100% client-side')
    expect(withUploadFaq.faqs).toHaveLength(1)

    const without = getPersonalizedSeo({ ...base, title: 'JSON Formatter' })
    expect(without.faqs.some((f) => /upload/i.test(f.q))).toBe(true)
  })
})
