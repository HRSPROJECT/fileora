const b64 = {
  encode: (s: string) => btoa(unescape(encodeURIComponent(s))),
  decode: (s: string) => decodeURIComponent(escape(atob(s.trim()))),
}
const hexToBytes = (s: string) => {
  const value = s.trim().replace(/\s+/g, '')
  if (value.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(value)) throw new Error('Enter an even number of valid hexadecimal characters.')
  return value.match(/.{2}/g)?.map((pair) => parseInt(pair, 16)) || []
}
const decodeBase64Url = (value: string) => {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  return b64.decode(normalized + '='.repeat((4 - normalized.length % 4) % 4))
}
const bytesToHex = (b: Uint8Array) => Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('')
const lines = (s: string) => s.split(/\r?\n/)
const parseDelimited = (source: string, delimiter: string) => {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const input = source.replace(/^\uFEFF/, '')
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i]
    if (char === '"') {
      if (quoted && input[i + 1] === '"') { cell += '"'; i += 1 }
      else quoted = !quoted
    } else if (char === delimiter && !quoted) {
      row.push(cell); cell = ''
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && input[i + 1] === '\n') i += 1
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += char
  }
  if (quoted) throw new Error('The input contains an unclosed quoted field.')
  if (cell || row.length || !rows.length) { row.push(cell); rows.push(row) }
  if (rows.at(-1)?.every((value) => value === '') && rows.length > 1) rows.pop()
  return rows
}
const escapeDelimitedCell = (value: unknown, delimiter: string) => {
  const text = String(value ?? '')
  return /["\r\n]/.test(text) || text.includes(delimiter) ? `"${text.replace(/"/g, '""')}"` : text
}
const encodeDelimitedRows = (rows: unknown[][], delimiter: string) => rows.map((row) => row.map((cell) => escapeDelimitedCell(cell, delimiter)).join(delimiter)).join('\n')
const parseData = (s: string, fmt: string): unknown => {
  if (fmt === 'json') return JSON.parse(s)
  if (fmt === 'csv' || fmt === 'tsv') {
    const rows = parseDelimited(s, fmt === 'csv' ? ',' : '\t')
    const [head, ...body] = rows
    const headers = head.map((key) => key.trim())
    if (new Set(headers).size !== headers.length) throw new Error('The input contains duplicate column names.')
    return body.filter((row) => row.some((cell) => cell !== '')).map((row) => Object.fromEntries(headers.map((key, i) => [key, row[i] ?? ''])))
  }
  if (fmt === 'env') return Object.fromEntries(s.split(/\r?\n/).filter((line) => line.trim() && !line.trim().startsWith('#')).map((line) => { const i = line.indexOf('='); if (i < 1) throw new Error(`Invalid ENV line: ${line}`); return [line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^(["'])(.*)\1$/, '$2')] }))
  if (fmt === 'yaml') {
    if (/^\s*[-?]|^\s{2,}\S/m.test(s)) throw new Error('This converter supports flat YAML key/value documents only.')
    const result: Record<string, string> = {}
    for (const line of s.split(/\r?\n/).filter((value) => value.trim() && !value.trim().startsWith('#'))) {
      const index = line.indexOf(':')
      if (index < 1) throw new Error(`Invalid YAML line: ${line}`)
      result[line.slice(0, index).trim()] = line.slice(index + 1).trim().replace(/^(["'])(.*)\1$/, '$2')
    }
    return result
  }
  if (fmt === 'xml') {
    if (typeof DOMParser === 'undefined') throw new Error('XML conversion requires a browser with DOMParser support.')
    const doc = new DOMParser().parseFromString(s, 'application/xml')
    if (doc.querySelector('parsererror')) throw new Error('Invalid XML input.')
    const read = (element: Element): unknown => {
      const children = [...element.children]
      if (!children.length) return element.textContent || ''
      const result: Record<string, unknown> = {}
      for (const child of children) {
        const value = read(child)
        const prior = result[child.tagName]
        result[child.tagName] = prior === undefined ? value : Array.isArray(prior) ? [...prior, value] : [prior, value]
      }
      return result
    }
    return read(doc.documentElement)
  }
  if (fmt === 'sql') {
    const match = s.match(/^\s*INSERT\s+INTO\s+([\w.]+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)\s*;?\s*$/i)
    if (!match) throw new Error('SQL conversion supports one INSERT INTO ... VALUES (...) statement.')
    const splitSqlValues = (value: string) => {
      const items: string[] = []; let current = ''; let quoted = false
      for (let index = 0; index < value.length; index += 1) { const char = value[index]; if (char === "'") { if (quoted && value[index + 1] === "'") { current += "''"; index += 1 } else quoted = !quoted; current += char } else if (char === ',' && !quoted) { items.push(current.trim()); current = '' } else current += char }
      if (quoted) throw new Error('Unclosed SQL string value.')
      items.push(current.trim())
      return items.map((item) => item.startsWith("'") && item.endsWith("'") ? item.slice(1, -1).replace(/''/g, "'") : item === 'NULL' ? '' : item)
    }
    const columns = match[2].split(',').map((column) => column.trim().replace(/^[`"']|[`"']$/g, ''))
    const values = splitSqlValues(match[3])
    if (columns.length !== values.length) throw new Error('SQL column and value counts do not match.')
    return Object.fromEntries(columns.map((column, index) => [column, values[index]]))
  }
  if (fmt === 'markdown') {
    const lines = s.trim().split(/\r?\n/).filter((line) => line.trim().startsWith('|'))
    const rows = lines.map((line) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim()))
    if (rows.length < 2) throw new Error('Markdown conversion supports pipe tables with a header row.')
    const headers = rows[0]
    const values = rows.filter((row, index) => index !== 1 || !row.every((cell) => /^:?-{3,}:?$/.test(cell))).slice(1)
    return values.map((row) => Object.fromEntries(headers.map((header, index) => [header, row[index] || ''])))
  }
  return s
}
const stringifyData = (value: unknown, fmt: string) => {
  if (fmt === 'json') return JSON.stringify(value, null, 2)
  if (fmt === 'csv' || fmt === 'tsv') {
    const rows: Record<string, unknown>[] = (Array.isArray(value) ? value : [value]).map((item) => item && typeof item === 'object' ? item as Record<string, unknown> : { value: item })
    const keys = Array.from(new Set(rows.flatMap((row) => Object.keys(row))))
    const split = fmt === 'tsv' ? '\t' : ','
    return encodeDelimitedRows([keys, ...rows.map((row) => keys.map((key) => row[key] ?? ''))], split)
  }
  const rows: Record<string, unknown>[] = (Array.isArray(value) ? value : [value]).map((item) => item && typeof item === 'object' ? item as Record<string, unknown> : { value: item })
  if (fmt === 'env') return rows.length === 1 ? Object.entries(rows[0]).map(([key, item]) => `${key}=${String(item ?? '')}`).join('\n') : rows.map((row) => Object.entries(row).map(([key, item]) => `${key}=${String(item ?? '')}`).join('\n')).join('\n\n')
  if (fmt === 'yaml') return rows.map((row) => Object.entries(row).map(([key, item]) => `${key}: ${JSON.stringify(item ?? '')}`).join('\n')).join('\n---\n')
  if (fmt === 'xml') {
    const tag = (name: string) => /^[A-Za-z_][\w.-]*$/.test(name) ? name : 'item'
    const escapeXml = (item: unknown) => String(item ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
    return `<rows>${rows.map((row) => `<row>${Object.entries(row).map(([key, item]) => `<${tag(key)}>${escapeXml(item)}</${tag(key)}>`).join('')}</row>`).join('')}</rows>`
  }
  if (fmt === 'sql') {
    if (!rows.length) return ''
    const keys = Object.keys(rows[0]); const quote = (item: unknown) => item === null || item === undefined ? 'NULL' : typeof item === 'number' && Number.isFinite(item) ? String(item) : `'${String(item).replace(/'/g, "''")}'`
    return rows.map((row) => `INSERT INTO data (${keys.join(', ')}) VALUES (${keys.map((key) => quote(row[key])).join(', ')});`).join('\n')
  }
  if (fmt === 'markdown') {
    const keys = Array.from(new Set(rows.flatMap((row) => Object.keys(row))))
    const escape = (item: unknown) => String(item ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>')
    return [`| ${keys.join(' | ')} |`, `| ${keys.map(() => '---').join(' | ')} |`, ...rows.map((row) => `| ${keys.map((key) => escape(row[key])).join(' | ')} |`)].join('\n')
  }
  return String(value)
}
const crc32 = (s: string) => { let c = -1; for (const ch of new TextEncoder().encode(s)) { c ^= ch; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)) } return ((c ^ -1) >>> 0).toString(16).padStart(8, '0') }
const caseConvert = (s: string, mode: string) => {
  const words = s.replace(/([a-z])([A-Z])/g, '$1 $2').split(/[\s_-]+/).filter(Boolean)
  const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
  if (mode === 'camel') return words.map((w, i) => i ? cap(w) : w.toLowerCase()).join('')
  if (mode === 'pascal') return words.map(cap).join('')
  if (mode === 'snake') return words.map((w) => w.toLowerCase()).join('_')
  if (mode === 'kebab') return words.map((w) => w.toLowerCase()).join('-')
  if (mode === 'constant') return words.map((w) => w.toUpperCase()).join('_')
  if (mode === 'title') return words.map(cap).join(' ')
  if (mode === 'sentence') return cap(words.join(' ').toLowerCase())
  if (mode === 'upper') return s.toUpperCase()
  if (mode === 'lower') return s.toLowerCase()
  return s.split('').map((ch, i) => i % 2 ? ch.toUpperCase() : ch.toLowerCase()).join('')
}
const color = (hex: string, to: string) => {
  const m = hex.replace('#', '').match(/^([0-9a-f]{6})$/i); if (!m) throw new Error('Use a 6-digit hex color.')
  const n = parseInt(m[1], 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  if (to === 'rgb') return `rgb(${r}, ${g}, ${b})`
  if (to === 'oklch') { const l=(0.4122214708*r+0.5363325363*g+0.0514459929*b)/255; return `oklch(${(l*100).toFixed(1)}% ${Math.min(0.37,((Math.max(r,g,b)-Math.min(r,g,b))/255)).toFixed(3)} ${Math.round((Math.atan2(b-g,r-g)*180/Math.PI+360)%360)}deg)` }
  if (to === 'hsl') { const rr=r/255,gg=g/255,bb=b/255,max=Math.max(rr,gg,bb),min=Math.min(rr,gg,bb); let h=0,s=0; const l=(max+min)/2; if(max!==min){const d=max-min;s=l>0.5?d/(2-max-min):d/(max+min);h=max===rr?(gg-bb)/d+(gg<bb?6:0):max===gg?(bb-rr)/d+2:(rr-gg)/d+4;h/=6} return `hsl(${Math.round(h*360)}, ${Math.round(s*100)}%, ${Math.round(l*100)}%)` }
  return `#${n.toString(16).padStart(6,'0')}`
}
export const runOperation = async (operation: string, params: Record<string, unknown>, input: string): Promise<string> => {
  if (operation === 'unit') { const value=Number(input.trim()); if(!Number.isFinite(value)) throw new Error('Enter a numeric value.'); const group=String(params.group),from=String(params.from),to=String(params.to); if(group==='temperature'){const c=from==='c'?value:from==='f'?(value-32)*5/9:from==='k'?value-273.15:from==='r'?(value-491.67)*5/9:(value*5/4); const out=to==='c'?c:to==='f'?c*9/5+32:to==='k'?c+273.15:to==='r'?(c+273.15)*9/5:(c*4/5); return `${Number(out.toPrecision(12))} ${to.toUpperCase()}`} return `${Number((value*Number(params.factor||1)).toPrecision(12))} ${to.toUpperCase()}` }
  if (operation === 'format-convert') return stringifyData(parseData(input, String(params.from)), String(params.to))
  if (operation.startsWith('json-')) {
    const value = JSON.parse(input)
    if (operation === 'json-format') return JSON.stringify(value, null, 2)
    if (operation === 'json-minify') return JSON.stringify(value)
    if (operation === 'json-validate') return 'Valid JSON'
    if (operation === 'json-sort') {
      const sort = (item: unknown): unknown => Array.isArray(item) ? item.map(sort) : item && typeof item === 'object' ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)).map(([key, child]) => [key, sort(child)])) : item
      return JSON.stringify(sort(value), null, 2)
    }
    if (operation === 'json-escape') return JSON.stringify(input)
    throw new Error(`Unknown JSON operation: ${operation}`)
  }
  if (operation === 'b64-encode') return b64.encode(input)
  if (operation === 'b64-decode') return b64.decode(input)
  if (operation === 'b64url-encode') return b64.encode(input).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
  if (operation === 'b64url-decode') return decodeBase64Url(input.trim())
  if (operation === 'url-encode') return encodeURIComponent(input)
  if (operation === 'url-decode') return decodeURIComponent(input)
  if (operation === 'html-encode') return input.replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c] || c))
  if (operation === 'html-decode') return input.replace(/&(amp|lt|gt|quot);/g, (_,e) => (({amp:'&',lt:'<',gt:'>',quot:'"'} as Record<string,string>)[e] || e))
  if (operation === 'hex-encode') return bytesToHex(new TextEncoder().encode(input))
  if (operation === 'hex-decode') return new TextDecoder().decode(new Uint8Array(hexToBytes(input)))
  if (operation === 'binary-encode') return Array.from(new TextEncoder().encode(input)).map((b)=>b.toString(2).padStart(8,'0')).join(' ')
  if (operation === 'unicode-escape') return Array.from(input).map((c)=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')).join('')
  if (operation === 'unicode-unescape') return input.replace(/\\u([0-9a-f]{4})/gi,(_,h)=>String.fromCharCode(parseInt(h,16)))
  if (operation === 'jwt-decode') { const parts=input.trim().split('.'); if (parts.length !== 3 || !parts[0] || !parts[1]) throw new Error('Enter a three-part JWT token.'); return JSON.stringify({header:JSON.parse(decodeBase64Url(parts[0])),payload:JSON.parse(decodeBase64Url(parts[1]))},null,2) }
  if (operation === 'case') return caseConvert(input, String(params.mode))
  if (operation === 'sort-lines') { const ls=lines(input); if(params.mode==='az')ls.sort(); if(params.mode==='za')ls.sort().reverse(); if(params.mode==='length')ls.sort((a,b)=>a.length-b.length); if(params.mode==='numeric')ls.sort((a,b)=>Number(a)-Number(b)); if(params.mode==='shuffle')ls.sort(()=>Math.random()-.5); return ls.join('\n') }
  if (operation === 'dedupe-lines') return [...new Set(lines(input))].join('\n')
  if (operation === 'reverse-text') return Array.from(input).reverse().join('')
  if (operation === 'reverse-lines') return lines(input).reverse().join('\n')
  if (operation === 'empty-lines') return lines(input).filter((l)=>l.trim()).join('\n')
  if (operation === 'normalize-whitespace') return input.replace(/\s+/g,' ').trim()
  if (operation === 'line-numbers') return lines(input).map((l,i)=>`${i+1}. ${l}`).join('\n')
  if (operation === 'prefix-lines') return lines(input).map((l)=>`${params.prefix || '> '}${l}`).join('\n')
  if (operation === 'suffix-lines') return lines(input).map((l)=>`${l}${params.suffix || ''}`).join('\n')
  if (operation === 'count') { const words=input.trim()?input.trim().split(/\s+/).length:0; if(params.mode==='words')return String(words); if(params.mode==='chars')return String(Array.from(input).length); if(params.mode==='sentences')return String((input.match(/[.!?]+(?=\s|$)/g)||[]).length); if(params.mode==='paragraphs')return String(input.split(/\n\s*\n/).filter((paragraph)=>paragraph.trim()).length); return String(words) }
  if (operation === 'slug') return input.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
  if (operation === 'lorem') {
    const paragraphs = Math.max(1, Math.min(100, Number(params.paragraphs || 1)))
    const words = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat'.split(' ')
    return Array.from({ length: paragraphs }, (_, paragraph) => {
      const length = Math.max(8, Math.min(250, Number(params.words || 24)))
      return Array.from({ length }, (_, i) => words[(i + paragraph * 7) % words.length]).join(' ').replace(/^\w/, (letter) => letter.toUpperCase()) + '.'
    }).join('\n\n')
  }
  if (operation === 'markdown-html') return input.replace(/^# (.+)$/gm,'<h1>$1</h1>').replace(/^## (.+)$/gm,'<h2>$1</h2>').replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\n/g,'<br>')
  if (operation === 'html-text') return input.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim()

  if (operation === 'hmac') {
    const algo = String(params.algo || 'SHA-256')
    const secretKey = String(params.secretKey || '')
    if (!secretKey) throw new Error('Enter a secret key before generating an HMAC.')
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secretKey), { name: 'HMAC', hash: algo }, false, ['sign'])
    const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(input))
    return bytesToHex(new Uint8Array(sig))
  }
  if (operation === 'ulid') {
    const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
    let time = Date.now(); let out = ''
    for (let i = 0; i < 10; i++) { out = alphabet[time % 32] + out; time = Math.floor(time / 32) }
    const rand = crypto.getRandomValues(new Uint8Array(16))
    for (let i = 0; i < 16; i++) out += alphabet[rand[i] % 32]
    return out
  }
  if (operation === 'nanoid') {
    const alphabet = String(params.alphabet || '_-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ')
    const length = Math.max(1, Math.min(256, Math.floor(Number(params.length || 21))))
    if (!alphabet.length || alphabet.length > 256) throw new Error('Alphabet must contain between 1 and 256 characters.')
    const limit = 256 - (256 % alphabet.length)
    const output: string[] = []
    while (output.length < length) {
      const bytes = crypto.getRandomValues(new Uint8Array(Math.max(16, length - output.length)))
      for (const byte of bytes) { if (byte < limit) output.push(alphabet[byte % alphabet.length]); if (output.length === length) break }
    }
    return output.join('')
  }
  if (operation === 'qr-svg') {
    const mod = await import('qrcode-generator')
    const qr = (mod.default || mod)(0, 'M'); qr.addData(input || 'Fileora'); qr.make(); return qr.createSvgTag({ cellSize: 4, margin: 4 })
  }
  if (operation === 'sql-format') {
    return input.replace(/\s+/g, ' ').replace(/\b(select|from|where|insert|into|values|update|set|delete|join|left|right|inner|outer|on|group by|order by|limit|and|or)\b/gi, (m) => m.toUpperCase()).replace(/\b(FROM|WHERE|GROUP BY|ORDER BY|LIMIT|JOIN|LEFT|RIGHT|INNER|OUTER|ON)\b/g, '\n$1').trim()
  }
  if (operation === 'sql-minify') {
    return input.replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim()
  }

  if (operation === 'hash') { const algo=String(params.algo||'SHA-256'); const digest=await crypto.subtle.digest(algo,new TextEncoder().encode(input)); return bytesToHex(new Uint8Array(digest)) }
  if (operation === 'crc32') return crc32(input)
  if (operation === 'rot13') return input.replace(/[a-z]/gi,(c)=>{const b=c<='Z'?65:97;return String.fromCharCode((c.charCodeAt(0)-b+13)%26+b)})
  if (operation === 'caesar') { const shift=Number(params.shift||3); return input.replace(/[a-z]/gi,(c)=>{const b=c<='Z'?65:97;return String.fromCharCode((c.charCodeAt(0)-b+shift+26)%26+b)}) }
  if (operation === 'xor') return bytesToHex(new TextEncoder().encode(input).map((b,i)=>b^String(params.key||'k').charCodeAt(i%String(params.key||'k').length)))
  if (operation === 'password' || operation === 'pin') {
    const isPin = operation === 'pin'
    const length = Math.max(1, Math.min(256, Math.floor(Number(params.length || (isPin ? 6 : 16)))))
    const alphabet = isPin ? '0123456789' : 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*'
    const limit = 256 - (256 % alphabet.length)
    const output: string[] = []
    while (output.length < length) {
      const bytes = crypto.getRandomValues(new Uint8Array(Math.max(16, length - output.length)))
      for (const byte of bytes) { if (byte < limit) output.push(alphabet[byte % alphabet.length]); if (output.length === length) break }
    }
    return output.join('')
  }
  if (operation === 'uuid') return crypto.randomUUID()
  if (operation === 'color') return color(input.trim(), String(params.to||'rgb'))
  if (operation === 'css-gradient') {
    const start = input.trim() || '#000000'
    const end = String(params.endColor || '#ffffff')
    const angle = Number(params.angle ?? 135)
    return `linear-gradient(${Number.isFinite(angle) ? angle : 135}deg, ${start} 0%, ${end} 100%)`
  }
  if (operation === 'box-shadow') {
    const x = Number(params.x ?? 0); const y = Number(params.y ?? 10); const blur = Math.max(0, Number(params.blur ?? 30)); const spread = Number(params.spread ?? 0)
    const opacity = Math.max(0, Math.min(1, Number(params.opacity ?? 0.15)))
    const color = String(params.color || '#000000').replace(/[^#a-fA-F0-9]/g, '')
    return `${x}px ${y}px ${blur}px ${spread}px rgba(${parseInt(color.slice(1, 3) || '00', 16)}, ${parseInt(color.slice(3, 5) || '00', 16)}, ${parseInt(color.slice(5, 7) || '00', 16)}, ${opacity})`
  }
  if (operation === 'radius') return `border-radius: ${Number(input)||12}px;`
  if (operation === 'css-minify') return input.replace(/\s+/g,' ').replace(/\s*([{}:;,])\s*/g,'$1').trim()
  if (operation === 'contrast') {
    const [a = '#000000', b = '#ffffff'] = input.trim().split(/[\s,]+/)
    const lum=(hex:string)=>{const normalized=hex.replace('#',''); if(!/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(normalized)) throw new Error('Enter two 3-digit or 6-digit hex colors.'); const expanded=normalized.length===3?normalized.split('').map((c)=>c+c).join(''):normalized; const n=parseInt(expanded,16);const c=[(n>>16)&255,(n>>8)&255,n&255].map(v=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]}
    const l1=lum(a),l2=lum(b); const ratio=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)
    return `Contrast ratio: ${ratio.toFixed(2)}:1 · AA ${ratio>=4.5?'PASS':'FAIL'} · AAA ${ratio>=7?'PASS':'FAIL'}`
  }
  if (operation === 'aspect') { const [a,b]=input.split(':').map(Number); if(!Number.isFinite(a)||!Number.isFinite(b)||a<=0||b<=0) throw new Error('Enter a width:height ratio with positive numbers, such as 16:9.'); return `${a}:${b} → ${(a/b).toFixed(4)}` }
  if (operation === 'percent') {
    const [pct, whole] = input.trim().split(/[\s,]+/).map(Number)
    if (!Number.isFinite(pct)) throw new Error('Enter a percentage.')
    const base = Number.isFinite(whole) ? whole : 100
    return `${pct}% of ${base} = ${Number(((pct / 100) * base).toFixed(6))}`
  }
  if (operation === 'age') {
    const dob = new Date(input); const now = new Date()
    if (!Number.isFinite(dob.getTime())) throw new Error('Enter a valid date.')
    if (dob > now) throw new Error('Date of birth must be in the past.')
    let years = now.getFullYear() - dob.getFullYear()
    let months = now.getMonth() - dob.getMonth()
    let days = now.getDate() - dob.getDate()
    if (days < 0) { months -= 1; const daysInPreviousMonth = new Date(now.getFullYear(), now.getMonth(), 0).getDate(); days += daysInPreviousMonth }
    if (months < 0) { years -= 1; months += 12 }
    const anniversary = new Date(now.getFullYear(), dob.getMonth(), dob.getDate())
    const hadBirthday = anniversary <= now
    const nextBirthday = new Date(now.getFullYear() + (hadBirthday ? 1 : 0), dob.getMonth(), dob.getDate())
    const daysUntilBirthday = Math.ceil((Date.UTC(nextBirthday.getFullYear(), nextBirthday.getMonth(), nextBirthday.getDate()) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000)
    return `${years} years, ${months} months, ${days} days (next birthday in ${daysUntilBirthday} days)`
  }
  if (operation === 'bitrate') { const mbps = Number(input); if(!Number.isFinite(mbps)||mbps<0) throw new Error('Enter a non-negative bitrate in Mbps.'); return `${mbps} Mbps = ${(mbps / 8).toFixed(3)} MB/s` }
  if (operation === 'ppi') {
    const width = Number(params.width); const height = Number(params.height); const diagonal = Number(params.diagonalInches)
    if (width > 0 && height > 0 && diagonal > 0) return `${(Math.hypot(width, height) / diagonal).toFixed(1)} PPI`
    const ppi=Number(input); if(!Number.isFinite(ppi)||ppi<=0) throw new Error('Enter positive pixel width and height plus the diagonal screen size in inches.'); return `${Math.round(ppi)} PPI`
  }
  if (operation === 'http-status') return `${params.code}: ${params.label}`
  if (operation === 'timestamp') { const value=Number(input); const date=new Date(value*1000); if(!Number.isFinite(value)||!Number.isFinite(date.getTime())) throw new Error('Enter a valid Unix timestamp in seconds.'); return date.toISOString() }
  throw new Error(`Unknown pure-TS operation: ${operation}`)
}
