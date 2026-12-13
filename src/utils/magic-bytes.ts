export type DetectedFile = { mime: string; kind: string; extension: string }

const HEX = (value: string) => value.replace(/\s+/g, '').match(/../g)?.map((pair) => parseInt(pair, 16)) || []

type Signature = { mime: string; kind: string; extension: string; bytes: number[]; offset?: number }

const SIGNATURES: Signature[] = [
  { mime: 'application/pdf', kind: 'pdf', extension: 'pdf', bytes: HEX('25 50 44 46') },
  { mime: 'image/png', kind: 'image', extension: 'png', bytes: HEX('89 50 4E 47 0D 0A 1A 0A') },
  { mime: 'image/jpeg', kind: 'image', extension: 'jpg', bytes: HEX('FF D8 FF') },
  { mime: 'image/gif', kind: 'image', extension: 'gif', bytes: HEX('47 49 46 38') },
  { mime: 'image/bmp', kind: 'image', extension: 'bmp', bytes: HEX('42 4D') },
  { mime: 'image/webp', kind: 'image', extension: 'webp', bytes: HEX('52 49 46 46'), offset: 0 },
  { mime: 'video/mp4', kind: 'video', extension: 'mp4', bytes: HEX('66 74 79 70'), offset: 4 },
  { mime: 'video/quicktime', kind: 'video', extension: 'mov', bytes: HEX('66 74 79 70'), offset: 4 },
  { mime: 'video/webm', kind: 'video', extension: 'webm', bytes: HEX('1A 45 DF A3') },
  { mime: 'video/x-matroska', kind: 'video', extension: 'mkv', bytes: HEX('1A 45 DF A3') },
  { mime: 'application/zip', kind: 'archive', extension: 'zip', bytes: HEX('50 4B 03 04') },
  { mime: 'audio/mpeg', kind: 'audio', extension: 'mp3', bytes: HEX('49 44 33') },
  { mime: 'audio/wav', kind: 'audio', extension: 'wav', bytes: HEX('52 49 46 46') },
  { mime: 'audio/ogg', kind: 'audio', extension: 'ogg', bytes: HEX('4F 67 67 53') },
  { mime: 'audio/flac', kind: 'audio', extension: 'flac', bytes: HEX('66 4C 61 43') },
]

const matches = (bytes: Uint8Array, signature: Signature) => {
  const offset = signature.offset || 0
  if (bytes.length < offset + signature.bytes.length) return false
  return signature.bytes.every((byte, index) => bytes[offset + index] === byte)
}

export const detectMimeFromBytes = (bytes: Uint8Array, filename = ''): DetectedFile | null => {
  const signature = SIGNATURES.find((item) => matches(bytes, item))
  if (signature) {
    if (signature.mime === 'image/webp') {
      const riff = new TextDecoder().decode(bytes.slice(8, 12))
      if (riff !== 'WEBP') return null
    }
    if (signature.mime === 'audio/wav') {
      const wave = new TextDecoder().decode(bytes.slice(8, 12))
      if (wave !== 'WAVE') return null
    }
    if (signature.mime === 'video/mp4' || signature.mime === 'video/quicktime') {
      const brand = new TextDecoder().decode(bytes.slice(8, 12))
      if (brand.startsWith('qt')) return { mime: 'video/quicktime', kind: 'video', extension: 'mov' }
      return { mime: 'video/mp4', kind: 'video', extension: 'mp4' }
    }
    return { mime: signature.mime, kind: signature.kind, extension: signature.extension }
  }

  const ext = filename.split('.').pop()?.toLowerCase()
  if (ext === 'avif') return { mime: 'image/avif', kind: 'image', extension: 'avif' }
  return null
}

export const readMagicBytes = async (file: File): Promise<DetectedFile | null> => {
  const bytes = new Uint8Array(await file.slice(0, 32).arrayBuffer())
  return detectMimeFromBytes(bytes, file.name)
}
