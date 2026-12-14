import { workerTool } from '../helpers'
const specs = [
  ['extract-audio-m4a','Extract Audio M4A','extract-audio',{format:'m4a'}], ['video-to-wav','Video to WAV','extract-audio',{format:'wav'}],
  ['video-to-ogg','Video to OGG','extract-audio',{format:'ogg'}], ['mp3-to-wav','MP3 to WAV','audio-convert',{from:'mp3',to:'wav'}],
  ['wav-to-mp3','WAV to MP3','audio-convert',{from:'wav',to:'mp3'}], ['m4a-to-mp3','M4A to MP3','audio-convert',{from:'m4a',to:'mp3'}],
  ['ogg-to-mp3','OGG to MP3','audio-convert',{from:'ogg',to:'mp3'}], ['flac-to-mp3','FLAC to MP3','audio-convert',{from:'flac',to:'mp3'}],
  ['audio-compressor','Audio Compressor','audio-compress',{}], ['audio-trimmer','Audio Trimmer','audio-trim',{}],
  ['audio-speed','Audio Speed Changer','audio-speed',{speed:1.5}], ['audio-metadata','Audio Metadata Viewer','inspect-audio',{}],
  ['extract-audio-mp3','Extract Audio MP3','extract-audio',{format:'mp3'}], ['audio-converter','Audio Converter','audio-convert',{from:'mp3',to:'m4a'}],
  ['audio-inspector','Audio Inspector','inspect-audio',{}],
] as const
export const audioTools = specs.map(([id,title,operation,presetParams]) => workerTool(id,title,'audio','media-worker',operation,['audio/','video/'], [], ['mp4-to-mp3','extract-audio-mp3'], presetParams))
