import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getSessionUserId, readBookmarksCookie, writeBookmarksCookie } from '@/lib/session';
import { toggleBookmark, getBookmarks, syncBookmarksFromList } from '@/lib/db/queries';

export async function POST(req: Request) {
  try {
    const userId = await getSessionUserId();
    const body = (await req.json()) as { itemId?: string; itemType?: string };
    if (!body.itemId) {
      return NextResponse.json({ error: 'itemId required' }, { status: 400 });
    }
    const type = body.itemType ?? 'article';
    if (!['article', 'fact', 'learning', 'tool'].includes(type)) {
      return NextResponse.json({ error: 'invalid itemType' }, { status: 400 });
    }

    // Hydrate cold serverless DB from cookie before toggling
    const cookieItems = await readBookmarksCookie();
    if (cookieItems.length > 0 && getBookmarks(userId).length === 0) {
      syncBookmarksFromList(userId, cookieItems);
    }

    const result = toggleBookmark(userId, type, body.itemId);
    await writeBookmarksCookie(getBookmarks(userId));
    revalidatePath('/', 'layout');
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'failed' }, { status: 500 });
  }
}

export async function GET() {
  const userId = await getSessionUserId();
  const cookieItems = await readBookmarksCookie();
  if (cookieItems.length > 0 && getBookmarks(userId).length === 0) {
    syncBookmarksFromList(userId, cookieItems);
  }
  return NextResponse.json({ items: getBookmarks(userId) });
}
