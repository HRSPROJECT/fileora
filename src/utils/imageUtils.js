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

export const compressImage = async (file, format = 'image/webp', quality = 0.8, scale = 100) => {
  try {
    // Basic validation
    if (!file || !file.type.startsWith('image/')) {
      throw new Error('Invalid file type. Please upload an image.');
    }

    // Get original dimensions to apply scale
    const { image: img, url: tempUrl } = await loadImage(file);
    const maxOriginalDimension = Math.max(img.naturalWidth || img.width || 3840, img.naturalHeight || img.height || 3840);
    URL.revokeObjectURL(tempUrl);
    const targetDimension = Math.floor(maxOriginalDimension * (scale / 100));

    const formatLower = format.toLowerCase();
    let mimeType = 'image/webp';
    if (formatLower === 'jpeg' || formatLower === 'jpg') mimeType = 'image/jpeg';
    else if (formatLower === 'png') mimeType = 'image/png';
    else if (formatLower === 'avif') mimeType = AVIF_MIME;

    // AVIF: use canvas fallback instead of browser-image-compression,
    // which does not reliably emit AVIF across browsers.
    if (mimeType === AVIF_MIME) {
      const { file: avifFile, mime: outMime } = await compressAvifFallback(file, quality, Math.min(targetDimension, 3840));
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
      };
    }

    const options = {
      maxSizeMB: Math.max(file.size / 1024 / 1024, 0.05),
      maxWidthOrHeight: Math.min(targetDimension, 3840),
      useWebWorker: true,
      libURL: IMAGE_COMPRESSION_LIB_URL,
      fileType: mimeType,
      initialQuality: quality,
      alwaysKeepResolution: scale === 100,
    };

    let compressedFile = await imageCompression(file, options);

    // Failsafe: if the output is somehow LARGER than the original,
    // AND they didn't request a format change or resize, return the original.
    if (compressedFile.size >= file.size && file.type === mimeType && scale === 100) {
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
