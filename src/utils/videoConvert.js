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
} from 'mediabunny'
import { VIDEO_OUTPUT_FORMATS } from './videoFormats'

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
