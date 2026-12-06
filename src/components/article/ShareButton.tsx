'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';

interface ShareProps {
  title: string;
  url: string;
  summary?: string | null;
}

export function ShareButton({ title, url, summary }: ShareProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const fullUrl = typeof window !== 'undefined' ? `${window.location.origin}${url}` : url;
  const text = `${title}${summary ? ` — ${summary}` : ''}`;

  const shareWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${fullUrl}`)}`, '_blank');
    setOpen(false);
  };

  const shareTelegram = () => {
    window.open(`https://t.me/share/url?url=${encodeURIComponent(fullUrl)}&text=${encodeURIComponent(text)}`, '_blank');
    setOpen(false);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
    } catch {
      const input = document.createElement('input');
      input.value = fullUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    setOpen(false);
  };

  const nativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text: summary ?? undefined, url: fullUrl });
      } catch {
        // user cancelled
      }
      setOpen(false);
    }
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative', display: 'inline-flex' }}>
      <button
        type="button"
        className="btn ghost"
        style={{ fontSize: 13 }}
        onClick={() => {
          if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
            void nativeShare();
          } else {
            setOpen((v) => !v);
          }
        }}
      >
        <Icon name="share" size={14} />
        <span>{copied ? 'Link Copied' : 'Share'}</span>
      </button>
      {open && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            right: 0,
            marginTop: 6,
            background: 'var(--panel)',
            border: '1px solid var(--line)',
            borderRadius: 10,
            padding: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            minWidth: 185,
            zIndex: 100,
            boxShadow: 'var(--shadow)',
          }}
        >
          <button type="button" onClick={shareWhatsApp} style={optStyle}>
            <Icon name="external" size={14} />
            <span>Share on WhatsApp</span>
          </button>
          <button type="button" onClick={shareTelegram} style={optStyle}>
            <Icon name="external" size={14} />
            <span>Share on Telegram</span>
          </button>
          <button type="button" onClick={copyLink} style={optStyle}>
            <Icon name="copy" size={14} />
            <span>Copy Direct Link</span>
          </button>
        </div>
      )}
    </div>
  );
}

const optStyle: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  color: 'var(--text-2)',
  padding: '8px 10px',
  fontSize: 13,
  cursor: 'pointer',
  textAlign: 'left',
  borderRadius: 7,
  display: 'flex',
  alignItems: 'center',
  gap: 8,
};
