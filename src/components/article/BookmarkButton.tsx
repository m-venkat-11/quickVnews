'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/icons';

export function BookmarkButton({
  itemId,
  itemType = 'article',
  initial = false,
  size = 'sm',
  onToggle,
}: {
  itemId: string;
  itemType?: 'article' | 'fact' | 'learning' | 'tool';
  initial?: boolean;
  size?: 'sm' | 'lg';
  onToggle?: (next: boolean) => void;
}) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setOn(initial);
  }, [initial]);

  const toggle = () => {
    const next = !on;
    setOn(next);
    onToggle?.(next);
    startTransition(async () => {
      try {
        const res = await fetch('/api/bookmarks', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ itemId, itemType }),
        });
        const data = (await res.json()) as { bookmarked?: boolean };
        if (typeof data.bookmarked === 'boolean') {
          setOn(data.bookmarked);
          onToggle?.(data.bookmarked);
          router.refresh();
        }
      } catch {
        setOn(!next);
        onToggle?.(!next);
      }
    });
  };

  return (
    <button
      type="button"
      className={`bm-btn${on ? ' on' : ''}`}
      onClick={toggle}
      disabled={pending}
      aria-pressed={on}
      aria-label={on ? 'Remove bookmark' : 'Bookmark for revision'}
      title={on ? 'Saved to My Revision' : 'Bookmark for revision'}
      style={size === 'lg' ? { width: 38, height: 38 } : undefined}
    >
      <Icon name={on ? 'bookmark-filled' : 'bookmark'} size={size === 'lg' ? 18 : 15} />
    </button>
  );
}
