import Link from 'next/link';
import type { Metadata } from 'next';
import { ArticleCard } from '@/components/article/ArticleCard';
import { Icon } from '@/components/icons';
import { listArticles, factsForDate, getBookmarkedIdSet, getReadIds, getPrefs } from '@/lib/db/queries';
import { getSessionUserId } from '@/lib/session';
import { ensureLiveReady } from '@/lib/news/coldstart';

export const metadata: Metadata = { title: 'Exam Radar — UPSC & APPSC' };
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const PAPERS = [
  { key: 'GS-II', label: 'GS-II', blurb: 'Polity, Constitution, Governance, International Relations' },
  { key: 'GS-III', label: 'GS-III', blurb: 'Economy, Security, Science & Tech, Environment' },
  { key: 'GS-I', label: 'GS-I', blurb: 'History, Geography, Society' },
  { key: 'GS-IV', label: 'GS-IV', blurb: 'Ethics, Integrity, Case Studies' },
  { key: 'APPSC', label: 'APPSC', blurb: 'Andhra Pradesh Policy, Infrastructure & Regional Economy' },
];

export default async function UpscPage({ searchParams }: { searchParams: Promise<{ paper?: string }> }) {
  await ensureLiveReady();
  const sp = await searchParams;
  const userId = await getSessionUserId();
  const prefs = getPrefs(userId);
  const bookmarkedSet = getBookmarkedIdSet(userId, 'article');
  const readSet = getReadIds(userId);

  const defaultPaper = prefs.exam === 'APPSC' ? 'APPSC' : 'GS-II';
  const paper = PAPERS.find((p) => p.key === sp.paper)?.key ?? defaultPaper;

  const { items: archivePool } = listArticles({ pageSize: 60, prefs });
  const { items: secondPage } = listArticles({ page: 2, pageSize: 60, prefs });
  const all = [...archivePool, ...secondPage];

  const paperItems = all.filter((a) => a.gs_paper === paper);
  const prelimsItems = all.filter((a) => a.prelims_fact);
  const daily = factsForDate();

  return (
    <>
      <header className="panel">
        <div className="section-head" style={{ marginBottom: 4 }}>
          <h2>
            <span className="sh-glyph"><Icon name="upsc" size={18} /></span>
            <span>Exam Radar — Syllabus-Mapped Dispatches</span>
          </h2>
          <span className="sh-link mono">{all.filter((a) => a.gs_paper).length} GS-tagged</span>
        </div>
        <div className="chips mt-2">
          {PAPERS.map((p) => (
            <Link key={p.key} href={`/upsc?paper=${p.key}`} className={`chip${paper === p.key ? ' active' : ''}`} title={p.blurb}>
              {p.label}
            </Link>
          ))}
        </div>
        <p className="muted small mt-2" style={{ marginBottom: 0 }}>
          {PAPERS.find((p) => p.key === paper)?.blurb}
        </p>
      </header>

      <section aria-labelledby="gs-h">
        <div className="section-head">
          <h2 id="gs-h">
            <span className="sh-glyph"><Icon name="layers" size={16} /></span>
            <span>{paper} Coverage ({paperItems.length})</span>
          </h2>
        </div>
        {paperItems.length ? (
          <div className="grid-cards cols-2">
            {paperItems.slice(0, 10).map((a) => (
              <ArticleCard
                key={a.id}
                article={a}
                isBookmarked={bookmarkedSet.has(a.id)}
                isRead={readSet.has(a.id)}
              />
            ))}
          </div>
        ) : (
          <div className="empty">
            <h3>No {paper}-tagged dispatches in the active window</h3>
            <p>Select another General Studies tab or sync fresh feeds from the top bar.</p>
          </div>
        )}
      </section>

      <section aria-labelledby="pre-h">
        <div className="section-head">
          <h2 id="pre-h">
            <span className="sh-glyph"><Icon name="sparkles" size={16} /></span>
            <span>Prelims Fact Radar</span>
          </h2>
          <Link className="sh-link" href="/facts">All capsules →</Link>
        </div>
        {prelimsItems.length ? (
          <div className="grid-cards cols-2">
            {prelimsItems.slice(0, 6).map((a) => (
              <div key={a.id} className="card">
                <div className="card-top">
                  <span className="badge gs">PRELIMS</span>
                  <span className="tag">{a.category}</span>
                </div>
                <h3 className="card-title" style={{ fontSize: 14.5 }}>
                  <Link href={`/article/${a.id}`}>{a.title.replace(/^Sample briefing — /, '')}</Link>
                </h3>
                <div className="card-why" style={{ marginBottom: 0 }}>
                  <span className="cw-label">FACT</span>
                  <span>{a.prelims_fact}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted small">No prelims facts extracted in this window.</p>
        )}
      </section>

      {daily.learning.length > 0 && (
        <section aria-labelledby="learn-h">
          <div className="section-head">
            <h2 id="learn-h">
              <span className="sh-glyph"><Icon name="book" size={16} /></span>
              <span>Today’s Concept Capsules</span>
            </h2>
          </div>
          <div className="grid-cards cols-3">
            {daily.learning.map((c) => (
              <div key={c.id} className="card">
                <div className="card-top"><span className="badge gs">CAPSULE</span></div>
                <h3 className="card-title" style={{ fontSize: 14.5 }}>{c.title}</h3>
                <p className="card-summary">{c.body}</p>
                {c.exam_relevance && <div className="card-meta">{c.exam_relevance}</div>}
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
