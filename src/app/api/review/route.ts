import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import {
  getSessionUserId, readHistoryCookie, readReviewsCookie, writeReviewsCookie,
} from '@/lib/session';
import {
  getDueReviews, getAllReviews, addToReview, removeFromReview,
  processReview, reviewStats, getArticle, syncReviewsFromList,
} from '@/lib/db/queries';

async function hydrateReviews(userId: string) {
  const cookieRevs = await readReviewsCookie();
  if (cookieRevs.length > 0 && getAllReviews(userId).length === 0) {
    syncReviewsFromList(userId, cookieRevs);
  }
}

/** GET — review stats and due items */
export async function GET(req: Request) {
  const userId = await getSessionUserId();
  await hydrateReviews(userId);
  const url = new URL(req.url);
  const action = url.searchParams.get('action');

  if (action === 'due') {
    const due = getDueReviews(userId);
    const enriched = due.map((r) => ({
      ...r,
      article: r.item_type === 'article' ? getArticle(r.item_id) : null,
    }));
    return NextResponse.json({ ok: true, items: enriched });
  }

  if (action === 'all') {
    return NextResponse.json({ ok: true, items: getAllReviews(userId) });
  }

  await readHistoryCookie();
  return NextResponse.json({ ok: true, stats: reviewStats(userId) });
}

/** POST — add to review, remove, or process a review rating */
export async function POST(req: Request) {
  const userId = await getSessionUserId();
  await hydrateReviews(userId);

  const body = (await req.json()) as {
    action: 'add' | 'remove' | 'review';
    itemType?: string;
    itemId?: string;
    quality?: number;
  };

  if (!body.itemId) {
    return NextResponse.json({ error: 'itemId required' }, { status: 400 });
  }

  const itemType = body.itemType ?? 'article';

  switch (body.action) {
    case 'add':
      addToReview(userId, itemType, body.itemId);
      await writeReviewsCookie(getAllReviews(userId));
      revalidatePath('/revision');
      revalidatePath('/bookmarks');
      return NextResponse.json({ ok: true, action: 'added', stats: reviewStats(userId) });

    case 'remove':
      removeFromReview(userId, itemType, body.itemId);
      await writeReviewsCookie(getAllReviews(userId));
      revalidatePath('/revision');
      revalidatePath('/bookmarks');
      return NextResponse.json({ ok: true, action: 'removed', stats: reviewStats(userId) });

    case 'review': {
      const quality = Math.max(0, Math.min(5, body.quality ?? 3));
      const updated = processReview(userId, itemType, body.itemId, quality);
      await writeReviewsCookie(getAllReviews(userId));
      revalidatePath('/revision');
      revalidatePath('/bookmarks');
      return NextResponse.json({ ok: true, action: 'reviewed', quality, item: updated, stats: reviewStats(userId) });
    }

    default:
      return NextResponse.json({ error: 'invalid action' }, { status: 400 });
  }
}
