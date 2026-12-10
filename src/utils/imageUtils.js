import imageCompression from 'browser-image-compression';

const IMAGE_COMPRESSION_LIB_URL = '/browser-image-compression.js';
const AVIF_MIME = 'image/avif';

/**
 * Encode a canvas to the best available modern format.
 * Browsers without an AVIF encoder (Firefox, older Safari) return null
 * from toBlob('image/avif'), so probe support and fall back to WebP
 * instead of failing the whole file.
 */
const encodeCanvas = (canvas, preferredMime, quality) => new Promise((resolve) => {
  canvas.toBlob((blob) => {
    if (blob && (preferredMime !== AVIF_MIME || blob.type === AVIF_MIME)) {
      resolve({ blob, mime: blob.type || preferredMime });
      return;
    }
    // Preferred encoder unavailable — try WebP, then JPEG as last resort.
    canvas.toBlob((webpBlob) => {
      if (webpBlob && webpBlob.type === 'image/webp') {
        resolve({ blob: webpBlob, mime: 'image/webp' });
      } else {
        canvas.toBlob((jpegBlob) => {
          resolve({ blob: jpegBlob, mime: 'image/jpeg' });
        }, 'image/jpeg', quality);
      }
    }, 'image/webp', quality);
  }, preferredMime, quality);
});

/**
 * Try to produce an AVIF blob via canvas.
 * browser-image-compression v2 does not reliably support AVIF output across
 * all browsers, so we fall back to a canvas toBlob call when the requested
 * format is AVIF. If the browser cannot encode AVIF, returns WebP instead
 * (mime reported accurately so naming stays correct).
 */
export const compressAvifFallback = async (file, quality = 0.8, maxDimension = 3840) => {
  const { image, url } = await loadImage(file);
  const scale = Math.min(maxDimension / Math.max(image.naturalWidth || 1, image.naturalHeight || 1), 1);
  const w = Math.max(1, Math.round((image.naturalWidth || image.width) * scale));
  const h = Math.max(1, Math.round((image.naturalHeight || image.height) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, w, h);
  URL.revokeObjectURL(url);
  const { blob, mime } = await encodeCanvas(canvas, AVIF_MIME, quality);
  if (!blob) throw new Error('This browser could not encode the image.');
  const ext = extensionForType(mime);
  return {
    file: new File([blob], file.name.replace(/\.[^.]+$/, '') + '.' + ext, { type: mime }),
    mime,
  };
};

const SUPPORTED_MIME = new Set([AVIF_MIME, 'image/jpeg', 'image/png', 'image/webp']);

const mimeForRequestedFormat = (format, originalType) => {
  const value = (format || '').toLowerCase();
  if (value === 'original' || value === 'keep') {
    return SUPPORTED_MIME.has(originalType) ? originalType : 'image/webp';
  }
  if (value === 'jpeg' || value === 'jpg') return 'image/jpeg';
  if (value === 'png') return 'image/png';
  if (value === 'avif') return AVIF_MIME;
  return 'image/webp';
};

const qualitySteps = (quality) => {
  const start = Math.max(0.15, Math.min(1, quality));
  const steps = [start];
  for (const q of [0.78, 0.68, 0.58, 0.48, 0.38, 0.3, 0.22]) {
    if (q < start - 0.01) steps.push(q);
  }
  return steps;
};

const compressAvifToTarget = async (file, quality, maxDimension, targetBytes) => {
  let best = null;
  const dimensions = [maxDimension, Math.round(maxDimension * 0.85), Math.round(maxDimension * 0.7)];
  for (const dimension of dimensions) {
    for (const q of qualitySteps(quality)) {
      const candidate = await compressAvifFallback(file, q, Math.max(1, dimension));
      if (!best || candidate.file.size < best.file.size) best = candidate;
      if (candidate.file.size <= targetBytes) return candidate;
    }
  }
  return best;
};

export const compressImage = async (file, format = 'image/webp', quality = 0.8, scale = 100, options = {}) => {
  try {
    // Basic validation
    if (!file || !file.type.startsWith('image/')) {
      throw new Error('Invalid file type. Please upload an image.');
    }

    const { targetBytes = 0, maxWidth = 0 } = options;

    // Get original dimensions to apply scale
    const { image: img, url: tempUrl } = await loadImage(file);
    const naturalWidth = img.naturalWidth || img.width || 3840;
    const naturalHeight = img.naturalHeight || img.height || 3840;
    const maxOriginalDimension = Math.max(naturalWidth, naturalHeight);
    URL.revokeObjectURL(tempUrl);

    let targetDimension = Math.floor(maxOriginalDimension * (scale / 100));
    if (maxWidth > 0) {
      targetDimension = Math.min(targetDimension || maxOriginalDimension, maxWidth);
    }
    targetDimension = Math.max(1, Math.min(targetDimension, 3840));

    const mimeType = mimeForRequestedFormat(format, file.type);

    // AVIF: use canvas fallback instead of browser-image-compression,
    // which does not reliably emit AVIF across browsers.
    if (mimeType === AVIF_MIME) {
      const result = targetBytes > 0
        ? await compressAvifToTarget(file, quality, targetDimension, targetBytes)
        : await compressAvifFallback(file, quality, targetDimension);
      const { file: avifFile, mime: outMime } = result;
      const originalUrl = URL.createObjectURL(file);
      const optimizedUrl = URL.createObjectURL(avifFile);
      return {
        originalSize: file.size,
        optimizedSize: avifFile.size,
        savings: ((file.size - avifFile.size) / file.size) * 100,
        blob: avifFile,
        originalUrl,
        optimizedUrl,
        format: outMime,
        metTarget: targetBytes > 0 ? avifFile.size <= targetBytes : true,
      };
    }

    let compressedFile = null;
    for (const q of targetBytes > 0 ? qualitySteps(quality) : [quality]) {
      const compressionOptions = {
        maxSizeMB: targetBytes > 0
          ? targetBytes / 1024 / 1024
          : Math.max(file.size / 1024 / 1024, 0.05),
        maxWidthOrHeight: targetDimension,
        useWebWorker: true,
        libURL: IMAGE_COMPRESSION_LIB_URL,
        fileType: mimeType,
        initialQuality: q,
        alwaysKeepResolution: scale === 100 && targetDimension === Math.min(maxOriginalDimension, 3840),
      };
      const candidate = await imageCompression(file, compressionOptions);
      if (!compressedFile || candidate.size < compressedFile.size) compressedFile = candidate;
      if (targetBytes <= 0 || candidate.size <= targetBytes) break;
    }

    // Failsafe: only keep the original when no size target was requested.
    if (
      targetBytes <= 0 &&
      compressedFile.size >= file.size &&
      file.type === mimeType &&
      scale === 100 &&
      maxWidth <= 0
    ) {
      compressedFile = file;
    }

    const originalUrl = URL.createObjectURL(file);
    const optimizedUrl = URL.createObjectURL(compressedFile);

    return {
      originalSize: file.size,
      optimizedSize: compressedFile.size,
      savings: ((file.size - compressedFile.size) / file.size) * 100,
      blob: compressedFile,
      originalUrl,
      optimizedUrl,
      format: mimeType,
      metTarget: targetBytes > 0 ? compressedFile.size <= targetBytes : true,
    };
  } catch (error) {
    console.error('Image compression error:', error);
    throw error;
  }
};

export const formatBytes = (bytes, decimals = 2) => {
  if (!+bytes) return '0 Bytes';

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];

  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
};

export const MAX_IMAGE_SIZE = 50 * 1024 * 1024;

export const extensionForType = (type) => {
  if (type === 'image/jpeg') return 'jpg';
  if (type === 'image/png') return 'png';
  if (type === 'image/webp') return 'webp';
  if (type === AVIF_MIME) return 'avif';
  return 'png';
};

export const mimeForFormat = (format) => {
  const value = (format || '').toLowerCase();
  if (value === 'jpg' || value === 'jpeg') return 'image/jpeg';
  if (value === 'png') return 'image/png';
  if (value === 'webp') return 'image/webp';
  if (value === 'avif') return AVIF_MIME;
  return 'image/png';
};

export const loadImage = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => resolve({ image, url });
  image.onerror = () => {
    URL.revokeObjectURL(url);
    reject(new Error('Could not read this image. Try a different file.'));
  };
  image.src = url;
});

export const canvasToBlob = (canvas, mimeType, quality = 0.9) => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => {
    if (!blob) reject(new Error('This browser could not export the image.'));
    else resolve(blob);
  }, mimeType, quality);
});

export const resizeImage = async (file, width, height, outputFormat = 'webp', quality = 0.9) => {
  const { image, url } = await loadImage(file);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  URL.revokeObjectURL(url);
  return canvasToBlob(canvas, mimeForFormat(outputFormat), quality);
};

export const convertImage = async (file, outputFormat = 'webp', quality = 0.9) => {
  const { image, url } = await loadImage(file);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = image.naturalWidth || image.width;
  canvas.height = image.naturalHeight || image.height;
  if (outputFormat.toLowerCase() === 'jpg' || outputFormat.toLowerCase() === 'jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(image, 0, 0);
  URL.revokeObjectURL(url);
  return canvasToBlob(canvas, mimeForFormat(outputFormat), quality);
};

export const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

export const basename = (filename) => filename.replace(/\.[^/.]+$/, '') || filename;
