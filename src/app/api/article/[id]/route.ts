import { NextResponse } from 'next/server';
import { getArticle, relatedArticles, isInReview } from '@/lib/db/queries';
import { getActiveUserContext } from '@/lib/user-state';
import { ensureLiveReady } from '@/lib/news/coldstart';
import { extractReadableStory } from '@/lib/news/extractor';
import { recoverArticleFromUrl } from '@/lib/news/fallback';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const sp = new URL(req.url).searchParams;
  const extract = sp.get('extract') === '1';
  const fallbackUrl = sp.get('u');
  const fallbackTitle = sp.get('t') ?? undefined;
  const fallbackSource = sp.get('s') ?? undefined;

  let article = getArticle(id);
  let recoveredExtracted = null;

  if (!article) {
    await ensureLiveReady({ forceIfMissing: true });
    article = getArticle(id);
  }
  if (!article && fallbackUrl) {
    const recovered = await recoverArticleFromUrl(id, fallbackUrl, fallbackTitle, fallbackSource);
    if (recovered) {
      article = recovered.article;
      recoveredExtracted = recovered.extracted;
    }
  }
  if (!article) {
    return NextResponse.json({ error: 'Article not found' }, { status: 404 });
  }

  const { userId, articleBookmarks } = await getActiveUserContext();
  const extracted = recoveredExtracted ?? (extract ? await extractReadableStory(article.source_url) : null);
  const related = relatedArticles(article, 3);

  return NextResponse.json(
    {
      article: {
        ...article,
        isBookmarked: articleBookmarks.has(article.id),
        inReview: isInReview(userId, 'article', article.id),
      },
      extracted,
      related,
    },
    { headers: { 'cache-control': 'no-store' } }
  );
}
