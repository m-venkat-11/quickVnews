import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  getArticle, relatedArticles, isInReview, getReadIds,
} from '@/lib/db/queries';
import { getActiveUserContext } from '@/lib/user-state';
import { ensureLiveReady } from '@/lib/news/coldstart';
import { extractReadableStory } from '@/lib/news/extractor';
import { recoverArticleFromUrl } from '@/lib/news/fallback';
import { CATEGORY_BY_SLUG } from '@/lib/config';
import { cleanNewsText } from '@/lib/utils/text';
import { istFull, relTime } from '@/lib/utils/time';
import { Icon } from '@/components/icons';
import { ConceptMap } from '@/components/article/ConceptMap';
import { HeroImage } from '@/components/article/HeroImage';
import { ArticleCard } from '@/components/article/ArticleCard';
import { DetailBookmark } from '@/components/article/DetailBookmark';
import { ReadTracker } from '@/components/article/ReadTracker';
import { ReviewButton } from '@/components/article/ReviewButton';
import { ShareButton } from '@/components/article/ShareButton';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

interface ArticleSearchParams {
  u?: string;
  t?: string;
  s?: string;
}

function readingTime(paragraphs: string[], summary?: string | null): string {
  const words = [summary, ...paragraphs].filter(Boolean).join(' ').split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.ceil(words / 200))} min read`;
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

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<ArticleSearchParams>;
}): Promise<Metadata> {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const article = getArticle(id);
  if (!article) {
    return { title: sp.t ? cleanNewsText(sp.t) : 'MERIDIAN BRIEF Dispatch' };
  }
  const title = cleanNewsText(article.title.replace(/^Sample briefing\s*[—-]\s*/i, ''));
  return {
    title,
    description: article.quick_summary ?? article.summary ?? undefined,
    openGraph: {
      title,
      description: article.quick_summary ?? article.summary ?? undefined,
      type: 'article',
      publishedTime: article.published_at,
    },
  };
}

export default async function ArticlePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<ArticleSearchParams>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  let article = getArticle(id);
  let extracted = null;

  if (!article) {
    await ensureLiveReady({ forceIfMissing: true });
    article = getArticle(id);
  }
  if (!article && sp.u) {
    const recovered = await recoverArticleFromUrl(id, sp.u, sp.t, sp.s);
    if (recovered) {
      article = recovered.article;
      extracted = recovered.extracted;
    }
  }
  if (!article) notFound();

  const [ctx, storyExtract] = await Promise.all([
    getActiveUserContext(),
    extracted ? Promise.resolve(extracted) : extractReadableStory(article.source_url),
  ]);

  const { userId, articleBookmarks: bookmarkedSet } = ctx;
  const bookmarked = bookmarkedSet.has(article.id);
  const inReview = isInReview(userId, 'article', article.id);
  const readSet = getReadIds(userId);
  const related = relatedArticles(article, 3);
  const cat = CATEGORY_BY_SLUG[article.category];

  const cleanTitle = cleanNewsText(article.title.replace(/^Sample briefing\s*[—-]\s*/i, ''));
  const brief60 =
    cleanNewsText(article.quick_summary ?? article.summary ?? storyExtract?.summary ?? '') || cleanTitle;
  const bullets = article.key_facts
    .map((f) => cleanNewsText(f))
    .filter((f) => f.length > 10 && !brief60.toLowerCase().includes(f.toLowerCase().slice(0, 32)))
    .slice(0, 4);

  const fallbackLong =
    article.what_happened &&
    article.what_happened.length > 220 &&
    article.what_happened.trim() !== brief60.trim()
      ? [cleanNewsText(article.what_happened)]
      : [];

  const fullParagraphs =
    storyExtract?.paragraphs && storyExtract.paragraphs.length > 0 ? storyExtract.paragraphs : fallbackLong;

  const whyText = cleanNewsText(article.why_it_matters ?? '');
  const indiaText = cleanNewsText(article.india_angle ?? '');
  const showIndiaSeparate =
    Boolean(indiaText) && indiaText.toLowerCase().slice(0, 32) !== whyText.toLowerCase().slice(0, 32);
  const showConceptMap = Boolean(article.static_concepts.length > 0 || article.gs_paper);
  const hasExamSection = Boolean(whyText || showIndiaSeparate || article.prelims_fact || showConceptMap);

  return (
    <article>
      <ReadTracker articleId={article.id} />

      <div className="mb-3 flex items-center justify-between gap-2">
        <Link href="/" className="small muted">← Back to Intelligence Desk</Link>
        <a
          href={storyExtract?.finalUrl || article.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="small"
          style={{ color: 'var(--accent)', fontWeight: 600 }}
        >
          {article.source_name.replace(/ \(sample\)$/, '')} ↗
        </a>
      </div>

      <div className="article-layout">
        {/* ---------------- STRUCTURED DOSSIER ---------------- */}
        <div style={{ minWidth: 0 }}>
          <div className="article-hero">
            <div className="card-top">
              <span className={`badge ${article.priority.toLowerCase()}`}>{article.priority}</span>
              <Link
                href={`/topic/${article.category === 'vizag' ? 'visakhapatnam' : article.category}`}
                className="tag"
              >
                {cat?.label ?? article.category}
              </Link>
              {article.gs_paper && <span className="badge gs">{article.gs_paper}</span>}
              <TierBadge tier={article.source_tier} />
            </div>

            <h1>{cleanTitle}</h1>

            <div className="card-meta">
              <span>{istFull(article.published_at)} IST</span>
              <span className="dotsep">·</span>
              <span>{relTime(article.published_at)}</span>
              <span className="dotsep">·</span>
              <span>{readingTime(fullParagraphs, brief60)}</span>
              <span className="dotsep">·</span>
              <a
                href={storyExtract?.finalUrl || article.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="src"
              >
                {article.source_name.replace(/ \(sample\)$/, '')}
              </a>
            </div>
          </div>

          {storyExtract?.image && <HeroImage src={storyExtract.image} />}

          <section className="article-section">
            <div className="reader-kicker">IN 60 WORDS</div>
            <p className="prose-lead" style={{ marginTop: 6 }}>{brief60}</p>
          </section>

          {bullets.length > 0 && (
            <section className="article-section">
              <div className="reader-kicker">KEY TAKEAWAYS</div>
              <ul className="reader-bullets" style={{ marginTop: 10 }}>
                {bullets.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </section>
          )}

          <section className="article-section">
            <div className="reader-kicker">FULL COVERAGE</div>
            {fullParagraphs.length > 0 ? (
              <div className="reader-paras" style={{ marginTop: 10 }}>
                {fullParagraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
                <p className="small muted" style={{ margin: 0 }}>
                  {storyExtract?.summary ||
                    'Publisher restricts embedded full text. Open the original dispatch to read the full report.'}
                </p>
                <a
                  href={storyExtract?.finalUrl || article.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn primary"
                >
                  <span>Read at Publisher</span>
                  <Icon name="external" size={14} />
                </a>
              </div>
            )}
          </section>

          {hasExamSection && (
            <section className="article-section">
              <div className="reader-kicker">INDIA &amp; EXAM LENS</div>
              {whyText && <p style={{ marginTop: 8 }}>{whyText}</p>}
              {showIndiaSeparate && <p className="muted" style={{ marginTop: 8 }}>{indiaText}</p>}
              {article.prelims_fact && (
                <div className="card-why" style={{ marginTop: 10 }}>
                  <span className="cw-label">PRELIMS</span>
                  <span>{cleanNewsText(article.prelims_fact)}</span>
                </div>
              )}
              {showConceptMap && (
                <div style={{ marginTop: 14 }}>
                  <ConceptMap article={article} />
                </div>
              )}
            </section>
          )}
        </div>

        {/* ---------------- STICKY DOSSIER SIDEBAR ---------------- */}
        <aside className="dossier-aside">
          <div className="panel">
            <div className="flex items-center justify-between mb-2">
              <span className="mono small muted" style={{ fontSize: 10.5, letterSpacing: '0.14em' }}>ACTIONS</span>
              <DetailBookmark articleId={article.id} initial={bookmarked} />
            </div>
            <div className="flex-col gap-2">
              <ReviewButton itemId={article.id} initial={inReview} />
              <ShareButton title={cleanTitle} url={`/article/${article.id}`} summary={brief60} />
              <a
                href={storyExtract?.finalUrl || article.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn primary"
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

      {related.length > 0 && (
        <section aria-labelledby="rel-h" className="mt-4" style={{ paddingTop: 18, borderTop: '1px solid var(--line-soft)' }}>
          <div className="section-head">
            <h2 id="rel-h" style={{ fontSize: 16 }}>Related Dispatches</h2>
          </div>
          <div className="grid-cards cols-3">
            {related.map((a, idx) => (
              <ArticleCard
                key={a.id}
                article={a}
                showWhy={false}
                isBookmarked={bookmarkedSet.has(a.id)}
                isRead={readSet.has(a.id)}
                queue={related}
                index={idx}
              />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
