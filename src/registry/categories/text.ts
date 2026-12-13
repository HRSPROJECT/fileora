import { defineTool } from '../helpers'
import type { ToolDefinition } from '../types'
const t = (slug: string, title: string, op: string, sample: string, params: Record<string, unknown> = {}): ToolDefinition => defineTool({ id: slug, slug, title, shortDesc: `${title} instantly.`, category: 'text', engine: 'pure-ts', operation: op, inputMode: 'text', sampleInput: sample, presetParams: params, acceptedMimes: ['text/plain'], seo: { metaTitle: `${title} — Fileora`, metaDescription: `${title} in your browser.`, howToSteps: ['Paste text','Run','Copy'], faqs: [{ q: `Is ${title} free?`, a: 'Yes.' }], specs: { private: 'true' } } })
const cases = [['camel','camelCase'],['snake','snake_case'],['kebab','kebab-case'],['pascal','PascalCase'],['constant','CONSTANT_CASE'],['title','Title Case'],['sentence','Sentence case'],['upper','UPPERCASE'],['lower','lowercase'],['alternating','Alternating Case']]
const sorts = [['az','Sort A-Z'],['za','Sort Z-A'],['length','Sort by Length'],['numeric','Sort Numeric'],['shuffle','Shuffle Lines']]
const counts = [['words','Word Counter'],['chars','Character Counter'],['sentences','Sentence Counter'],['paragraphs','Paragraph Counter']]
export const textTools: ToolDefinition[] = [
  ...cases.map(([mode,label]) => t(`case-${mode}`,label,'case','hello world',{mode})),
  ...sorts.map(([mode,label]) => t(`sort-${mode}`,label,'sort-lines','banana\napple',{mode})),
  ...counts.map(([mode,label]) => t(`count-${mode}`,label,'count','Hello world. This is Fileora.',{mode})),
  t('dedupe-lines','Remove Duplicate Lines','dedupe-lines','a\na\nb'), t('reverse-text','Reverse Text','reverse-text','hello'),
  t('reverse-lines','Reverse Lines','reverse-lines','a\nb'), t('remove-empty-lines','Remove Empty Lines','empty-lines','a\n\nb'),
  t('normalize-whitespace','Normalize Whitespace','normalize-whitespace','a   b'), t('add-line-numbers','Add Line Numbers','line-numbers','a\nb'),
  t('prefix-lines','Prefix Lines','prefix-lines','a\nb',{prefix:'> '}), t('suffix-lines','Suffix Lines','suffix-lines','a\nb',{suffix:'!'}),
  t('slug-generator','URL Slug Generator','slug','Hello World'), t('lorem-ipsum','Lorem Ipsum Generator','lorem',''),
  t('markdown-to-html','Markdown to HTML','markdown-html','# Hello'), t('html-to-text','HTML to Text','html-text','<b>Hello</b>'),
  t('word-counter','Word Counter','count','hello world',{mode:'words'}), t('char-counter','Character Counter','count','hello',{mode:'chars'}),
  t('sentence-counter','Sentence Counter','count','Hi. Bye.',{mode:'sentences'}), t('paragraph-counter','Paragraph Counter','count','a\n\nb',{mode:'paragraphs'}),
  ...cases.map(([mode,label]) => t(`text-${mode}`,label,'case','hello world',{mode})),
  ...sorts.map(([mode,label]) => t(`lines-${mode}`,label,'sort-lines','b\na',{mode})),
  ...counts.map(([mode,label]) => t(`text-count-${mode}`,label,'count','Hello world',{mode})),
  t('dedupe-text','Deduplicate Text','dedupe-lines','a\na'), t('reverse-string','Reverse String','reverse-text','abc'),
  t('reverse-text-lines','Reverse Text Lines','reverse-lines','a\nb'), t('clean-empty-lines','Clean Empty Lines','empty-lines','a\n\nb'),
  t('collapse-whitespace','Collapse Whitespace','normalize-whitespace','a   b'), t('numbered-lines','Numbered Lines','line-numbers','a\nb'),
  t('prefix-text-lines','Prefix Text Lines','prefix-lines','a\nb',{prefix:'# '}), t('suffix-text-lines','Suffix Text Lines','suffix-lines','a\nb',{suffix:';'}),
  t('slugify','Slugify Text','slug','Hello World 2026'), t('generate-lorem','Generate Lorem Ipsum','lorem',''),
  t('md-to-html','Markdown to HTML Pro','markdown-html','## Hello'), t('strip-html','Strip HTML','html-text','<p>Hello</p>'),
]
