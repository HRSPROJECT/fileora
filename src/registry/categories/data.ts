import { defineTool } from '../helpers'
import type { ToolDefinition } from '../types'
const fmts = [['json','JSON'],['csv','CSV'],['tsv','TSV'],['env','ENV'],['yaml','YAML'],['xml','XML'],['markdown','Markdown'],['sql','SQL']] as const
const samples: Record<string,string> = { json:'{"name":"Fileora","type":"tools"}', csv:'name,type\nFileora,tools', tsv:'name\ttype\nFileora\ttools', env:'NAME=Fileora\nTYPE=tools', yaml:'name: Fileora\ntype: tools', xml:'<name>Fileora</name><type>tools</type>', markdown:'| name | type |\n| --- | --- |\n| Fileora | tools |', sql:"INSERT INTO data (name, type) VALUES ('Fileora', 'tools');" }
const converters: ToolDefinition[] = fmts.flatMap(([from,fromLabel]) => fmts.filter(([to]) => to !== from).map(([to,toLabel]) => {
  const slug = `${from}-to-${to}`
  return defineTool({ id: slug, slug, title: `${fromLabel} to ${toLabel} Converter`, shortDesc: `Convert ${fromLabel} to ${toLabel}.`, category: 'data', engine: 'pure-ts', operation: 'format-convert', inputMode: 'file-or-text', sampleInput: samples[from], presetParams: { from, to }, acceptedMimes: ['text/plain','application/json','text/csv','application/xml'], seo: { metaTitle: `${fromLabel} to ${toLabel} Converter — Fileora`, metaDescription: `Convert ${fromLabel} to ${toLabel} locally.`, howToSteps: ['Paste input','Run','Copy output'], faqs: [{ q: 'Is my data uploaded?', a: 'No, it stays in the browser.' }], specs: { from, to } } })
}))
export const dataTools: ToolDefinition[] = [
  ...converters,
  defineTool({ id: 'sql-formatter', slug: 'sql-formatter', title: 'SQL Formatter', shortDesc: 'Format SQL queries.', category: 'data', engine: 'pure-ts', operation: 'sql-format', inputMode: 'text', sampleInput: 'select * from users where id=1', acceptedMimes: ['text/plain'], seo: { metaTitle: 'SQL Formatter — Fileora', metaDescription: 'Format SQL locally.', howToSteps: ['Paste SQL','Run','Copy'], faqs: [{ q: 'Is SQL uploaded?', a: 'No.' }], specs: { private: 'true' } } }),
  defineTool({ id: 'sql-minifier', slug: 'sql-minifier', title: 'SQL Minifier', shortDesc: 'Minify SQL queries.', category: 'data', engine: 'pure-ts', operation: 'sql-minify', inputMode: 'text', sampleInput: 'select *\nfrom users', acceptedMimes: ['text/plain'], seo: { metaTitle: 'SQL Minifier — Fileora', metaDescription: 'Minify SQL locally.', howToSteps: ['Paste SQL','Run','Copy'], faqs: [{ q: 'Is SQL uploaded?', a: 'No.' }], specs: { private: 'true' } } }),
]
