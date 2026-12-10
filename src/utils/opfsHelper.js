/**
 * Origin Private File System (OPFS) Storage Helper
 * Provides high-speed, client-side sandbox disk storage to prevent browser memory (RAM) exhaustion
 * when processing large file streams like videos (100MB - 1GB+).
 */

export const isOpfsSupported = () => {
  return typeof navigator !== 'undefined' && 'storage' in navigator && typeof navigator.storage.getDirectory === 'function';
};

// OPFS is shared by every tab on the origin. Fixed filenames plus a global
// clear let one tab delete another tab's in-progress video. Namespace every
// file to this page session and serialize writes/clears within the tab.
const SESSION_PREFIX = (() => {
  try {
    return `fileora-session-${crypto.randomUUID()}-`;
  } catch {
    return `fileora-session-${Date.now()}-${Math.random().toString(36).slice(2)}-`;
  }
})();

const scopedName = (fileName) => `${SESSION_PREFIX}${fileName}`;

let opfsQueue = Promise.resolve();
const enqueueOpfs = (operation) => {
  const result = opfsQueue.then(operation, operation);
  opfsQueue = result.catch(() => {});
  return result;
};

/**
 * Saves a File or Blob directly to the browser's sandbox disk space
 * @param {string} fileName
 * @param {Blob|File} blobOrFile
 * @returns {Promise<FileSystemFileHandle>}
 */
export const saveToOPFS = async (fileName, blobOrFile) => {
  if (!isOpfsSupported()) {
    throw new Error('OPFS storage is not supported in this browser.');
  }
  return enqueueOpfs(async () => {
    const root = await navigator.storage.getDirectory();
    const fileHandle = await root.getFileHandle(scopedName(fileName), { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(blobOrFile);
    await writable.close();
    return fileHandle;
  });
};

/**
 * Retrieves a File object from the sandboxed disk space
 * @param {string} fileName
 * @returns {Promise<File>}
 */
export const getFromOPFS = async (fileName) => {
  if (!isOpfsSupported()) {
    throw new Error('OPFS storage is not supported in this browser.');
  }
  const root = await navigator.storage.getDirectory();
  const fileHandle = await root.getFileHandle(scopedName(fileName));
  return await fileHandle.getFile();
};

/**
 * Deletes a specific file from the sandboxed disk space
 * @param {string} fileName
 * @returns {Promise<void>}
 */
export const deleteFromOPFS = async (fileName) => {
  if (!isOpfsSupported()) return;
  try {
    await enqueueOpfs(async () => {
      const root = await navigator.storage.getDirectory();
      await root.removeEntry(scopedName(fileName), { recursive: true });
    });
  } catch (err) {
    if (err?.name !== 'NotFoundError') {
      console.warn(`OPFS: Failed to delete file ${fileName}:`, err);
    }
  }
};

const isBenignOpfsError = (err) =>
  err?.name === 'NotFoundError' || err?.name === 'NoModificationAllowedError';

/**
 * Clears only this tab's Origin Private File System files.
 * Serialized with saves/deletes so a reset cannot delete an in-progress write,
 * and other Fileora tabs keep their own files.
 * @returns {Promise<void>}
 */
export const clearOPFSSandbox = async () => {
  if (!isOpfsSupported()) return;
  try {
    await enqueueOpfs(clearOPFSSandboxInternal);
  } catch {
    // clearOPFSSandboxInternal handles its own errors.
  }
};

const clearOPFSSandboxInternal = async () => {
  try {
    const root = await navigator.storage.getDirectory();
    const names = [];
    for await (const name of root.keys()) {
      if (name.startsWith(SESSION_PREFIX)) names.push(name);
    }

    if (names.length === 0) return;

    let removed = 0;
    let skipped = 0;

    for (const name of names) {
      try {
        await root.removeEntry(name, { recursive: true });
        removed += 1;
      } catch (err) {
        if (isBenignOpfsError(err)) {
          skipped += 1;
          continue;
        }
        console.warn(`OPFS: Failed to delete "${name}":`, err);
        skipped += 1;
      }
    }

    if (import.meta.env?.DEV && removed > 0) {
      console.debug(`OPFS: cleared ${removed} item(s)${skipped ? `, skipped ${skipped}` : ''}.`);
    }
  } catch (err) {
    console.warn('OPFS: Failed to clear storage sandbox:', err);
  }
};