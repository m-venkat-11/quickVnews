'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon, MeridianLogo } from '@/components/icons';
import { useFeedStatus } from './FeedStatus';
import { relTime, countdown } from '@/lib/utils/time';

export function Topbar() {
  const status = useFeedStatus();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [now, setNow] = useState<number | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 15_000);
    const stored = localStorage.getItem('meridian-theme') || localStorage.getItem('prism-theme');
    if (stored === 'light' || stored === 'dark') setTheme(stored);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || e.key === '/') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('meridian-theme', next);
    document.documentElement.dataset.theme = next;
    fetch('/api/settings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ theme: next }),
    }).catch(() => {});
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = inputRef.current?.value.trim();
    if (q) router.push(`/search?q=${encodeURIComponent(q)}`);
  };

  const lastRef = status.lastLiveUpdated ?? status.lastUpdated;
  const nextIn = now ? status.nextSyncAt - now : status.syncIntervalMinutes * 60_000;
  const dotClass = status.syncing
    ? 'syncing'
    : status.liveArticles === 0
    ? 'demo'
    : status.stale
    ? 'stale'
    : 'live';

  const statusLabel = status.syncing
    ? 'Syncing feeds…'
    : status.syncMessage
    ? status.syncMessage
    : status.liveArticles === 0
    ? 'Sample Mode'
    : lastRef
    ? `Live · ${relTime(lastRef, now ?? Date.now())}`
    : 'Live Ready';

  return (
    <header className="topbar">
      <Link href="/" className="brand-mobile" aria-label="MERIDIAN BRIEF home">
        <span className="brand-mark"><MeridianLogo size={17} /></span>
        <span className="brand-name" style={{ fontSize: 12 }}>MERIDIAN</span>
      </Link>

      <form className="topbar-search" role="search" onSubmit={submit}>
        <span className="ts-icon"><Icon name="search" size={14} /></span>
        <input
          ref={inputRef}
          type="search"
          placeholder="Search dispatches, countries, GS papers…"
          aria-label="Search current affairs"
        />
        <kbd>/</kbd>
      </form>

      <div className="topbar-right">
        <div
          className="sync-pill"
          title={lastRef ? `Last sync: ${relTime(lastRef)} · Auto-sync every ${status.syncIntervalMinutes}m` : 'Automatic live sync active'}
        >
          <span className={`sync-dot ${dotClass}`} />
          <span>{statusLabel}</span>
          {!status.syncing && !status.syncMessage && now !== null && (
            <span className="muted">· {countdown(nextIn)}</span>
          )}
        </div>

        <button
          type="button"
          className="sync-btn"
          onClick={() => void status.triggerSync()}
          disabled={status.syncing}
          title="Fetch latest RSS and official wires now"
        >
          <Icon name="refresh" size={13} className={status.syncing ? 'spin' : undefined} />
          <span>{status.syncing ? 'Syncing' : 'Sync'}</span>
        </button>

        <Link href="/settings" className="focus-pill" title="Active exam & location personalization">
          <Icon name="upsc" size={13} />
          <span>{status.focusLabel}</span>
        </Link>

        <Link href="/bookmarks" className="icon-btn" aria-label="Saved & Analytics" title="Saved & Analytics">
          <Icon name="bookmark" size={15} />
          {status.savedCount > 0 && <span className="count-dot">{status.savedCount}</span>}
        </Link>

        <button
          type="button"
          className="icon-btn"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          title="Toggle theme"
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
        </button>
      </div>
    </header>
  );
}
