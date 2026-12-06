import { cleanNewsText, isMostlyEnglish, truncate } from '@/lib/utils/text';

export interface ExtractedStory {
  ok: boolean;
  finalUrl: string;
  image: string | null;
  summary: string | null;
  paragraphs: string[];
  error?: string;
}

const cache = new Map<string, { at: number; data: ExtractedStory }>();

function isSafePublicUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    const h = u.hostname.toLowerCase();
    if (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '::1' ||
      h.endsWith('.local') ||
      /^10\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
      /^169\.254\./.test(h)
    ) {
      return null;
    }
    return u;
  } catch {
    return null;
  }
}

function pickMeta(html: string, attr: string, name: string): string | null {
  const re = new RegExp(
    `<meta[^>]+${attr}=["']${name}["'][^>]+content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]+${attr}=["']${name}["']`,
    'i'
  );
  const m = html.match(re);
  return m ? cleanNewsText(m[1] || m[2] || '') : null;
}

const SKIP_PARA_RE = /\b(subscribe|sign up|newsletter|cookie|advertisement|read more:|also read:|follow us|copyright|all rights reserved|download the app|javascript is required|please enable)\b/i;

export async function extractReadableStory(rawUrl: string): Promise<ExtractedStory> {
  const parsed = isSafePublicUrl(rawUrl);
  if (!parsed) {
    return { ok: false, finalUrl: rawUrl, image: null, summary: null, paragraphs: [], error: 'Invalid URL' };
  }

  const cached = cache.get(parsed.href);
  if (cached && Date.now() - cached.at < 20 * 60_000) {
    return cached.data;
  }

  try {
    const res = await fetch(parsed.href, {
      redirect: 'follow',
      headers: {
        'user-agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'accept-language': 'en-IN,en-US;q=0.9,en;q=0.8',
      },
      signal: AbortSignal.timeout(7_000),
    });

    if (!res.ok) {
      return {
        ok: false,
        finalUrl: res.url || parsed.href,
        image: null,
        summary: null,
        paragraphs: [],
        error: `Publisher returned HTTP ${res.status}`,
      };
    }

    const finalUrl = res.url || parsed.href;
    const html = await res.text();
    const ogImg = pickMeta(html, 'property', 'og:image') || pickMeta(html, 'name', 'twitter:image');
    const safeImg = ogImg && /^https?:\/\//i.test(ogImg) ? ogImg : null;
    const metaDesc = pickMeta(html, 'property', 'og:description') || pickMeta(html, 'name', 'description');

    // Focus inside <article> or <main> when available to avoid header/footer navigation text
    const articleBlock =
      html.match(/<article(?:\s[^>]*)?>([\s\S]*?)<\/article>/i)?.[1] ??
      html.match(/<main(?:\s[^>]*)?>([\s\S]*?)<\/main>/i)?.[1] ??
      html;

    const cleanBlock = articleBlock
      .replace(/<(script|style|noscript|nav|header|footer|aside|form)[\s\S]*?<\/\1>/gi, ' ');

    const rawParas = cleanBlock.match(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi) ?? [];
    const paragraphs: string[] = [];
    const seen = new Set<string>();

    for (const p of rawParas) {
      const text = cleanNewsText(p);
      if (text.length < 55) continue;
      if (SKIP_PARA_RE.test(text)) continue;
      if (!isMostlyEnglish(text)) continue;
      const key = text.slice(0, 60).toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      paragraphs.push(text);
      if (paragraphs.length >= 10) break;
    }

    const summary =
      metaDesc && metaDesc.length >= 40
        ? truncate(metaDesc, 320)
        : paragraphs[0]
        ? truncate(paragraphs[0], 320)
        : null;

    const result: ExtractedStory = {
      ok: paragraphs.length > 0 || Boolean(summary),
      finalUrl,
      image: safeImg,
      summary,
      paragraphs,
    };

    if (cache.size > 150) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }
    cache.set(parsed.href, { at: Date.now(), data: result });
    return result;
  } catch (e) {
    return {
      ok: false,
      finalUrl: parsed.href,
      image: null,
      summary: null,
      paragraphs: [],
      error: e instanceof Error ? e.message : 'Unable to reach publisher',
    };
  }
}
