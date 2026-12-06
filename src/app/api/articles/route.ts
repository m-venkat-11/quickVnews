import { NextResponse } from 'next/server';
import {
  listArticles, topDevelopments, getReadIds, latestLiveRun,
  articleCount, liveArticleCount, sourceStats, type ArticleQuery,
} from '@/lib/db/queries';
import { getActiveUserContext } from '@/lib/user-state';
import { ensureLiveReady } from '@/lib/news/coldstart';
import { runIngestion } from '@/lib/news/ingest';
import { nextAutoSyncAt } from '@/lib/news/scheduler';
import type { Priority } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  let syncStats: { processed?: number; failedSources?: number } | null = null;

  if (p.get('refresh') === '1') {
    const r = await runIngestion('live').catch(() => null);
    if (r) syncStats = { processed: r.processed, failedSources: r.failedSources };
  } else {
    await ensureLiveReady();
  }

  const { userId, prefs, articleBookmarks } = await getActiveUserContext();
  const personalize = p.get('personalize') !== '0';
  const sort = p.get('sort') === 'latest' ? 'latest' : 'ranked';
  const includeTop = p.get('includeTop') === '1';

  const catsParam = p.get('categories');
  const categories = catsParam ? catsParam.split(',').map((s) => s.trim()).filter(Boolean) : undefined;

  const query: ArticleQuery = {
    category: p.get('category') ?? undefined,
    categories,
    priority: (p.get('priority') as Priority) || undefined,
    country: p.get('country') ?? undefined,
    hours: p.get('hours') ? Number(p.get('hours')) : undefined,
    q: p.get('q') ?? undefined,
    page: p.get('page') ? Number(p.get('page')) : 1,
    pageSize: p.get('pageSize') ? Number(p.get('pageSize')) : 20,
    runId: p.get('runId') ?? undefined,
    prefs: personalize ? prefs : undefined,
    sort,
  };

  const { items, total } = listArticles(query);
  const readIds = getReadIds(userId);
  const enrich = (a: (typeof items)[number]) => ({
    ...a,
    isBookmarked: articleBookmarks.has(a.id),
    isRead: readIds.has(a.id),
  });

  const topItems = includeTop
    ? topDevelopments(5, undefined, personalize ? prefs : undefined).map(enrich)
    : undefined;

  const liveRun = latestLiveRun();
  const stats = sourceStats();

  return NextResponse.json(
    {
      total,
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
      items: items.map(enrich),
      ...(topItems ? { top: topItems } : {}),
      syncInfo: {
        lastLiveUpdated: liveRun?.finished_at ?? liveRun?.started_at ?? null,
        nextSyncAt: nextAutoSyncAt(),
        totalArticles: articleCount(),
        liveArticles: liveArticleCount(),
        sourcesEnabled: stats.enabled,
        sourcesTotal: stats.total,
        processed: syncStats?.processed ?? 0,
      },
    },
    { headers: { 'cache-control': 'no-store' } }
  );
}
