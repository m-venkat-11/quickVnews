import { NextResponse } from 'next/server';
import { listArticles, getReadIds, type ArticleQuery } from '@/lib/db/queries';
import { getActiveUserContext } from '@/lib/user-state';
import { ensureLiveReady } from '@/lib/news/coldstart';
import { runIngestion } from '@/lib/news/ingest';
import type { Priority } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  if (p.get('refresh') === '1') {
    await runIngestion('live').catch(() => {});
  } else {
    await ensureLiveReady();
  }

  const { userId, prefs, articleBookmarks } = await getActiveUserContext();
  const personalize = p.get('personalize') !== '0';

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
  };

  const { items, total } = listArticles(query);
  const readIds = getReadIds(userId);

  return NextResponse.json(
    {
      total,
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
      items: items.map((a) => ({
        ...a,
        isBookmarked: articleBookmarks.has(a.id),
        isRead: readIds.has(a.id),
      })),
    },
    { headers: { 'cache-control': 'no-store' } }
  );
}
