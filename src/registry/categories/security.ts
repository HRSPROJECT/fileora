import { defineTool } from '../helpers'
import type { ControlField, ToolDefinition } from '../types'
const t = (slug: string, title: string, op: string, sample: string, params: Record<string, unknown> = {}): ToolDefinition => defineTool({ id: slug, slug, title, shortDesc: `${title} instantly.`, category: 'security', engine: 'pure-ts', operation: op, inputMode: 'text', sampleInput: sample, presetParams: params, acceptedMimes: ['text/plain'], seo: { metaTitle: `${title} — Fileora`, metaDescription: `${title} locally.`, howToSteps: ['Paste input','Run','Copy'], faqs: [{ q: 'Is this secure?', a: 'Processing stays in your browser.' }], specs: { private: 'true' } } })
const hashes = [['sha256','SHA-256','SHA-256'],['sha384','SHA-384','SHA-384'],['sha512','SHA-512','SHA-512'],['sha1','SHA-1','SHA-1']]
const hmacControls: ControlField[] = [{ type: 'text', id: 'secretKey', label: 'Secret key', placeholder: 'Enter your secret key' }]
export const securityTools: ToolDefinition[] = [
  ...hashes.map(([slug,label,algo]) => t(`${slug}-hash`, `${label} Hash`, 'hash', 'hello', { algo })),
  ...hashes.map(([slug,label,algo]) => t(`${slug}-checksum`, `${label} Checksum`, 'hash', 'fileora', { algo })),
  t('crc32-checksum','CRC32 Checksum','crc32','hello'), t('rot13','ROT13 Cipher','rot13','hello'),
  t('caesar-3','Caesar Cipher +3','caesar','hello',{shift:3}), t('caesar-5','Caesar Cipher +5','caesar','hello',{shift:5}),
  t('caesar-13','Caesar Cipher +13','caesar','hello',{shift:13}), t('caesar-1','Caesar Cipher +1','caesar','hello',{shift:1}),
  t('xor-cipher','XOR Cipher','xor','hello',{key:'key'}),
  ...[8,12,16,20,24,32].map((n) => t(`password-${n}`,`${n}-Character Password Generator`,'password','',{length:n})),
  ...[4,6,8].map((n) => t(`pin-${n}`,`${n}-Digit PIN Generator`,'pin','',{length:n})),
  t('uuid-key','Random API Key UUID','uuid',''), t('random-password','Strong Password Generator','password','',{length:24}),
  t('random-pin','Random PIN','pin','',{length:6}), t('hash-text','Hash Text','hash','hello',{algo:'SHA-256'}),
  t('sha256-pro','SHA-256 Pro','hash','hello',{algo:'SHA-256'}), t('sha512-pro','SHA-512 Pro','hash','hello',{algo:'SHA-512'}),
  t('crc32-pro','CRC32 Pro','crc32','hello'), t('rot13-pro','ROT13 Decoder','rot13','uryyb'),
  t('password-strong','Strong Password','password','',{length:20}), t('password-ultra','Ultra Password','password','',{length:32}),
  t('pin-code','PIN Code Generator','pin','',{length:4}), t('xor-tool','XOR Encrypt','xor','secret',{key:'k'}),
  t('caesar-7','Caesar +7','caesar','abc',{shift:7}), t('caesar-10','Caesar +10','caesar','abc',{shift:10}),
  t('caesar-15','Caesar +15','caesar','abc',{shift:15}), t('caesar-20','Caesar +20','caesar','abc',{shift:20}),
  t('sha1-hash-pro','SHA-1 Hash Pro','hash','abc',{algo:'SHA-1'}), t('sha384-hash-pro','SHA-384 Hash Pro','hash','abc',{algo:'SHA-384'}),
  { ...t('hmac-sha256','HMAC SHA-256','hmac','hello',{algo:'SHA-256'}), controlsSchema: hmacControls },
  { ...t('hmac-sha512','HMAC SHA-512','hmac','hello',{algo:'SHA-512'}), controlsSchema: hmacControls },
  t('ulid-generator','ULID Generator','ulid',''),
  t('nanoid-generator','NanoID Generator','nanoid','',{length:21}),
]
