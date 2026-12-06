import { NextResponse } from 'next/server';
import { latestRun, latestLiveRun, articleCount, liveArticleCount, sourceStats } from '@/lib/db/queries';
import { isIngestionRunning } from '@/lib/news/ingest';
import { ensureLiveReady } from '@/lib/news/coldstart';
import { isFeedStale, nextAutoSyncAt } from '@/lib/news/scheduler';
import { AUTO_SYNC_MINUTES } from '@/lib/config';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET() {
  await ensureLiveReady();
  const run = latestRun();
  const liveRun = latestLiveRun();
  const stats = sourceStats();

  return NextResponse.json(
    {
      syncing: isIngestionRunning(),
      stale: isFeedStale(),
      syncIntervalMinutes: AUTO_SYNC_MINUTES,
      lastUpdated: run?.finished_at ?? run?.started_at ?? null,
      lastLiveUpdated: liveRun?.finished_at ?? liveRun?.started_at ?? null,
      latestRunId: run?.id ?? null,
      runStatus: run?.status ?? 'none',
      mode: liveRun ? 'live' : (run?.mode ?? 'demo'),
      nextSyncAt: nextAutoSyncAt(),
      totalArticles: articleCount(),
      liveArticles: liveArticleCount(),
      sourcesEnabled: stats.enabled,
      sourcesTotal: stats.total,
      sourcesFailing: stats.failing,
    },
    { headers: { 'cache-control': 'no-store' } }
  );
}
