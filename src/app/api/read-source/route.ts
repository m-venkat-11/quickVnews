import { NextResponse } from 'next/server';
import { extractReadableStory } from '@/lib/news/extractor';

export const dynamic = 'force-dynamic';
export const maxDuration = 20;

export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get('url');
  if (!url) {
    return NextResponse.json({ ok: false, error: 'url required' }, { status: 400 });
  }
  const data = await extractReadableStory(url);
  return NextResponse.json(data, { headers: { 'cache-control': 'public, max-age=300' } });
}
