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


const videoPresets = [
  ['mute-video','Mute Video','mute-video',{}], ['resize-1080p','Resize Video to 1080p','resize-video',{height:1080}],
  ['resize-720p','Resize Video to 720p','resize-video',{height:720}], ['resize-480p','Resize Video to 480p','resize-video',{height:480}],
  ['resize-360p','Resize Video to 360p','resize-video',{height:360}], ['discord-10mb','Discord 10MB Video Compressor','compress-video',{maxMB:10}],
  ['whatsapp-video','WhatsApp Video Optimizer','compress-video',{maxMB:16}], ['email-25mb','Email 25MB Video Compressor','compress-video',{maxMB:25}],
  ['rotate-video-90','Rotate Video 90°','rotate-video',{rotate:90}], ['rotate-video-180','Rotate Video 180°','rotate-video',{rotate:180}],
  ['flip-video','Flip Video','rotate-video',{flipH:true}], ['speed-0-5x','Video Speed 0.5x','speed-video',{speed:0.5}],
  ['speed-1-25x','Video Speed 1.25x','speed-video',{speed:1.25}], ['speed-1-5x','Video Speed 1.5x','speed-video',{speed:1.5}],
  ['speed-2x','Video Speed 2x','speed-video',{speed:2}], ['video-inspector','Video Metadata Inspector','inspect-media',{}],
  ['mute-video-2','Remove Video Audio','mute-video',{}], ['resize-video-720','Video 720p Resizer','resize-video',{height:720}],
  ['rotate-video-90-2','Video Rotator 90°','rotate-video',{rotate:90}], ['speed-video-2x','Double Video Speed','speed-video',{speed:2}],
] as const
videoTools.push(...videoPresets.map(([id,title,operation,presetParams]) => workerTool(id,title,'video','media-worker',operation,['video/'], [], ['compress-video','video-converter'], presetParams)))
