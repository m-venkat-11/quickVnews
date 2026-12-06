import Link from 'next/link';
import type { Metadata } from 'next';
import { ArticleCard } from '@/components/article/ArticleCard';
import { FactCard } from '@/components/facts/FactCard';
import { StudyTabs } from '@/components/study/StudyTabs';
import { Icon } from '@/components/icons';
import { bookmarkedArticles, allFacts, readingStats, getReadIds, reviewStats, getAllReviews } from '@/lib/db/queries';
import { getActiveUserContext } from '@/lib/user-state';
import { ensureLiveReady } from '@/lib/news/coldstart';

export const metadata: Metadata = { title: 'Saved & Analytics' };
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export default async function BookmarksPage() {
  await ensureLiveReady();
  const { userId, bookmarks: all } = await getActiveUserContext();
  const savedArticles = bookmarkedArticles(userId);
  const factIds = new Set(all.filter((b) => b.item_type !== 'article').map((b) => b.item_id));
  const savedFacts = allFacts().filter((f) => factIds.has(f.id));
  const readStats = readingStats(userId);
  const readIds = getReadIds(userId);
  const revStats = reviewStats(userId);
  const reviewSet = new Set(getAllReviews(userId).map((r) => r.item_id));

  return (
    <>
      <StudyTabs active="bookmarks" />

      <header className="panel">
        <div className="section-head" style={{ marginBottom: 4 }}>
          <h2>
            <span className="sh-glyph"><Icon name="bookmark" size={18} /></span>
            <span>Saved Dossiers &amp; Study Analytics</span>
          </h2>
          <span className="sh-link mono">{all.length} saved · {revStats.due} due</span>
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          Reading consistency, subject distribution, and saved items synced for spaced repetition.
        </p>
      </header>

      <section aria-labelledby="analytics-h">
        <div className="section-head">
          <h2 id="analytics-h" style={{ fontSize: 15 }}>Study Activity</h2>
          <Link className="sh-link" href="/revision">Open Spaced Revision →</Link>
        </div>
        <div className="stat-tiles">
          <div className="stat-tile">
            <div className="st-label">Articles Read</div>
            <div className="st-value">{readStats.totalRead}</div>
          </div>
          <div className="stat-tile">
            <div className="st-label">Read This Week</div>
            <div className="st-value good">{readStats.thisWeek}</div>
          </div>
          <div className="stat-tile">
            <div className="st-label">Reading Streak</div>
            <div className="st-value warn">{readStats.streak}d</div>
          </div>
          <div className="stat-tile">
            <div className="st-label">Cards Due</div>
            <div className="st-value">{revStats.due}</div>
          </div>
        </div>

        {readStats.byCategory.length > 0 && (
          <div className="panel mt-3" style={{ padding: '12px 16px' }}>
            <div className="small muted mb-2" style={{ fontWeight: 600 }}>Top Domains Studied</div>
            <div className="tags">
              {readStats.byCategory.map((c) => (
                <span key={c.category} className="tag">
                  <span>{c.category}</span>
                  <strong className="mono" style={{ color: 'var(--accent)', marginLeft: 4 }}>{c.count}</strong>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {all.length === 0 ? (
        <div className="empty">
          <h3>No saved dispatches yet</h3>
          <p>Bookmark any article, concept capsule, or tool to collect it here for structured revision.</p>
          <div className="flex flex-wrap gap-2 mt-2">
            <Link className="btn primary" href="/">Browse Stories</Link>
            <Link className="btn ghost" href="/facts">Explore Capsules</Link>
          </div>
        </div>
      ) : (
        <>
          {savedArticles.length > 0 && (
            <section aria-labelledby="ba-h">
              <div className="section-head">
                <h2 id="ba-h" style={{ fontSize: 15 }}>Saved Articles ({savedArticles.length})</h2>
                <Link className="sh-link" href="/revision">Launch Revision →</Link>
              </div>
              <div className="grid-cards cols-2">
                {savedArticles.map((a, idx) => (
                  <ArticleCard
                    key={a.id}
                    article={a}
                    isRead={readIds.has(a.id)}
                    isBookmarked
                    queue={savedArticles}
                    index={idx}
                  />
                ))}
              </div>
            </section>
          )}

          {savedFacts.length > 0 && (
            <section aria-labelledby="bf-h">
              <div className="section-head"><h2 id="bf-h" style={{ fontSize: 15 }}>Saved Capsules &amp; Tools</h2></div>
              <div className="grid-cards cols-3">
                {savedFacts.map((f) => (
                  <FactCard
                    key={f.id}
                    variant={f.kind}
                    item={f}
                    compact
                    isBookmarked
                    inReview={reviewSet.has(f.id)}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
}
