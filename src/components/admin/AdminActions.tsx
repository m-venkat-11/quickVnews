'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/icons';

export function AdminActions() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const trigger = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/refresh', { method: 'POST' });
      const data = (await res.json()) as Record<string, unknown>;
      if (data.throttled) {
        setMsg(String(data.message ?? 'Synced recently'));
      } else {
        setMsg(
          res.ok
            ? `Run ${String(data.runId ?? '')} → ${String(data.status)} · +${String(data.processed ?? 0)} new · ${String(data.duplicates ?? 0)} dupes · ${String(data.failedSources ?? 0)} failed`
            : `Failed: ${String(data.error ?? res.status)}`
        );
      }
      router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'request failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 flex gap-3 items-center flex-wrap">
      <button type="button" className="btn primary" onClick={trigger} disabled={busy}>
        <Icon name="refresh" size={14} className={busy ? 'spin' : undefined} />
        <span>{busy ? 'Syncing wires…' : 'Sync Live Wires Now'}</span>
      </button>
      <code className="small muted mono">POST /api/refresh</code>
      {msg && <span className="small mono" style={{ color: 'var(--accent)' }}>{msg}</span>}
    </div>
  );
}
