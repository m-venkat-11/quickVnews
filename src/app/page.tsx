import Link from 'next/link';
import type { Metadata } from 'next';
import { ArticleCard } from '@/components/article/ArticleCard';
import { HeroStatus } from '@/components/home/HeroStatus';
import { CommandFeed } from '@/components/home/CommandFeed';
import { BookmarkButton } from '@/components/article/BookmarkButton';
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
  const lead = top[0] ?? null;
  const wire = top.slice(1, 5);

  const streamInit = listArticles({ pageSize: 10, prefs });
  const vizagAp = listArticles({ categories: ['vizag', 'ap'], pageSize: 3, prefs }).items;
  const geoHot = listArticles({ category: 'world', pageSize: 4, prefs }).items;

  const daily = factsForDate();
  const briefing = getBriefing();
  const focusLabel = `${prefs.exam} · ${prefs.location}`;

  return (
    <>
      {/* ---------------- EXECUTIVE DESK HEADER ---------------- */}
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

      {/* ---------------- LEAD BRIEFING BENTO ---------------- */}
      {lead ? (
        <section aria-label="Lead intelligence briefing" className="bento-lead">
          <article className="lead-card">
            <div>
              <div className="card-top">
                <span className={`badge ${lead.priority.toLowerCase()}`}>{lead.priority}</span>
                <span className="tag">{CATEGORY_BY_SLUG[lead.category]?.short ?? lead.category}</span>
                {lead.gs_paper && <span className="badge gs">{lead.gs_paper}</span>}
                {lead.is_demo === 1 && <span className="badge sample">SAMPLE</span>}
                <BookmarkButton itemId={lead.id} initial={bookmarkedIds.has(lead.id)} />
              </div>
              <h2>
                <Link href={`/article/${lead.id}`}>{lead.title.replace(/^Sample briefing — /, '')}</Link>
              </h2>
              <p className="lead-dek">
                {lead.summary || lead.quick_summary}
              </p>
            </div>

            {lead.why_it_matters && (
              <div className="lead-brief-box">
                <strong>STRATEGIC &amp; EXAM IMPACT</strong>
                <span>{lead.why_it_matters}</span>
              </div>
            )}

            <div className="card-meta" style={{ paddingTop: 2 }}>
              <span>{relTime(lead.published_at)}</span>
              <span className="dotsep">·</span>
              <span className="mono" style={{ fontSize: 10.5, color: lead.source_tier === 1 ? 'var(--green)' : 'var(--accent)' }}>
                Tier {lead.source_tier}
              </span>
              <a className="src" href={lead.source_url} target="_blank" rel="noopener noreferrer">
                {lead.source_name.replace(/ \(sample\)$/, '')}
              </a>
              {lead.region && (
                <>
                  <span className="dotsep">·</span>
                  <span>{lead.region}</span>
                </>
              )}
              <Link href={`/article/${lead.id}`} style={{ marginLeft: 'auto', color: 'var(--accent)', fontWeight: 600 }}>
                Read dossier →
              </Link>
            </div>
          </article>

          <div className="wire-stack">
            <div className="wire-head">
              <span>Priority Dispatches</span>
              <Link href="/brief" style={{ color: 'var(--accent)', textTransform: 'none', letterSpacing: 0 }}>
                Full brief →
              </Link>
            </div>
            {wire.map((a, idx) => (
              <Link key={a.id} href={`/article/${a.id}`} className="wire-item">
                <span className="wire-num">{String(idx + 1).padStart(2, '0')}</span>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <span className={`badge ${a.priority.toLowerCase()}`}>{a.priority}</span>
                      <span className="tag">{CATEGORY_BY_SLUG[a.category]?.short ?? a.category}</span>
                      {a.gs_paper && <span className="badge gs">{a.gs_paper}</span>}
                    </div>
                    <span className="mono small muted">{relTime(a.published_at)}</span>
                  </div>
                  <div className="wire-item-title">{a.title.replace(/^Sample briefing — /, '')}</div>
                  <span className="small muted">{a.source_name.replace(/ \(sample\)$/, '')}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <div className="empty">
          <h3>Syncing Initial Intelligence</h3>
          <p>Click Sync in the top bar to fetch live RSS and official dispatches.</p>
        </div>
      )}

      {/* ---------------- INTERACTIVE INTELLIGENCE STREAM ---------------- */}
      <CommandFeed
        initialItems={streamInit.items}
        initialTotal={streamInit.total}
        bookmarkedIds={[...bookmarkedIds]}
        readIds={[...readIds]}
        focusLabel={focusLabel}
      />

      {/* ---------------- REGIONAL & THEATRE SPOTLIGHTS ---------------- */}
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

      {/* ---------------- DAILY STUDY CAPSULES ---------------- */}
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
