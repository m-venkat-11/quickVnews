'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { useFeedStatus } from '@/components/shell/FeedStatus';
import { istFull, relTime, countdown } from '@/lib/utils/time';

export function HeroStatus() {
  const status = useFeedStatus();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  const lastRef = status.lastLiveUpdated ?? status.lastUpdated;
  const dotClass = status.syncing
    ? 'syncing'
    : status.liveArticles === 0
    ? 'demo'
    : status.stale
    ? 'stale'
    : 'live';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="sync-pill">
        <span className={`sync-dot ${dotClass}`} />
        <span>
          {status.syncing
            ? 'Syncing RSS & official wires…'
            : status.liveArticles > 0
            ? `Live feed · ${status.liveArticles} dispatches`
            : 'Offline sample cycle'}
        </span>
      </span>

      <span className="sync-pill" title={lastRef ? `${istFull(lastRef)} IST` : undefined}>
        <Icon name="clock" size={12} />
        <span>{lastRef ? `Updated ${relTime(lastRef, now ?? Date.now())}` : 'Awaiting first sync'}</span>
      </span>

      <span className="sync-pill">
        <Icon name="activity" size={12} />
        <span>
          {status.sourcesEnabled}/{status.sourcesTotal} wires active
          {now !== null ? ` · next in ${countdown(status.nextSyncAt - now)}` : ''}
        </span>
      </span>
    </div>
  );
}
