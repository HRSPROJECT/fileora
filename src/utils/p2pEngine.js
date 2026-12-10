/**
 * Fileora P2P Engine — Simple PeerJS (uses 0.peerjs.com free cloud)
 * Files go browser → browser. Zero server storage. DTLS encrypted.
 */
import Peer from 'peerjs';

// 60 KB stays safely below the 64 KB interoperable DataChannel limit even
// after PeerJS BinaryPack framing overhead (~5–16 bytes), preventing stalls
// or silent drops on 1 GB+ cross-browser transfers.
export const CHUNK_SIZE = 60 * 1024;

const CONTROL_TYPES = new Set(['AUTH', 'AUTH_OK', 'AUTH_FAIL', 'META', 'TRANSFER_COMPLETE']);

/** True for JSON control payloads — excludes Blob (has .type MIME) and binary buffers. */
export const isP2PControlMessage = (data) =>
  data != null
  && typeof data === 'object'
  && !(data instanceof ArrayBuffer)
  && !ArrayBuffer.isView(data)
  && !(data instanceof Blob)
  && typeof data.type === 'string'
  && CONTROL_TYPES.has(data.type);

export const getChunkByteLength = (data) => {
  if (data instanceof ArrayBuffer) return data.byteLength;
  if (ArrayBuffer.isView(data)) return data.byteLength;
  if (data instanceof Blob) return data.size;
  return data?.byteLength ?? data?.size ?? 0;
};

export const makePeerId = () =>
  `fileora-${Math.floor(10000 + Math.random() * 90000)}`;

export const makePin = () =>
  Math.floor(1000 + Math.random() * 9000).toString();

/** Create a PeerJS instance with environment variable overrides or fallback to 0.peerjs.com */
export const createPeer = (peerId) => {
  const host = import.meta.env.VITE_PEER_HOST || '0.peerjs.com';
  const path = import.meta.env.VITE_PEER_PATH || '/';
  const port = import.meta.env.VITE_PEER_PORT ? Number(import.meta.env.VITE_PEER_PORT) : 443;

  const opts = {
    host,
    path,
    secure: true,
    port,
    debug: 2,
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' }
      ],
    },
  };
  return peerId ? new Peer(peerId, opts) : new Peer(opts);
};

/** Wait for peer to open (get an ID from the signaling server) */
export const waitForPeerOpen = (peer, timeoutMs = 20000) =>
  new Promise((resolve, reject) => {
    if (peer.open) { resolve(peer.id); return; }
    const timer = setTimeout(() => {
      peer.off('open', onOpen);
      peer.off('error', onError);
      reject(new Error('Could not connect to signaling server (20s). Check your internet.'));
    }, timeoutMs);
    const onOpen = (id) => { clearTimeout(timer); peer.off('error', onError); resolve(id); };
    const onError = (err) => { clearTimeout(timer); peer.off('open', onOpen); reject(err); };
    peer.on('open', onOpen);
    peer.on('error', onError);
  });

/** Wait for a DataConnection to be open */
export const waitForConnOpen = (conn, timeoutMs = 20000) =>
  new Promise((resolve, reject) => {
    if (conn.open) { resolve(conn); return; }
    const timer = setTimeout(() => {
      conn.off('open', onOpen);
      conn.off('error', onError);
      reject(new Error('Peer not reachable. Keep the sender screen open and verify the ID.'));
    }, timeoutMs);
    const onOpen = () => { clearTimeout(timer); conn.off('error', onError); resolve(conn); };
    const onError = (err) => { clearTimeout(timer); conn.off('open', onOpen); reject(err); };
    conn.on('open', onOpen);
    conn.on('error', onError);
  });

/** Stream file in chunks over a PeerJS DataConnection or raw RTCDataChannel with backpressure control */
export const sendFileChunks = (file, conn, onProgress, onStatus, onError) => {
  const channel = conn.dataChannel || conn; // If PeerJS, conn.dataChannel. If raw RTCDataChannel, conn itself.
  const isPeerJS = !!conn.dataChannel;
  const fileSize = file.size;
  const chunkSize = CHUNK_SIZE;

  // Larger window: high (4MB) / low (512KB) keeps the pipe full on fast
  // LAN links while bounding in-flight memory on slow links.
  const BACKPRESSURE_THRESHOLD = 4 * 1024 * 1024; // 4 MB high threshold
  const LOW_THRESHOLD = 512 * 1024; // 512 KB low threshold
  const STALL_TIMEOUT_MS = 60000; // abort if the wire makes no progress for 60s
  const DRAIN_POLL_MS = 150; // poll safety net so missed bufferedamountlow never stalls 10s
  let cancelled = false;

  if (channel) {
    channel.bufferedAmountLowThreshold = LOW_THRESHOLD;
  }

  const isOpen = () => !cancelled && (isPeerJS ? conn.open : (channel && channel.readyState === 'open'));

  const sendMsg = (msg) => {
    if (isPeerJS) {
      conn.send(msg);
    } else {
      if (typeof msg === 'object' && !(msg instanceof ArrayBuffer) && !(msg instanceof Blob) && !ArrayBuffer.isView(msg)) {
        channel.send(JSON.stringify(msg));
      } else {
        channel.send(msg);
      }
    }
  };

  const fail = (msg) => {
    console.error('[P2P]', msg);
    if (onStatus) onStatus('Transfer failed.');
    if (onError) onError(msg);
  };

  // Deeper prefetch pipeline (16 x 60KB read-ahead) so disk reads
  // never become the bottleneck on multi-GB files.
  const prefetchQueue = [];
  const MAX_PREFETCH = 16;
  let readOffset = 0;

  const startPrefetch = () => {
    while (prefetchQueue.length < MAX_PREFETCH && readOffset < fileSize) {
      const start = readOffset;
      const end = Math.min(readOffset + chunkSize, fileSize);
      readOffset = end;
      const promise = file.slice(start, end).arrayBuffer();
      prefetchQueue.push(promise);
    }
  };

  /** Wait until bufferedAmount drops below the target threshold, the channel
   *  closes, or a short poll timeout fires. Resolves (never rejects) so callers
   *  re-check state and can detect stalls. */
  const waitLowBuffer = (chan, target = LOW_THRESHOLD, timeoutMs = DRAIN_POLL_MS) => {
    if (!chan || chan.bufferedAmount <= target || chan.readyState !== 'open' || cancelled) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        chan.removeEventListener('bufferedamountlow', handleLow);
        chan.removeEventListener('close', handleClose);
        clearTimeout(timer);
        resolve();
      };
      const handleLow = () => finish();
      const handleClose = () => finish();
      const timer = setTimeout(finish, timeoutMs);
      chan.addEventListener('bufferedamountlow', handleLow);
      chan.addEventListener('close', handleClose);
    });
  };

  // Throttle progress callbacks so a 1GB+ transfer (4000+ chunks) does not
  // hammer React state updates. The final callback always fires.
  let lastProgressAt = 0;
  const maybeProgress = (offset, total) => {
    const now = Date.now();
    if (offset >= total || now - lastProgressAt >= 200) {
      lastProgressAt = now;
      onProgress(offset, total);
    }
  };

  const sendLoop = async () => {
    let sentOffset = 0;
    if (onStatus) onStatus('Pipelining chunks...');

    startPrefetch();

    while (sentOffset < fileSize) {
      if (cancelled) return;
      if (!isOpen()) {
        fail('Connection lost before the file finished sending. The receiver may have closed the tab or dropped offline.');
        return;
      }

      if (channel && channel.bufferedAmount > BACKPRESSURE_THRESHOLD) {
        if (onStatus) onStatus('Throttling transfer (network buffer full)...');
        let lastDrainProgressAt = Date.now();
        let prevBuffered = channel.bufferedAmount;
        while (channel.bufferedAmount > LOW_THRESHOLD) {
          if (cancelled) return;
          if (!isOpen()) {
            fail('Connection lost while the network buffer was full.');
            return;
          }
          await waitLowBuffer(channel, LOW_THRESHOLD);
          if (channel.bufferedAmount < prevBuffered) {
            prevBuffered = channel.bufferedAmount;
            lastDrainProgressAt = Date.now();
          } else if (Date.now() - lastDrainProgressAt > STALL_TIMEOUT_MS) {
            fail(`Transfer stalled: no network progress for ${STALL_TIMEOUT_MS / 1000}s. Try a more stable connection, or share the file in smaller pieces.`);
            return;
          }
        }
        if (onStatus) onStatus('Streaming chunks (buffer drained)...');
      }

      if (prefetchQueue.length === 0) {
        if (sentOffset < fileSize) {
          fail('Chunk pipeline exhausted before end of file.');
        }
        return;
      }

      const chunkPromise = prefetchQueue.shift();

      // Immediately queue another slice read to keep pipeline full
      startPrefetch();

      try {
        const buf = await chunkPromise;
        if (!buf) continue;

        if (!isOpen()) {
          fail('Connection lost before the file finished sending.');
          return;
        }

        sendMsg(buf);
        sentOffset += buf.byteLength;
        maybeProgress(sentOffset, fileSize);
      } catch (err) {
        console.error('[P2P] Send error:', err);
        fail(`Failed to read or send file data: ${err?.message || err}`);
        return;
      }
    }

    // Wait for the SCTP send buffer to flush completely before declaring
    // completion, so the last few MB are never cut off if the user navigates away.
    if (channel && channel.bufferedAmount > 0 && isOpen()) {
      if (onStatus) onStatus('Flushing final bytes...');
      let lastDrainProgressAt = Date.now();
      let prevBuffered = channel.bufferedAmount;
      while (channel.bufferedAmount > 0 && isOpen()) {
        // eslint-disable-next-line no-await-in-loop
        await waitLowBuffer(channel, 0, DRAIN_POLL_MS);
        if (channel.bufferedAmount < prevBuffered) {
          prevBuffered = channel.bufferedAmount;
          lastDrainProgressAt = Date.now();
        } else if (Date.now() - lastDrainProgressAt > STALL_TIMEOUT_MS) {
          fail(`Transfer stalled while flushing final bytes (${STALL_TIMEOUT_MS / 1000}s timeout).`);
          return;
        }
      }
    }

    if (isOpen() && sentOffset >= fileSize) {
      sendMsg({ type: 'TRANSFER_COMPLETE' });
      onProgress(fileSize, fileSize);
      if (onStatus) onStatus('Transfer complete!');
    }
  };

  sendLoop();
  return () => {
    cancelled = true;
  };
};

/** Create a raw WebRTC RTCPeerConnection for offline direct sharing */
export const createPeerConnection = () => {
  const RTCPeerConnectionClass = window.RTCPeerConnection || window.webkitRTCPeerConnection;
  if (!RTCPeerConnectionClass) {
    throw new Error('WebRTC not supported in this browser.');
  }
  return new RTCPeerConnectionClass({
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  });
};

/** Wait for ICE candidate gathering process to complete */
export const waitForIceComplete = (pc, timeoutMs = 8000) =>
  new Promise((resolve) => {
    if (pc.iceGatheringState === 'complete') { resolve(); return; }
    
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, timeoutMs);

    const cleanup = () => {
      clearTimeout(timer);
      pc.onicecandidate = null;
      pc.removeEventListener('icegatheringstatechange', onStateChange);
    };

    const onStateChange = () => {
      if (pc.iceGatheringState === 'complete') {
        cleanup();
        resolve();
      }
    };

    pc.onicecandidate = (e) => {
      if (!e.candidate) {
        cleanup();
        resolve();
      }
    };

    pc.addEventListener('icegatheringstatechange', onStateChange);
  });

export const normalizePeerId = (raw) => {
  const input = (raw || '').trim();
  if (!input) return '';
  try {
    const url = input.includes('://')
      ? new URL(input)
      : input.includes('?') ? new URL(input, window.location.origin) : null;
    if (url) {
      const fromQ = url.searchParams.get('peer');
      if (fromQ) return fromQ.trim();
    }
  } catch { /* not a URL */ }
  const withoutQuery = input.split('?')[0];
  const segs = withoutQuery.split('/').filter(Boolean);
  return (segs[segs.length - 1] || input).trim();
};

// ─── SDP helpers (offline mode only) ─────────────────────────────────────────
export const compressSDP = async (sdp) => {
  const str = JSON.stringify(sdp);
  if (typeof CompressionStream !== 'undefined') {
    try {
      const blob = new Blob([str]);
      const cs = new CompressionStream('gzip');
      const buf = await new Response(blob.stream().pipeThrough(cs)).arrayBuffer();
      let b = '';
      new Uint8Array(buf).forEach((v) => { b += String.fromCharCode(v); });
      return btoa(b);
    } catch { /* fallback */ }
  }
  return btoa(unescape(encodeURIComponent(str)));
};

export const decompressSDP = async (b64) => {
  const cleaned = (b64 || '').trim().replace(/\s/g, '');
  if (!cleaned) throw new Error('Empty connection code.');
  try {
    const bin = atob(cleaned);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (typeof DecompressionStream !== 'undefined') {
      const blob = new Blob([bytes]);
      return JSON.parse(await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text());
    }
  } catch { /* try plain */ }
  try { return JSON.parse(decodeURIComponent(escape(atob(cleaned)))); }
  catch { throw new Error('Invalid connection code.'); }
};
