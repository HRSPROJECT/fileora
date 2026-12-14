import React, { useState, useEffect, useRef } from 'react'
import JSZip from 'jszip'
import { Helmet } from 'react-helmet-async'
import { 
  Wifi, Copy, Check, Upload, 
  Download, RefreshCw, Lock, ShieldCheck, 
  FileText, X, AlertCircle, KeyRound, Radio, MonitorSmartphone
} from 'lucide-react'
import Navbar from '../components/shared/Navbar'
import Footer from '../components/shared/Footer'
import { NetworkRequiredBanner, OfflineToolsPolicyNote } from '../components/shared/NetworkPolicyNote'
import { useNetworkStatus } from '../utils/useNetworkStatus'
import { 
  createPeer, waitForPeerOpen, waitForConnOpen,
  sendFileChunks, normalizePeerId,
  makePeerId, makePin, CHUNK_SIZE,
  isP2PControlMessage, getChunkByteLength,
} from '../utils/p2pEngine'
import { makeQrDataUrl, isQrFriendlyPayload } from '../utils/shareQr'
import { useShare } from '../context/ShareContext'
import { formatBytes } from '../utils/imageUtils'

function ShareQrImage({ text, size = 180 }) {
  if (!isQrFriendlyPayload(text)) {
    return (
      <p style={{ fontSize: '12px', color: '#4b4c5a', maxWidth: size, margin: '0 auto' }}>
        Connection link is too long for a QR image.
      </p>
    )
  }
  const src = makeQrDataUrl(text)
  if (!src) {
    return <p style={{ fontSize: '12px', color: '#4b4c5a' }}>QR preview unavailable.</p>
  }
  return <img src={src} alt="QR code" width={size} height={size} style={{ display: 'block', margin: '0 auto' }} />
}

const STATE_LABELS = {
  idle: 'Ready',
  registering: 'Registering',
  waiting: 'Waiting for peer',
  connecting: 'Connecting',
  transferring: 'Transferring',
  completed: 'Complete',
  error: 'Needs attention',
}

const getInitialShareParams = () => {
  if (typeof window === 'undefined') return { tab: 'send', peer: '' };
  const peer = new URLSearchParams(window.location.search).get('peer');
  return {
    tab: peer ? 'receive' : 'send',
    peer: peer ? normalizePeerId(peer) : '',
  };
};

async function filesToShareFile(files) {
  const list = Array.from(files || []).filter(Boolean)
  if (list.length === 1) return list[0]
  if (!list.length) return null

  const zip = new JSZip()
  const usedNames = new Set()
  list.forEach((file, index) => {
    const originalName = file.name || `file-${index + 1}`
    let name = originalName
    if (usedNames.has(name)) {
      const dot = originalName.lastIndexOf('.')
      const stem = dot > 0 ? originalName.slice(0, dot) : originalName
      const ext = dot > 0 ? originalName.slice(dot) : ''
      let suffix = 2
      do {
        name = `${stem}-${suffix}${ext}`
        suffix += 1
      } while (usedNames.has(name))
    }
    usedNames.add(name)
    zip.file(name, file)
  })
  const blob = await zip.generateAsync({ type: 'blob' })
  return new File([blob], 'fileora-files.zip', { type: 'application/zip' })
}

export default function Share() {
  const { tab: initialTab, peer: initialPeer } = getInitialShareParams();

  // Tabs: 'send' | 'receive'
  const [activeTab, setActiveTab] = useState(initialTab)
  
  const isOnline = useNetworkStatus()
  
  // File states
  const [selectedFile, setSelectedFile] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef(null)
  
  // Share Context (Preloaded files)
  const { sharedFile, clearSharedFile } = useShare()
  
  // P2P states (Sender)
  const [peerId, setPeerId] = useState('')
  const [pinCode, setPinCode] = useState('')
  const [connectionState, setConnectionState] = useState('idle') // idle, registering, waiting, connecting, transferring, completed, error
  const connectionStateRef = useRef('idle')
  const [senderProgress, setSenderProgress] = useState(0)
  const [senderSpeed, setSenderSpeed] = useState('')
  const [senderEta, setSenderEta] = useState('')
  const [transferStatus, setTransferStatus] = useState('')
  const activeConnRef = useRef(null)
  const peerInstanceRef = useRef(null)
  const pinCodeRef = useRef('')
  const activeSendCancelRef = useRef(null)
  const activeReceiveCleanupRef = useRef(null)
  
  // P2P states (Receiver)
  const [targetPeerId, setTargetPeerId] = useState(initialPeer)
  const [enteredPin, setEnteredPin] = useState('')
  const [receiverProgress, setReceiverProgress] = useState(0)
  const [receiverSpeed, setReceiverSpeed] = useState('')
  const [receiverEta, setReceiverEta] = useState('')
  const [receivedFile, setReceivedFile] = useState(null)
  
  // UI Helpers
  const [copySuccess, setCopySuccess] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [statusMessage, setStatusMessage] = useState('Select a file, then generate a share channel.')

  const updateConnectionState = (newState) => {
    connectionStateRef.current = newState;
    setConnectionState(newState);
  };

  const setStatus = (msg) => {
    console.info('[Share]', msg)
    setStatusMessage(msg)
  }

  // Preload file if available in context
  useEffect(() => {
    if (!sharedFile) return undefined
    const id = setTimeout(() => {
      setSelectedFile(sharedFile)
      clearSharedFile()
      setStatus('File preloaded successfully. Ready to generate share channel.')
    }, 0)
    return () => clearTimeout(id)
  }, [sharedFile, clearSharedFile])

  useEffect(() => {
    return () => {
      if (receivedFile?.url) URL.revokeObjectURL(receivedFile.url)
    }
  }, [receivedFile?.url])

  useEffect(() => {
    if (!isOnline) {
      setErrorMessage('You are currently offline. Enable Wi‑Fi or mobile data to use P2P Share.')
    }
  }, [isOnline])

  const cleanupConnections = () => {
    if (activeSendCancelRef.current) {
      activeSendCancelRef.current();
      activeSendCancelRef.current = null;
    }
    if (activeReceiveCleanupRef.current) {
      activeReceiveCleanupRef.current();
      activeReceiveCleanupRef.current = null;
    }
    if (activeConnRef.current) {
      try {
        activeConnRef.current.close();
      } catch (e) {
        console.warn('[Share] conn close:', e);
      }
      activeConnRef.current = null;
    }
    if (peerInstanceRef.current) {
      try {
        peerInstanceRef.current.destroy();
      } catch (e) {
        console.warn('[Share] peer destroy:', e);
      }
      peerInstanceRef.current = null;
    }
    setSenderProgress(0);
    setReceiverProgress(0);
    setSenderSpeed('');
    setReceiverSpeed('');
    setSenderEta('');
    setReceiverEta('');
    setTransferStatus('');
  };

  const cleanupOpfsFiles = async () => {
    if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.getDirectory === 'function') {
      try {
        const root = await navigator.storage.getDirectory();
        for await (const name of root.keys()) {
          if (name.startsWith('fileora_receive_')) {
            await root.removeEntry(name).catch(() => {});
          }
        }
      } catch (e) {
        console.warn('[Share] Failed to cleanup temp OPFS files:', e);
      }
    }
  };

  useEffect(() => {
    cleanupOpfsFiles();
    return () => {
      cleanupConnections();
      cleanupOpfsFiles();
    };
  }, []);

  // Drag and Drop handlers
  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files
    if (!files?.length) return
    void filesToShareFile(files).then((file) => {
      if (!file) return
      setSelectedFile(file)
      cleanupConnections()
      updateConnectionState('idle')
      setErrorMessage('')
      setStatus(files.length > 1 ? 'Files packaged into a ZIP. Ready to generate a share channel.' : 'File selected. Ready to generate a share channel.')
    }).catch((error) => setErrorMessage(error?.message || 'Could not prepare these files for sharing.'))
  };

  const handleFileSelect = (e) => {
    const files = e.target.files
    if (!files?.length) return
    void filesToShareFile(files).then((file) => {
      if (!file) return
      setSelectedFile(file)
      cleanupConnections()
      updateConnectionState('idle')
      setErrorMessage('')
      setStatus(files.length > 1 ? 'Files packaged into a ZIP. Ready to generate a share channel.' : 'File selected. Ready to generate a share channel.')
    }).catch((error) => setErrorMessage(error?.message || 'Could not prepare these files for sharing.'))
      .finally(() => { e.target.value = '' })
  };

  const handleCopyLink = () => {
    const shareLink = `${window.location.origin}/share?peer=${peerId}`;
    navigator.clipboard.writeText(shareLink).then(() => {
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    });
  };

  // SENDER FLOW (PeerJS)
  const startCloudShare = async () => {
    if (!selectedFile) return;
    if (!navigator.onLine) {
      setErrorMessage('You are offline. Enable Wi‑Fi or mobile data to generate a share channel.');
      return;
    }

    cleanupConnections();
    updateConnectionState('registering');
    setErrorMessage('');
    setStatus('Connecting to signaling server…');

    try {
      const generatedPeerId = makePeerId();
      const generatedPin = makePin();

      setPeerId(generatedPeerId);
      setPinCode(generatedPin);
      pinCodeRef.current = generatedPin;

      const peer = createPeer(generatedPeerId);
      peerInstanceRef.current = peer;

      peer.on('error', (err) => {
        console.error('[Sender] Peer error:', err);
        setErrorMessage(err.message || 'Failed to connect to signaling server.');
        updateConnectionState('error');
        setStatus('Error occurred.');
      });

      await waitForPeerOpen(peer);
      updateConnectionState('waiting');
      setStatus('Waiting for receiver to connect...');

      peer.on('connection', (conn) => {
        if (activeConnRef.current) {
          activeConnRef.current.close();
        }
        activeConnRef.current = conn;
        updateConnectionState('connecting');
        setStatus('Receiver connected. Authenticating...');

        conn.on('open', () => {
          console.log('[Sender] Data connection opened.');
        });

        conn.on('data', (data) => {
          if (data && typeof data === 'object') {
            if (data.type === 'AUTH') {
              if (String(data.pin) === pinCodeRef.current) {
                // PIN matches!
                conn.send({ type: 'AUTH_OK' });
                conn.send({
                  type: 'META',
                  name: selectedFile.name,
                  size: selectedFile.size,
                  mime: selectedFile.type || 'application/octet-stream'
                });
                
                updateConnectionState('transferring');
                setStatus('Transferring file...');
                const startTime = Date.now();
                
                if (activeSendCancelRef.current) {
                  activeSendCancelRef.current();
                }
                activeSendCancelRef.current = sendFileChunks(selectedFile, conn,
                  (offset, total) => {
                    const progress = total > 0 ? Math.min(Math.round((offset / total) * 100), 100) : 100;
                    setSenderProgress(progress);
                    
                    const elapsed = (Date.now() - startTime) / 1000;
                    if (elapsed > 0.5) {
                      const speedBytesSec = offset / elapsed;
                      const speedMb = (speedBytesSec / (1024 * 1024)).toFixed(1);
                      setSenderSpeed(speedMb + ' MB/s');
                      
                      const remainingBytes = total - offset;
                      if (speedBytesSec > 0) {
                        const etaSecs = Math.ceil(remainingBytes / speedBytesSec);
                        if (etaSecs > 60) {
                          setSenderEta(`${Math.floor(etaSecs / 60)}m ${etaSecs % 60}s remaining`);
                        } else {
                          setSenderEta(`${etaSecs}s remaining`);
                        }
                      }
                    }
                    if (progress >= 100) {
                      updateConnectionState('completed');
                      setStatus('Transfer complete!');
                    }
                  },
                  (status) => {
                    setTransferStatus(status);
                  },
                  (errMessage) => {
                    setErrorMessage(`Transfer failed: ${errMessage}`);
                    updateConnectionState('error');
                    setStatus('Transfer aborted.');
                  }
                );
              } else {
                conn.send({ type: 'AUTH_FAIL', reason: 'Incorrect 4-digit PIN.' });
                setErrorMessage('Receiver authentication failed: Incorrect PIN.');
                updateConnectionState('waiting');
                setStatus('Waiting for receiver...');
                setTimeout(() => conn.close(), 1000);
              }
            }
          }
        });

        conn.on('close', () => {
          console.log('[Sender] Connection closed.');
          if (connectionStateRef.current !== 'completed') {
            setErrorMessage('Receiver disconnected.');
            updateConnectionState('waiting');
            setStatus('Waiting for receiver...');
          }
        });

        conn.on('error', (err) => {
          console.error('[Sender] Connection error:', err);
          setErrorMessage('Connection error occurred.');
          updateConnectionState('waiting');
        });
      });

    } catch (err) {
      console.error('[Share] Sender setup failed:', err);
      setErrorMessage(err.message || 'Failed to start sharing.');
      updateConnectionState('error');
      setStatus('Setup failed.');
      cleanupConnections();
    }
  };

  // RECEIVER FLOW (PeerJS)
  const connectToSender = async () => {
    if (!navigator.onLine) {
      setErrorMessage('You are offline. Enable Wi‑Fi or mobile data to contact the signaling server.');
      return;
    }
    const senderId = normalizePeerId(targetPeerId);
    const pin = enteredPin.trim();

    if (!senderId || !pin) {
      setErrorMessage('Please enter the Channel ID and 4-digit PIN.');
      return;
    }

    cleanupConnections();
    updateConnectionState('connecting');
    setErrorMessage('');
    setReceivedFile(null);
    setStatus('Connecting to signaling server...');

    try {
      const localId = `fileora-rcv-${Math.floor(10000 + Math.random() * 90000)}`;
      const peer = createPeer(localId);
      peerInstanceRef.current = peer;

      peer.on('error', (err) => {
        console.error('[Receiver] Peer error:', err);
        setErrorMessage(err.message || 'Connection error.');
        updateConnectionState('error');
        setStatus('Error occurred.');
      });

      await waitForPeerOpen(peer);
      
      setStatus('Opening secure peer channel...');
      const conn = peer.connect(senderId, { reliable: true });
      activeConnRef.current = conn;

      await waitForConnOpen(conn);
      if (conn.dataChannel) {
        conn.dataChannel.binaryType = 'arraybuffer';
      }
      
      setStatus('Authenticating with Sender...');
      conn.send({ type: 'AUTH', pin });

      let fileMeta = null;
      const incomingChunks = [];
      let bytesReceived = 0;
      let startTime = Date.now();

      let opfsFileHandle = null;
      let opfsWritable = null;
      let opfsWriteQueue = Promise.resolve();
      let useOpfs = false;
      let opfsFileName = '';
      let receiveFatal = null; // set when the transfer can no longer produce a valid file
      let finalizingTransfer = false;
      let lastUiUpdateAt = 0; // throttles per-chunk React state updates
      let pendingBatch = [];
      let pendingBatchBytes = 0;

      // Above this size we must stream to disk (OPFS); buffering in RAM would
      // exhaust the tab's heap long before 1GB completes.
      const RAM_ONLY_LIMIT = 400 * 1024 * 1024; // 400 MB
      // Batch small WebRTC chunks into 4 MB disk writes so 1 GB+ transfers make
      // ~250 OPFS IPC calls instead of 17,000+ sequential per-chunk writes.
      const OPFS_BATCH_BYTES = 4 * 1024 * 1024; // 4 MB

      const flushPendingBatch = () => {
        if (pendingBatch.length === 0) return;
        const batch = pendingBatch;
        pendingBatch = [];
        pendingBatchBytes = 0;
        opfsWriteQueue = opfsWriteQueue.then(async () => {
          if (receiveFatal) return;
          if (useOpfs && opfsWritable) {
            try {
              await opfsWritable.write(new Blob(batch));
            } catch (err) {
              console.error('[P2P Receiver] OPFS write failed:', err);
              // Falling back to RAM here would produce a corrupted file
              // (earlier bytes are already on disk). Abort instead.
              if (!receiveFatal) {
                receiveFatal = 'Browser storage failed while saving the incoming file (device out of space?). The transfer was stopped to avoid saving a broken file.';
                setErrorMessage(receiveFatal);
                updateConnectionState('error');
              }
            }
          } else {
            for (const chunk of batch) {
              incomingChunks.push(chunk);
            }
            // Guard the RAM path too: if we somehow ended up buffering a
            // very large file in memory, stop before the tab OOMs.
            if (!useOpfs && !receiveFatal && bytesReceived > RAM_ONLY_LIMIT) {
              receiveFatal = 'File is too large to keep in memory on this device. Use a browser with private disk storage (OPFS) such as Chrome, Edge, or Safari 16+.';
              setErrorMessage(receiveFatal);
              updateConnectionState('error');
            }
          }
        });
      };

      activeReceiveCleanupRef.current = () => {
        pendingBatch = [];
        pendingBatchBytes = 0;
        try {
          opfsWritable?.abort?.().catch?.(() => {});
        } catch { /* best effort */ }
        opfsWritable = null;
      };

      conn.on('data', (data) => {
        if (isP2PControlMessage(data)) {
          if (data.type === 'AUTH_OK') {
            setStatus('Authenticated! Awaiting file transfer...');
            setTransferStatus('Handshake established. Buffering...');
          } else if (data.type === 'AUTH_FAIL') {
            setErrorMessage(data.reason || 'Authentication failed.');
            updateConnectionState('error');
            cleanupConnections();
          } else if (data.type === 'META') {
            fileMeta = data;
            updateConnectionState('transferring');
            setStatus(`Receiving ${data.name}...`);
            setTransferStatus('Pipelining chunks...');
            startTime = Date.now();

            const opfsSupported = typeof navigator !== 'undefined'
              && navigator.storage
              && typeof navigator.storage.getDirectory === 'function';

            if (!opfsSupported && (data.size || 0) > RAM_ONLY_LIMIT) {
              receiveFatal = 'This file is too large to receive in this browser: no private disk storage (OPFS) is available, so 1GB+ files cannot be buffered in memory. Try Chrome/Edge/Safari 16+ or split the file.';
              setErrorMessage(receiveFatal);
              updateConnectionState('error');
              conn.close();
              return;
            }

            // Ask the browser to treat our quota as persistent so a long
            // 1GB+ transfer is not evicted midway by storage pressure.
            if (opfsSupported && navigator.storage.persist) {
              navigator.storage.persist().catch(() => {});
            }

            // Initialize OPFS storage asynchronously (before any chunk write)
            useOpfs = false;
            if (opfsSupported) {
              opfsFileName = `fileora_receive_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
              opfsWriteQueue = (async () => {
                try {
                  const root = await navigator.storage.getDirectory();
                  opfsFileHandle = await root.getFileHandle(opfsFileName, { create: true });
                  opfsWritable = await opfsFileHandle.createWritable();
                  useOpfs = true;
                  console.log('[P2P Receiver] OPFS initialized successfully:', opfsFileName);
                } catch (err) {
                  console.warn('[P2P Receiver] OPFS initialization failed, falling back to RAM:', err);
                  useOpfs = false;
                  if ((fileMeta?.size || 0) > RAM_ONLY_LIMIT) {
                    receiveFatal = 'Browser disk storage (OPFS) could not be opened, and this file is too large to buffer in memory. Free up device storage and try again.';
                    setErrorMessage(receiveFatal);
                    updateConnectionState('error');
                    try { conn.close(); } catch { /* already closed */ }
                  }
                }
              })();
            }
          } else if (data.type === 'TRANSFER_COMPLETE') {
            finalizingTransfer = true;
            setStatus('Assembling received file...');
            setTransferStatus('Finalizing stream...');
            flushPendingBatch();

            opfsWriteQueue.then(async () => {
              try {
                if (receiveFatal) {
                  throw new Error(receiveFatal);
                }

                const expected = fileMeta?.size || 0;
                if (expected > 0 && bytesReceived < expected) {
                  throw new Error(`Transfer incomplete: received ${formatBytes(bytesReceived)} of ${formatBytes(expected)}. The connection dropped data. Please retry the transfer.`);
                }

                let fileUrl = '';
                if (useOpfs && opfsWritable && opfsFileHandle) {
                  const writer = opfsWritable;
                  opfsWritable = null;
                  await writer.close();
                  const file = await opfsFileHandle.getFile();
                  // Blob construction references the OPFS file's bytes
                  // (no 1GB copy into RAM) while fixing the MIME type.
                  const blob = new Blob([file], { type: fileMeta?.mime || 'application/octet-stream' });
                  fileUrl = URL.createObjectURL(blob);
                  console.log('[P2P Receiver] Assembly from OPFS completed.');
                } else {
                  const blob = new Blob(incomingChunks, { type: fileMeta?.mime || 'application/octet-stream' });
                  fileUrl = URL.createObjectURL(blob);
                  console.log('[P2P Receiver] Assembly from RAM completed.');
                }

                setReceivedFile({
                  name: fileMeta?.name || 'received-file',
                  size: fileMeta?.size || bytesReceived,
                  url: fileUrl,
                  opfsFileName: useOpfs ? opfsFileName : null
                });

                updateConnectionState('completed');
                setStatus('Transfer complete!');
                setTransferStatus('Assembly finished!');

                // Auto download
                const a = document.createElement('a');
                a.href = fileUrl;
                a.download = fileMeta?.name || 'received-file';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                cleanupConnections();
              } catch (err) {
                console.error('[P2P Receiver] Failed to finalize P2P assembly:', err);
                setErrorMessage(err?.message || 'Failed to assemble the received file.');
                updateConnectionState('error');
                try { opfsWritable?.abort?.(); } catch { /* best effort */ }
                cleanupConnections();
              }
            });
          }
        } else if (data) {
            const chunkLen = getChunkByteLength(data);
            if (!chunkLen || receiveFatal) return;
            bytesReceived += chunkLen;

            pendingBatch.push(data);
            pendingBatchBytes += chunkLen;
            if (pendingBatchBytes >= OPFS_BATCH_BYTES) {
              flushPendingBatch();
            }

            if (fileMeta && fileMeta.size) {
              const now = Date.now();
              if (now - lastUiUpdateAt >= 200) {
                lastUiUpdateAt = now;
                const progress = Math.min(Math.round((bytesReceived / fileMeta.size) * 100), 100);
                setReceiverProgress(progress);

                const elapsed = (now - startTime) / 1000;
                if (elapsed > 0.5) {
                  const speedBytesSec = bytesReceived / elapsed;
                  const speedMb = (speedBytesSec / (1024 * 1024)).toFixed(1);
                  setReceiverSpeed(speedMb + ' MB/s');

                  const remainingBytes = fileMeta.size - bytesReceived;
                  if (speedBytesSec > 0) {
                    const etaSecs = Math.ceil(remainingBytes / speedBytesSec);
                    if (etaSecs > 60) {
                      setReceiverEta(`${Math.floor(etaSecs / 60)}m ${etaSecs % 60}s remaining`);
                    } else {
                      setReceiverEta(`${etaSecs}s remaining`);
                    }
                  }
                }
              }
            }
        }
      });

      conn.on('close', () => {
        console.log('[Receiver] Connection closed.');
        if (!finalizingTransfer && connectionStateRef.current !== 'completed') {
          activeReceiveCleanupRef.current?.();
          activeReceiveCleanupRef.current = null;
          setErrorMessage('Connection closed by sender.');
          updateConnectionState('error');
        }
      });

      conn.on('error', (err) => {
        console.error('[Receiver] Connection error:', err);
        setErrorMessage('Failed to connect to sender.');
        updateConnectionState('error');
      });

    } catch (err) {
      console.error('[Share] Receiver setup failed:', err);
      setErrorMessage(err.message || 'Failed to connect. Make sure Sender is online and has the same Channel ID.');
      updateConnectionState('error');
      setStatus('Connection failed.');
      cleanupConnections();
    }
  };

  return (
    <div className="app-shell">
      <Helmet>
        <title>Secure P2P File Share Online — Fast Device-to-Device | Fileora</title>
        <meta name="description" content="Share large files device-to-device with a secure PIN. Direct browser pairing with 100% privacy—files never upload to our servers." />
        <link rel="canonical" href="https://fileora.tech/share" data-rh="true" />

        {/* Open Graph */}
        <meta property="og:site_name" content="Fileora" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://fileora.tech/share" />
        <meta property="og:title" content="Secure P2P File Share Online — Fast Device-to-Device | Fileora" />
        <meta property="og:description" content="Share large files device-to-device with a secure PIN. Direct browser pairing with 100% privacy—files never upload to our servers." />
        <meta property="og:image" content="https://fileora.tech/og-image.png" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:type" content="image/png" />
        <meta property="og:image:alt" content="Fileora - Free Online Privacy-First File Tools" />

        {/* Twitter */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@fileora_tech" />
        <meta name="twitter:creator" content="@fileora_tech" />
        <meta name="twitter:title" content="Secure P2P File Share Online — Fast Device-to-Device | Fileora" />
        <meta name="twitter:description" content="Share large files device-to-device with a secure PIN. Direct browser pairing with 100% privacy—files never upload to our servers." />
        <meta name="twitter:image" content="https://fileora.tech/og-image.png" />
        <meta name="twitter:image:alt" content="Fileora - Free Online Privacy-First File Tools" />
      </Helmet>

      <Navbar />

      <main className="tool-main share-main">
        <div className="container share-page">
          <header className="share-hero">
            <span className="share-kicker">
              <span className="share-kicker-dot" aria-hidden="true" />
              Secure peer-to-peer transfer
            </span>
            <h1>
              Send any file,
              <br />
              <em>device to device.</em>
            </h1>
            <p className="share-lede">
              Files stream straight from one browser to another with a random channel and PIN.
              No upload, no account, no copy left on a Fileora server.
            </p>
            <ul className="share-facts" aria-label="P2P share features">
              <li><Lock size={13} aria-hidden="true" /> No cloud upload</li>
              <li><KeyRound size={13} aria-hidden="true" /> PIN gated</li>
              <li><FileText size={13} aria-hidden="true" /> Any file type</li>
            </ul>
            <div className="share-hero-note">
              <OfflineToolsPolicyNote compact />
            </div>
          </header>

          <section className="share-panel" aria-label="P2P file sharing">
            <div className="share-tabs" role="tablist" aria-label="Share mode">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'send'}
                className={`share-tab${activeTab === 'send' ? ' is-active' : ''}`}
                onClick={() => {
                  setActiveTab('send')
                  setErrorMessage('')
                  setStatus('Select a file, then generate a share channel.')
                }}
              >
                <Upload size={17} aria-hidden="true" />
                <span>
                  <strong>Send files</strong>
                  <small>Create a channel</small>
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'receive'}
                className={`share-tab${activeTab === 'receive' ? ' is-active' : ''}`}
                onClick={() => {
                  setActiveTab('receive')
                  setErrorMessage('')
                  setStatus('Enter the Channel ID and PIN shown on the sender device.')
                }}
              >
                <Download size={17} aria-hidden="true" />
                <span>
                  <strong>Receive files</strong>
                  <small>Join a channel</small>
                </span>
              </button>
            </div>

            <div className="share-body">
              {!isOnline && (
                <NetworkRequiredBanner
                  onRetry={() => {
                    if (navigator.onLine) {
                      setErrorMessage('')
                    } else {
                      setErrorMessage('Still offline. Enable Wi‑Fi or mobile data, then tap check again.')
                    }
                  }}
                />
              )}

              {isOnline && (
                <div className="share-status" role="status" aria-live="polite">
                  <span className="share-status-label">Status</span>
                  <span className="share-status-text">{statusMessage}</span>
                  <span className="share-status-state">
                    {STATE_LABELS[connectionState] || connectionState}
                  </span>
                </div>
              )}

              {errorMessage && isOnline && (
                <div className="share-alert" role="alert">
                  <AlertCircle size={18} aria-hidden="true" />
                  <div>
                    <strong>Something needs attention</strong>
                    <span>{errorMessage}</span>
                    {(errorMessage.toLowerCase().includes('signaling') ||
                      errorMessage.toLowerCase().includes('connect') ||
                      errorMessage.toLowerCase().includes('insecure') ||
                      errorMessage.toLowerCase().includes('fail')) && (
                      <span className="share-alert-tip">
                        Ad blockers can interrupt WebRTC signaling. Disable them for Fileora, then confirm
                        Wi‑Fi or mobile data is active.
                      </span>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'send' && (
                <div className="share-tab-panel" role="tabpanel">
                  {!selectedFile ? (
                    <div
                      className={`share-drop${isDragging ? ' is-dragging' : ''}`}
                      onDragOver={handleDragOver}
                      onDragLeave={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget)) handleDragLeave()
                      }}
                      onDrop={handleDrop}
                      onClick={() => fileInputRef.current?.click()}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          fileInputRef.current?.click()
                        }
                      }}
                    >
                      <input
                        type="file"
                        multiple
                        ref={fileInputRef}
                        onChange={handleFileSelect}
                        className="share-file-input"
                        aria-label="Choose a file to send"
                      />
                      <span className="share-drop-icon"><Upload size={26} aria-hidden="true" /></span>
                      <strong>Drop any file here</strong>
                      <span>Documents, photos, video, audio, archives — every file type. Multiple files are packaged into one ZIP.</span>
                      <span className="share-drop-action">
                        Choose file(s) <em>or drag &amp; drop</em>
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="share-file-card">
                        <span className="share-file-icon"><FileText size={20} aria-hidden="true" /></span>
                        <div className="share-file-copy">
                          <strong>{selectedFile.name}</strong>
                          <span>
                            {formatBytes(selectedFile.size)} · {selectedFile.type || 'any file'}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="share-icon-btn"
                          aria-label="Remove selected file"
                          onClick={() => {
                            setSelectedFile(null)
                            cleanupConnections()
                            updateConnectionState('idle')
                          }}
                        >
                          <X size={17} />
                        </button>
                      </div>

                      {connectionState === 'idle' && (
                        <>
                          <button
                            type="button"
                            onClick={startCloudShare}
                            disabled={!isOnline}
                            className="share-primary"
                          >
                            <Wifi size={17} aria-hidden="true" />
                            Generate secure share channel
                          </button>
                          <p className="share-footnote">
                            The other device needs this channel link or ID plus the 4-digit PIN.
                          </p>
                        </>
                      )}

                      {connectionState === 'registering' && (
                        <div className="share-state-block">
                          <span className="share-state-icon">
                            <RefreshCw className="spinning" size={28} aria-hidden="true" />
                          </span>
                          <h2>Opening a secure channel</h2>
                          <p>Registering with the signaling service — this can take a moment.</p>
                        </div>
                      )}

                      {connectionState === 'waiting' && (
                        <div className="share-channel-grid">
                          <div className="share-qr-card">
                            <ShareQrImage text={`${window.location.origin}/share?peer=${peerId}`} />
                            <span>Scan from the other device</span>
                          </div>

                          <div className="share-channel">
                            <div className="share-field">
                              <span className="share-label">Channel ID</span>
                              <code className="share-channel-id">{peerId}</code>
                            </div>

                            <div className="share-field">
                              <label className="share-label" htmlFor="share-link">Pairing link</label>
                              <div className="share-copy-row">
                                <input
                                  id="share-link"
                                  type="text"
                                  readOnly
                                  className="share-input"
                                  value={`${window.location.origin}/share?peer=${peerId}`}
                                />
                                <button
                                  type="button"
                                  onClick={handleCopyLink}
                                  className="share-icon-btn"
                                  aria-label={copySuccess ? 'Pairing link copied' : 'Copy pairing link'}
                                >
                                  {copySuccess ? <Check size={17} /> : <Copy size={17} />}
                                </button>
                              </div>
                            </div>

                            <div className="share-field">
                              <span className="share-label">Secure PIN</span>
                              <strong className="share-pin">{pinCode}</strong>
                            </div>

                            <p className="share-live">
                              <span aria-hidden="true" />
                              Pairing active — keep this tab open.
                            </p>
                          </div>
                        </div>
                      )}

                      {(connectionState === 'transferring' || connectionState === 'connecting') && (
                        <div className="share-transfer">
                          <div
                            className="share-ring"
                            style={{ '--share-progress': `${senderProgress * 3.6}deg` }}
                          >
                            <div className="share-ring-inner">
                              <strong>{senderProgress}%</strong>
                              <span>{senderSpeed || 'Connecting'}</span>
                            </div>
                          </div>
                          <h2>
                            {connectionState === 'connecting'
                              ? 'Building the encrypted tunnel'
                              : 'Streaming directly'}
                          </h2>
                          <p>
                            Encrypted chunks are moving from this browser to the receiver.
                            Nothing is stored in between.
                          </p>

                          <div className="share-terminal">
                            <div className="share-terminal-head">// transfer diagnostics</div>
                            <div><span>Status</span>{transferStatus || 'Negotiating RTC connection'}</div>
                            {senderSpeed && <div><span>Speed</span>{senderSpeed}</div>}
                            {senderEta && <div><span>Remaining</span>{senderEta}</div>}
                            <div>
                              <span>Chunks</span>
                              {Math.ceil(selectedFile.size * (senderProgress / 100) / CHUNK_SIZE)}
                            </div>
                          </div>
                        </div>
                      )}

                      {connectionState === 'completed' && (
                        <div className="share-success">
                          <span className="share-success-icon"><ShieldCheck size={30} aria-hidden="true" /></span>
                          <h2>Transfer complete</h2>
                          <p>
                            {selectedFile.name} was chunked, streamed, and rebuilt on the other
                            device. No server copy exists.
                          </p>
                          <div className="share-actions">
                            <button
                              type="button"
                              onClick={() => {
                                cleanupConnections()
                                updateConnectionState('idle')
                                setTimeout(() => startCloudShare(), 50)
                              }}
                              className="share-primary share-primary-compact"
                            >
                              Share again
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedFile(null)
                                cleanupConnections()
                                updateConnectionState('idle')
                              }}
                              className="share-secondary"
                            >
                              Share another file
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {activeTab === 'receive' && (
                <div className="share-tab-panel" role="tabpanel">
                  {connectionState === 'idle' && (
                    <div className="share-form">
                      <div className="share-form-head">
                        <span className="share-kicker">Join a channel</span>
                        <h2>Enter the pairing details</h2>
                        <p>Ask the sender for the channel ID and the 4-digit PIN shown on their screen.</p>
                      </div>

                      <label className="share-field" htmlFor="sender-channel">
                        <span className="share-label">Sender channel ID</span>
                        <input
                          id="sender-channel"
                          type="text"
                          placeholder="e.g. fileora-7a2x…"
                          className="share-input"
                          value={targetPeerId}
                          onChange={(event) => setTargetPeerId(event.target.value)}
                          onBlur={(event) => setTargetPeerId(normalizePeerId(event.target.value))}
                        />
                      </label>

                      <label className="share-field" htmlFor="sender-pin">
                        <span className="share-label">4-digit secure PIN</span>
                        <input
                          id="sender-pin"
                          type="text"
                          placeholder="0000"
                          maxLength={4}
                          className="share-input share-pin-input"
                          value={enteredPin}
                          onChange={(event) => setEnteredPin(event.target.value)}
                        />
                      </label>

                      <button
                        type="button"
                        onClick={connectToSender}
                        disabled={!isOnline}
                        className="share-primary"
                      >
                        <Download size={17} aria-hidden="true" />
                        Connect and receive
                      </button>
                    </div>
                  )}

                  {(connectionState === 'transferring' || connectionState === 'connecting') && (
                    <div className="share-transfer">
                      <div
                        className="share-ring"
                        style={{ '--share-progress': `${receiverProgress * 3.6}deg` }}
                      >
                        <div className="share-ring-inner">
                          <strong>{receiverProgress}%</strong>
                          <span>{receiverSpeed || 'Connecting'}</span>
                        </div>
                      </div>
                      <h2>
                        {connectionState === 'connecting'
                          ? 'Authenticating the sender'
                          : 'Receiving directly'}
                      </h2>
                      <p>
                        Incoming chunks are being written to this browser only. The sender cannot
                        see anything on this device.
                      </p>

                      <div className="share-terminal">
                        <div className="share-terminal-head">// receiver diagnostics</div>
                        <div><span>Status</span>{transferStatus || 'Authenticating secure credentials'}</div>
                        {receiverSpeed && <div><span>Speed</span>{receiverSpeed}</div>}
                        {receiverEta && <div><span>Remaining</span>{receiverEta}</div>}
                      </div>
                    </div>
                  )}

                  {connectionState === 'completed' && receivedFile && (
                    <div className="share-success">
                      <span className="share-success-icon"><ShieldCheck size={30} aria-hidden="true" /></span>
                      <h2>File received</h2>
                      <p>The transfer finished and the file is ready on this device.</p>

                      <div className="share-file-card share-file-card-received">
                        <span className="share-file-icon"><FileText size={20} aria-hidden="true" /></span>
                        <div className="share-file-copy">
                          <strong>{receivedFile.name}</strong>
                          <span>{formatBytes(receivedFile.size)}</span>
                        </div>
                      </div>

                      <div className="share-actions">
                        <a
                          href={receivedFile.url}
                          download={receivedFile.name}
                          className="share-primary share-primary-compact"
                        >
                          <Download size={17} aria-hidden="true" />
                          Download local copy
                        </a>
                        <button
                          type="button"
                          onClick={async () => {
                            if (receivedFile?.opfsFileName) {
                              try {
                                const root = await navigator.storage.getDirectory()
                                await root.removeEntry(receivedFile.opfsFileName).catch(() => {})
                              } catch (error) {
                                console.warn('OPFS: Failed to delete temporary file:', error)
                              }
                            }
                            setReceivedFile(null)
                            cleanupConnections()
                            updateConnectionState('idle')
                          }}
                          className="share-secondary"
                        >
                          Receive another file
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {connectionState === 'error' && (
                <div className="share-error-reset">
                  <button
                    type="button"
                    onClick={() => {
                      cleanupConnections()
                      updateConnectionState('idle')
                    }}
                    className="share-secondary"
                  >
                    Reset channel
                  </button>
                </div>
              )}
            </div>
          </section>

          <p className="share-privacy-pill">
            <Lock size={13} aria-hidden="true" />
            Files stream browser to browser. No intermediate storage logs exist.
          </p>

          <section className="share-security" aria-labelledby="share-security-title">
            <div className="share-security-head">
              <span className="share-kicker">Trust model</span>
              <h2 id="share-security-title">Built to avoid the server.</h2>
            </div>

            <div className="share-security-grid">
              <article className="share-security-card">
                <span className="share-security-icon"><MonitorSmartphone size={18} aria-hidden="true" /></span>
                <h3>Direct by design</h3>
                <p>
                  Files move browser-to-browser over WebRTC. Fileora does not upload, store, or
                  process the content.
                </p>
              </article>
              <article className="share-security-card">
                <span className="share-security-icon"><KeyRound size={18} aria-hidden="true" /></span>
                <h3>PIN authorization</h3>
                <p>
                  Every channel has a random ID and 4-digit PIN. A receiver needs both before any
                  bytes are sent.
                </p>
              </article>
              <article className="share-security-card">
                <span className="share-security-icon"><ShieldCheck size={18} aria-hidden="true" /></span>
                <h3>Encrypted transport</h3>
                <p>
                  WebRTC data channels use DTLS and SRTP, so the stream is encrypted in transit
                  between the paired devices.
                </p>
              </article>
              <article className="share-security-card">
                <span className="share-security-icon"><Radio size={18} aria-hidden="true" /></span>
                <h3>Internet for pairing only</h3>
                <p>
                  A lightweight signaling service helps browsers find each other. File content
                  never passes through it.
                </p>
              </article>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  )
}
