'use client';

import {
  createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';

export interface SyncMetaUpdate {
  lastLiveUpdated?: string | null;
  nextSyncAt?: number;
  totalArticles?: number;
  liveArticles?: number;
  sourcesEnabled?: number;
  sourcesTotal?: number;
  processed?: number;
}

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
  applySyncMeta: (meta: SyncMetaUpdate) => void;
}

const DEFAULT_STATUS: FeedStatus = {
  syncing: false,
  stale: false,
  lastUpdated: null,
  lastLiveUpdated: null,
  nextSyncAt: Date.now() + 10 * 60_000,
  syncIntervalMinutes: 10,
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
  applySyncMeta: () => {},
};

export const FeedStatusContext = createContext<FeedStatus>(DEFAULT_STATUS);

export type InitialFeedStatus = Omit<FeedStatus, 'syncMessage' | 'syncNonce' | 'triggerSync' | 'applySyncMeta'>;

export function FeedStatusProvider({
  value,
  children,
}: {
  value: InitialFeedStatus;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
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

  const applySyncMeta = useCallback((meta: SyncMetaUpdate) => {
    const ts = meta.lastLiveUpdated ? new Date(meta.lastLiveUpdated).getTime() : Date.now();
    lastLiveTsRef.current = Math.max(lastLiveTsRef.current, ts);
    const added = meta.processed ?? 0;
    setSyncMessage(added > 0 ? `+${added} new dispatches` : 'Live feeds synced');
    setStatus((prev) => ({
      ...prev,
      syncing: false,
      stale: false,
      mode: 'live',
      lastLiveUpdated: meta.lastLiveUpdated ?? new Date().toISOString(),
      lastUpdated: meta.lastLiveUpdated ?? new Date().toISOString(),
      nextSyncAt: meta.nextSyncAt ?? Date.now() + prev.syncIntervalMinutes * 60_000,
      totalArticles: meta.totalArticles ?? prev.totalArticles,
      liveArticles: meta.liveArticles ?? prev.liveArticles,
      sourcesEnabled: meta.sourcesEnabled ?? prev.sourcesEnabled,
      sourcesTotal: meta.sourcesTotal ?? prev.sourcesTotal,
    }));
    setTimeout(() => setSyncMessage(null), 4500);
  }, []);

  const pollStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/status', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as Partial<InitialFeedStatus>;
      setStatus((prev) => ({ ...prev, ...data }));

      const incomingTs = data.lastLiveUpdated ? new Date(data.lastLiveUpdated).getTime() : 0;
      if (incomingTs > lastLiveTsRef.current + 15_000 && !data.syncing) {
        lastLiveTsRef.current = incomingTs;
        setSyncNonce((n) => n + 1);
        if (pathname !== '/') router.refresh();
      }
    } catch {
      // Retry silently on next tick
    }
  }, [pathname, router]);

  const triggerSync = useCallback(async () => {
    setStatus((prev) => ({ ...prev, syncing: true }));
    setSyncMessage(null);

    // On Command Desk (/), LiveDesk handles the atomic ?refresh=1&includeTop=1 fetch
    // so Lead Story, Priority Dispatches, and the Stream update from the same Lambda DB.
    if (pathname === '/') {
      setSyncNonce((n) => n + 1);
      return;
    }

    try {
      const res = await fetch('/api/refresh', { method: 'POST' });
      const data = (await res.json()) as SyncMetaUpdate & { ok?: boolean; throttled?: boolean; message?: string };
      if (data.throttled) {
        setSyncMessage(data.message ?? 'Synced just now');
        setStatus((prev) => ({ ...prev, syncing: false }));
      } else if (res.ok && data.ok) {
        applySyncMeta(data);
        router.refresh();
      } else {
        setSyncMessage('Sync failed — retained archive');
        setStatus((prev) => ({ ...prev, syncing: false }));
      }
    } catch {
      setSyncMessage('Network offline — cached view');
      setStatus((prev) => ({ ...prev, syncing: false }));
    } finally {
      setTimeout(() => setSyncMessage(null), 4500);
    }
  }, [pathname, router, applySyncMeta]);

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
    <FeedStatusContext.Provider value={{ ...status, syncMessage, syncNonce, triggerSync, applySyncMeta }}>
      {children}
    </FeedStatusContext.Provider>
  );
}

export function useFeedStatus(): FeedStatus {
  return useContext(FeedStatusContext);
}
