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
  triggerSync: async () => {},
};

export const FeedStatusContext = createContext<FeedStatus>(DEFAULT_STATUS);

export type InitialFeedStatus = Omit<FeedStatus, 'syncMessage' | 'triggerSync'>;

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
  const lastRunRef = useRef<string | null>(value.latestRunId);
  const autoTriggeredRef = useRef(false);

  // Keep synced with server prop updates after router.refresh()
  useEffect(() => {
    setStatus(value);
    lastRunRef.current = value.latestRunId;
  }, [value]);

  const pollStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/status', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as Partial<InitialFeedStatus>;
      setStatus((prev) => ({ ...prev, ...data }));

      // If a background run completed with a new runId, refresh RSC views dynamically
      if (data.latestRunId && data.latestRunId !== lastRunRef.current && !data.syncing) {
        lastRunRef.current = data.latestRunId;
        router.refresh();
      }
    } catch {
      // Silent background poll retry on next tick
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
        if (data.runId) lastRunRef.current = data.runId;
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

  // If the feed is stale on client mount and server isn't already syncing, kick off background sync automatically
  useEffect(() => {
    if (value.stale && !value.syncing && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      void triggerSync();
    }
  }, [value.stale, value.syncing, triggerSync]);

  // Poll every 45 seconds and whenever the tab becomes visible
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
    <FeedStatusContext.Provider value={{ ...status, syncMessage, triggerSync }}>
      {children}
    </FeedStatusContext.Provider>
  );
}

export function useFeedStatus(): FeedStatus {
  return useContext(FeedStatusContext);
}
