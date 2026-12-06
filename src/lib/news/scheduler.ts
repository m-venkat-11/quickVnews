import { AUTO_LIVE_SYNC, AUTO_SYNC_MINUTES } from '@/lib/config';
import { latestLiveRun, liveArticleCount } from '@/lib/db/queries';
import { isIngestionRunning, runIngestion } from './ingest';

const globalSched = globalThis as typeof globalThis & {
  __meridianSchedulerStarted?: boolean;
  __meridianSchedulerTimer?: ReturnType<typeof setInterval>;
};

export function isFeedStale(): boolean {
  if (liveArticleCount() === 0) return true;
  const last = latestLiveRun();
  if (!last) return true;
  const ts = new Date(last.finished_at ?? last.started_at).getTime();
  if (Number.isNaN(ts)) return true;
  return Date.now() - ts >= AUTO_SYNC_MINUTES * 60_000;
}

export function nextAutoSyncAt(): number {
  const last = latestLiveRun();
  if (!last) return Date.now() + AUTO_SYNC_MINUTES * 60_000;
  const ts = new Date(last.finished_at ?? last.started_at).getTime();
  if (Number.isNaN(ts)) return Date.now() + AUTO_SYNC_MINUTES * 60_000;
  const target = ts + AUTO_SYNC_MINUTES * 60_000;
  return target > Date.now() ? target : Date.now() + 60_000;
}

/**
 * Starts a singleton in-process auto-sync loop inside the Next.js server.
 * Runs immediately if stored live feeds are stale, then checks every interval.
 */
export function ensureBackgroundScheduler(): void {
  if (!AUTO_LIVE_SYNC) return;
  if (globalSched.__meridianSchedulerStarted) return;
  globalSched.__meridianSchedulerStarted = true;

  // Delay 2s after server boot so startup stays fast
  setTimeout(() => {
    if (isFeedStale() && !isIngestionRunning()) {
      console.log('[MERIDIAN SYNC] Initial live feed sync triggered on startup...');
      runIngestion('live')
        .then((r) => console.log(`[MERIDIAN SYNC] Startup sync complete: ${r.status} (+${r.processed} new, ${r.failedSources} failed sources)`))
        .catch((err) => console.error('[MERIDIAN SYNC] Startup sync error:', err));
    }
  }, 2_000);

  const checkEveryMs = Math.min(AUTO_SYNC_MINUTES * 60_000, 15 * 60_000);
  globalSched.__meridianSchedulerTimer = setInterval(() => {
    if (isFeedStale() && !isIngestionRunning()) {
      console.log('[MERIDIAN SYNC] Scheduled background live sync triggered...');
      runIngestion('live')
        .then((r) => console.log(`[MERIDIAN SYNC] Background sync complete: ${r.status} (+${r.processed} new)`))
        .catch((err) => console.error('[MERIDIAN SYNC] Background sync error:', err));
    }
  }, checkEveryMs);
  if (typeof globalSched.__meridianSchedulerTimer.unref === 'function') {
    globalSched.__meridianSchedulerTimer.unref();
  }
}
