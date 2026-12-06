import { cleanNewsText, isMostlyEnglish, isNoiseStory } from '@/lib/utils/text';

/** Dependency-free RSS/Atom/RDF fetch + parse with HTML hygiene and publisher extraction. */

export interface RssItem {
  title: string;
  url: string;
  description: string | null;
  publishedAt: Date;
  publisher?: string;
}

function pick(block: string, tag: string): string | null {
  // Match <tag ...>...</tag> without matching self-closing <tag ... />
  const re = new RegExp(`<(?:${tag})(?:\\s+(?![^>]*\\/>)[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(re);
  return m ? m[1].trim() : null;
}

function safeDate(raw: string | null): Date {
  if (!raw) return new Date();
  const parsed = new Date(cleanNewsText(raw));
  if (Number.isNaN(parsed.getTime())) return new Date();
  const year = parsed.getUTCFullYear();
  if (year < 2020 || parsed.getTime() > Date.now() + 24 * 3_600_000) return new Date();
  return parsed;
}

export function parseFeed(xml: string, isGoogleNews = false): RssItem[] {
  const items: RssItem[] = [];

  // RSS 2.0 & RDF <item> blocks
  const rssBlocks = xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) ?? [];
  for (const block of rssBlocks) {
    let title = cleanNewsText(pick(block, 'title') ?? '');
    let link = cleanNewsText(pick(block, 'link') ?? '');
    if (!link) {
      const atom = block.match(/<link[^>]*href=["']([^"']+)["']/i);
      if (atom) link = cleanNewsText(atom[1]);
    }
    const rawDesc = pick(block, 'description') ?? pick(block, 'content:encoded') ?? '';
    const pubTag = pick(block, 'source');
    const publisher = pubTag ? cleanNewsText(pubTag) : undefined;

    // Google News appends " - Publisher" to title and stuffs link-list HTML in <description>
    let desc: string | null = null;
    if (isGoogleNews || /news\.google\.com/i.test(link) || /^<ol><li><a\s/i.test(rawDesc.trim())) {
      if (publisher && title.endsWith(` - ${publisher}`)) {
        title = title.slice(0, -(` - ${publisher}`.length)).trim();
      } else {
        const dashIdx = title.lastIndexOf(' - ');
        if (dashIdx > 25 && title.length - dashIdx < 45) {
          title = title.slice(0, dashIdx).trim();
        }
      }
      desc = null;
    } else {
      const cleaned = cleanNewsText(rawDesc);
      desc = cleaned && cleaned.toLowerCase() !== title.toLowerCase() ? cleaned : null;
    }

    const dateStr =
      pick(block, 'pubDate') ??
      pick(block, 'published') ??
      pick(block, 'updated') ??
      pick(block, 'dc:date');
    const publishedAt = safeDate(dateStr);

    if (!title || !link) continue;
    if (!isMostlyEnglish(title)) continue;
    if (isNoiseStory(title, desc)) continue;

    items.push({ title, url: link, description: desc, publishedAt, publisher });
  }

  // Atom <entry> blocks (when no <item> matched)
  if (!items.length) {
    const atomBlocks = xml.match(/<entry(?:\s[^>]*)?>[\s\S]*?<\/entry>/gi) ?? [];
    for (const block of atomBlocks) {
      const title = cleanNewsText(pick(block, 'title') ?? '');
      let link = '';
      const lm = block.match(/<link[^>]*href=["']([^"']+)["']/i);
      if (lm) link = cleanNewsText(lm[1]);
      const rawDesc = pick(block, 'summary') ?? pick(block, 'content') ?? '';
      const cleanedDesc = cleanNewsText(rawDesc);
      const desc = cleanedDesc && cleanedDesc.toLowerCase() !== title.toLowerCase() ? cleanedDesc : null;
      const dateStr = pick(block, 'published') ?? pick(block, 'updated');
      const publishedAt = safeDate(dateStr);

      if (!title || !link) continue;
      if (!isMostlyEnglish(title)) continue;
      if (isNoiseStory(title, desc)) continue;

      items.push({ title, url: link, description: desc, publishedAt });
    }
  }

  return items;
}

export interface FetchResult {
  items: RssItem[];
  error: string | null;
}

export async function fetchFeed(url: string, timeoutMs = 6_500): Promise<FetchResult> {
  try {
    const res = await fetch(url, {
      headers: {
        'user-agent': 'MeridianBrief/2.0 (+https://meridianbrief.local; RSS Intelligence Desk)',
        accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
      },
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    });
    if (!res.ok) return { items: [], error: `HTTP ${res.status}` };
    const xml = await res.text();
    const isGoogle = url.includes('news.google.com');
    const items = parseFeed(xml, isGoogle);
    if (!items.length && /<html/i.test(xml.slice(0, 300))) {
      return { items: [], error: 'HTML response (not RSS)' };
    }
    return { items, error: null };
  } catch (e) {
    return { items: [], error: e instanceof Error ? e.message : 'fetch failed' };
  }
}
