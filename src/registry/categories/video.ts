import type { ToolDefinition } from '../types'

const videoSeo = (from: string, to: string) => ({
  metaTitle: `${from} to ${to} Converter — Free & Private | Fileora`,
  metaDescription: `Convert ${from} to ${to} locally in your browser with WebCodecs. No upload, no signup.`,
  howToSteps: [`Choose a ${from} file`, `Select ${to} as the output`, 'Convert and download'],
  faqs: [
    { q: `Can I convert ${from} to ${to} without uploading?`, a: 'Yes. Processing stays in your browser.' },
    { q: 'Will the converter re-encode my video?', a: 'It remuxes when the codecs are compatible and only re-encodes when necessary.' },
  ],
  specs: { input: from, output: to, engine: 'WebCodecs + Mediabunny' },
})

const convert = (id: string, from: string, to: string): ToolDefinition => ({
  id,
  slug: id,
  title: `${from} to ${to}`,
  shortDesc: `Convert ${from} video to ${to} with the native WebCodecs pipeline.`,
  category: 'video',
  engine: 'media-worker',
  operation: 'convert',
  presetParams: { from: from.toLowerCase(), to: to.toLowerCase() },
  acceptedMimes: ['video/'],
  relatedSlugs: ['video-compressor', 'trim-video', 'video-converter'],
  seo: videoSeo(from, to),
})

export const videoTools: ToolDefinition[] = [
  {
    id: 'video-converter',
    slug: 'video-converter',
    title: 'Any Video Converter',
    shortDesc: 'Convert any supported video format to MP4, MOV, WebM or MKV.',
    category: 'video',
    engine: 'media-worker',
    operation: 'convert',
    controlsSchema: [
      { type: 'select', id: 'to', label: 'Output format', defaultValue: 'mp4', options: [
        { label: 'MP4', value: 'mp4' }, { label: 'MOV', value: 'mov' },
        { label: 'WebM', value: 'webm' }, { label: 'MKV', value: 'mkv' },
      ] },
      { type: 'select', id: 'quality', label: 'Quality', defaultValue: 'original', options: [
        { label: 'Original — instant remux', value: 'original' },
        { label: 'High', value: 'high' }, { label: 'Medium', value: 'medium' }, { label: 'Low', value: 'low' },
      ] },
    ],
    acceptedMimes: ['video/'],
    relatedSlugs: ['video-compressor', 'trim-video', 'merge-video', 'mp4-to-mp3'],
    seo: {
      metaTitle: 'Any Video Converter — MP4, MOV, WebM, MKV | Fileora',
      metaDescription: 'Convert MOV, MP4, MKV, WebM, AVI and more locally with WebCodecs. No uploads.',
      howToSteps: ['Choose any video', 'Pick an output format', 'Convert and download'],
      faqs: [
        { q: 'Which video formats are supported?', a: 'MP4, MOV, MKV, WebM, AVI, M4V and other common containers supported by your browser codecs.' },
        { q: 'Does it upload my video?', a: 'No. Demuxing, decoding, encoding and muxing stay in your browser.' },
      ],
      specs: { engine: 'WebCodecs + Mediabunny', output: 'MP4 / MOV / WebM / MKV' },
    },
  },
  convert('mov-to-mp4', 'MOV', 'MP4'),
  convert('mp4-to-mov', 'MP4', 'MOV'),
  convert('mkv-to-mp4', 'MKV', 'MP4'),
  convert('webm-to-mp4', 'WebM', 'MP4'),
  convert('avi-to-mp4', 'AVI', 'MP4'),
  convert('m4v-to-mp4', 'M4V', 'MP4'),
  convert('mp4-to-webm', 'MP4', 'WebM'),
  convert('mp4-to-mkv', 'MP4', 'MKV'),
  convert('mov-to-webm', 'MOV', 'WebM'),
  convert('mov-to-mkv', 'MOV', 'MKV'),
  convert('mkv-to-mov', 'MKV', 'MOV'),
  convert('webm-to-mov', 'WebM', 'MOV'),
]
