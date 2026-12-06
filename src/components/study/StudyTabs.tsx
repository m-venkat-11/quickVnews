'use client';

import Link from 'next/link';
import { Icon } from '@/components/icons';

const STUDIO_TABS: { key: 'revision' | 'bookmarks' | 'facts' | 'tools'; href: string; label: string; icon: string }[] = [
  { key: 'revision', href: '/revision', label: 'Spaced Revision', icon: 'revision' },
  { key: 'bookmarks', href: '/bookmarks', label: 'Saved & Analytics', icon: 'bookmark' },
  { key: 'facts', href: '/facts', label: 'Concept Capsules', icon: 'sparkles' },
  { key: 'tools', href: '/tools', label: 'Study Tools', icon: 'wrench' },
];

/** Shared horizontal switcher tying together all four Study Studio workspaces. */
export function StudyTabs({ active }: { active: 'revision' | 'bookmarks' | 'facts' | 'tools' }) {
  return (
    <nav className="study-tabs" aria-label="Study Studio sections">
      {STUDIO_TABS.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className={`study-tab${active === t.key ? ' active' : ''}`}
        >
          <Icon name={t.icon} size={14} />
          <span>{t.label}</span>
        </Link>
      ))}
    </nav>
  );
}
