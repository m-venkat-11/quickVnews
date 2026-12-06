'use client';

import { BookmarkButton } from './BookmarkButton';

export function DetailBookmark({ articleId, initial = false }: { articleId: string; initial?: boolean }) {
  return <BookmarkButton itemId={articleId} initial={initial} size="lg" />;
}
