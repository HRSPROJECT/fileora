import React, { useState, useEffect } from 'react';
import { Download, Shield, Settings, FileImage, ArrowLeft, Trash2, CheckCircle2, Share, Share2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import JSZip from 'jszip';
import { compressImage, extensionForType, formatBytes, mimeForFormat, downloadBlob } from '../../utils/imageUtils';
import { useShare } from '../../context/ShareContext';
import ContinueWithPanel from '../shared/ContinueWithPanel';
import { blobToHandoffFile } from '../../utils/workflowEngine';
import ImageComparisonSlider from './ImageComparisonSlider';

const Workspace = ({ files, setFiles, onReset }) => {
  const navigate = useNavigate();
  const { setFileToShare } = useShare();
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  
  // Global Settings
  const [format, setFormat] = useState('Original');
  const [quality, setQuality] = useState(80);
  const [scale, setScale] = useState(100);
  const [targetKB, setTargetKB] = useState('');
  const [maxWidth, setMaxWidth] = useState('');
  
  const [results, setResults] = useState({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [processingErrors, setProcessingErrors] = useState({});
  const [fileStatus, setFileStatus] = useState({});
  const activeUrlsRef = React.useRef([]);

  const revokeResultUrls = (urls) => {
    urls.forEach((url) => {
      if (url) URL.revokeObjectURL(url);
    });
  };

  useEffect(() => {
    return () => {
      revokeResultUrls(activeUrlsRef.current);
      activeUrlsRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!files || files.length === 0) return;

    let isMounted = true;

    const processQueue = async () => {
      setIsProcessing(true);
      setProgress(0);
      const q = quality / 100;
      const targetBytes = Number(targetKB) > 0 ? Number(targetKB) * 1024 : 0;
      const maxWidthPx = Number(maxWidth) > 0 ? Number(maxWidth) : 0;

      const newResults = {};
      const newStatus = {};
      const newErrors = {};
      const runUrls = [];

      for (let i = 0; i < files.length; i++) {
        if (!isMounted) break;
        newStatus[i] = 'processing';
        setFileStatus({ ...newStatus });
        try {
          const res = await compressImage(files[i], format, q, scale, { targetBytes, maxWidth: maxWidthPx });
          if (!isMounted) {
            revokeResultUrls([res?.originalUrl, res?.optimizedUrl]);
            break;
          }
          if (res?.originalUrl) runUrls.push(res.originalUrl);
          if (res?.optimizedUrl) runUrls.push(res.optimizedUrl);
          newResults[i] = res;
          newStatus[i] = 'done';
        } catch (error) {
          if (!isMounted) break;
          console.error(`Failed to compress ${files[i].name}`, error);
          newErrors[i] = error?.message || 'Compression failed';
          newStatus[i] = 'error';
          newResults[i] = null;
        }
        if (!isMounted) break;
        setProgress(Math.round(((i + 1) / files.length) * 100));
        setFileStatus({ ...newStatus });
        setProcessingErrors({ ...newErrors });
      }

      if (isMounted) {
        const previousUrls = activeUrlsRef.current;
        activeUrlsRef.current = runUrls;
        setResults(newResults);
        setIsProcessing(false);
        setProgress(100);
        revokeResultUrls(previousUrls);
      } else {
        revokeResultUrls(runUrls);
      }
    };
    
    // Debounce processing to avoid thrashing on slider change
    const timeoutId = setTimeout(() => {
      processQueue();
    }, 600);

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
    };
  }, [files, format, quality, scale, targetKB, maxWidth]);

  const successfulResults = React.useMemo(() =>
    Object.keys(results).filter(i => results[i]?.blob && !processingErrors[i]).map(Number),
  [results, processingErrors]);

  const getOutputFilename = (sourceFile, res) => {
    const nameWithoutExt = sourceFile.name.substring(0, sourceFile.name.lastIndexOf('.')) || sourceFile.name;
    const ext = extensionForType(res?.format || res?.blob?.type || mimeForFormat(format));
    return `${nameWithoutExt}-optimized.${ext}`;
  };

  const handleDownloadAll = async () => {
    if (successfulResults.length === 0) return;

    // Single file: download the image directly. Only batches need a ZIP.
    if (successfulResults.length === 1) {
      const index = successfulResults[0];
      const res = results[index];
      const file = files[index];
      if (!res?.blob || !file) return;
      downloadBlob(res.blob, getOutputFilename(file, res));
      return;
    }

    const zip = new JSZip();
    successfulResults.forEach(index => {
      const res = results[index];
      const file = files[index];
      if (res && res.blob) {
        zip.file(getOutputFilename(file, res), res.blob);
      }
    });

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(zipBlob, `fileora-optimized-batch.zip`);
  };

  const removeFile = (indexToRemove, e) => {
    e.stopPropagation();
    const newFiles = files.filter((_, i) => i !== indexToRemove);
    if (newFiles.length === 0) {
      onReset();
    } else {
      setFiles(newFiles);
      if (activeFileIndex === indexToRemove) {
        setActiveFileIndex(Math.max(0, indexToRemove - 1));
      } else if (activeFileIndex > indexToRemove) {
        setActiveFileIndex(activeFileIndex - 1);
      }
    }
  };

  const handleShareActiveFile = async () => {
    const res = results[activeFileIndex];
    const file = files[activeFileIndex];
    if (!res || !res.blob) return;

    const filename = getOutputFilename(file, res);
    
    const shareFile = new File([res.blob], filename, { type: res.blob.type });

    if (navigator.canShare && navigator.canShare({ files: [shareFile] })) {
      try {
        await navigator.share({
          title: filename,
          files: [shareFile]
        });
      } catch (err) {
        console.error('Share failed', err);
      }
    } else {
      try {
        const clipboardItem = new window.ClipboardItem({
          [res.blob.type]: res.blob
        });
        await navigator.clipboard.write([clipboardItem]);
        alert("Image copied to clipboard!");
      } catch (err) {
        console.error('Clipboard copy failed', err);
        alert("Direct file sharing is not supported on this browser. Please download the image instead.");
      }
    }
  };

  const [isSharing, setIsSharing] = useState(false);

  const handleShareDirectly = async () => {
    if (successfulResults.length === 0) return;
    setIsSharing(true);
    try {
      let finalBlob;
      let finalName;

      if (successfulResults.length === 1) {
        const idx = successfulResults[0];
        const res = results[idx];
        const file = files[idx];
        if (!res || !res.blob || !file) return;
        finalBlob = res.blob;
        finalName = getOutputFilename(file, res);
      } else {
        const zip = new JSZip();
        successfulResults.forEach(index => {
          const res = results[index];
          const file = files[index];
          if (res && res.blob && file) {
            zip.file(getOutputFilename(file, res), res.blob);
          }
        });
        finalBlob = await zip.generateAsync({ type: 'blob' });
        finalName = `fileora-optimized-batch.zip`;
      }

      const fileObj = new File([finalBlob], finalName, { type: finalBlob.type || 'application/octet-stream' });
      setFileToShare(fileObj);
      navigate('/share');
    } catch (err) {
      console.error('P2P Share preparation failed', err);
    } finally {
      setIsSharing(false);
    }
  };

  const activeResult = results[activeFileIndex];

  const buildHandoffFile = (index) => {
    const res = results[index];
    const source = files[index];
    if (!res?.blob || !source) return null;
    return blobToHandoffFile(res.blob, getOutputFilename(source, res), res.blob.type);
  };

  const getActiveHandoffFile = () => {
    if (processingErrors[activeFileIndex]) return null;
    return buildHandoffFile(activeFileIndex);
  };

  const getAllHandoffFiles = () =>
    successfulResults
      .map((index) => buildHandoffFile(index))
      .filter(Boolean);

  const totals = React.useMemo(() => {
    let orig = 0;
    let opt = 0;
    let count = 0;
    Object.keys(results).forEach(key => {
      const res = results[key];
      const idx = Number(key);
      if (res && res.optimizedSize && !processingErrors[idx]) {
        orig += res.originalSize;
        opt += res.optimizedSize;
        count++;
      }
    });
    return {
      original: orig,
      optimized: opt,
      savings: orig ? ((orig - opt) / orig) * 100 : 0,
      count
    };
  }, [results, processingErrors]);

  return (
    <div className="container animate-fade-in" style={{ paddingBottom: '4rem', paddingTop: '1.5rem' }}>
      
      <div className="workspace-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
          <button onClick={onReset} className="btn btn-ghost" style={{ padding: '0.5rem', flexShrink: 0 }}>
            <ArrowLeft size={20} />
          </button>
          <h2 style={{ fontSize: 'clamp(1.1rem, 3.5vw, 1.5rem)', fontWeight: 600, color: 'var(--text-primary)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Optimization Workspace</h2>
        </div>
        <div className="badge" style={{ flexShrink: 0 }}>
          <Shield size={14} style={{ marginRight: '0.25rem' }} /> Local Batch Processing
        </div>
      </div>

      <div className="workspace-grid">
        
        {/* Left Column: Canvas + Queue */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          {/* Main Canvas Area */}
          <div className="card compress-canvas" style={{ minHeight: '280px', height: 'max(40vh, 280px)', maxHeight: '600px', padding: '0.75rem', display: 'flex', flexDirection: 'column' }}>
            {isProcessing && !activeResult ? (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-tertiary)' }}>
                <div style={{ marginBottom: '1rem' }}>Processing batch queue ({progress}%)...</div>
                <div style={{ width: '60%', height: '4px', backgroundColor: 'var(--bg-tertiary)', borderRadius: '2px', overflow: 'hidden' }}>
                  <div style={{ width: `${progress}%`, height: '100%', backgroundColor: 'var(--accent-primary)', transition: 'width 0.2s' }}></div>
                </div>
              </div>
            ) : activeResult ? (
              <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
                <ImageComparisonSlider 
                  originalUrl={activeResult.originalUrl} 
                  optimizedUrl={activeResult.optimizedUrl} 
                  originalSize={activeResult.originalSize}
                  optimizedSize={activeResult.optimizedSize}
                  key={activeFileIndex} // force re-render when switching images to reset slider
                />
              </div>
            ) : (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-tertiary)' }}>
                Processing image...
              </div>
            )}
          </div>

          {/* Batch Queue List */}
          <div className="card" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Batch Queue ({files.length} items)
              </label>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                Select an item to preview
              </div>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '220px', overflowY: 'auto', paddingRight: '0.5rem' }}>
              {files.map((file, index) => {
                const res = results[index];
                const isActive = activeFileIndex === index;
                const status = fileStatus[index] || 'pending';
                const hasError = processingErrors[index];
                const statusDot = (
                  <span style={{
                    width: '8px', height: '8px', borderRadius: '50%', display: 'inline-block', flexShrink: 0,
                    backgroundColor: status === 'done' ? 'var(--success)'
                      : status === 'error' ? 'var(--danger)'
                      : status === 'processing' ? 'var(--accent-primary)'
                      : 'var(--text-tertiary)',
                    animation: status === 'processing' ? 'pulse 1s infinite' : 'none'
                  }} />
                );
                return (
                  <div 
                    key={index}
                    onClick={() => setActiveFileIndex(index)}
                    style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: '1rem', 
                      padding: '0.75rem', 
                      backgroundColor: isActive ? 'var(--bg-tertiary)' : 'var(--bg-primary)', 
                      borderRadius: 'var(--radius-md)', 
                      border: `1px solid ${isActive ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      opacity: hasError ? 0.6 : 1
                    }}
                  >
                    {statusDot}
                    <FileImage size={20} color={isActive ? 'var(--accent-primary)' : 'var(--text-tertiary)'} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '0.875rem', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: 'var(--text-primary)' }}>
                        {file.name}
                        {hasError && (
                          <span style={{ marginLeft: '0.5rem', fontSize: '0.7rem', color: 'var(--danger)' }}>failed</span>
                        )}
                      </div>
                      {status === 'processing' && !res ? (
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginTop: '2px' }}>
                          <span style={{ color: 'var(--text-tertiary)' }}>
                            Compressing {Math.round(progress)}%...
                          </span>
                          <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
                            {Math.round(progress)}%
                          </span>
                        </div>
                      ) : res ? (
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                          <span style={{ color: 'var(--text-secondary)' }}>
                            {formatBytes(res.originalSize)} → <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>{formatBytes(res.optimizedSize)}</span>
                          </span>
                          <span style={{ color: res.savings >= 0 ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
                            {res.savings >= 0 ? '-' : '+'}{Math.abs(res.savings).toFixed(1)}%
                          </span>
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>Waiting...</div>
                      )}
                      {hasError && (
                        <div style={{ fontSize: '0.7rem', color: 'var(--danger)', marginTop: '2px' }}>
                          {processingErrors[index]}
                        </div>
                      )}
                    </div>
                    
                    <button 
                      onClick={(e) => removeFile(index, e)}
                      style={{ padding: '0.5rem', color: 'var(--text-tertiary)', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0 }}
                      onMouseOver={(e) => e.currentTarget.style.color = 'var(--danger)'}
                      onMouseOut={(e) => e.currentTarget.style.color = 'var(--text-tertiary)'}
                      title="Remove from queue"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sidebar Controls */}
        <div className="workspace-sidebar" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          <div className="card" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              <Settings size={18} /> Global Batch Settings
            </div>
            
            {totals.count > 0 && (
              <div style={{ padding: '0.75rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', marginBottom: '1.5rem', fontSize: '0.875rem' }}>
                {Object.keys(processingErrors).length > 0 && (
                  <div style={{ color: 'var(--danger)', fontSize: '0.75rem', marginBottom: '0.5rem', fontWeight: 500 }}>
                    {Object.keys(processingErrors).length} file(s) failed to compress
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                  <span>Total Size ({totals.count} files)</span>
                  <span>{formatBytes(totals.original)} → <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>{formatBytes(totals.optimized)}</span></span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                  <span>{totals.savings >= 0 ? 'Total Savings' : 'Total Size Change'}</span>
                  <span style={{ color: totals.savings >= 0 ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
                    {totals.savings >= 0
                      ? `-${Math.abs(totals.savings).toFixed(1)}% smaller`
                      : `+${Math.abs(totals.savings).toFixed(1)}% larger`}
                  </span>
                </div>
              </div>
            )}

            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
              These settings will be applied to all {files.length} files in your batch queue instantly.
            </p>
            
            {/* Quick Presets */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Quick Presets
              </label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    setFormat('JPEG');
                    setQuality(60);
                    setScale(85);
                  }}
                  className="preset-btn"
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    backgroundColor: 'var(--bg-tertiary)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  WhatsApp Preset
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormat('WebP');
                    setQuality(75);
                    setScale(100);
                  }}
                  className="preset-btn"
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    backgroundColor: 'var(--bg-tertiary)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  HD WebP
                </button>
              </div>
            </div>

            {/* Format Toggle */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Output Format
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(72px, 1fr))', gap: '0.5rem', background: 'var(--bg-tertiary)', padding: '0.25rem', borderRadius: 'var(--radius-lg)' }}>
                {['Original', 'WebP', 'JPEG', 'PNG', 'AVIF'].map(fmt => (
                  <button
                    key={fmt}
                    onClick={() => setFormat(fmt)}
                    style={{
                      padding: '0.5rem',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '0.875rem',
                      fontWeight: 500,
                      backgroundColor: format === fmt ? 'var(--bg-secondary)' : 'transparent',
                      color: format === fmt ? 'var(--text-primary)' : 'var(--text-secondary)',
                      boxShadow: format === fmt ? 'var(--shadow-sm)' : 'none',
                      transition: 'all var(--transition-fast)'
                    }}
                  >
                    {fmt}
                  {fmt === 'AVIF' && (
                    <span style={{ display: 'block', fontSize: '0.6rem', color: 'var(--text-tertiary)', marginTop: '2px' }}>beta</span>
                  )}
                  </button>
                ))}
              </div>
              <p style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', marginTop: '0.5rem' }}>
                “Original” keeps each file’s format. AVIF uses canvas encoding.
              </p>
            </div>

            {/* Target size + max width */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem', marginBottom: '1.5rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Target size (KB, optional)
                <input
                  type="number"
                  min="10"
                  inputMode="numeric"
                  placeholder="Auto (e.g. 100)"
                  value={targetKB}
                  onChange={(e) => setTargetKB(e.target.value)}
                  style={{ minHeight: '44px', padding: '0 0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '16px' }}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Max width (px, optional)
                <input
                  type="number"
                  min="1"
                  inputMode="numeric"
                  placeholder="Keep original width"
                  value={maxWidth}
                  onChange={(e) => setMaxWidth(e.target.value)}
                  style={{ minHeight: '44px', padding: '0 0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '16px' }}
                />
              </label>
            </div>

            {/* Scale / Resize Slider */}
            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Image Scale (Resize)
                </label>
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-primary)' }}>{scale}%</span>
              </div>
              <input 
                type="range" 
                min="10" 
                max="100" 
                step="5"
                value={scale} 
                onChange={(e) => setScale(parseInt(e.target.value))}
                className="slider"
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem', fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                <span>10%</span>
                <span>Original</span>
              </div>
            </div>

            {/* Quality Slider */}
            {format !== 'PNG' && (
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Compression Quality
                  </label>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-primary)' }}>{quality}%</span>
                </div>
                <input 
                  type="range" 
                  min="1" 
                  max="100" 
                  value={quality} 
                  onChange={(e) => setQuality(parseInt(e.target.value))}
                  className="slider"
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem', fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                  <span>Smallest File</span>
                  <span>Highest Quality</span>
                </div>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button 
                className="btn btn-primary btn-gradient" 
                style={{ flex: 1, padding: '1rem', fontSize: '1rem', borderRadius: 'var(--radius-lg)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', background: 'linear-gradient(to right, var(--accent-primary), var(--accent-hover))', color: '#fff', fontWeight: 'bold' }}
                onClick={handleDownloadAll}
                disabled={successfulResults.length === 0 || isProcessing}
              >
                {isProcessing ? (
                  <span>Processing...</span>
                ) : (
                  <>
                    <Download size={20} /> {successfulResults.length > 1 ? `Download ZIP (${successfulResults.length} files)` : 'Download Image'}
                  </>
                )}
              </button>
              
              <button 
                className="btn btn-secondary" 
                style={{ padding: '1rem', borderRadius: 'var(--radius-lg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-primary)' }}
                onClick={handleShareActiveFile}
                disabled={!activeResult || isProcessing || !!processingErrors[activeFileIndex]}
                title="Share active image"
              >
                <Share size={20} />
              </button>
            </div>
            
            {successfulResults.length > 0 && !isProcessing && (
              <button 
                className="btn btn-secondary" 
                style={{ 
                  padding: '1rem', 
                  fontSize: '1rem', 
                  borderRadius: 'var(--radius-lg)', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  gap: '8px',
                  cursor: 'pointer',
                  fontWeight: 600
                }}
                onClick={handleShareDirectly}
                disabled={isSharing}
              >
                <Share2 size={20} style={{ color: 'var(--accent-primary)' }} />
                <span>{isSharing ? 'Preparing Share...' : (successfulResults.length > 1 ? `Share ${successfulResults.length} files (P2P)` : 'Share Directly (P2P)')}</span>
              </button>
            )}

            <ContinueWithPanel
              sourceToolId="compress"
              file={files.length === 1 ? getActiveHandoffFile() : null}
              files={files.length > 1 ? getAllHandoffFiles() : null}
              restoreFiles={files}
              disabled={successfulResults.length === 0 || isProcessing}
            />
          </div>

        </div>
      </div>
    </div>
  );
};

export default Workspace;
