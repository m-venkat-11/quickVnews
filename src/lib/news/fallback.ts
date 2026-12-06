import type { Article } from '@/lib/types';
import { processItem } from '@/lib/ai/processor';
import { extractReadableStory, type ExtractedStory } from '@/lib/news/extractor';

/**
 * Reconstructs a transient structured Article when a serverless container handles
 * a direct /article/[id]?u=...&t=... request before its ephemeral SQLite DB syncs that cluster.
 */
export async function recoverArticleFromUrl(
  id: string,
  url: string,
  title?: string,
  sourceName?: string
): Promise<{ article: Article; extracted: ExtractedStory } | null> {
  let host = 'Publisher';
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    host = parsed.hostname.replace(/^www\./, '');
  } catch {
    return null;
  }

  const extracted = await extractReadableStory(url);
  const srcLabel = sourceName?.trim() || host;
  const resolvedTitle = title?.trim() || `Dispatch via ${srcLabel}`;
  const description = extracted.summary || extracted.paragraphs.slice(0, 2).join(' ') || '';

  const proc = await processItem({
    title: resolvedTitle,
    url: extracted.finalUrl || url,
    sourceName: srcLabel,
    sourceTier: 2,
    description,
    publishedAt: new Date(),
  });

  const nowIso = new Date().toISOString();
  const article: Article = {
    id,
    ...proc,
    source_name: srcLabel,
    source_url: extracted.finalUrl || url,
    source_tier: 2,
    sources: [{ name: srcLabel, url: extracted.finalUrl || url }],
    is_demo: 0,
    published_at: nowIso,
    fetched_at: nowIso,
    run_id: null,
  };

  return { article, extracted };
}
