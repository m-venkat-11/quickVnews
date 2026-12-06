'use client';

import {
  createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';

export interface FeedStatus {
  syncing: boolean;
  stale: boolean;
  lastUpdated: string | null;
  lastLiveUpdated: string | null;
  nextSyncAt: number;
  syncIntervalMinutes: number;
  latestRunId: string | null;
  runStatus: string;
  mode: string;
  totalArticles: number;
  liveArticles: number;
  sourcesEnabled: number;
  sourcesTotal: number;
  savedCount: number;
  focusLabel: string;
  syncMessage: string | null;
  syncNonce: number;
  triggerSync: () => Promise<void>;
}

const DEFAULT_STATUS: FeedStatus = {
  syncing: false,
  stale: false,
  lastUpdated: null,
  lastLiveUpdated: null,
  nextSyncAt: Date.now() + 30 * 60_000,
  syncIntervalMinutes: 30,
  latestRunId: null,
  runStatus: 'none',
  mode: 'live',
  totalArticles: 0,
  liveArticles: 0,
  sourcesEnabled: 0,
  sourcesTotal: 0,
  savedCount: 0,
  focusLabel: 'All · India',
  syncMessage: null,
  syncNonce: 0,
  triggerSync: async () => {},
};

export const FeedStatusContext = createContext<FeedStatus>(DEFAULT_STATUS);

export type InitialFeedStatus = Omit<FeedStatus, 'syncMessage' | 'syncNonce' | 'triggerSync'>;

export function FeedStatusProvider({
  value,
  children,
}: {
  value: InitialFeedStatus;
  children: ReactNode;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<InitialFeedStatus>(value);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncNonce, setSyncNonce] = useState(0);
  const lastLiveTsRef = useRef<number>(
    value.lastLiveUpdated ? new Date(value.lastLiveUpdated).getTime() : 0
  );
  const autoTriggeredRef = useRef(false);

  useEffect(() => {
    setStatus(value);
    if (value.lastLiveUpdated) {
      lastLiveTsRef.current = Math.max(
        lastLiveTsRef.current,
        new Date(value.lastLiveUpdated).getTime()
      );
    }
  }, [value]);

  const pollStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/status', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as Partial<InitialFeedStatus>;
      setStatus((prev) => ({ ...prev, ...data }));

      // Refresh view only when the server actually has newer synced data (> 15s newer)
      const incomingTs = data.lastLiveUpdated ? new Date(data.lastLiveUpdated).getTime() : 0;
      if (incomingTs > lastLiveTsRef.current + 15_000 && !data.syncing) {
        lastLiveTsRef.current = incomingTs;
        setSyncNonce((n) => n + 1);
        router.refresh();
      }
    } catch {
      // Retry silently on next poll tick
    }
  }, [router]);

  const triggerSync = useCallback(async () => {
    setStatus((prev) => ({ ...prev, syncing: true }));
    setSyncMessage(null);
    try {
      const res = await fetch('/api/refresh', { method: 'POST' });
      const data = (await res.json()) as {
        ok?: boolean;
        throttled?: boolean;
        message?: string;
        processed?: number;
        runId?: string;
        totalArticles?: number;
        liveArticles?: number;
        sourcesEnabled?: number;
        sourcesTotal?: number;
        lastLiveUpdated?: string | null;
        nextSyncAt?: number;
      };
      if (data.throttled) {
        setSyncMessage(data.message ?? 'Synced recently');
      } else if (res.ok && data.ok) {
        const added = data.processed ?? 0;
        setSyncMessage(added > 0 ? `+${added} new dispatches synced` : 'Feeds up to date');
        const ts = data.lastLiveUpdated ? new Date(data.lastLiveUpdated).getTime() : Date.now();
        lastLiveTsRef.current = ts;
        setStatus((prev) => ({
          ...prev,
          syncing: false,
          stale: false,
          mode: 'live',
          lastLiveUpdated: data.lastLiveUpdated ?? new Date().toISOString(),
          lastUpdated: data.lastLiveUpdated ?? new Date().toISOString(),
          nextSyncAt: data.nextSyncAt ?? Date.now() + prev.syncIntervalMinutes * 60_000,
          totalArticles: data.totalArticles ?? prev.totalArticles,
          liveArticles: data.liveArticles ?? prev.liveArticles,
          sourcesEnabled: data.sourcesEnabled ?? prev.sourcesEnabled,
          sourcesTotal: data.sourcesTotal ?? prev.sourcesTotal,
        }));
        setSyncNonce((n) => n + 1);
        router.refresh();
      } else {
        setSyncMessage('Sync failed — retained archive');
      }
    } catch {
      setSyncMessage('Network offline — cached view');
    } finally {
      setStatus((prev) => ({ ...prev, syncing: false }));
      setTimeout(() => setSyncMessage(null), 5000);
    }
  }, [router]);

  useEffect(() => {
    if (value.stale && !value.syncing && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      void triggerSync();
    }
  }, [value.stale, value.syncing, triggerSync]);

  useEffect(() => {
    const timer = setInterval(pollStatus, 45_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') void pollStatus();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [pollStatus]);

  return (
    <FeedStatusContext.Provider value={{ ...status, syncMessage, syncNonce, triggerSync }}>
      {children}
    </FeedStatusContext.Provider>
  );
}

export function useFeedStatus(): FeedStatus {
  return useContext(FeedStatusContext);
}
