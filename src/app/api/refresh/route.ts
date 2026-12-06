import { NextResponse } from 'next/server';
import { isAdminRequest } from '@/lib/admin';
import { isIngestionRunning, runIngestion } from '@/lib/news/ingest';
import { latestLiveRun, articleCount, liveArticleCount, sourceStats } from '@/lib/db/queries';
import { nextAutoSyncAt } from '@/lib/news/scheduler';

const globalCooldown = globalThis as typeof globalThis & { __meridianLastManualRefresh?: number };

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: Request) {
  const now = Date.now();
  const force = new URL(req.url).searchParams.get('force') === '1' && isAdminRequest(req.headers);

  // Brief 5s anti-double-click guard instead of blocking real refreshes
  if (!force && !isIngestionRunning() && globalCooldown.__meridianLastManualRefresh && now - globalCooldown.__meridianLastManualRefresh < 5_000) {
    return NextResponse.json({
      ok: true,
      throttled: true,
      message: 'Synced just now.',
      totalArticles: articleCount(),
      liveArticles: liveArticleCount(),
    });
  }

  globalCooldown.__meridianLastManualRefresh = now;

  try {
    const result = await runIngestion('live');
    const liveRun = latestLiveRun();
    const stats = sourceStats();
    return NextResponse.json({
      ok: true,
      ...result,
      lastLiveUpdated: liveRun?.finished_at ?? liveRun?.started_at ?? null,
      nextSyncAt: nextAutoSyncAt(),
      totalArticles: articleCount(),
      liveArticles: liveArticleCount(),
      sourcesEnabled: stats.enabled,
      sourcesTotal: stats.total,
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : 'sync failed' },
      { status: 500 }
    );
  }
}
