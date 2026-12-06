'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon, MeridianLogo } from '@/components/icons';
import { SidebarLinks } from './Sidebar';
import { useFeedStatus } from './FeedStatus';
import { relTime, countdown } from '@/lib/utils/time';

export function Topbar() {
  const status = useFeedStatus();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const [now, setNow] = useState<number | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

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
      } else if (e.key === 'Escape') {
        setDrawerOpen(false);
        setMobileSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const applyTheme = (next: 'dark' | 'light') => {
    setTheme(next);
    localStorage.setItem('meridian-theme', next);
    document.documentElement.dataset.theme = next;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', next === 'light' ? '#f6f3ec' : '#0b0d11');
    fetch('/api/settings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ theme: next }),
    }).catch(() => {});
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = (mobileSearchOpen ? mobileInputRef.current?.value : inputRef.current?.value)?.trim();
    if (q) {
      setMobileSearchOpen(false);
      router.push(`/search?q=${encodeURIComponent(q)}`);
    }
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
    <>
      <header className="topbar">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation menu"
        >
          <Icon name="menu" size={17} />
        </button>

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
          <button
            type="button"
            className="icon-btn mobile-search-btn"
            onClick={() => {
              setMobileSearchOpen((v) => !v);
              setTimeout(() => mobileInputRef.current?.focus(), 40);
            }}
            aria-expanded={mobileSearchOpen}
            aria-label="Search current affairs"
            title="Search"
          >
            <Icon name={mobileSearchOpen ? 'x' : 'search'} size={15} />
          </button>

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

          <div className="theme-switch" role="group" aria-label="Theme switcher">
            <button
              type="button"
              className={theme === 'light' ? 'active' : ''}
              onClick={() => applyTheme('light')}
              aria-label="Light broadsheet theme"
              title="Light theme"
            >
              <Icon name="sun" size={14} />
            </button>
            <button
              type="button"
              className={theme === 'dark' ? 'active' : ''}
              onClick={() => applyTheme('dark')}
              aria-label="Dark obsidian theme"
              title="Dark theme"
            >
              <Icon name="moon" size={14} />
            </button>
          </div>
        </div>
      </header>

      {mobileSearchOpen && (
        <form className="mobile-search-bar" role="search" onSubmit={submit}>
          <Icon name="search" size={14} />
          <input
            ref={mobileInputRef}
            type="search"
            placeholder="Search stories, countries, GS papers…"
            aria-label="Search current affairs"
          />
          <button type="submit" className="btn primary" style={{ padding: '6px 12px', fontSize: 12 }}>
            Go
          </button>
        </form>
      )}

      {drawerOpen && (
        <div
          className="drawer-backdrop"
          onClick={() => setDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between" style={{ paddingBottom: 10, borderBottom: '1px solid var(--line-soft)' }}>
              <Link href="/" className="flex items-center gap-2" onClick={() => setDrawerOpen(false)}>
                <span className="brand-mark"><MeridianLogo size={18} /></span>
                <span>
                  <span className="brand-name">MERIDIAN <span>BRIEF</span></span>
                  <span className="brand-sub">Intelligence Desk</span>
                </span>
              </Link>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
              >
                <Icon name="x" size={15} />
              </button>
            </div>
            <SidebarLinks onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
