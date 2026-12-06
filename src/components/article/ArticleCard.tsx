import Link from 'next/link';
import type { Article } from '@/lib/types';
import { CATEGORY_BY_SLUG } from '@/lib/config';
import { relTime } from '@/lib/utils/time';
import { truncate } from '@/lib/utils/text';
import { Icon } from '@/components/icons';
import { BookmarkButton } from './BookmarkButton';

function ConfidenceLabel({ article }: { article: Article }) {
  const c = article.confidence;
  if (!c) return null;
  const map: Record<string, string> = {
    official: 'Official wire',
    'multi-source': 'Multi-source',
    'source-verified': 'Verified outlet',
    developing: 'Developing',
    'reports-differ': 'Reports differ',
  };
  return (
    <span className={`confidence ${c}`} title={map[c]}>
      <Icon name="check" size={11} />
      <span>{map[c]}</span>
    </span>
  );
}

function TierTag({ tier }: { tier: number }) {
  const label = tier === 1 ? 'Tier 1' : tier === 2 ? 'Tier 2' : 'Tier 3';
  const color = tier === 1 ? 'var(--green)' : tier === 2 ? 'var(--accent)' : 'var(--muted)';
  return (
    <span className="mono" style={{ color, fontSize: 10.5, fontWeight: 600 }} title={`${label} credibility source`}>
      {label}
    </span>
  );
}

export function ArticleCard({
  article,
  showWhy = true,
  isRead = false,
  isBookmarked = false,
}: {
  article: Article;
  showWhy?: boolean;
  isRead?: boolean;
  isBookmarked?: boolean;
}) {
  const cat = CATEGORY_BY_SLUG[article.category];
  const cleanTitle = article.title.replace(/^Sample briefing — /, '');
  const dek = article.quick_summary || article.summary || '';
  const showDek = Boolean(dek && dek.trim().toLowerCase() !== cleanTitle.trim().toLowerCase());
  const readMins = Math.max(
    1,
    Math.ceil([article.summary, article.why_it_matters].filter(Boolean).join(' ').split(/\s+/).length / 200)
  );

  return (
    <article className={`card${article.priority === 'CRITICAL' ? ' critical' : ''}`}>
      <div className="card-top">
        <span className={`badge ${article.priority.toLowerCase()}`}>{article.priority}</span>
        <span className="tag">{cat?.short ?? article.category}</span>
        {article.gs_paper && <span className="badge gs">{article.gs_paper}</span>}
        {isRead && (
          <span className="tag" style={{ color: 'var(--green)', borderColor: 'color-mix(in srgb, var(--green) 35%, transparent)' }}>
            Read
          </span>
        )}
        {article.is_demo === 1 && (
          <span className="badge sample" title="Offline sample briefing">SAMPLE</span>
        )}
        <BookmarkButton itemId={article.id} initial={isBookmarked} />
      </div>

      <h3 className="card-title">
        <Link href={`/article/${article.id}`}>{cleanTitle}</Link>
      </h3>

      {showDek && <p className="card-summary">{dek}</p>}

      {showWhy && article.why_it_matters && (
        <div className="card-why">
          <span className="cw-label">IMPACT</span>
          <span>{truncate(article.why_it_matters, 165)}</span>
        </div>
      )}

      <div className="card-meta">
        <span>{relTime(article.published_at)}</span>
        <span className="dotsep">·</span>
        <TierTag tier={article.source_tier} />
        <a className="src" href={article.source_url} target="_blank" rel="noopener noreferrer">
          {article.source_name.replace(/ \(sample\)$/, '')}
        </a>
        <span className="dotsep">·</span>
        <ConfidenceLabel article={article} />
        {article.region && (
          <>
            <span className="dotsep">·</span>
            <span>{article.region}</span>
          </>
        )}
        <span className="dotsep">·</span>
        <span>{readMins}m</span>
      </div>
    </article>
  );
}

export function ArticleRow({
  article,
  isBookmarked = false,
}: {
  article: Article;
  isBookmarked?: boolean;
}) {
  const cat = CATEGORY_BY_SLUG[article.category];
  return (
    <article className="card" style={{ padding: '12px 14px' }}>
      <div className="card-top" style={{ marginBottom: 4 }}>
        <span className={`badge ${article.priority.toLowerCase()}`}>{article.priority}</span>
        <span className="tag">{cat?.short ?? article.category}</span>
        {article.gs_paper && <span className="badge gs">{article.gs_paper}</span>}
        {article.is_demo === 1 && <span className="badge sample">SAMPLE</span>}
        <BookmarkButton itemId={article.id} initial={isBookmarked} />
      </div>
      <h3 className="card-title" style={{ fontSize: 14 }}>
        <Link href={`/article/${article.id}`}>{article.title.replace(/^Sample briefing — /, '')}</Link>
      </h3>
      <div className="card-meta">
        <span>{relTime(article.published_at)}</span>
        <span className="dotsep">·</span>
        <span>{article.source_name.replace(/ \(sample\)$/, '')}</span>
      </div>
    </article>
  );
}
