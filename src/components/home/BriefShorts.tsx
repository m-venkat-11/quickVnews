'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { Article } from '@/lib/types';
import { CATEGORY_BY_SLUG } from '@/lib/config';
import { relTime } from '@/lib/utils/time';
import { cleanNewsText } from '@/lib/utils/text';
import { Icon } from '@/components/icons';
import { BookmarkButton } from '@/components/article/BookmarkButton';
import { ShareButton } from '@/components/article/ShareButton';
import { articleHref, useReader } from '@/components/article/ReaderContext';

/**
 * Inshorts / DevBytes-inspired single-story card deck with swipe & keyboard support.
 * Keeps every story to a ~60-word plain summary, max 3 key takeaways, and 1-tap full story drawer.
 */
export function BriefShorts({
  articles,
  savedIds,
}: {
  articles: Article[];
  savedIds: Set<string>;
}) {
  const { openArticle } = useReader();
  const [idx, setIdx] = useState(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setIdx((prev) => Math.min(prev, Math.max(0, articles.length - 1)));
  }, [articles.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight' || e.key === 'j') {
        setIdx((i) => Math.min(articles.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'k') {
        setIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [articles.length]);

  if (articles.length === 0) return null;
  const current = articles[idx] ?? articles[0];
  const cat = CATEGORY_BY_SLUG[current.category];
  const title = cleanNewsText(current.title.replace(/^Sample briefing\s*[—-]\s*/i, ''));
  const brief = cleanNewsText(current.quick_summary ?? current.summary ?? '') || title;
  const bullets = current.key_facts
    .map((f) => cleanNewsText(f))
    .filter((f) => f.length > 10 && !brief.toLowerCase().includes(f.toLowerCase().slice(0, 30)))
    .slice(0, 3);
  const lens = cleanNewsText(current.india_angle || current.why_it_matters || '');
  const href = articleHref(current);
  const progress = Math.round(((idx + 1) / articles.length) * 100);

  return (
    <div
      className="shorts-deck"
      onTouchStart={(e) => {
        const t = e.touches[0];
        if (t) touchStart.current = { x: t.clientX, y: t.clientY };
      }}
      onTouchEnd={(e) => {
        const start = touchStart.current;
        const t = e.changedTouches[0];
        touchStart.current = null;
        if (!start || !t) return;
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        // Require intentional horizontal swipe (or decisive upward swipe)
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          if (dx < 0) setIdx((i) => Math.min(articles.length - 1, i + 1));
          else setIdx((i) => Math.max(0, i - 1));
        }
      }}
    >
      <div className="shorts-progress">
        <div className="shorts-progress-track">
          <div className="shorts-progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <span className="mono tiny muted">
          Brief {idx + 1} / {articles.length}
        </span>
      </div>

      <article className="shorts-card">
        <div className="shorts-card-top">
          <div className="shorts-badges">
            {cat && <span className="tag">{cat.short || cat.label}</span>}
            <span className={`badge ${current.priority.toLowerCase()}`}>{current.priority}</span>
            {current.gs_paper && <span className="badge gs">{current.gs_paper}</span>}
          </div>
          <span className="mono tiny muted">{relTime(current.published_at)}</span>
        </div>

        <h3 className="shorts-title">
          <Link
            href={href}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                e.preventDefault();
                openArticle(current, articles, idx);
              }
            }}
          >
            {title}
          </Link>
        </h3>

        <p className="shorts-summary">{brief}</p>

        {bullets.length > 0 && (
          <ul className="shorts-bullets">
            {bullets.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        )}

        {lens && (
          <div className="shorts-lens">
            <span className="cw-label">LENS</span>
            <span>{lens}</span>
          </div>
        )}

        <div className="shorts-source">
          <span>{current.source_name}</span>
          {current.region && current.region !== 'India' && <span>· {current.region}</span>}
        </div>

        <div className="shorts-actions">
          <div className="shorts-actions-left">
            <BookmarkButton itemId={current.id} initial={savedIds.has(current.id)} size="lg" />
            <ShareButton title={title} url={href} summary={brief} />
          </div>
          <div className="shorts-actions-right">
            <button
              type="button"
              className="btn ghost"
              onClick={() => openArticle(current, articles, idx)}
            >
              <Icon name="book" size={14} />
              <span>Read Story</span>
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={() => setIdx((i) => (i + 1 < articles.length ? i + 1 : 0))}
            >
              <span>{idx + 1 < articles.length ? 'Next Brief' : 'Restart'}</span>
              <Icon name="chevron-right" size={14} />
            </button>
          </div>
        </div>
      </article>

      <div className="shorts-nav-bar">
        <button
          type="button"
          className="btn ghost"
          onClick={() => setIdx((i) => Math.max(0, i - 1))}
          disabled={idx === 0}
        >
          ‹ Previous
        </button>
        <span className="tiny muted">Swipe horizontally or use ← / → keys</span>
        <button
          type="button"
          className="btn ghost"
          onClick={() => setIdx((i) => Math.min(articles.length - 1, i + 1))}
          disabled={idx >= articles.length - 1}
        >
          Next ›
        </button>
      </div>
    </div>
  );
}
