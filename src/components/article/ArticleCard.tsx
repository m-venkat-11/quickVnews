'use client';

import type { MouseEvent } from 'react';
import Link from 'next/link';
import type { Article } from '@/lib/types';
import { CATEGORY_BY_SLUG } from '@/lib/config';
import { relTime } from '@/lib/utils/time';
import { cleanNewsText, truncate } from '@/lib/utils/text';
import { Icon } from '@/components/icons';
import { BookmarkButton } from './BookmarkButton';
import { articleHref, useReader } from './ReaderContext';

function shouldIgnoreCardClick(e: MouseEvent<HTMLElement>): boolean {
  const target = e.target as HTMLElement | null;
  if (target?.closest('a, button, input, select, textarea')) return true;
  const sel = typeof window !== 'undefined' ? window.getSelection()?.toString() : '';
  return Boolean(sel && sel.trim().length > 0);
}

function pickCardHighlight(article: Article, summaryText: string): { label: string; text: string } | null {
  const leadFact = article.key_facts.map((f) => cleanNewsText(f)).find((f) => f.length > 14);
  if (leadFact && !summaryText.toLowerCase().includes(leadFact.toLowerCase().slice(0, 28))) {
    return { label: 'KEY POINT', text: truncate(leadFact, 130) };
  }
  const why = cleanNewsText(article.why_it_matters || '');
  if (why && why.length > 16 && !summaryText.toLowerCase().includes(why.toLowerCase().slice(0, 28))) {
    return { label: 'IMPACT', text: truncate(why, 130) };
  }
  return null;
}

export function ArticleCard({
  article,
  showWhy = true,
  isRead = false,
  isBookmarked = false,
  queue,
  index,
}: {
  article: Article;
  showWhy?: boolean;
  isRead?: boolean;
  isBookmarked?: boolean;
  queue?: Article[];
  index?: number;
}) {
  const { openArticle } = useReader();
  const cat = CATEGORY_BY_SLUG[article.category];
  const cleanTitle = cleanNewsText(article.title.replace(/^Sample briefing\s*[—-]\s*/i, ''));
  const dek = cleanNewsText(article.quick_summary || article.summary || '');
  const showDek = Boolean(dek && dek.trim().toLowerCase() !== cleanTitle.trim().toLowerCase());
  const highlight = showWhy ? pickCardHighlight(article, dek) : null;
  const href = articleHref(article);
  const sourceLabel = article.source_name.replace(/ \(sample\)$/, '');

  const handleOpenLink = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      openArticle(article, queue, index);
    }
  };

  return (
    <article
      className={`card card-interactive${article.priority === 'CRITICAL' ? ' critical' : ''}`}
      onClick={(e) => {
        if (!shouldIgnoreCardClick(e)) openArticle(article, queue, index);
      }}
    >
      <div className="card-top">
        <span className={`badge ${article.priority.toLowerCase()}`}>{article.priority}</span>
        <span className="tag">{cat?.short ?? cat?.label ?? article.category}</span>
        {article.gs_paper && <span className="badge gs">{article.gs_paper}</span>}
        {isRead && (
          <span className="tag" style={{ color: 'var(--green)', borderColor: 'color-mix(in srgb, var(--green) 35%, transparent)' }}>
            Read
          </span>
        )}
        <span className="mono tiny muted" style={{ marginLeft: 'auto' }}>
          {relTime(article.published_at)}
        </span>
        <div className="bm-slot">
          <BookmarkButton itemId={article.id} initial={isBookmarked} />
        </div>
      </div>

      <h3 className="card-title">
        <Link href={href} onClick={handleOpenLink}>
          {cleanTitle}
        </Link>
      </h3>

      {showDek && <p className="card-summary">{dek}</p>}

      {highlight && (
        <div className="card-why">
          <span className="cw-label">{highlight.label}</span>
          <span>{highlight.text}</span>
        </div>
      )}

      <div className="card-meta">
        <a className="src" href={article.source_url} target="_blank" rel="noopener noreferrer">
          {sourceLabel}
        </a>
        {article.region && article.region !== 'India' && (
          <>
            <span className="dotsep">·</span>
            <span>{article.region}</span>
          </>
        )}
        {article.confidence === 'official' && (
          <>
            <span className="dotsep">·</span>
            <span className="confidence official">
              <Icon name="check" size={11} />
              <span>Official</span>
            </span>
          </>
        )}
        <span className="card-read-cue">
          Read brief <Icon name="chevron-right" size={12} />
        </span>
      </div>
    </article>
  );
}

export function ArticleRow({
  article,
  isBookmarked = false,
  queue,
  index,
}: {
  article: Article;
  isBookmarked?: boolean;
  queue?: Article[];
  index?: number;
}) {
  const { openArticle } = useReader();
  const cat = CATEGORY_BY_SLUG[article.category];
  const href = articleHref(article);
  const cleanTitle = cleanNewsText(article.title.replace(/^Sample briefing\s*[—-]\s*/i, ''));

  return (
    <article
      className="card card-interactive"
      style={{ padding: '12px 14px' }}
      onClick={(e) => {
        if (!shouldIgnoreCardClick(e)) openArticle(article, queue, index);
      }}
    >
      <div className="card-top" style={{ marginBottom: 5 }}>
        <span className={`badge ${article.priority.toLowerCase()}`}>{article.priority}</span>
        <span className="tag">{cat?.short ?? article.category}</span>
        {article.gs_paper && <span className="badge gs">{article.gs_paper}</span>}
        <span className="mono tiny muted" style={{ marginLeft: 'auto' }}>
          {relTime(article.published_at)}
        </span>
        <BookmarkButton itemId={article.id} initial={isBookmarked} />
      </div>
      <h3 className="card-title" style={{ fontSize: 15 }}>
        <Link
          href={href}
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
              e.preventDefault();
              openArticle(article, queue, index);
            }
          }}
        >
          {cleanTitle}
        </Link>
      </h3>
      <div className="card-meta">
        <span>{article.source_name.replace(/ \(sample\)$/, '')}</span>
        <span className="card-read-cue">
          Read <Icon name="chevron-right" size={12} />
        </span>
      </div>
    </article>
  );
}
