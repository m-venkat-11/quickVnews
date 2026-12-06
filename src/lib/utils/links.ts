import type { Article } from '@/lib/types';

/** Builds a resilient article dossier link carrying source URL metadata for cold-start recovery. */
export function articleHref(article: Pick<Article, 'id' | 'source_url' | 'title' | 'source_name'>): string {
  const params = new URLSearchParams();
  if (article.source_url) params.set('u', article.source_url);
  if (article.title) params.set('t', article.title);
  if (article.source_name) params.set('s', article.source_name);
  return `/article/${article.id}?${params.toString()}`;
}
