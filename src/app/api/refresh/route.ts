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

  // Guard against spam clicks: 30s cooldown unless already running or forced by admin
  if (!force && !isIngestionRunning() && globalCooldown.__meridianLastManualRefresh && now - globalCooldown.__meridianLastManualRefresh < 30_000) {
    const waitSec = Math.ceil((30_000 - (now - globalCooldown.__meridianLastManualRefresh)) / 1000);
    return NextResponse.json({
      ok: true,
      throttled: true,
      message: `Synced moments ago. Try again in ${waitSec}s.`,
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
