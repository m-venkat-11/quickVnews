'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, MeridianLogo } from '@/components/icons';

const PRIMARY: { href: string; label: string; icon: string }[] = [
  { href: '/', label: 'Command Desk', icon: 'bolt' },
  { href: '/brief', label: 'Daily Brief', icon: 'doc' },
  { href: '/topic/geopolitics', label: 'Geopolitics Map', icon: 'globe' },
  { href: '/topic/india', label: 'India National', icon: 'india' },
  { href: '/topic/world', label: 'World Affairs', icon: 'world' },
  { href: '/topic/ap', label: 'Andhra Pradesh', icon: 'ap' },
  { href: '/topic/visakhapatnam', label: 'Visakhapatnam', icon: 'vizag' },
];

const DOMAINS: { href: string; label: string; icon: string }[] = [
  { href: '/topic/economy', label: 'Economy & RBI', icon: 'economy' },
  { href: '/topic/ai', label: 'AI & Chips', icon: 'ai' },
  { href: '/topic/science', label: 'Science & Space', icon: 'science' },
  { href: '/topic/defence', label: 'Defence', icon: 'defence' },
  { href: '/topic/environment', label: 'Climate', icon: 'environment' },
  { href: '/topic/government', label: 'Schemes & Policy', icon: 'government' },
  { href: '/topic/jobs', label: 'Exams & Jobs', icon: 'jobs' },
];

const STUDY: { href: string; label: string; icon: string }[] = [
  { href: '/upsc', label: 'Exam Radar', icon: 'upsc' },
  { href: '/revision', label: 'Spaced Revision', icon: 'revision' },
  { href: '/bookmarks', label: 'Saved & Analytics', icon: 'bookmark' },
  { href: '/facts', label: 'Concept Capsules', icon: 'sparkles' },
  { href: '/tools', label: 'Study Tools', icon: 'wrench' },
];

export function SidebarLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <>
      <nav className="nav-section" aria-label="Intelligence Desks">
        <div className="nav-label">Briefings</div>
        {PRIMARY.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`nav-link${isActive(item.href) ? ' active' : ''}`}
          >
            <span className="nl-icon"><Icon name={item.icon} size={16} /></span>
            {item.label}
          </Link>
        ))}
      </nav>

      <nav className="nav-section" aria-label="Subject Domains">
        <div className="nav-label">Domains</div>
        {DOMAINS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`nav-link${isActive(item.href) ? ' active' : ''}`}
          >
            <span className="nl-icon"><Icon name={item.icon} size={16} /></span>
            {item.label}
          </Link>
        ))}
      </nav>

      <nav className="nav-section" aria-label="Study and System" style={{ marginTop: 'auto' }}>
        <div className="nav-label">Preparation</div>
        {STUDY.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`nav-link${isActive(item.href) ? ' active' : ''}`}
          >
            <span className="nl-icon"><Icon name={item.icon} size={16} /></span>
            {item.label}
          </Link>
        ))}
        <div className="nav-label" style={{ marginTop: 6 }}>System</div>
        <Link
          href="/settings"
          onClick={onNavigate}
          className={`nav-link${pathname.startsWith('/settings') ? ' active' : ''}`}
        >
          <span className="nl-icon"><Icon name="settings" size={16} /></span>
          Preferences
        </Link>
        <Link
          href="/admin"
          onClick={onNavigate}
          className={`nav-link${pathname.startsWith('/admin') ? ' active' : ''}`}
        >
          <span className="nl-icon"><Icon name="activity" size={16} /></span>
          Pipeline Health
        </Link>
      </nav>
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
