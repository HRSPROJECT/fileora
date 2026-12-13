import { FFmpeg } from '@ffmpeg/ffmpeg'
import { saveToOPFS, getFromOPFS } from './opfsHelper'

// Cloudflare Pages rejects individual assets over 25 MiB. The FFmpeg core
// WASM is ~31 MiB, so load the pinned build from jsDelivr (CSP already allows
// cdn.jsdelivr.net) instead of emitting it into dist/assets.
const FFMPEG_CORE_VERSION = '0.12.10'
const FFMPEG_CORE_BASE = `https://cdn.jsdelivr.net/npm/@ffmpeg/core@${FFMPEG_CORE_VERSION}/dist/esm`
const coreURL = `${FFMPEG_CORE_BASE}/ffmpeg-core.js`
const wasmURL = `${FFMPEG_CORE_BASE}/ffmpeg-core.wasm`
const ENGINE_CACHE = `fileora-ffmpeg-engine-${FFMPEG_CORE_VERSION}`
const CORE_JS_BYTES = 111804
const CORE_WASM_BYTES = 32232419

let ffmpegInstance = null
let isLoading = false

const formatMb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`

const fetchBlobWithProgress = async (url, { label, start, end, type, expectedBytes, onProgress }) => {
  let cache = null
  if (typeof caches !== 'undefined') {
    try {
      cache = await caches.open(ENGINE_CACHE)
      const cached = await cache.match(url)
      if (cached) {
        const buffer = new Uint8Array(await cached.arrayBuffer())
        onProgress({ message: `Loaded cached ${label}`, progress: end })
        return new Blob([buffer], { type })
      }
    } catch {
      cache = null
    }
  }

  const response = await fetch(url, { mode: 'cors', cache: 'force-cache' })
  if (!response.ok) throw new Error(`Engine download failed (${response.status})`)

  // Keep a persistent copy for the next visit. The response is cloned before
  // its stream is consumed.
  if (cache) cache.put(url, response.clone()).catch(() => {})

  const total = expectedBytes || Number(response.headers.get('content-length')) || 0
  if (!response.body) {
    const buffer = new Uint8Array(await response.arrayBuffer())
    onProgress({ message: `Downloading ${label}... ${formatMb(buffer.byteLength)}`, progress: end })
    return new Blob([buffer], { type })
  }

  const reader = response.body.getReader()
  const chunks = []
  let received = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (value) {
      chunks.push(value)
      received += value.length
      const ratio = total ? Math.min(received / total, 1) : 0
      const percent = Math.round(start + ratio * (end - start))
      const sizeText = total
        ? `${formatMb(received)} / ${formatMb(total)}`
        : formatMb(received)
      onProgress({
        message: `Downloading ${label}... ${sizeText} (${percent}%)`,
        progress: percent,
      })
    }
  }

  onProgress({ message: `Downloaded ${label} (${formatMb(received)})`, progress: end })
  return new Blob(chunks, { type })
}

/**
 * Dynamically loads the current FFmpeg WASM engine from a pinned CDN build.
 * The 0.11 loader hangs in current Chromium, so the worker and core are
 * fetched explicitly and loaded through the supported 0.12 API.
 */
export const loadFFmpegEngine = async (onProgress = () => {}) => {
  if (ffmpegInstance) return ffmpegInstance
  if (isLoading) {
    while (isLoading) {
      await new Promise((res) => setTimeout(res, 100))
    }
    if (!ffmpegInstance) throw new Error('Could not load the client-side video processing engine.')
    return ffmpegInstance
  }

  isLoading = true
  onProgress({ message: 'Preparing high-speed video engine...', progress: 0 })

  try {
    const ffmpeg = new FFmpeg()
    ffmpeg.on('progress', ({ progress }) => {
      onProgress({
        message: 'Processing file...',
        progress: Math.min(Math.round(progress * 100), 100),
      })
    })

    // Fetch explicitly so mobile users see real byte progress instead of a
    // silent 31 MB download. The blob URLs keep the core local to this page.
    const coreBlob = await fetchBlobWithProgress(coreURL, {
      label: 'engine core',
      start: 0,
      end: 8,
      type: 'text/javascript',
      expectedBytes: CORE_JS_BYTES,
      onProgress,
    })
    const wasmBlob = await fetchBlobWithProgress(wasmURL, {
      label: 'WASM engine',
      start: 8,
      end: 92,
      type: 'application/wasm',
      expectedBytes: CORE_WASM_BYTES,
      onProgress,
    })

    const coreBlobUrl = URL.createObjectURL(coreBlob)
    const wasmBlobUrl = URL.createObjectURL(wasmBlob)
    try {
      onProgress({ message: 'Starting WASM engine...', progress: 94 })
      await ffmpeg.load({ coreURL: coreBlobUrl, wasmURL: wasmBlobUrl })
    } finally {
      URL.revokeObjectURL(coreBlobUrl)
      URL.revokeObjectURL(wasmBlobUrl)
    }

    onProgress({ message: 'Video engine ready.', progress: 100 })
    ffmpegInstance = ffmpeg
    isLoading = false
    return ffmpegInstance
  } catch (error) {
    isLoading = false
    console.error('Failed to load FFmpeg WASM:', error)
    throw new Error(
      error?.message?.startsWith('Engine download failed')
        ? 'Could not download the video engine. Check your connection and try again.'
        : 'Could not load the client-side video processing engine. Please check your connection and try again.'
    )
  }
}

/**
 * Helper to write a file from OPFS into FFmpeg's Virtual FS
 */
const mountFileFromOPFSToFFmpeg = async (ffmpeg, opfsName, ffmpegName) => {
  const file = await getFromOPFS(opfsName);
  const buffer = await file.arrayBuffer();
  await ffmpeg.writeFile(ffmpegName, new Uint8Array(buffer));
};

const safeFfmpegUnlink = async (ffmpeg, fileName) => {
  try {
    await ffmpeg.deleteFile(fileName);
  } catch {
    // FFmpeg may already remove temp files after a successful run
  }
};

/**
 * Helper to read from FFmpeg FS and save into OPFS
 */
const exportFileFromFFmpegToOPFS = async (ffmpeg, ffmpegName, opfsName, mimeType) => {
  const data = await ffmpeg.readFile(ffmpegName);
  const blob = new Blob([data.buffer], { type: mimeType });
  await saveToOPFS(opfsName, blob);
  await safeFfmpegUnlink(ffmpeg, ffmpegName);
};

/**
 * Lossless or H.264 conversion from Apple MOV container to universal MP4 format.
 * Supports optional compression settings.
 */
export const remuxMovToMp4 = async (inputOpfsName, outputOpfsName, settingsOrProgress, maybeProgress) => {
  let settings = {};
  let onProgress = () => {};

  if (typeof settingsOrProgress === 'function') {
    onProgress = settingsOrProgress;
  } else {
    settings = settingsOrProgress || {};
    onProgress = maybeProgress || (() => {});
  }

  const { compress = false, quality = 50, scale = 100 } = settings;
  const ffmpeg = await loadFFmpegEngine(onProgress);
  onProgress({ message: 'Buffering MOV data from storage...', progress: 5 });

  await mountFileFromOPFSToFFmpeg(ffmpeg, inputOpfsName, 'input.mov');
  
  if (compress) {
    onProgress({ message: 'Compressing and transcoding video locally...', progress: 15 });
    // Map quality (1-100) to CRF (51 - 18)
    const crf = Math.round(51 - ((quality / 100) * (51 - 18)));
    const filters = [];
    if (scale < 100) {
      filters.push(`scale=trunc(iw*${scale/100}/2)*2:trunc(ih*${scale/100}/2)*2`);
    }

    const args = ['-i', 'input.mov'];
    if (filters.length > 0) {
      args.push('-vf', filters.join(','));
    }
    args.push(
      '-c:v', 'libx264',
      '-crf', crf.toString(),
      '-preset', 'ultrafast',
      '-c:a', 'aac',
      '-b:a', '128k',
      'output.mp4'
    );
    await ffmpeg.exec(args);
  } else {
    onProgress({ message: 'Remuxing video streams locally...', progress: 15 });
    // Attempt stream copy first (lossless, near-instant). If it fails due to audio/video layout, transcode.
    try {
      await ffmpeg.exec(['-i', 'input.mov', '-c', 'copy', 'output.mp4']);
    } catch (err) {
      console.warn('Direct copy failed. Transcoding streams to standard H.264/AAC...', err);
      await ffmpeg.exec([
        '-i', 'input.mov',
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-crf', '23',
        '-c:a', 'aac',
        '-b:a', '128k',
        'output.mp4',
      ]);
    }
  }

  onProgress({ message: 'Saving processed MP4 output...', progress: 90 });
  await exportFileFromFFmpegToOPFS(ffmpeg, 'output.mp4', outputOpfsName, 'video/mp4');
  
  await safeFfmpegUnlink(ffmpeg, 'input.mov');
};

/**
 * Compresses a video using resolution scaling and target CRF bitrates
 */
export const compressVideo = async (inputOpfsName, outputOpfsName, settings, onProgress) => {
  const { quality, scale } = settings;
  const ffmpeg = await loadFFmpegEngine(onProgress);
  
  onProgress({ message: 'Reading video stream buffer...', progress: 5 });
  const inputFile = await getFromOPFS(inputOpfsName);
  await mountFileFromOPFSToFFmpeg(ffmpeg, inputOpfsName, 'input_raw.mp4');

  // Map quality (1-100) to CRF (51 - 18)
  // CRF 18 is visually lossless, CRF 51 is extremely compressed
  const crf = Math.round(51 - ((quality / 100) * (51 - 18)));
  
  // Create video filters (e.g. scale scale%)
  const filters = [];
  if (scale < 100) {
    // scale to scale%, keeping aspect ratio, making divisible by 2 for H.264 compatibility
    filters.push(`scale=trunc(iw*${scale/100}/2)*2:trunc(ih*${scale/100}/2)*2`);
  }

  const args = ['-i', 'input_raw.mp4'];
  
  if (filters.length > 0) {
    args.push('-vf', filters.join(','));
  }

  // standard compression h.264
  args.push(
    '-vcodec', 'libx264',
    '-crf', crf.toString(),
    '-preset', 'ultrafast',
    '-acodec', 'aac',
    '-b:a', '128k',
    'output_compressed.mp4'
  );

  onProgress({ message: 'Executing client-side WebAssembly compression...', progress: 15 });
  await ffmpeg.exec(args);

  onProgress({ message: 'Saving compressed output package...', progress: 90 });
  await exportFileFromFFmpegToOPFS(ffmpeg, 'output_compressed.mp4', outputOpfsName, 'video/mp4');

  const outputFile = await getFromOPFS(outputOpfsName);
  let unchanged = false;
  if (outputFile.size >= inputFile.size) {
    // Re-encoding small or already-optimized videos can make the file larger.
    await saveToOPFS(outputOpfsName, inputFile);
    unchanged = true;
  }

  await safeFfmpegUnlink(ffmpeg, 'input_raw.mp4');
  return { unchanged };
};

/**
 * Extracts high-fidelity audio stream to MP3 container
 */
export const extractAudioToMp3 = async (inputOpfsName, outputOpfsName, bitrate = 192, onProgress) => {
  const ffmpeg = await loadFFmpegEngine(onProgress);
  
  onProgress({ message: 'Loading source video tracks...', progress: 5 });
  await mountFileFromOPFSToFFmpeg(ffmpeg, inputOpfsName, 'input_video.mp4');

  onProgress({ message: 'Decoding audio and encoding to MP3...', progress: 15 });
  await ffmpeg.exec([
    '-i', 'input_video.mp4',
    '-vn', // no video stream
    '-acodec', 'libmp3lame',
    '-ab', `${bitrate}k`,
    'output_audio.mp3',
  ]);

  onProgress({ message: 'Exporting MP3 output...', progress: 90 });
  await exportFileFromFFmpegToOPFS(ffmpeg, 'output_audio.mp3', outputOpfsName, 'audio/mp3');
  
  await safeFfmpegUnlink(ffmpeg, 'input_video.mp4');
};

/**
 * Precise time range trimming (lossless copy when possible, fallbacks to H.264 transcode)
 */
export const trimVideo = async (inputOpfsName, outputOpfsName, startSeconds, endSeconds, onProgress) => {
  const ffmpeg = await loadFFmpegEngine(onProgress);
  
  onProgress({ message: 'Reading timeline streams...', progress: 5 });
  await mountFileFromOPFSToFFmpeg(ffmpeg, inputOpfsName, 'input_trim.mp4');

  const duration = endSeconds - startSeconds;
  
  onProgress({ message: 'Slicing timeline frames in background...', progress: 15 });
  
  try {
    // Try lightning fast stream copying first
    await ffmpeg.exec([
      '-ss', startSeconds.toFixed(3),
      '-i', 'input_trim.mp4',
      '-t', duration.toFixed(3),
      '-c', 'copy',
      '-avoid_negative_ts', '1',
      'output_trim.mp4',
    ]);
  } catch (err) {
    console.warn('Lossless trim failed. Re-encoding frames for precise trim...', err);
    await ffmpeg.exec([
      '-ss', startSeconds.toFixed(3),
      '-i', 'input_trim.mp4',
      '-t', duration.toFixed(3),
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '23',
      '-c:a', 'aac',
      'output_trim.mp4',
    ]);
  }

  onProgress({ message: 'Buffering trimmed segment...', progress: 90 });
  await exportFileFromFFmpegToOPFS(ffmpeg, 'output_trim.mp4', outputOpfsName, 'video/mp4');
  
  await safeFfmpegUnlink(ffmpeg, 'input_trim.mp4');
};

/**
 * Merges multiple video streams into a unified MP4 file
 */
export const mergeVideos = async (inputOpfsNames, outputOpfsName, onProgress) => {
  const ffmpeg = await loadFFmpegEngine(onProgress);
  
  onProgress({ message: 'Mounting clips to storage directory...', progress: 5 });

  // Mount all files
  const fileNamesList = [];
  for (let i = 0; i < inputOpfsNames.length; i++) {
    const virtualName = `clip_${i}.mp4`;
    await mountFileFromOPFSToFFmpeg(ffmpeg, inputOpfsNames[i], virtualName);
    fileNamesList.push(`file '${virtualName}'`);
  }

  // Create concat file list
  const concatText = fileNamesList.join('\n');
  await ffmpeg.writeFile('concat_list.txt', new TextEncoder().encode(concatText));

  onProgress({ message: 'Stitching clip streams together...', progress: 15 });

  try {
    // Try fast copy concat demuxer
    await ffmpeg.exec([
      '-f', 'concat',
      '-safe', '0',
      '-i', 'concat_list.txt',
      '-c', 'copy',
      'output_merge.mp4',
    ]);
  } catch (err) {
    console.warn('Lossless stitch failed (possibly due to mismatched frame resolutions). Fallback to filter stitching...', err);
    
    // Fallback: transcode concat using filter_complex
    // For 2 clips: -filter_complex "[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[outv][outa]" -map "[outv]" -map "[outa]"
    const filterInputs = [];
    const runArgs = [];
    
    for (let i = 0; i < inputOpfsNames.length; i++) {
      runArgs.push('-i', `clip_${i}.mp4`);
      filterInputs.push(`[${i}:v][${i}:a]`);
    }
    
    const filterString = `${filterInputs.join('')}concat=n=${inputOpfsNames.length}:v=1:a=1[outv][outa]`;
    runArgs.push(
      '-filter_complex', filterString,
      '-map', '[outv]',
      '-map', '[outa]',
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '24',
      '-c:a', 'aac',
      'output_merge.mp4'
    );
    
    await ffmpeg.exec(runArgs);
  }

  onProgress({ message: 'Building output video stream...', progress: 90 });
  await exportFileFromFFmpegToOPFS(ffmpeg, 'output_merge.mp4', outputOpfsName, 'video/mp4');
  
  await safeFfmpegUnlink(ffmpeg, 'concat_list.txt');
  for (let i = 0; i < inputOpfsNames.length; i++) {
    await safeFfmpegUnlink(ffmpeg, `clip_${i}.mp4`);
  }
};

/**
 * Repeats/loops a video a specified number of times using lossless stream concat
 */
export const repeatVideo = async (inputOpfsName, outputOpfsName, repeatsCount, onProgress) => {
  const ffmpeg = await loadFFmpegEngine(onProgress);
  
  onProgress({ message: 'Loading clip into memory...', progress: 5 });
  await mountFileFromOPFSToFFmpeg(ffmpeg, inputOpfsName, 'input_repeat.mp4');
  
  onProgress({ message: `Preparing timeline for ${repeatsCount} repetitions...`, progress: 15 });
  
  // Create the list of clips to repeat
  const fileLines = [];
  for (let i = 0; i < repeatsCount; i++) {
    fileLines.push("file 'input_repeat.mp4'");
  }
  const listText = fileLines.join('\n');
  await ffmpeg.writeFile('repeat_list.txt', new TextEncoder().encode(listText));
  
  onProgress({ message: `Concatenating video segments locally...`, progress: 30 });
  
  try {
    await ffmpeg.exec([
      '-f', 'concat',
      '-safe', '0',
      '-i', 'repeat_list.txt',
      '-c', 'copy',
      'output_repeated.mp4',
    ]);
  } catch (err) {
    console.warn('Lossless repeat failed. Transcoding fallback...', err);
    // Transcode concat using filter_complex
    const inputs = [];
    const filterInputs = [];
    for (let i = 0; i < repeatsCount; i++) {
      inputs.push('-i', 'input_repeat.mp4');
      filterInputs.push(`[${i}:v][${i}:a]`);
    }
    const filterStr = `${filterInputs.join('')}concat=n=${repeatsCount}:v=1:a=1[outv][outa]`;
    await ffmpeg.exec([
      ...inputs,
      '-filter_complex', filterStr,
      '-map', '[outv]',
      '-map', '[outa]',
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '24',
      '-c:a', 'aac',
      'output_repeated.mp4',
    ]);
  }
  
  onProgress({ message: 'Exporting compiled loop track...', progress: 90 });
  await exportFileFromFFmpegToOPFS(ffmpeg, 'output_repeated.mp4', outputOpfsName, 'video/mp4');
  
  await safeFfmpegUnlink(ffmpeg, 'repeat_list.txt');
  await safeFfmpegUnlink(ffmpeg, 'input_repeat.mp4');
};
