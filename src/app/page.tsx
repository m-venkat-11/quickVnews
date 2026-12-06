import Link from 'next/link';
import type { Metadata } from 'next';
import { HeroStatus } from '@/components/home/HeroStatus';
import { LiveDesk } from '@/components/home/LiveDesk';
import { Icon } from '@/components/icons';
import {
  listArticles, topDevelopments, factsForDate, getBriefing, getReadIds,
} from '@/lib/db/queries';
import { getActiveUserContext } from '@/lib/user-state';
import { ensureLiveReady } from '@/lib/news/coldstart';
import { APP, CATEGORY_BY_SLUG, AUTO_SYNC_MINUTES } from '@/lib/config';
import { istDate, istWeekday, relTime } from '@/lib/utils/time';

export const metadata: Metadata = {
  title: APP.seoTitle,
  description: APP.description,
};

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export default async function HomePage() {
  await ensureLiveReady();
  const { userId, prefs, articleBookmarks: bookmarkedIds } = await getActiveUserContext();
  const readIds = getReadIds(userId);

  const top = topDevelopments(5, undefined, prefs);
  const streamInit = listArticles({ pageSize: 10, prefs, sort: 'latest' });
  const vizagAp = listArticles({ categories: ['vizag', 'ap'], pageSize: 3, prefs, sort: 'latest' }).items;
  const geoHot = listArticles({ category: 'world', pageSize: 4, prefs, sort: 'latest' }).items;

  const daily = factsForDate();
  const briefing = getBriefing();
  const focusLabel = `${prefs.exam} · ${prefs.location}`;

  return (
    <>
      <header className="desk-header">
        <div>
          <div className="desk-kicker">
            <span>{istWeekday(new Date())} · {istDate(new Date())} IST</span>
          </div>
          <h1 className="desk-title">Strategic &amp; Civic Intelligence</h1>
          <p className="desk-sub">{APP.subtitle}</p>
        </div>

        <div className="desk-actions">
          <Link className="btn primary" href="/brief">
            <Icon name="doc" size={15} />
            <span>Daily Brief</span>
          </Link>
          <Link className="btn ghost" href="/topic/geopolitics">
            <Icon name="globe" size={15} />
            <span>Geopolitics Map</span>
          </Link>
          <Link className="btn ghost" href="/upsc">
            <Icon name="upsc" size={15} />
            <span>Exam Radar</span>
          </Link>
        </div>
      </header>

      <HeroStatus />

      <LiveDesk
        initialTop={top}
        initialItems={streamInit.items}
        initialTotal={streamInit.total}
        bookmarkedIds={[...bookmarkedIds]}
        readIds={[...readIds]}
        focusLabel={focusLabel}
      />

      <section aria-label="Regional and strategic desks" className="grid-cards cols-2">
        <div className="panel">
          <div className="section-head">
            <h2>
              <span className="sh-glyph"><Icon name="globe" size={16} /></span>
              <span>Geopolitics Highlights</span>
            </h2>
            <Link className="sh-link" href="/topic/geopolitics">Open Theatre Map →</Link>
          </div>
          <div className="flex-col gap-3">
            {geoHot.slice(0, 3).map((a) => (
              <div key={a.id} style={{ paddingBottom: 10, borderBottom: '1px solid var(--line-soft)' }}>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="mono small muted">{a.countries.slice(0, 2).join(' · ') || 'Global'}</span>
                  <span className="mono small muted">{relTime(a.published_at)}</span>
                </div>
                <Link href={`/article/${a.id}`} style={{ fontWeight: 600, fontSize: 14 }}>
                  {a.title.replace(/^Sample briefing — /, '')}
                </Link>
              </div>
            ))}
            {geoHot.length === 0 && <p className="small muted">No geopolitical dispatches in the active window.</p>}
          </div>
        </div>

        <div className="panel">
          <div className="section-head">
            <h2>
              <span className="sh-glyph"><Icon name="vizag" size={16} /></span>
              <span>Andhra Pradesh &amp; Visakhapatnam</span>
            </h2>
            <Link className="sh-link" href="/topic/visakhapatnam">Vizag Desk →</Link>
          </div>
          <div className="flex-col gap-3">
            {vizagAp.map((a) => (
              <div key={a.id} style={{ paddingBottom: 10, borderBottom: '1px solid var(--line-soft)' }}>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="tag">{CATEGORY_BY_SLUG[a.category]?.short ?? a.category}</span>
                  <span className="mono small muted">{relTime(a.published_at)}</span>
                </div>
                <Link href={`/article/${a.id}`} style={{ fontWeight: 600, fontSize: 14 }}>
                  {a.title.replace(/^Sample briefing — /, '')}
                </Link>
              </div>
            ))}
            {vizagAp.length === 0 && <p className="small muted">Syncing AP &amp; Visakhapatnam regional feeds.</p>}
          </div>
        </div>
      </section>

      {(daily.learning.length > 0 || daily.fact || daily.tool) && (
        <section aria-labelledby="capsules-h">
          <div className="section-head">
            <h2 id="capsules-h">
              <span className="sh-glyph"><Icon name="sparkles" size={16} /></span>
              <span>Concept Capsules &amp; Study Anchor</span>
            </h2>
            <Link className="sh-link" href="/facts">All capsules →</Link>
          </div>
          <div className="grid-cards cols-3">
            {daily.learning.slice(0, 2).map((c) => (
              <div key={c.id} className="card">
                <div className="card-top">
                  <span className="badge gs">CAPSULE</span>
                  {c.category && <span className="tag">{c.category}</span>}
                </div>
                <h3 className="card-title" style={{ fontSize: 14.5 }}>{c.title}</h3>
                <p className="card-summary">{c.body}</p>
                {c.exam_relevance && <div className="card-meta">{c.exam_relevance}</div>}
              </div>
            ))}
            {daily.tool && (
              <div className="card">
                <div className="card-top">
                  <span className="badge medium">STUDY TOOL</span>
                </div>
                <h3 className="card-title" style={{ fontSize: 14.5 }}>
                  <a href={daily.tool.meta.url ?? '#'} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
                    <span>{daily.tool.title}</span>
                    <Icon name="external" size={13} />
                  </a>
                </h3>
                <p className="card-summary">{daily.tool.body}</p>
                <div className="card-meta">Best for: {daily.tool.meta.best_for ?? 'research'}</div>
              </div>
            )}
          </div>
        </section>
      )}

      <footer className="footer">
        <span>© {new Date().getFullYear()} {APP.name} — {APP.tagline}</span>
        <span>
          Auto-sync every {AUTO_SYNC_MINUTES}m · Verified English RSS &amp; Official Wires
          {briefing ? ` · Brief ${briefing.date}` : ''}
        </span>
      </footer>
    </>
  );
}
