import type { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { BottomNav } from './BottomNav';
import { IntelligenceRail } from './IntelligenceRail';
import { FeedStatusProvider } from './FeedStatus';
import { RegisterSW } from '@/components/pwa/RegisterSW';
import { KeyboardShortcuts } from './KeyboardShortcuts';
import {
  latestRun, latestLiveRun, articleCount, liveArticleCount,
  sourceStats, getBookmarks, getPrefs,
} from '@/lib/db/queries';
import { getSessionUserId } from '@/lib/session';
import { AUTO_SYNC_MINUTES } from '@/lib/config';
import { isIngestionRunning } from '@/lib/news/ingest';
import { ensureLiveReady } from '@/lib/news/coldstart';
import { isFeedStale, nextAutoSyncAt } from '@/lib/news/scheduler';

export async function AppShell({ children }: { children: ReactNode }) {
  await ensureLiveReady();
  const userId = await getSessionUserId();
  const run = latestRun();
  const liveRun = latestLiveRun();
  const stats = sourceStats();
  const bookmarks = getBookmarks(userId);
  const prefs = getPrefs(userId);

  const status = {
    syncing: isIngestionRunning(),
    stale: isFeedStale(),
    lastUpdated: run?.finished_at ?? run?.started_at ?? null,
    lastLiveUpdated: liveRun?.finished_at ?? liveRun?.started_at ?? null,
    nextSyncAt: nextAutoSyncAt(),
    syncIntervalMinutes: AUTO_SYNC_MINUTES,
    latestRunId: run?.id ?? null,
    runStatus: run?.status ?? 'none',
    mode: liveRun ? 'live' : (run?.mode ?? 'demo'),
    totalArticles: articleCount(),
    liveArticles: liveArticleCount(),
    sourcesEnabled: stats.enabled,
    sourcesTotal: stats.total,
    savedCount: bookmarks.length,
    focusLabel: `${prefs.exam} · ${prefs.location}`,
  };

  return (
    <FeedStatusProvider value={status}>
      <div className="shell">
        <Sidebar />
        <div className="shell-body">
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            <Topbar />
            <main className="shell-main" id="main">{children}</main>
          </div>
          <IntelligenceRail />
        </div>
        <BottomNav />
        <RegisterSW />
        <KeyboardShortcuts />
      </div>
    </FeedStatusProvider>
  );
}
