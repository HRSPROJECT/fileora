import type { ToolDefinition } from '../types'
import { legacyAdapter, makeSeo, workerTool } from '../helpers'

const quality = [{ type: 'select' as const, id: 'quality', label: 'Quality', defaultValue: 'original', options: [
  { label: 'Original — instant remux', value: 'original' }, { label: 'High', value: 'high' }, { label: 'Medium', value: 'medium' }, { label: 'Low', value: 'low' },
] }]
const output = [{ type: 'select' as const, id: 'to', label: 'Output format', defaultValue: 'mp4', options: [
  { label: 'MP4', value: 'mp4' }, { label: 'MOV', value: 'mov' }, { label: 'WebM', value: 'webm' }, { label: 'MKV', value: 'mkv' },
] }]
const convert = (id: string, from: string, to: string): ToolDefinition => workerTool(id, `${from} to ${to}`, 'video', 'media-worker', 'convert', ['video/'], output, ['compress-video', 'trim-video', 'video-converter'], { from: from.toLowerCase(), to: to.toLowerCase() })
export const videoTools: ToolDefinition[] = [
  { ...workerTool('video-converter', 'Any Video Converter', 'video', 'media-worker', 'convert', ['video/'], [...output, ...quality], ['compress-video', 'trim-video', 'merge-video']), seo: makeSeo('Any Video Converter', 'Convert any supported video to MP4, MOV, WebM or MKV locally.') },
  convert('mov-to-mp4', 'MOV', 'MP4'), convert('mp4-to-mov', 'MP4', 'MOV'), convert('mkv-to-mp4', 'MKV', 'MP4'),
  convert('webm-to-mp4', 'WebM', 'MP4'), convert('avi-to-mp4', 'AVI', 'MP4'), convert('m4v-to-mp4', 'M4V', 'MP4'),
  convert('mp4-to-webm', 'MP4', 'WebM'), convert('mp4-to-mkv', 'MP4', 'MKV'), convert('mov-to-webm', 'MOV', 'WebM'),
  convert('mov-to-mkv', 'MOV', 'MKV'), convert('mkv-to-mov', 'MKV', 'MOV'), convert('webm-to-mov', 'WebM', 'MOV'),
  legacyAdapter('compress-video', 'Video Compressor', 'video', '/compress-video', ['video/'], ['trim-video', 'mp4-to-mp3', 'video-converter']),
  legacyAdapter('video-compressor', 'Compress Video', 'video', '/compress-video', ['video/'], ['trim-video', 'video-converter']),
  legacyAdapter('trim-video', 'Trim Video', 'video', '/trim-video', ['video/'], ['compress-video', 'merge-video', 'repeat-video']),
  legacyAdapter('merge-video', 'Merge Video', 'video', '/merge-video', ['video/'], ['trim-video', 'compress-video']),
  legacyAdapter('repeat-video', 'Video Repeater', 'video', '/repeat-video', ['video/'], ['trim-video', 'compress-video']),
  legacyAdapter('mp4-to-mp3', 'MP4 to MP3', 'video', '/mp4-to-mp3', ['video/'], ['compress-video', 'trim-video']),
  legacyAdapter('mov-to-mp3', 'MOV to MP3', 'video', '/mov-to-mp3', ['video/'], ['compress-video', 'trim-video']),
]
