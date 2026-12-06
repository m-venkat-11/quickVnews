'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import type { Article } from '@/lib/types';
import { CATEGORY_BY_SLUG } from '@/lib/config';
import { relTime } from '@/lib/utils/time';
import { cleanNewsText } from '@/lib/utils/text';
import { articleHref } from '@/lib/utils/links';
import { Icon } from '@/components/icons';
import { BookmarkButton } from '@/components/article/BookmarkButton';
import { ReviewButton } from '@/components/article/ReviewButton';
import { ShareButton } from '@/components/article/ShareButton';

export { articleHref };

interface ExtractedPayload {
  ok: boolean;
  finalUrl: string;
  image: string | null;
  summary: string | null;
  paragraphs: string[];
  error?: string;
}

interface ReaderState {
  article: Article | null;
  queue: Article[];
  index: number;
}

interface ReaderContextValue {
  openArticle: (article: Article, queue?: Article[], index?: number) => void;
  closeReader: () => void;
  isOpen: boolean;
}

const ReaderContext = createContext<ReaderContextValue | null>(null);

export function useReader(): ReaderContextValue {
  const ctx = useContext(ReaderContext);
  if (!ctx) {
    return { openArticle: () => {}, closeReader: () => {}, isOpen: false };
  }
  return ctx;
}

export function ReaderProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ReaderState>({ article: null, queue: [], index: 0 });
  const [extracted, setExtracted] = useState<ExtractedPayload | null>(null);
  const [loadingExt, setLoadingExt] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [reviewFlag, setReviewFlag] = useState(false);
  const readLoggedRef = useRef(new Set<string>());

  const openArticle = useCallback((article: Article, queue?: Article[], index?: number) => {
    const list = queue && queue.length > 0 ? queue : [article];
    const resolvedIdx =
      typeof index === 'number' && index >= 0
        ? index
        : Math.max(
            0,
            list.findIndex((item) => item.id === article.id)
          );
    setState({ article, queue: list, index: resolvedIdx });
    setImgFailed(false);
  }, []);

  const closeReader = useCallback(() => {
    setState((prev) => ({ ...prev, article: null }));
  }, []);

  const stepArticle = useCallback((delta: number) => {
    setState((prev) => {
      if (!prev.article || prev.queue.length < 2) return prev;
      const nextIdx = Math.max(0, Math.min(prev.queue.length - 1, prev.index + delta));
      if (nextIdx === prev.index) return prev;
      setImgFailed(false);
      return { ...prev, article: prev.queue[nextIdx], index: nextIdx };
    });
  }, []);

  // Load full publisher text, user bookmark/review status, and record study read activity
  useEffect(() => {
    const activeArt = state.article;
    const targetUrl = activeArt?.source_url;
    if (!activeArt || !targetUrl) {
      setExtracted(null);
      setLoadingExt(false);
      return;
    }

    const ctrl = new AbortController();
    setLoadingExt(true);
    setExtracted(null);
    setSavedFlag(false);
    setReviewFlag(false);

    if (!readLoggedRef.current.has(activeArt.id)) {
      readLoggedRef.current.add(activeArt.id);
      fetch('/api/reading', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ articleId: activeArt.id, timeSpentMs: 3000 }),
      }).catch(() => {});
    }

    fetch(`/api/article/${encodeURIComponent(activeArt.id)}?u=${encodeURIComponent(targetUrl)}&t=${encodeURIComponent(activeArt.title)}`, { signal: ctrl.signal })
      .then((res) => (res.ok ? (res.json() as Promise<{ article?: { isBookmarked?: boolean; inReview?: boolean } }>) : null))
      .then((meta) => {
        if (!ctrl.signal.aborted && meta?.article) {
          setSavedFlag(Boolean(meta.article.isBookmarked));
          setReviewFlag(Boolean(meta.article.inReview));
        }
      })
      .catch(() => {});

    fetch(`/api/read-source?url=${encodeURIComponent(targetUrl)}`, { signal: ctrl.signal })
      .then((res) => (res.ok ? (res.json() as Promise<ExtractedPayload>) : null))
      .then((data) => {
        if (!ctrl.signal.aborted && data) setExtracted(data);
      })
      .catch(() => {
        // Silent network abort or offline fallback
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoadingExt(false);
      });

    return () => ctrl.abort();
  }, [state.article?.id, state.article?.source_url]);

  // Escape & arrow navigation + body scroll lock while open
  useEffect(() => {
    if (!state.article) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeReader();
      if (e.key === 'ArrowRight') stepArticle(1);
      if (e.key === 'ArrowLeft') stepArticle(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [state.article, closeReader, stepArticle]);

  const ctxValue = useMemo<ReaderContextValue>(
    () => ({ openArticle, closeReader, isOpen: Boolean(state.article) }),
    [openArticle, closeReader, state.article]
  );

  const a = state.article;
  const cat = a ? CATEGORY_BY_SLUG[a.category] : undefined;
  const title = a ? cleanNewsText(a.title.replace(/^Sample briefing\s*[—-]\s*/i, '')) : '';
  const leadBrief = a
    ? cleanNewsText(a.quick_summary ?? a.summary ?? '') || 'Tap Original Source below for complete details.'
    : '';
  const bullets = a
    ? a.key_facts
        .map((f) => cleanNewsText(f))
        .filter((f) => f.length > 10 && !leadBrief.toLowerCase().includes(f.toLowerCase().slice(0, 32)))
        .slice(0, 3)
    : [];
  const impact = a ? cleanNewsText(a.why_it_matters || a.india_angle || '') : '';
  const fallbackStory =
    a && a.what_happened && a.what_happened.length > 220 && a.what_happened !== a.summary
      ? [cleanNewsText(a.what_happened)]
      : [];
  const paragraphs = extracted?.paragraphs && extracted.paragraphs.length > 0 ? extracted.paragraphs : fallbackStory;
  const hasPrev = state.queue.length > 1 && state.index > 0;
  const hasNext = state.queue.length > 1 && state.index < state.queue.length - 1;
  const href = a ? articleHref(a) : '/';

  return (
    <ReaderContext.Provider value={ctxValue}>
      {children}

      {a ? (
        <div
          className="reader-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeReader();
          }}
        >
          <section
            className="reader-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={title}
          >
            <header className="reader-head">
              <div className="reader-head-meta">
                {cat && <span className="tag">{cat.short || cat.label}</span>}
                <span className={`badge ${a.priority.toLowerCase()}`}>{a.priority}</span>
                <span className="mono tiny muted">{relTime(a.published_at)}</span>
              </div>

              <div className="reader-head-actions">
                {state.queue.length > 1 && (
                  <div className="reader-pager" aria-label="Switch stories">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => stepArticle(-1)}
                      disabled={!hasPrev}
                      aria-label="Previous story"
                      title="Previous story (←)"
                    >
                      ‹
                    </button>
                    <span className="mono tiny muted">
                      {state.index + 1}/{state.queue.length}
                    </span>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => stepArticle(1)}
                      disabled={!hasNext}
                      aria-label="Next story"
                      title="Next story (→)"
                    >
                      ›
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  className="icon-btn"
                  onClick={closeReader}
                  aria-label="Close reader"
                  title="Close (Esc)"
                >
                  <Icon name="x" size={16} />
                </button>
              </div>
            </header>

            <div className="reader-scroll">
              {extracted?.image && !imgFailed && (
                <div className="reader-hero">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={extracted.image}
                    alt=""
                    loading="eager"
                    onError={() => setImgFailed(true)}
                  />
                </div>
              )}

              <div className="reader-source-line">
                <span className="chip">{a.source_name}</span>
                {a.region && a.region !== 'India' && <span className="chip">{a.region}</span>}
                {a.gs_paper && <span className="badge gs">{a.gs_paper}</span>}
              </div>

              <h2 className="reader-title">{title}</h2>

              <div className="reader-brief-box">
                <div className="reader-kicker">IN 60 WORDS</div>
                <p className="reader-brief-text">{leadBrief}</p>
              </div>

              {bullets.length > 0 && (
                <div className="reader-section">
                  <div className="reader-kicker">KEY TAKEAWAYS</div>
                  <ul className="reader-bullets">
                    {bullets.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                </div>
              )}

              {impact && (
                <div className="reader-impact">
                  <span className="reader-kicker" style={{ marginBottom: 4, display: 'block' }}>
                    WHY IT MATTERS
                  </span>
                  <p>{impact}</p>
                </div>
              )}

              <div className="reader-section">
                <div className="reader-kicker">FULL COVERAGE</div>
                {loadingExt ? (
                  <div className="reader-skeleton" aria-hidden="true">
                    <span style={{ width: '96%' }} />
                    <span style={{ width: '90%' }} />
                    <span style={{ width: '78%' }} />
                  </div>
                ) : paragraphs.length > 0 ? (
                  <div className="reader-paras">
                    {paragraphs.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>
                ) : (
                  <p className="small muted" style={{ margin: '6px 0 0' }}>
                    {extracted?.summary ||
                      'This publisher restricts full-article extraction. Tap Original Source below to read the full report directly.'}
                  </p>
                )}
              </div>

              {(a.static_concepts.length > 0 || a.prelims_fact) && (
                <div className="reader-section">
                  <div className="reader-kicker">SYLLABUS & CONCEPTS</div>
                  {a.prelims_fact && <p className="small" style={{ margin: '6px 0 8px' }}>{a.prelims_fact}</p>}
                  {a.static_concepts.length > 0 && (
                    <div className="tags">
                      {a.static_concepts.slice(0, 6).map((c) => (
                        <span key={c} className="tag">
                          {c}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <footer className="reader-foot">
              <div className="reader-foot-left">
                <BookmarkButton itemId={a.id} initial={savedFlag} size="lg" />
                <ReviewButton itemId={a.id} initial={reviewFlag} />
                <ShareButton title={title} url={href} summary={leadBrief} />
              </div>
              <div className="reader-foot-right">
                <Link href={href} className="btn ghost" onClick={closeReader}>
                  <span>Full Dossier</span>
                </Link>
                <a
                  href={extracted?.finalUrl || a.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn primary"
                >
                  <span>Original</span>
                  <Icon name="external" size={14} />
                </a>
              </div>
            </footer>
          </section>
        </div>
      ) : null}
    </ReaderContext.Provider>
  );
}
