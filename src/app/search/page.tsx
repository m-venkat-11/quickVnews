import type { Metadata } from 'next';
import { ArticleCard } from '@/components/article/ArticleCard';
import { Icon } from '@/components/icons';
import { searchArticlesFTS, getBookmarkedIdSet, getReadIds } from '@/lib/db/queries';
import { getSessionUserId } from '@/lib/session';
import { ensureLiveReady } from '@/lib/news/coldstart';

export const metadata: Metadata = { title: 'Search Archive' };
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; window?: string }>;
}) {
  await ensureLiveReady();
  const sp = await searchParams;
  const q = (sp.q ?? '').trim();
  const hours = sp.window === '24' ? 24 : sp.window === '168' ? 168 : undefined;

  const userId = await getSessionUserId();
  const bookmarkedSet = getBookmarkedIdSet(userId, 'article');
  const readSet = getReadIds(userId);
  const result = q ? searchArticlesFTS(q, hours, 36) : { items: [], total: 0 };

  return (
    <>
      <header className="panel">
        <div className="section-head" style={{ marginBottom: 8 }}>
          <h2>
            <span className="sh-glyph"><Icon name="search" size={17} /></span>
            <span>Search Intelligence Archive</span>
          </h2>
          {q && <span className="sh-link mono">{result.total} result{result.total === 1 ? '' : 's'}</span>}
        </div>
        <form action="/search" method="get" className="topbar-search" style={{ maxWidth: 'none' }}>
          <span className="ts-icon"><Icon name="search" size={14} /></span>
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder='Try "RBI", "Indo-Pacific", "Visakhapatnam", "GS-III", "semiconductor"…'
            aria-label="Search query"
          />
          {sp.window && <input type="hidden" name="window" value={sp.window} />}
        </form>
        <div className="chips mt-3">
          {['', '24', '168'].map((w) => (
            <a key={w || 'all'} className={`chip${(sp.window ?? '') === w ? ' active' : ''}`} href={`/search?q=${encodeURIComponent(q)}${w ? `&window=${w}` : ''}`}>
              {w === '' ? 'All time' : w === '24' ? 'Last 24 hours' : 'Last 7 days'}
            </a>
          ))}
        </div>
        <p className="muted small mt-2" style={{ marginBottom: 0 }}>
          Full-text FTS5 index across titles, briefs, countries, entities, static concepts, and GS tags.
        </p>
      </header>

      {!q ? (
        <div className="empty">
          <h3>Search across all live &amp; archived dispatches</h3>
          <p>Enter keywords, country names, institutions (RBI, ISRO, DRDO), or GS paper tags.</p>
        </div>
      ) : result.items.length === 0 ? (
        <div className="empty">
          <h3>No matches for &ldquo;{q}&rdquo;</h3>
          <p>Try broader terms or switch the time window to All time.</p>
        </div>
      ) : (
        <div className="grid-cards cols-2">
          {result.items.map((a) => (
            <ArticleCard
              key={a.id}
              article={a}
              isBookmarked={bookmarkedSet.has(a.id)}
              isRead={readSet.has(a.id)}
            />
          ))}
        </div>
      )}
    </>
  );
}
