'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, MeridianLogo } from '@/components/icons';

const CORE_DESKS: { href: string; label: string; icon: string }[] = [
  { href: '/', label: 'Command Desk', icon: 'bolt' },
  { href: '/brief', label: 'Daily Brief', icon: 'doc' },
  { href: '/topic/geopolitics', label: 'Geopolitics Map', icon: 'globe' },
  { href: '/upsc', label: 'Exam Radar', icon: 'upsc' },
];

const KEY_BEATS: { href: string; label: string; icon: string }[] = [
  { href: '/topic/india', label: 'India National', icon: 'india' },
  { href: '/topic/ap', label: 'Andhra & Vizag', icon: 'vizag' },
  { href: '/topic/economy', label: 'Economy & RBI', icon: 'economy' },
  { href: '/topic/defence', label: 'Defence', icon: 'defence' },
];

const MORE_BEATS: { href: string; label: string; icon: string }[] = [
  { href: '/topic/world', label: 'World Affairs', icon: 'world' },
  { href: '/topic/visakhapatnam', label: 'Visakhapatnam', icon: 'map-pin' },
  { href: '/topic/ai', label: 'AI & Chips', icon: 'ai' },
  { href: '/topic/science', label: 'Science & Space', icon: 'science' },
  { href: '/topic/environment', label: 'Climate', icon: 'environment' },
  { href: '/topic/government', label: 'Schemes & Policy', icon: 'government' },
  { href: '/topic/jobs', label: 'Exams & Jobs', icon: 'jobs' },
];

const STUDY_TOOLS: { href: string; label: string; icon: string }[] = [
  { href: '/revision', label: 'Spaced Revision', icon: 'revision' },
  { href: '/bookmarks', label: 'Saved & Analytics', icon: 'bookmark' },
  { href: '/facts', label: 'Concept Capsules', icon: 'sparkles' },
  { href: '/tools', label: 'Study Tools', icon: 'wrench' },
];

export function SidebarLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const inMoreBeat = MORE_BEATS.some((b) => pathname.startsWith(b.href));
  const [beatsExpanded, setBeatsExpanded] = useState(inMoreBeat);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <>
      <nav className="nav-section" aria-label="Primary Desks">
        <div className="nav-label">Desks</div>
        {CORE_DESKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`nav-link${isActive(item.href) ? ' active' : ''}`}
          >
            <span className="nl-icon"><Icon name={item.icon} size={16} /></span>
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>

      <nav className="nav-section" aria-label="Regional and Subject Beats">
        <div className="flex items-center justify-between">
          <div className="nav-label">Beats</div>
          <button
            type="button"
            className="nav-collapse-btn"
            onClick={() => setBeatsExpanded((v) => !v)}
            aria-expanded={beatsExpanded}
          >
            <span>{beatsExpanded ? 'Less' : 'More'}</span>
            <Icon name={beatsExpanded ? 'chevron-down' : 'chevron-right'} size={12} />
          </button>
        </div>
        {KEY_BEATS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`nav-link${isActive(item.href) ? ' active' : ''}`}
          >
            <span className="nl-icon"><Icon name={item.icon} size={16} /></span>
            <span>{item.label}</span>
          </Link>
        ))}
        {beatsExpanded &&
          MORE_BEATS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`nav-link${isActive(item.href) ? ' active' : ''}`}
            >
              <span className="nl-icon"><Icon name={item.icon} size={16} /></span>
              <span>{item.label}</span>
            </Link>
          ))}
      </nav>

      <nav className="nav-section" aria-label="Study Studio">
        <div className="nav-label">Study Studio</div>
        {STUDY_TOOLS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`nav-link${isActive(item.href) ? ' active' : ''}`}
          >
            <span className="nl-icon"><Icon name={item.icon} size={16} /></span>
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>

      <div className="sidebar-footer">
        <Link
          href="/settings"
          onClick={onNavigate}
          className={`sidebar-util-btn${pathname.startsWith('/settings') ? ' active' : ''}`}
        >
          <Icon name="settings" size={14} />
          <span>Settings</span>
        </Link>
        <Link
          href="/admin"
          onClick={onNavigate}
          className={`sidebar-util-btn${pathname.startsWith('/admin') ? ' active' : ''}`}
        >
          <Icon name="activity" size={14} />
          <span>Pipeline</span>
        </Link>
      </div>
    </>
  );
}

export function Sidebar() {
  return (
    <aside className="sidebar" aria-label="Primary navigation">
      <Link href="/" className="brand" aria-label="MERIDIAN BRIEF home">
        <span className="brand-mark"><MeridianLogo size={20} /></span>
        <span>
          <span className="brand-name">MERIDIAN <span>BRIEF</span></span>
          <span className="brand-sub">Intelligence Desk</span>
        </span>
      </Link>
      <SidebarLinks />
    </aside>
  );
}
