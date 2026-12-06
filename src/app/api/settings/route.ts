import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getSessionUserId, readPrefsCookie, writePrefsCookie } from '@/lib/session';
import { getPrefs, setPrefs } from '@/lib/db/queries';

export async function GET() {
  const userId = await getSessionUserId();
  const dbPrefs = getPrefs(userId);
  const cookiePrefs = await readPrefsCookie();
  const effective =
    cookiePrefs && dbPrefs.exam === 'All' && dbPrefs.location === 'India' && dbPrefs.topics.length === 0
      ? cookiePrefs
      : dbPrefs;
  return NextResponse.json(effective, { headers: { 'cache-control': 'no-store' } });
}

export async function POST(req: Request) {
  try {
    const userId = await getSessionUserId();
    const body = (await req.json()) as {
      exam?: string;
      location?: string;
      topics?: string[];
      explain_level?: string;
      theme?: string;
    };
    const cookiePrefs = await readPrefsCookie();
    if (cookiePrefs) setPrefs(userId, cookiePrefs);
    setPrefs(userId, body);
    const updated = getPrefs(userId);
    await writePrefsCookie(updated);
    revalidatePath('/', 'layout');
    return NextResponse.json({ ok: true, prefs: updated });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'failed' }, { status: 500 });
  }
}
