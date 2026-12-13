import { defineTool } from '../helpers'
import type { ToolDefinition } from '../types'
const t = (slug: string, title: string, op: string, sample: string, params: Record<string, unknown> = {}): ToolDefinition => defineTool({ id: slug, slug, title, shortDesc: `${title} instantly.`, category: 'dev', engine: 'pure-ts', operation: op, inputMode: 'text', sampleInput: sample, presetParams: params, acceptedMimes: ['text/plain'], seo: { metaTitle: `${title} — Fileora`, metaDescription: `${title} instantly in your browser.`, howToSteps: ['Paste input', 'Run', 'Copy output'], faqs: [{ q: `Is ${title} free?`, a: 'Yes, it runs locally.' }], specs: { private: 'true' } } })
const base = [
  t('json-formatter','JSON Formatter','json-format','{"a":1}'), t('json-beautifier','JSON Beautifier','json-format','{"a":1}'),
  t('json-minifier','JSON Minifier','json-minify','{"a": 1}'), t('json-validator','JSON Validator','json-validate','{"a":1}'),
  t('json-sort-keys','JSON Sort Keys','json-sort','{"b":2,"a":1}'), t('json-escape','JSON Escape','json-escape','{"a":1}'),
  t('base64-encode','Base64 Encode','b64-encode','hello'), t('base64-decode','Base64 Decode','b64-decode','aGVsbG8='),
  t('base64url-encode','Base64URL Encode','b64url-encode','hello'), t('base64url-decode','Base64URL Decode','b64url-decode','aGVsbG8'),
  t('url-encoder','URL Encode','url-encode','hello world'), t('url-decoder','URL Decode','url-decode','hello%20world'),
  t('html-encode','HTML Entity Encode','html-encode','<b>hi</b>'), t('html-decode','HTML Entity Decode','html-decode','&lt;b&gt;'),
  t('hex-encode','Text to Hex','hex-encode','hello'), t('hex-decode','Hex to Text','hex-decode','68656c6c6f'),
  t('binary-encode','Text to Binary','binary-encode','hi'), t('unicode-escape','Unicode Escape','unicode-escape','hi'),
  t('unicode-unescape','Unicode Unescape','unicode-unescape','\\u0068\\u0069'), t('jwt-decoder','JWT Decoder','jwt-decode','eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.'),
  t('uuid-generator','UUID v4 Generator','uuid',''), t('unix-to-iso','Unix to ISO','timestamp','1700000000'),
  t('timestamp-converter','Timestamp Converter','timestamp','1700000000'),
]
const statusRows = [[200,'OK'],[201,'Created'],[204,'No Content'],[301,'Moved Permanently'],[302,'Found'],[304,'Not Modified'],[400,'Bad Request'],[401,'Unauthorized'],[403,'Forbidden'],[404,'Not Found'],[405,'Method Not Allowed'],[408,'Request Timeout'],[409,'Conflict'],[410,'Gone'],[413,'Payload Too Large'],[415,'Unsupported Media Type'],[418,'I am a teapot'],[422,'Unprocessable Entity'],[429,'Too Many Requests'],[500,'Internal Server Error'],[501,'Not Implemented'],[502,'Bad Gateway'],[503,'Service Unavailable'],[504,'Gateway Timeout'],[511,'Network Authentication Required']]
const statusTools = statusRows.map(([code,label]) => t(`http-${code}`,`HTTP ${code} ${label}`,`http-status`,'',{code,label}))
const aliases = [
  t('json-pretty','JSON Pretty Print','json-format','{"a":1}'), t('json-compact','JSON Compact','json-minify','{"a": 1}'),
  t('base64-text-encoder','Base64 Text Encoder','b64-encode','text'), t('base64-text-decoder','Base64 Text Decoder','b64-decode','dGV4dA=='),
  t('url-encode-text','URL Encode Text','url-encode','a b'), t('url-decode-text','URL Decode Text','url-decode','a%20b'),
  t('html-entities-encode','HTML Entities Encode','html-encode','&'), t('html-entities-decode','HTML Entities Decode','html-decode','&amp;'),
  t('text-hex-encoder','Text Hex Encoder','hex-encode','abc'), t('hex-text-decoder','Hex Text Decoder','hex-decode','616263'),
  t('binary-converter','Binary Converter','binary-encode','abc'), t('unicode-encoder','Unicode Encoder','unicode-escape','abc'),
  t('json-format-2','JSON Formatter Pro','json-format','{"x":1}'), t('json-minify-2','JSON Minify Pro','json-minify','{"x": 1}'),
  t('uuid-v4','UUID Generator','uuid',''), t('uuid-tool','Generate UUID','uuid',''), t('timestamp-iso','ISO Timestamp','timestamp','1700000000'),
  t('epoch-converter','Epoch Converter','timestamp','1700000000'), t('base64-encoder-pro','Base64 Encoder Pro','b64-encode','hello'),
  t('url-encoder-pro','URL Encoder Pro','url-encode','hello world'), t('hex-encoder-pro','Hex Encoder Pro','hex-encode','hello'),
  t('json-validator-pro','JSON Validate Pro','json-validate','{"a":1}'), t('json-sorter','JSON Key Sorter','json-sort','{"b":1,"a":2}'),
]
export const devTools = [...base, ...statusTools, ...aliases]
