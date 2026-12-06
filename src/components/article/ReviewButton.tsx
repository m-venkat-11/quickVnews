'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';

/** Button to add/remove an article from the spaced-repetition review schedule. */
export function ReviewButton({
  itemId,
  itemType = 'article',
  initial = false,
}: {
  itemId: string;
  itemType?: string;
  initial?: boolean;
}) {
  const [added, setAdded] = useState(initial);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setAdded(initial);
  }, [initial]);

  const toggle = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/review', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action: added ? 'remove' : 'add',
          itemType,
          itemId,
        }),
      });
      if (res.ok) setAdded(!added);
    } catch {
      // silent fallback
    }
    setLoading(false);
  };

  return (
    <button
      type="button"
      className={`btn ${added ? 'primary' : 'ghost'}`}
      onClick={toggle}
      disabled={loading}
      title={added ? 'Remove from spaced-repetition schedule' : 'Add to spaced-repetition schedule'}
      style={{ fontSize: 13 }}
    >
      <Icon name={added ? 'check' : 'revision'} size={14} />
      <span>{added ? 'In Revision Queue' : 'Add to Revision'}</span>
    </button>
  );
}
