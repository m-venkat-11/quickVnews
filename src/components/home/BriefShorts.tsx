'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { Article } from '@/lib/types';
import { CATEGORY_BY_SLUG } from '@/lib/config';
import { relTime } from '@/lib/utils/time';
import { cleanNewsText } from '@/lib/utils/text';
import { Icon } from '@/components/icons';
import { BookmarkButton } from '@/components/article/BookmarkButton';
import { ShareButton } from '@/components/article/ShareButton';
import { articleHref, useReader } from '@/components/article/ReaderContext';

const VISUAL_TONES: Record<string, { a: string; b: string; label: string }> = {
  india: { a: '#e08b3a', b: '#1e3a5f', label: 'INDIA DESK' },
  politics: { a: '#d97706', b: '#334155', label: 'POLITY & PARLIAMENT' },
  world: { a: '#38bdf8', b: '#1e293b', label: 'WORLD & GEOPOLITICS' },
  economy: { a: '#10b981', b: '#1f2937', label: 'MARKETS & RBI' },
  ai: { a: '#818cf8', b: '#1e1b4b', label: 'AI & FRONTIER TECH' },
  science: { a: '#06b6d4', b: '#164e63', label: 'SCIENCE & SPACE' },
  defence: { a: '#ef4444', b: '#27272a', label: 'DEFENCE & SECURITY' },
  environment: { a: '#22c55e', b: '#14532d', label: 'CLIMATE & ECOLOGY' },
  government: { a: '#f59e0b', b: '#292524', label: 'SCHEMES & GOVERNANCE' },
  ap: { a: '#fb923c', b: '#292524', label: 'ANDHRA PRADESH' },
  vizag: { a: '#2dd4bf', b: '#134e4a', label: 'VISAKHAPATNAM' },
  upsc: { a: '#a78bfa', b: '#2e1065', label: 'EXAM INTELLIGENCE' },
  jobs: { a: '#f472b6', b: '#3b0764', label: 'EXAMS & CAREERS' },
};

/**
 * Full-screen responsive Swipe Deck:
 * - Desktop: Full-width editorial split stage (Hero Visual + Story Briefing on the left, clickable Up Next Wire on the right).
 * - Mobile: Full-viewport edge-to-edge swipe card with uncropped cover photo (`object-position: center 20%`).
 */
export function BriefShorts({
  articles,
  savedIds,
  onNeedMore,
  hasMore = false,
}: {
  articles: Article[];
  savedIds: Set<string>;
  onNeedMore?: () => void;
  hasMore?: boolean;
}) {
  const { openArticle } = useReader();
  const [idx, setIdx] = useState(0);
  const [animDir, setAnimDir] = useState<'next' | 'prev'>('next');
  const [animKey, setAnimKey] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [images, setImages] = useState<Record<string, string | null>>({});

  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const wheelLock = useRef(0);
  const loadedUrls = useRef(new Set<string>());

  useEffect(() => {
    setIdx((prev) => Math.min(prev, Math.max(0, articles.length - 1)));
  }, [articles.length]);

  const goTo = useCallback(
    (nextIdx: number, dir?: 'next' | 'prev') => {
      if (nextIdx < 0 || nextIdx >= articles.length || nextIdx === idx) return;
      setAnimDir(dir ?? (nextIdx > idx ? 'next' : 'prev'));
      setAnimKey((k) => k + 1);
      setIdx(nextIdx);
      if (hasMore && onNeedMore && nextIdx >= articles.length - 3) {
        onNeedMore();
      }
    },
    [articles.length, idx, hasMore, onNeedMore]
  );

  const step = useCallback(
    (delta: number) => {
      if (delta > 0 && idx + 1 < articles.length) goTo(idx + 1, 'next');
      else if (delta < 0 && idx > 0) goTo(idx - 1, 'prev');
    },
    [idx, articles.length, goTo]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'j') {
        if (idx + 1 < articles.length) {
          e.preventDefault();
          step(1);
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'k') {
        if (idx > 0) {
          e.preventDefault();
          step(-1);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [idx, articles.length, step]);

  useEffect(() => {
    const candidates = [articles[idx], articles[idx + 1], articles[idx + 2]].filter(Boolean) as Article[];
    for (const item of candidates) {
      if (!item.source_url || loadedUrls.current.has(item.source_url)) continue;
      loadedUrls.current.add(item.source_url);
      fetch(`/api/read-source?url=${encodeURIComponent(item.source_url)}`)
        .then((r) => (r.ok ? (r.json() as Promise<{ image?: string | null }>) : null))
        .then((data) => {
          if (data?.image) {
            setImages((prev) => ({ ...prev, [item.id]: data.image ?? null }));
          }
        })
        .catch(() => {});
    }
  }, [idx, articles]);

  if (articles.length === 0) return null;

  const current = articles[idx] ?? articles[0];
  const cat = CATEGORY_BY_SLUG[current.category];
  const tone = VISUAL_TONES[current.category] ?? VISUAL_TONES.world;
  const coverUrl = images[current.id];

  const title = cleanNewsText(current.title.replace(/^Sample briefing\s*[—-]\s*/i, ''));
  const brief = cleanNewsText(current.quick_summary ?? current.summary ?? '') || title;
  const bullets = current.key_facts
    .map((f) => cleanNewsText(f))
    .filter((f) => f.length > 10 && !brief.toLowerCase().includes(f.toLowerCase().slice(0, 30)))
    .slice(0, 3);
  const lens = cleanNewsText(current.india_angle || current.why_it_matters || '');
  const href = articleHref(current);
  const progress = Math.round(((idx + 1) / articles.length) * 100);

  // Build upcoming queue slice wrapping smoothly so desktop sidebar is always populated
  const queueItems = articles
    .map((a, i) => ({ article: a, index: i }))
    .filter(({ index }) => index !== idx)
    .slice(0, 8);

  return (
    <div className="shorts-workspace">
      <div className="shorts-main-col">
        <div className="shorts-progress">
          <div className="shorts-progress-track">
            <div className="shorts-progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <span className="mono tiny muted">
            {idx + 1} / {articles.length}
          </span>
        </div>

        <div
          className="shorts-stage"
          onWheel={(e) => {
            const now = Date.now();
            if (now - wheelLock.current < 480) return;
            if (Math.abs(e.deltaY) < 28) return;
            if (e.deltaY > 0 && idx + 1 < articles.length) {
              e.preventDefault();
              wheelLock.current = now;
              step(1);
            } else if (e.deltaY < 0 && idx > 0) {
              e.preventDefault();
              wheelLock.current = now;
              step(-1);
            }
          }}
          onTouchStart={(e) => {
            const target = e.target as HTMLElement | null;
            if (target?.closest('button, a')) return;
            const t = e.touches[0];
            if (t) {
              touchStart.current = { x: t.clientX, y: t.clientY };
              setDragging(false);
            }
          }}
          onTouchMove={(e) => {
            const start = touchStart.current;
            const t = e.touches[0];
            if (!start || !t) return;
            const dx = t.clientX - start.x;
            const dy = t.clientY - start.y;
            if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.1) {
              setDragging(true);
              setDragX(dx * 0.85);
            }
          }}
          onTouchEnd={() => {
            const offset = dragX;
            touchStart.current = null;
            setDragging(false);
            setDragX(0);
            if (offset < -55) step(1);
            else if (offset > 55) step(-1);
          }}
        >
          <article
            key={`${current.id}-${animKey}`}
            className={`shorts-split-card deck-enter-${animDir}`}
            style={{
              transform: dragX !== 0 ? `translate3d(${dragX}px, 0, 0) rotate(${dragX * 0.02}deg)` : undefined,
              transition: dragging ? 'none' : 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.25s ease',
              opacity: dragging ? Math.max(0.65, 1 - Math.abs(dragX) / 420) : 1,
            }}
          >
            {/* Uncropped responsive visual frame */}
            <div
              className="shorts-visual"
              style={{
                background: `linear-gradient(145deg, color-mix(in srgb, ${tone.a} 32%, var(--panel-2)), color-mix(in srgb, ${tone.b} 50%, var(--bg-2)))`,
              }}
              onClick={() => openArticle(current, articles, idx)}
            >
              {coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={coverUrl}
                  alt=""
                  className="shorts-visual-img"
                  onError={() => setImages((prev) => ({ ...prev, [current.id]: null }))}
                />
              ) : (
                <div className="shorts-visual-fallback" aria-hidden="true">
                  <span className="mono">{tone.label}</span>
                </div>
              )}
              <div className="shorts-visual-overlay">
                <span className="scrim-pill">{cat?.short || cat?.label || tone.label}</span>
                <div className="flex items-center gap-2">
                  <span className={`scrim-pill pri-${current.priority.toLowerCase()}`}>{current.priority}</span>
                  {current.gs_paper && <span className="scrim-pill gs">{current.gs_paper}</span>}
                </div>
              </div>
            </div>

            {/* Editorial Content Column */}
            <div className="shorts-content-col">
              <div
                className="shorts-body"
                onClick={(e) => {
                  const target = e.target as HTMLElement | null;
                  if (target?.closest('a, button')) return;
                  openArticle(current, articles, idx);
                }}
              >
                <div className="shorts-meta-row">
                  <span className="mono tiny" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                    {current.source_name.replace(/ \(sample\)$/, '')}
                  </span>
                  <span className="dotsep">·</span>
                  <span className="mono tiny muted">{relTime(current.published_at)}</span>
                  {current.region && current.region !== 'India' && (
                    <>
                      <span className="dotsep">·</span>
                      <span className="tiny muted">{current.region}</span>
                    </>
                  )}
                </div>

                <h2 className="shorts-title">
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
                </h2>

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
                    onClick={() => (idx + 1 < articles.length ? step(1) : goTo(0, 'prev'))}
                  >
                    <span>{idx + 1 < articles.length ? 'Next Story' : 'Restart'}</span>
                    <Icon name="chevron-right" size={14} />
                  </button>
                </div>
              </div>
            </div>
          </article>
        </div>

        <div className="shorts-nav-bar">
          <button type="button" className="btn ghost" onClick={() => step(-1)} disabled={idx === 0}>
            ‹ Previous
          </button>
          <span className="tiny muted shorts-hint">Swipe, scroll wheel, or press ← / →</span>
          <button
            type="button"
            className="btn ghost"
            onClick={() => step(1)}
            disabled={idx >= articles.length - 1}
          >
            Next ›
          </button>
        </div>
      </div>

      {/* Desktop Integrated Queue Column — eliminates empty dark space cleanly */}
      <aside className="shorts-queue" aria-label="Upcoming briefings">
        <div className="sq-head">
          <span className="mono tiny" style={{ letterSpacing: '0.14em', fontWeight: 700, color: 'var(--muted)' }}>
            UP NEXT IN WIRE
          </span>
          <span className="mono tiny muted">{articles.length} loaded</span>
        </div>
        <div className="sq-list">
          {queueItems.map(({ article: item, index: itemIdx }) => {
            const itemCat = CATEGORY_BY_SLUG[item.category];
            return (
              <button
                key={item.id}
                type="button"
                className="sq-item"
                onClick={() => goTo(itemIdx)}
              >
                <div className="sq-item-meta">
                  <span className="tag" style={{ fontSize: 10, padding: '1px 6px' }}>
                    {itemCat?.short ?? item.category}
                  </span>
                  <span className="mono tiny muted">{relTime(item.published_at)}</span>
                </div>
                <div className="sq-item-title">
                  {cleanNewsText(item.title.replace(/^Sample briefing\s*[—-]\s*/i, ''))}
                </div>
              </button>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
