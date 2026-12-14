const b64 = {
  encode: (s: string) => btoa(unescape(encodeURIComponent(s))),
  decode: (s: string) => decodeURIComponent(escape(atob(s.trim()))),
}
const hexToBytes = (s: string) => s.trim().match(/.{1,2}/g)?.map((p) => parseInt(p, 16)) || []
const bytesToHex = (b: Uint8Array) => Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('')
const lines = (s: string) => s.split(/\r?\n/)
const csvParse = (s: string) => s.trim().split(/\r?\n/).map((row) => row.split(','))
const csvStringify = (rows: unknown[][]) => rows.map((row) => row.map((cell) => String(cell ?? '')).join(',')).join('\n')
const parseData = (s: string, fmt: string) => {
  if (fmt === 'json') return JSON.parse(s)
  if (fmt === 'csv' || fmt === 'tsv') {
    const rows = fmt === 'csv' ? csvParse(s) : s.trim().split(/\r?\n/).map((row) => row.split('\t'))
    const [head, ...body] = rows
    return body.map((row) => Object.fromEntries(head.map((key, i) => [key, row[i] ?? ''])))
  }
  if (fmt === 'env') return Object.fromEntries(s.split(/\r?\n/).filter(Boolean).map((line) => { const i = line.indexOf('='); return [line.slice(0, i), line.slice(i + 1)] }))
  if (fmt === 'yaml') return Object.fromEntries(s.split(/\r?\n/).filter(Boolean).map((line) => { const i = line.indexOf(':'); return [line.slice(0, i).trim(), line.slice(i + 1).trim()] }))
  if (fmt === 'xml') { const out: Record<string,string> = {}; for (const m of s.matchAll(/<([^/>]+)>([^<]*)<\/\1>/g)) out[m[1]] = m[2]; return out }
  if (fmt === 'sql') return { sql: s }
  if (fmt === 'markdown') return { markdown: s }
  return s
}
const stringifyData = (value: unknown, fmt: string) => {
  if (fmt === 'json') return JSON.stringify(value, null, 2)
  if (fmt === 'csv' || fmt === 'tsv') {
    const rows = Array.isArray(value) ? value : [value]
    const keys = Array.from(new Set(rows.flatMap((row) => Object.keys(row as object))))
    const split = fmt === 'tsv' ? '\t' : ','
    return [keys.join(split), ...rows.map((row) => keys.map((key) => String((row as Record<string,unknown>)[key] ?? '')).join(split))].join('\n')
  }
  if (fmt === 'env') return Object.entries(value as object).map(([k, v]) => `${k}=${v}`).join('\n')
  if (fmt === 'yaml') return Object.entries(value as object).map(([k, v]) => `${k}: ${v}`).join('\n')
  if (fmt === 'xml') return Object.entries(value as object).map(([k, v]) => `<${k}>${v}</${k}>`).join('\n')
  if (fmt === 'sql') return `INSERT INTO data (${Object.keys(value as object).join(', ')}) VALUES (${Object.values(value as object).map((v) => `'${v}'`).join(', ')});`
  if (fmt === 'markdown') return `| Key | Value |\n| --- | --- |\n${Object.entries(value as object).map(([k, v]) => `| ${k} | ${v} |`).join('\n')}`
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
  if (operation === 'unit') { const value=Number(input.trim()); if(!Number.isFinite(value)) throw new Error('Enter a numeric value.'); const group=String(params.group),from=String(params.from),to=String(params.to); if(group==='temperature'){const c=from==='c'?value:from==='f'?(value-32)*5/9:from==='k'?value-273.15:from==='r'?(value-491.67)*5/9:value*1.25;const out=to==='c'?c:to==='f'?c*9/5+32:to==='k'?c+273.15:to==='r'?(c+273.15)*9/5:c*0.8;return `${Number(out.toFixed(6))} ${to.toUpperCase()}`} return `${Number((value*Number(params.factor||1)).toPrecision(12))} ${to.toUpperCase()}` }
  if (operation === 'format-convert') return stringifyData(parseData(input, String(params.from)), String(params.to))
  if (operation.startsWith('json-')) { const v=JSON.parse(input); if(operation==='json-format')return JSON.stringify(v,null,2); if(operation==='json-minify')return JSON.stringify(v); if(operation==='json-validate')return 'Valid JSON'; if(operation==='json-sort')return JSON.stringify(Object.fromEntries(Object.entries(v).sort()),null,2); if(operation==='json-escape')return JSON.stringify(input); return JSON.parse(JSON.stringify(input)) as string }
  if (operation === 'b64-encode') return b64.encode(input)
  if (operation === 'b64-decode') return b64.decode(input)
  if (operation === 'b64url-encode') return b64.encode(input).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
  if (operation === 'b64url-decode') return b64.decode(input.replace(/-/g,'+').replace(/_/g,'/'))
  if (operation === 'url-encode') return encodeURIComponent(input)
  if (operation === 'url-decode') return decodeURIComponent(input)
  if (operation === 'html-encode') return input.replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c] || c))
  if (operation === 'html-decode') return input.replace(/&(amp|lt|gt|quot);/g, (_,e) => (({amp:'&',lt:'<',gt:'>',quot:'"'} as Record<string,string>)[e] || e))
  if (operation === 'hex-encode') return bytesToHex(new TextEncoder().encode(input))
  if (operation === 'hex-decode') return new TextDecoder().decode(new Uint8Array(hexToBytes(input)))
  if (operation === 'binary-encode') return Array.from(new TextEncoder().encode(input)).map((b)=>b.toString(2).padStart(8,'0')).join(' ')
  if (operation === 'unicode-escape') return Array.from(input).map((c)=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')).join('')
  if (operation === 'unicode-unescape') return input.replace(/\\u([0-9a-f]{4})/gi,(_,h)=>String.fromCharCode(parseInt(h,16)))
  if (operation === 'jwt-decode') { const parts=input.split('.'); return JSON.stringify({header:JSON.parse(b64.decode(parts[0])),payload:JSON.parse(b64.decode(parts[1]))},null,2) }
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
  if (operation === 'count') { const words=input.trim()?input.trim().split(/\s+/).length:0; if(params.mode==='words')return String(words); if(params.mode==='chars')return String(input.length); if(params.mode==='sentences')return String((input.match(/[.!?]+/g)||[]).length); if(params.mode==='paragraphs')return String(input.split(/\n\s*\n/).filter(Boolean).length); return String(words) }
  if (operation === 'slug') return input.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
  if (operation === 'lorem') return 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.'
  if (operation === 'markdown-html') return input.replace(/^# (.+)$/gm,'<h1>$1</h1>').replace(/^## (.+)$/gm,'<h2>$1</h2>').replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\n/g,'<br>')
  if (operation === 'html-text') return input.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim()

  if (operation === 'hmac') {
    const algo = String(params.algo || 'SHA-256')
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(params.secretKey || 'fileora')), { name: 'HMAC', hash: algo }, false, ['sign'])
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
    const length = Math.max(1, Number(params.length || 21))
    const bytes = crypto.getRandomValues(new Uint8Array(length))
    return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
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
  if (operation === 'password') { const len=Number(params.length||16); const chars='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*'; return Array.from({length:len},()=>chars[Math.floor(Math.random()*chars.length)]).join('') }
  if (operation === 'pin') return Array.from({length:Number(params.length||6)},()=>Math.floor(Math.random()*10)).join('')
  if (operation === 'uuid') return crypto.randomUUID()
  if (operation === 'color') return color(input.trim(), String(params.to||'rgb'))
  if (operation === 'css-gradient') return `linear-gradient(135deg, ${input.trim()} 0%, #ffffff 100%)`
  if (operation === 'box-shadow') return `0 10px 30px rgba(0,0,0,0.15)`
  if (operation === 'radius') return `border-radius: ${Number(input)||12}px;`
  if (operation === 'css-minify') return input.replace(/\s+/g,' ').replace(/\s*([{}:;,])\s*/g,'$1').trim()
  if (operation === 'contrast') {
    const [a,b] = input.trim().split(/\s+/); const lum=(hex:string)=>{const n=parseInt(hex.replace('#',''),16);const c=[(n>>16)&255,(n>>8)&255,n&255].map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]}; const l1=lum(a||'#000000'),l2=lum(b||'#ffffff'); const ratio=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05); return `Contrast ratio: ${ratio.toFixed(2)}:1 · AA ${ratio>=4.5?'PASS':'FAIL'} · AAA ${ratio>=7?'PASS':'FAIL'}` }
  if (operation === 'aspect') { const [a,b]=input.split(':').map(Number); return b ? `${a}:${b} → ${(a/b).toFixed(4)}` : 'Enter width:height' }
  if (operation === 'percent') { const [pct, whole] = input.split(/\s+/).map(Number); return `${Number(input.split(/\s+/)[0] || 0)}% of ${Number(input.split(/\s+/)[1] || 100)} = ${((Number(input.split(/\s+/)[0] || 0) / 100) * (Number(input.split(/\s+/)[1] || 100))).toFixed(4)}` }
  if (operation === 'age') { const dob = new Date(input); const now = new Date(); let years = now.getFullYear() - dob.getFullYear(); if (now < new Date(now.getFullYear(), dob.getMonth(), dob.getDate())) years--; return `${years} years` }
  if (operation === 'bitrate') { const mbps = Number(input) || 0; return `${mbps} Mbps = ${(mbps / 8).toFixed(3)} MB/s` }
  if (operation === 'ppi') return `${Math.round(Number(input)||96)} PPI`
  if (operation === 'http-status') return `${params.code}: ${params.label}`
  if (operation === 'timestamp') return new Date(Number(input)*1000).toISOString()
  throw new Error(`Unknown pure-TS operation: ${operation}`)
}
