import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  getArticle, relatedArticles, isBookmarked, isInReview,
  getBookmarkedIdSet, getReadIds, getPrefs,
} from '@/lib/db/queries';
import { getSessionUserId } from '@/lib/session';
import { ensureLiveReady } from '@/lib/news/coldstart';
import { CATEGORY_BY_SLUG } from '@/lib/config';
import { istFull, relTime } from '@/lib/utils/time';
import { Icon } from '@/components/icons';
import { ConceptMap } from '@/components/article/ConceptMap';
import { ExplainToggle } from '@/components/article/ExplainToggle';
import { ArticleCard } from '@/components/article/ArticleCard';
import { DetailBookmark } from '@/components/article/DetailBookmark';
import { ReadTracker } from '@/components/article/ReadTracker';
import { ReviewButton } from '@/components/article/ReviewButton';
import { ShareButton } from '@/components/article/ShareButton';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function readingTime(article: { summary?: string | null; deep_summary?: string | null; background?: string | null; why_it_matters?: string | null }): string {
  const text = [article.summary, article.deep_summary, article.background, article.why_it_matters].filter(Boolean).join(' ');
  const words = text.split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 200));
  return `${minutes} min read`;
}

function TierBadge({ tier }: { tier: number }) {
  const label = tier === 1 ? 'Tier 1 · Official' : tier === 2 ? 'Tier 2 · Reputable' : 'Tier 3 · Specialist';
  const color = tier === 1 ? 'var(--green)' : tier === 2 ? 'var(--accent)' : 'var(--muted)';
  return (
    <span className="mono" style={{ color, fontSize: 11, fontWeight: 600 }}>
      {label}
    </span>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const article = getArticle(id);
  if (!article) return { title: 'Dispatch not found' };
  return {
    title: article.title,
    description: article.quick_summary ?? article.summary ?? undefined,
    openGraph: {
      title: article.title,
      description: article.quick_summary ?? article.summary ?? undefined,
      type: 'article',
      publishedTime: article.published_at,
    },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let article = getArticle(id);
  if (!article) {
    await ensureLiveReady({ forceIfMissing: true });
    article = getArticle(id);
  }
  if (!article) notFound();

  const userId = await getSessionUserId();
  const prefs = getPrefs(userId);
  const bookmarked = isBookmarked(userId, 'article', article.id);
  const inReview = isInReview(userId, 'article', article.id);
  const bookmarkedSet = getBookmarkedIdSet(userId, 'article');
  const readSet = getReadIds(userId);

  const related = relatedArticles(article, 3);
  const cat = CATEGORY_BY_SLUG[article.category];
  const cleanTitle = article.title.replace(/^Sample briefing — /, '');

  const showWhatHappened = Boolean(
    article.what_happened &&
      article.what_happened.trim() !== (article.summary ?? '').trim() &&
      article.what_happened.trim() !== cleanTitle.trim()
  );

  return (
    <article>
      <ReadTracker articleId={article.id} />

      <div className="mb-3">
        <Link href="/" className="small muted">← Back to Command Desk</Link>
      </div>

      <div className="article-layout">
        {/* ---------------- MAIN EDITORIAL BRIEF ---------------- */}
        <div style={{ minWidth: 0 }}>
          <div className="article-hero">
            <div className="card-top">
              <span className={`badge ${article.priority.toLowerCase()}`}>{article.priority}</span>
              <Link href={`/topic/${article.category === 'vizag' ? 'visakhapatnam' : article.category}`} className="tag">
                {cat?.label ?? article.category}
              </Link>
              {article.gs_paper && <span className="badge gs">{article.gs_paper}</span>}
              {article.is_demo === 1 && <span className="badge sample">SAMPLE</span>}
              <TierBadge tier={article.source_tier} />
            </div>

            <h1>{cleanTitle}</h1>

            <div className="card-meta">
              <span>{istFull(article.published_at)} IST</span>
              <span className="dotsep">·</span>
              <span>{relTime(article.published_at)}</span>
              <span className="dotsep">·</span>
              <span>{readingTime(article)}</span>
              <span className="dotsep">·</span>
              <a href={article.source_url} target="_blank" rel="noopener noreferrer" className="src">
                {article.source_name.replace(/ \(sample\)$/, '')}
              </a>
            </div>
          </div>

          <ExplainToggle article={article} defaultLevel={prefs.explain_level} />

          {showWhatHappened && (
            <section className="article-section">
              <h3>Dispatch Details</h3>
              <p>{article.what_happened}</p>
            </section>
          )}

          {article.background && (
            <section className="article-section">
              <h3>Policy &amp; Structural Context</h3>
              <p>{article.background}</p>
            </section>
          )}

          {article.why_it_matters && (
            <section className="article-section">
              <h3>Strategic &amp; Exam Significance</h3>
              <p>{article.why_it_matters}</p>
            </section>
          )}

          {article.key_facts.length > 0 && (
            <section className="article-section">
              <h3>Key Data &amp; Takeaways</h3>
              <ul>
                {article.key_facts.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            </section>
          )}

          {article.india_angle && (
            <section className="article-section">
              <h3>India Strategic Angle</h3>
              <p>{article.india_angle}</p>
            </section>
          )}

          {article.prelims_fact && (
            <section className="article-section">
              <h3>Prelims Revision Anchor</h3>
              <div className="card-why">
                <span className="cw-label">PRELIMS</span>
                <span>{article.prelims_fact}</span>
              </div>
            </section>
          )}

          <section className="article-section">
            <h3>Syllabus Connection Map</h3>
            <ConceptMap article={article} />
          </section>
        </div>

        {/* ---------------- STICKY DOSSIER SIDEBAR ---------------- */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: 14, position: 'sticky', top: 76 }}>
          <div className="panel">
            <div className="flex items-center justify-between mb-2">
              <span className="mono small muted" style={{ fontSize: 10.5, letterSpacing: '0.14em' }}>ACTIONS</span>
              <DetailBookmark articleId={article.id} initial={bookmarked} />
            </div>
            <div className="flex-col gap-2">
              <ReviewButton itemId={article.id} initial={inReview} />
              <ShareButton title={cleanTitle} url={`/article/${article.id}`} summary={article.quick_summary} />
              <a
                href={article.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn ghost"
                style={{ fontSize: 13 }}
              >
                <Icon name="external" size={14} />
                <span>Open Original Source</span>
              </a>
            </div>
          </div>

          <div className="panel">
            <h3 className="mono small muted" style={{ margin: '0 0 12px', fontSize: 10.5, letterSpacing: '0.14em' }}>
              SOURCE VERIFICATION
            </h3>
            <dl className="kv" style={{ margin: 0 }}>
              <dt>Primary wire</dt>
              <dd>{article.source_name.replace(/ \(sample\)$/, '')}</dd>
              <dt>Credibility</dt>
              <dd><TierBadge tier={article.source_tier} /></dd>
              <dt>Confidence</dt>
              <dd>{article.confidence ?? 'source-verified'}</dd>
              <dt>Pipeline</dt>
              <dd>{article.ai_processed === 1 ? 'LLM synthesis' : 'Analytical engine'}</dd>
              {article.region && (
                <>
                  <dt>Region</dt>
                  <dd>{article.region}</dd>
                </>
              )}
            </dl>

            {article.sources.length > 1 && (
              <div className="mt-3 pt-2" style={{ borderTop: '1px solid var(--line-soft)' }}>
                <div className="small muted mb-1">Corroborating sources ({article.sources.length})</div>
                <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12.5 }}>
                  {article.sources.map((s, i) => (
                    <li key={i}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">{s.name}</a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {(article.countries.length > 0 || article.entities.length > 0 || article.keywords.length > 0) && (
            <div className="panel">
              <h3 className="mono small muted" style={{ margin: '0 0 10px', fontSize: 10.5, letterSpacing: '0.14em' }}>
                ENTITIES &amp; TAGS
              </h3>
              <div className="tags">
                {article.countries.map((c) => <span key={c} className="tag">{c}</span>)}
                {article.entities.map((e) => <span key={e} className="tag">{e}</span>)}
                {article.keywords.slice(0, 6).map((k) => <span key={k} className="tag">{k}</span>)}
              </div>
            </div>
          )}
        </aside>
      </div>

      <section aria-labelledby="rel-h" className="mt-4" style={{ paddingTop: 18, borderTop: '1px solid var(--line-soft)' }}>
        <div className="section-head">
          <h2 id="rel-h" style={{ fontSize: 16 }}>Related Dispatches</h2>
        </div>
        <div className="grid-cards cols-3">
          {related.map((a) => (
            <ArticleCard
              key={a.id}
              article={a}
              showWhy={false}
              isBookmarked={bookmarkedSet.has(a.id)}
              isRead={readSet.has(a.id)}
            />
          ))}
        </div>
      </section>
    </article>
  );
}
