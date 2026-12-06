'use client';

import { Icon } from '@/components/icons';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="empty" style={{ minHeight: 300, justifyContent: 'center' }}>
      <Icon name="alert" size={30} />
      <h3>Feed Request Interrupted</h3>
      <p>
        Meridian Brief could not load this view. Cached briefings remain available offline, or you can retry now.
      </p>
      <code className="small muted mono">{error.message.slice(0, 140)}</code>
      <button type="button" className="btn primary mt-2" onClick={reset}>Retry</button>
    </div>
  );
}
