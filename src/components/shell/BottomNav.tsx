'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from '@/components/icons';

const ITEMS: { href: string; label: string; icon: string }[] = [
  { href: '/', label: 'Desk', icon: 'bolt' },
  { href: '/topic/geopolitics', label: 'Map', icon: 'globe' },
  { href: '/brief', label: 'Brief', icon: 'doc' },
  { href: '/upsc', label: 'Exam', icon: 'upsc' },
  { href: '/revision', label: 'Revise', icon: 'revision' },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="bottom-nav" aria-label="Primary">
      {ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={item.href === '/' ? (pathname === '/' ? 'active' : '') : (pathname.startsWith(item.href) ? 'active' : '')}
        >
          <Icon name={item.icon} size={18} />
          <span>{item.label}</span>
        </Link>
      ))}
    </nav>
  );
}
