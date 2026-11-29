import { useState, useEffect } from 'react';
import Modal from '../common/Modal';
import { fetchBlobWithAuth } from '../../services/api';
import { DownloadIcon, ExternalLinkIcon } from './AdminIcons';

const DocumentViewer = ({ isOpen, onClose, title, documentUrl, docType, documentType, fileName }) => {
  const effectiveDocType = docType || documentType;
  const [zoom, setZoom] = useState(1);
  const [blobUrl, setBlobUrl] = useState(null);
  const [blobMimeType, setBlobMimeType] = useState('');
  const [isPdf, setIsPdf] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isOpen || !documentUrl) {
      return;
    }

    let active = true;
    let currentBlobUrl = null;

    Promise.resolve().then(async () => {
      if (!active) return;
      try {
        setLoading(true);
        setError(null);
        setBlobUrl(null);
        setZoom(1);

        const { blob, contentType } = await fetchBlobWithAuth(documentUrl);
        currentBlobUrl = URL.createObjectURL(blob);

        if (!active) {
          URL.revokeObjectURL(currentBlobUrl);
          return;
        }

        setBlobUrl(currentBlobUrl);
        setBlobMimeType(contentType || '');
        setIsPdf(
          contentType.toLowerCase().includes('pdf') ||
          Boolean(effectiveDocType && effectiveDocType.toLowerCase().includes('pdf'))
        );
      } catch (err) {
        if (active) {
          console.error('DocumentViewer load error:', err);
          setError(err.message || 'Could not load the requested document.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    });

    return () => {
      active = false;
      if (currentBlobUrl) {
        URL.revokeObjectURL(currentBlobUrl);
      }
    };
  }, [isOpen, documentUrl, effectiveDocType]);

  if (!isOpen) return null;

  const handleClose = () => {
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
      setBlobUrl(null);
    }
    onClose();
  };

  const downloadExt = isPdf
    ? 'pdf'
    : blobMimeType.toLowerCase().includes('jpeg') || blobMimeType.toLowerCase().includes('jpg')
      ? 'jpg'
      : 'png';
  const resolvedDownloadName = fileName && /\.[a-z0-9]+$/i.test(fileName)
    ? fileName
    : `${fileName || 'document'}.${downloadExt}`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={title || `Verification Document (${effectiveDocType?.toUpperCase() || 'Doc'})`}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        {/* Controls Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.5rem',
            borderBottom: '1px solid #C0C0C0',
            paddingBottom: '0.65rem'
          }}
        >
          <span style={{ fontSize: '0.75rem', color: '#0A192F', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Document Type: <strong style={{ color: '#000000' }}>{effectiveDocType?.toUpperCase() || 'FILE'}</strong>
          </span>

          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
            {!isPdf && blobUrl && !loading && !error && (
              <>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                  style={{
                    padding: '0.28rem 0.6rem',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    backgroundColor: '#FFFFFF',
                    color: '#000000',
                    border: '1px solid #C0C0C0',
                    borderRadius: '4px',
                    cursor: 'pointer'
                  }}
                >
                  Zoom -
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  style={{
                    padding: '0.28rem 0.6rem',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    backgroundColor: '#FFFFFF',
                    color: '#000000',
                    border: '1px solid #C0C0C0',
                    borderRadius: '4px',
                    cursor: 'pointer'
                  }}
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))}
                  style={{
                    padding: '0.28rem 0.6rem',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    backgroundColor: '#FFFFFF',
                    color: '#000000',
                    border: '1px solid #C0C0C0',
                    borderRadius: '4px',
                    cursor: 'pointer'
                  }}
                >
                  Zoom +
                </button>
              </>
            )}

            {blobUrl && !loading && !error && (
              <>
                <a
                  href={blobUrl}
                  download={resolvedDownloadName}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.3rem 0.65rem',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    backgroundColor: '#FFFFFF',
                    color: '#000000',
                    border: '1px solid #C0C0C0',
                    borderRadius: '4px',
                    textDecoration: 'none'
                  }}
                >
                  <DownloadIcon size={12} />
                  <span>Download</span>
                </a>

                <a
                  href={blobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.3rem 0.65rem',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    backgroundColor: '#0A192F',
                    color: '#FFFFFF',
                    border: '1px solid #0A192F',
                    borderRadius: '4px',
                    textDecoration: 'none'
                  }}
                >
                  <span>Open in Tab</span>
                  <ExternalLinkIcon size={12} />
                </a>
              </>
            )}
          </div>
        </div>

        {/* Content Viewer Body */}
        <div
          style={{
            minHeight: '340px',
            maxHeight: '520px',
            overflow: 'auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#FFFFFF',
            borderRadius: '4px',
            padding: '1rem',
            border: '1px solid #C0C0C0',
            position: 'relative'
          }}
        >
          {loading ? (
            <div style={{ textAlign: 'center', color: '#0A192F' }}>
              <div
                style={{
                  display: 'inline-block',
                  width: '24px',
                  height: '24px',
                  border: '2px solid #0A192F',
                  borderTopColor: 'transparent',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite',
                  marginBottom: '0.5rem'
                }}
              />
              <p style={{ margin: 0, fontSize: '0.8125rem', color: '#000000' }}>
                Fetching document from secure storage...
              </p>
            </div>
          ) : error ? (
            <div style={{ textAlign: 'center', color: '#000000', padding: '1rem' }}>
              <p style={{ margin: '0 0 0.25rem 0', fontWeight: 700, fontSize: '0.875rem', color: '#0A192F' }}>
                Unable to Preview Document
              </p>
              <p style={{ margin: 0, fontSize: '0.75rem', color: '#000000' }}>{error}</p>
            </div>
          ) : !blobUrl ? (
            <div style={{ textAlign: 'center', color: '#0A192F' }}>
              <p style={{ margin: 0, fontWeight: 500, fontSize: '0.8125rem' }}>No document available to preview.</p>
            </div>
          ) : isPdf ? (
            <iframe
              src={blobUrl}
              title={title || 'Document Viewer'}
              style={{
                width: '100%',
                height: '460px',
                border: '1px solid #C0C0C0',
                borderRadius: '4px',
                backgroundColor: '#FFFFFF'
              }}
            />
          ) : (
            <img
              src={blobUrl}
              alt={title || 'Verification Document'}
              style={{
                maxWidth: '100%',
                maxHeight: '440px',
                transform: `scale(${zoom})`,
                transition: 'transform 0.15s ease',
                borderRadius: '4px',
                border: '1px solid #C0C0C0',
                objectFit: 'contain'
              }}
            />
          )}
        </div>
      </div>
    </Modal>
  );
};

export default DocumentViewer;
