import Link from 'next/link';
import type { Metadata } from 'next';
import { getBriefing, getArticle } from '@/lib/db/queries';
import { ensureLiveReady } from '@/lib/news/coldstart';
import { istDate, istWeekday, istFull } from '@/lib/utils/time';
import { Icon } from '@/components/icons';

export const metadata: Metadata = { title: 'Daily Intelligence Brief' };
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export default async function BriefPage() {
  await ensureLiveReady();
  const briefing = getBriefing();

  return (
    <>
      <section className="brief-hero">
        <div className="desk-kicker">DAILY INTELLIGENCE DIGEST</div>
        <h1 className="serif" style={{ margin: '0 0 6px', fontSize: 'clamp(26px, 3.4vw, 36px)' }}>
          {istWeekday(new Date())}, {istDate(new Date())}
        </h1>
        <p className="muted small" style={{ margin: 0 }}>
          {briefing
            ? `Compiled ${istFull(briefing.generated_at)} IST · Brief date ${briefing.date}`
            : 'No briefing compiled yet — run a live sync from the header.'}
        </p>
        <div className="flex gap-2 mt-3 flex-wrap">
          <Link className="btn ghost" href="/">← Command Desk</Link>
          <Link className="btn primary" href="/revision">
            <Icon name="revision" size={14} />
            <span>Start Revision Session</span>
          </Link>
        </div>
      </section>

      {!briefing ? (
        <div className="empty">
          <h3>Briefing Pending</h3>
          <p>Click Sync in the top bar to fetch live RSS sources and compile today’s executive brief.</p>
        </div>
      ) : (
        <>
          <section aria-labelledby="hl-h" className="panel">
            <div className="section-head">
              <h2 id="hl-h">
                <span className="sh-glyph"><Icon name="bolt" size={16} /></span>
                <span>Executive Headlines</span>
              </h2>
            </div>
            <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 9 }}>
              {briefing.headlines.map((h, i) => (
                <li key={i} style={{ color: 'var(--text)', fontSize: 15 }}>
                  {h.replace(/^Sample briefing — /, '')}
                </li>
              ))}
            </ol>
          </section>

          {briefing.sections.map((section) => {
            const resolved = section.articleIds
              .map((aid) => getArticle(aid))
              .filter((a): a is NonNullable<typeof a> => Boolean(a));
            if (resolved.length === 0) return null;

            return (
              <section key={section.key} aria-label={section.title}>
                <div className="section-head">
                  <h2 style={{ fontSize: 15.5 }}>
                    <span className="sh-glyph"><Icon name="layers" size={15} /></span>
                    <span>{section.title}</span>
                  </h2>
                </div>
                <div className="grid-cards cols-2">
                  {resolved.map((a) => (
                    <Link key={a.id} href={`/article/${a.id}`} className="card" style={{ display: 'flex' }}>
                      <div className="card-top">
                        <span className={`badge ${a.priority.toLowerCase()}`}>{a.priority}</span>
                        {a.gs_paper && <span className="badge gs">{a.gs_paper}</span>}
                      </div>
                      <h3 className="card-title" style={{ fontSize: 14.5 }}>
                        {a.title.replace(/^Sample briefing — /, '')}
                      </h3>
                      <p className="card-summary" style={{ marginBottom: 0 }}>
                        {a.quick_summary ?? a.summary}
                      </p>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}

          <section className="panel" aria-labelledby="rem-h" style={{ borderColor: 'color-mix(in srgb, var(--amber) 35%, var(--line-soft))' }}>
            <div className="section-head">
              <h2 id="rem-h">
                <span className="sh-glyph" style={{ color: 'var(--amber)' }}><Icon name="sparkles" size={16} /></span>
                <span>Five Retention Anchors Today</span>
              </h2>
            </div>
            <div className="remember-list">
              {briefing.remember.map((r, i) => (
                <div key={i} className="remember-item">{r.replace(/^Sample briefing — /, '')}</div>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}
