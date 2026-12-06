import React, { useState } from 'react';
import {
  FiX,
  FiCopy,
  FiCheck,
  FiExternalLink,
  FiSmartphone,
  FiShare2,
} from 'react-icons/fi';

const QrCodeModal = ({ isOpen, onClose, targetUrl }) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const url = targetUrl || `${window.location.origin}/events`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=10&data=${encodeURIComponent(url)}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(10, 15, 30, 0.85)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '20px',
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#1e293b',
          border: '1px solid #334155',
          borderRadius: '16px',
          maxWidth: '440px',
          width: '100%',
          padding: '28px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
          position: 'relative',
          textAlign: 'center',
          color: '#f8fafc',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            background: 'transparent',
            border: 'none',
            color: '#94a3b8',
            fontSize: '1.2rem',
            cursor: 'pointer',
            padding: '4px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '6px',
          }}
          title="Close"
        >
          <FiX />
        </button>

        {/* Title */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: '#38bdf8', marginBottom: '8px' }}>
          <FiSmartphone size={20} />
          <span style={{ fontSize: '0.85rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1px' }}>
            Event QR Access
          </span>
        </div>
        <h2 style={{ fontSize: '1.4rem', fontWeight: 700, margin: '0 0 8px 0', color: '#f8fafc' }}>
          Scan to Open User Panel
        </h2>
        <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: '0 0 20px 0', lineHeight: 1.5 }}>
          Scan with your mobile camera or barcode reader to open the live event list & registration catalog. No login needed!
        </p>

        {/* QR Code Frame */}
        <div
          style={{
            background: '#ffffff',
            padding: '16px',
            borderRadius: '12px',
            display: 'inline-block',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
            marginBottom: '20px',
          }}
        >
          <img
            src={qrCodeUrl}
            alt="Event Portal QR Code"
            style={{ width: '220px', height: '220px', display: 'block', borderRadius: '4px' }}
            onError={(e) => {
              // Fallback placeholder if offline
              e.target.style.display = 'none';
              e.target.parentElement.innerHTML = `
                <div style="width: 220px; height: 220px; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #0f172a; color: #38bdf8; border-radius: 8px; font-family: monospace; font-size: 12px; padding: 10px; text-align: center;">
                  <span style="font-size: 28px; margin-bottom: 8px;">📱</span>
                  <strong>User Panel URL:</strong>
                  <span style="word-break: break-all; color: #94a3b8; margin-top: 6px;">${url}</span>
                </div>
              `;
            }}
          />
        </div>

        {/* URL Box with Copy Button */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            background: 'rgba(15, 23, 42, 0.8)',
            border: '1px solid #334155',
            borderRadius: '8px',
            padding: '8px 12px',
            marginBottom: '16px',
            gap: '8px',
          }}
        >
          <input
            type="text"
            readOnly
            value={url}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#cbd5e1',
              fontSize: '0.82rem',
              flex: 1,
              outline: 'none',
            }}
          />
          <button
            onClick={handleCopy}
            style={{
              background: copied ? 'rgba(16, 185, 129, 0.2)' : 'rgba(56, 189, 248, 0.15)',
              border: `1px solid ${copied ? 'rgba(16, 185, 129, 0.4)' : 'rgba(56, 189, 248, 0.3)'}`,
              color: copied ? '#34d399' : '#38bdf8',
              borderRadius: '6px',
              padding: '6px 12px',
              fontSize: '0.78rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              transition: 'all 0.2s',
            }}
          >
            {copied ? <><FiCheck /> Copied</> : <><FiCopy /> Copy</>}
          </button>
        </div>

        {/* Direct Open in New Tab Button */}
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.82rem',
            color: '#38bdf8',
            textDecoration: 'none',
            fontWeight: 500,
          }}
        >
          <FiExternalLink /> Open User Panel directly in new window
        </a>
      </div>
    </div>
  );
};

export default QrCodeModal;
