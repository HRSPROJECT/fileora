import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  Conversion,
  Input,
  MkvOutputFormat,
  MovOutputFormat,
  Mp4OutputFormat,
  Output,
  Quality,
  WebMOutputFormat,
  Mp3OutputFormat,
  WavOutputFormat,
  OggOutputFormat,
} from 'mediabunny'
import { VIDEO_OUTPUT_FORMATS } from './videoFormats'

const makeAudioOutputFormat = (format) => {
  if (format === 'mp3') return new Mp3OutputFormat()
  if (format === 'wav') return new WavOutputFormat()
  if (format === 'ogg') return new OggOutputFormat()
  return new Mp4OutputFormat({ fastStart: 'in-memory' })
}

const makeOutputFormat = (to) => {
  if (to === 'mov') return new MovOutputFormat({ fastStart: 'in-memory' })
  if (to === 'webm') return new WebMOutputFormat()
  if (to === 'mkv') return new MkvOutputFormat()
  return new Mp4OutputFormat({ fastStart: 'in-memory' })
}

const QUALITY_LEVEL = {
  high: 'high',
  medium: 'medium',
  low: 'low',
}

/**
 * Native-first video conversion using Mediabunny's demux/mux + WebCodecs
 * pipeline. When possible Mediabunny copies packets instead of re-encoding.
 */
export const convertMedia = async (file, options = {}) => {
  const { operation = 'convert', to = 'mp4', format, quality = 'original', height, width, rotate, flip, flipH, mute, start, end, speed, maxMB, onProgress } = options
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) })
  try {
    if (operation === 'inspect-media') {
      const video = await input.getPrimaryVideoTrack(); const audio = await input.getPrimaryAudioTrack()
      const info = { duration: await input.computeDuration().catch(() => null), videoCodec: video ? await video.getCodec() : null, audioCodec: audio ? await audio.getCodec() : null, width: video ? await video.getDisplayWidth() : null, height: video ? await video.getDisplayHeight() : null, sampleRate: audio ? await audio.getSampleRate() : null }
      const blob = new Blob([JSON.stringify(info, null, 2)], { type: 'application/json' })
      return { blob, ext: 'json', mime: 'application/json' }
    }
    const isAudio = operation === 'extract-audio' || operation === 'audio-convert' || operation === 'audio-compress' || operation === 'audio-trim' || operation === 'audio-speed'
    const outputFormat = isAudio ? makeAudioOutputFormat(format || to) : makeOutputFormat(to)
    const output = new Output({ format: outputFormat, target: new BufferTarget() })
    const videoOptions = {}
    const targetHeight = height || (maxMB ? (Number(maxMB) <= 10 ? 480 : Number(maxMB) <= 16 ? 576 : 720) : undefined)
    if (targetHeight) videoOptions.height = Math.round(Number(targetHeight) / 2) * 2
    if (width) videoOptions.width = Math.round(Number(width) / 2) * 2
    if (rotate) videoOptions.rotate = Number(rotate)
    if (flip || flipH) videoOptions.flip = true
    if (quality !== 'original') videoOptions.quality = new Quality(quality)
    else if (maxMB) videoOptions.quality = new Quality('low')
    const audioOptions = {}
    if (mute || operation === 'mute-video') audioOptions.discard = true
    if (quality !== 'original' && !mute) audioOptions.quality = new Quality(quality)
    const speedValue = Math.max(0.25, Math.min(4, Number(speed || 1)))
    if (speedValue !== 1) {
      const audioTrack = await input.getPrimaryAudioTrack()
      let firstAudioTimestamp = null
      if (audioTrack) {
        audioOptions.process = (sample) => {
          if (firstAudioTimestamp === null) firstAudioTimestamp = sample.timestamp
          sample.setTimestamp(Math.max(0, (sample.timestamp - firstAudioTimestamp) / speedValue))
          return sample
        }
      }
      let firstTimestamp = null
      videoOptions.process = (sample) => {
        if (firstTimestamp === null) firstTimestamp = sample.timestamp
        sample.setTimestamp(Math.max(0, (sample.timestamp - firstTimestamp) / speedValue))
        return sample
      }
      if (quality === 'original') videoOptions.quality = new Quality('high')
    }
    const conversion = await Conversion.init({
      input, output, tracks: 'primary',
      ...(isAudio ? { video: { discard: true }, audio: audioOptions } : { video: videoOptions, audio: audioOptions }),
      ...(start !== undefined || end !== undefined ? { trim: { start: Number(start || 0), end: end === undefined ? undefined : Number(end) } } : {}),
    })
    if (!conversion.isValid) throw new Error('This media cannot be converted to the selected format.')
    conversion.onProgress = (progress) => onProgress?.({ progress: Math.max(1, Math.min(99, Math.round(progress * 100))), message: 'Processing media...' })
    await conversion.execute()
    onProgress?.({ progress: 100, message: 'Finalizing media...' })
    const buffer = output.target.buffer
    if (!buffer) throw new Error('The converted media could not be finalized.')
    const ext = isAudio ? (format || to || 'm4a') : outputFormat.fileExtension?.replace(/^\./, '') || to
    const blob = new Blob([buffer], { type: outputFormat.mimeType })
    const targetBytes = Number(maxMB) * 1024 * 1024
    const notice = maxMB && blob.size > targetBytes
      ? `The file is still ${ (blob.size / (1024 * 1024)).toFixed(1) } MB after conversion; this browser could not reach the ${maxMB} MB target.`
      : undefined
    return { blob, ext, mime: outputFormat.mimeType, notice }
  } finally { input.dispose?.() }
}

export const convertVideo = async (file, { to = 'mp4', quality = 'original', onProgress } = {}) => {
  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(file),
  })

  const outputFormat = makeOutputFormat(to)
  const output = new Output({
    format: outputFormat,
    target: new BufferTarget(),
  })

  try {
    const reencode = quality !== 'original'
    const conversion = await Conversion.init({
      input,
      output,
      tracks: 'primary',
      ...(reencode ? {
        video: { quality: new Quality(QUALITY_LEVEL[quality] || 'high') },
        audio: { quality: new Quality(QUALITY_LEVEL[quality] || 'high') },
      } : {}),
    })

    if (!conversion.isValid) {
      const reason = conversion.discardedTracks?.[0]?.reason
      throw new Error(reason ? `This video cannot be converted: ${reason}` : 'This video cannot be converted to the selected format.')
    }

    conversion.onProgress = (progress) => {
      onProgress?.({
        progress: Math.max(1, Math.min(99, Math.round(progress * 100))),
        message: reencode ? 'Converting and re-encoding video...' : 'Remuxing video without re-encoding...',
      })
    }

    await conversion.execute()
    onProgress?.({ progress: 100, message: 'Finalizing video...' })

    const buffer = output.target.buffer
    if (!buffer) throw new Error('The converted video could not be finalized.')

    const meta = VIDEO_OUTPUT_FORMATS[to] || VIDEO_OUTPUT_FORMATS.mp4
    return {
      blob: new Blob([buffer], { type: outputFormat.mimeType || meta.mime }),
      ext: outputFormat.fileExtension?.replace(/^\./, '') || meta.ext,
      mime: outputFormat.mimeType || meta.mime,
    }
  } finally {
    input.dispose?.()
  }
}
