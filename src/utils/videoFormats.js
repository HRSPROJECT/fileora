export const VIDEO_OUTPUT_FORMATS = {
  mp4: { label: 'MP4', ext: 'mp4', mime: 'video/mp4' },
  mov: { label: 'MOV', ext: 'mov', mime: 'video/quicktime' },
  webm: { label: 'WebM', ext: 'webm', mime: 'video/webm' },
  mkv: { label: 'MKV', ext: 'mkv', mime: 'video/x-matroska' },
}

export const VIDEO_INPUT_FORMATS = new Set([
  'mp4', 'mov', 'm4v', 'webm', 'mkv', 'avi', 'mpg', 'mpeg', 'mpe', 'ts', 'mts', 'm2ts', '3gp', 'ogv', 'ogg',
])

export const VIDEO_ACCEPT = [
  'video/*',
  ...Array.from(VIDEO_INPUT_FORMATS).map((ext) => `.${ext}`),
].join(',')

export const formatFromFilename = (name = '') => {
  const ext = name.split('.').pop()?.toLowerCase() || ''
  return VIDEO_INPUT_FORMATS.has(ext) ? ext : ''
}

export const normalizeVideoFormat = (value = '') => {
  const lowered = String(value).toLowerCase().replace(/^\./, '')
  return VIDEO_OUTPUT_FORMATS[lowered] || VIDEO_INPUT_FORMATS.has(lowered) ? lowered : ''
}

/**
 * Turn a search query like "mov to mp4" into /video-converter?from=mov&to=mp4.
 * Only known video extensions are accepted, so normal searches are untouched.
 */
export const videoIntentHref = (query = '', base = '/video-converter') => {
  const match = String(query).toLowerCase().match(/\b([a-z0-9]{2,5})\s+(?:to|into)\s+([a-z0-9]{2,5})\b/)
  if (!match) return null
  const from = normalizeVideoFormat(match[1])
  const to = normalizeVideoFormat(match[2])
  if (!from || !to) return null
  return `${base}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
}


export const VIDEO_CONVERTER_LINKS = [
  ['MOV to MP4', '/video-converter?from=mov&to=mp4'],
  ['MP4 to MOV', '/video-converter?from=mp4&to=mov'],
  ['MKV to MP4', '/video-converter?from=mkv&to=mp4'],
  ['WebM to MP4', '/video-converter?from=webm&to=mp4'],
  ['AVI to MP4', '/video-converter?from=avi&to=mp4'],
  ['M4V to MP4', '/video-converter?from=m4v&to=mp4'],
  ['MP4 to WebM', '/video-converter?from=mp4&to=webm'],
  ['MP4 to MKV', '/video-converter?from=mp4&to=mkv'],
  ['MOV to WebM', '/video-converter?from=mov&to=webm'],
  ['MOV to MKV', '/video-converter?from=mov&to=mkv'],
  ['MKV to MOV', '/video-converter?from=mkv&to=mov'],
  ['WebM to MOV', '/video-converter?from=webm&to=mov'],
  ['Any Video to MP4', '/video-converter?to=mp4'],
]
