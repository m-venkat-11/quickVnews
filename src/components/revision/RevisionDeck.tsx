'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';

export interface DeckCard {
  id: string;
  itemType: 'article' | 'fact' | 'learning';
  question: string;
  answer: string;
  why: string | null;
  source: string;
  href: string;
  isDue?: boolean;
  inSchedule?: boolean;
  interval?: number;
  reps?: number;
  easeFactor?: number;
}

interface ReviewStats {
  total: number;
  due: number;
  mastered: number;
}

interface RevisionDeckProps {
  dueCards: DeckCard[];
  allCards: DeckCard[];
  stats: ReviewStats;
}

export function RevisionDeck({ dueCards: initialDueCards, allCards, stats: initialStats }: RevisionDeckProps) {
  const [mode, setMode] = useState<'due' | 'all'>(() => (initialDueCards.length > 0 ? 'due' : 'all'));
  const [dueList, setDueList] = useState<DeckCard[]>(initialDueCards);
  const [scheduledIds, setScheduledIds] = useState<Set<string>>(
    () => new Set(initialDueCards.map((c) => c.id).concat(allCards.filter((c) => c.inSchedule).map((c) => c.id)))
  );
  const [reviewedIds, setReviewedIds] = useState<Set<string>>(new Set());
  const [stats, setStats] = useState<ReviewStats>(initialStats);
  const [pos, setPos] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const activeDueCards = useMemo(() => dueList.filter((c) => !reviewedIds.has(c.id)), [dueList, reviewedIds]);
  const cards = mode === 'due' ? activeDueCards : allCards;
  const safePos = cards.length > 0 ? Math.min(pos, cards.length - 1) : 0;
  const card = cards[safePos];

  const showNotice = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  const handleNext = useCallback(() => {
    setRevealed(false);
    if (cards.length > 0) setPos((p) => (p + 1) % cards.length);
  }, [cards.length]);

  const handlePrev = useCallback(() => {
    setRevealed(false);
    if (cards.length > 0) setPos((p) => (p - 1 + cards.length) % cards.length);
  }, [cards.length]);

  const handleShuffle = () => {
    setRevealed(false);
    if (cards.length > 1) setPos(Math.floor(Math.random() * cards.length));
  };

  const toggleSchedule = async () => {
    if (!card || submitting) return;
    setSubmitting(true);
    const removing = scheduledIds.has(card.id);
    try {
      const res = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: removing ? 'remove' : 'add',
          itemId: card.id,
          itemType: card.itemType,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { stats?: ReviewStats };
        if (data.stats) setStats(data.stats);
        setScheduledIds((prev) => {
          const next = new Set(prev);
          if (removing) next.delete(card.id);
          else next.add(card.id);
          return next;
        });
        if (removing) {
          setDueList((prev) => prev.filter((c) => c.id !== card.id));
          showNotice('Removed from revision queue');
        } else {
          setDueList((prev) => (prev.some((c) => c.id === card.id) ? prev : [{ ...card, isDue: true, interval: 1, reps: 0 }, ...prev]));
          showNotice('Added to Due Queue');
        }
      }
    } catch {
      showNotice('Could not update schedule');
    } finally {
      setSubmitting(false);
    }
  };

  const submitReview = useCallback(
    async (quality: number) => {
      if (!card || submitting) return;
      setSubmitting(true);
      try {
        const res = await fetch('/api/review', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'review',
            itemId: card.id,
            itemType: card.itemType,
            quality,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { stats?: ReviewStats; item?: { interval_days?: number } };
          if (data.stats) setStats(data.stats);
          setScheduledIds((prev) => new Set(prev).add(card.id));
          const days = data.item?.interval_days;
          const labels: Record<number, string> = {
            1: 'Marked Again — due tomorrow',
            2: `Rated Hard — review in ${days ?? 1}d`,
            4: `Rated Good — next in ${days ?? 2}d`,
            5: `Easy — scheduled in ${days ?? 4}d`,
          };
          showNotice(labels[quality] || 'Review recorded');
          setReviewedIds((prev) => new Set(prev).add(card.id));
          setRevealed(false);
          if (mode === 'all') {
            setPos((p) => (cards.length > 0 ? (p + 1) % cards.length : 0));
          } else if (safePos >= activeDueCards.length - 1) {
            setPos(0);
          }
        }
      } catch {
        showNotice('Could not save review');
      } finally {
        setSubmitting(false);
      }
    },
    [card, submitting, mode, cards.length, safePos, activeDueCards.length, showNotice]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setRevealed((r) => !r);
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (revealed) {
        if (e.key === '1') void submitReview(1);
        else if (e.key === '2') void submitReview(2);
        else if (e.key === '3') void submitReview(4);
        else if (e.key === '4') void submitReview(5);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [revealed, handleNext, handlePrev, submitReview]);

  return (
    <div className="flash-wrap">
      <div className="stat-tiles mb-4" style={{ marginBottom: 16 }}>
        <div className="stat-tile">
          <div className="st-label">Due Queue</div>
          <div className="st-value warn">{activeDueCards.length}</div>
        </div>
        <div className="stat-tile">
          <div className="st-label">Scheduled</div>
          <div className="st-value">{stats.total}</div>
        </div>
        <div className="stat-tile">
          <div className="st-label">Mastered (21d+)</div>
          <div className="st-value good">{stats.mastered}</div>
        </div>
        <div className="stat-tile">
          <div className="st-label">Reviewed Today</div>
          <div className="st-value">{reviewedIds.size}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-3" style={{ borderBottom: '1px solid var(--line-soft)', paddingBottom: 12, marginBottom: 16 }}>
        <button
          type="button"
          className={`chip${mode === 'due' ? ' active' : ''}`}
          onClick={() => { setMode('due'); setPos(0); setRevealed(false); }}
        >
          <span>Due Queue ({activeDueCards.length})</span>
        </button>
        <button
          type="button"
          className={`chip${mode === 'all' ? ' active' : ''}`}
          onClick={() => { setMode('all'); setPos(0); setRevealed(false); }}
        >
          <span>Practice Deck ({allCards.length})</span>
        </button>
      </div>

      {toast && (
        <div
          style={{
            background: 'var(--panel-2)',
            border: '1px solid var(--accent)',
            borderRadius: 8,
            padding: '8px 14px',
            marginBottom: 14,
            fontSize: 13,
            fontWeight: 600,
            textAlign: 'center',
            color: 'var(--accent)',
          }}
        >
          {toast}
        </div>
      )}

      {!card ? (
        <div className="empty panel">
          <Icon name="check" size={32} />
          <h3>{mode === 'due' ? 'Due queue complete' : 'No cards in deck'}</h3>
          <p>
            {mode === 'due'
              ? 'All scheduled cards for today are complete. Practice recent headlines & capsules below to add cards into SM-2.'
              : 'Bookmark or schedule stories and capsules to practice active recall.'}
          </p>
          <div className="flex flex-wrap gap-2 mt-2">
            {mode === 'due' && (
              <button type="button" className="btn primary" onClick={() => { setMode('all'); setPos(0); }}>
                Practice {allCards.length} Cards
              </button>
            )}
            <Link className="btn ghost" href="/facts">Concept Capsules</Link>
            <Link className="btn ghost" href="/">News Desk</Link>
          </div>
        </div>
      ) : (
        <>
          <div className="flashcard" aria-live="polite">
            <div className="flex justify-between items-center gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="flash-q">
                  {card.itemType === 'article' ? 'CURRENT DISPATCH' : 'CONCEPT CAPSULE'}
                </span>
                {card.reps !== undefined && scheduledIds.has(card.id) && (
                  <span className="tag mono">
                    Interval {card.interval ?? 1}d · Rep #{card.reps}
                  </span>
                )}
              </div>

              <button
                type="button"
                className={`chip${scheduledIds.has(card.id) ? ' active' : ''}`}
                onClick={() => void toggleSchedule()}
                disabled={submitting}
              >
                <Icon name={scheduledIds.has(card.id) ? 'check' : 'revision'} size={12} />
                <span>{scheduledIds.has(card.id) ? 'In SM-2 Queue' : 'Add to Queue'}</span>
              </button>
            </div>

            <div className="flash-question">{card.question}</div>

            {revealed ? (
              <div className="flash-answer">
                <span className="mono" style={{ color: 'var(--accent)', fontSize: 10.5, letterSpacing: '0.14em', fontWeight: 700 }}>
                  BRIEF ANSWER
                </span>
                <div style={{ fontSize: 15, lineHeight: 1.6 }}>{card.answer}</div>
                {card.why && (
                  <div className="card-why" style={{ marginTop: 6, marginBottom: 0 }}>
                    <span className="cw-label">EXAM / IMPACT</span>
                    <span>{card.why}</span>
                  </div>
                )}
                <div className="small muted mt-2">
                  Source: {card.source} ·{' '}
                  <Link href={card.href} className="underline" style={{ color: 'var(--accent)' }}>
                    Open full dossier →
                  </Link>
                </div>

                <div style={{ marginTop: 14, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
                  <div className="small muted mb-2" style={{ fontWeight: 600 }}>
                    Rate recall to schedule SM-2 interval (keys 1–4):
                  </div>
                  <div className="flash-rating-grid">
                    <button
                      type="button"
                      className="btn ghost"
                      style={{ borderColor: 'color-mix(in srgb, var(--red) 45%, transparent)', color: 'var(--red)', flexDirection: 'column', height: 'auto', padding: '8px 6px' }}
                      onClick={() => void submitReview(1)}
                      disabled={submitting}
                    >
                      <span style={{ fontWeight: 700, fontSize: 12.5 }}>[1] Again</span>
                      <span className="mono" style={{ fontSize: 10 }}>1d</span>
                    </button>
                    <button
                      type="button"
                      className="btn ghost"
                      style={{ borderColor: 'color-mix(in srgb, var(--amber) 45%, transparent)', color: 'var(--amber)', flexDirection: 'column', height: 'auto', padding: '8px 6px' }}
                      onClick={() => void submitReview(2)}
                      disabled={submitting}
                    >
                      <span style={{ fontWeight: 700, fontSize: 12.5 }}>[2] Hard</span>
                      <span className="mono" style={{ fontSize: 10 }}>{Math.max(1, Math.round((card.interval || 1) * 1.2))}d</span>
                    </button>
                    <button
                      type="button"
                      className="btn ghost"
                      style={{ borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)', color: 'var(--accent)', flexDirection: 'column', height: 'auto', padding: '8px 6px' }}
                      onClick={() => void submitReview(4)}
                      disabled={submitting}
                    >
                      <span style={{ fontWeight: 700, fontSize: 12.5 }}>[3] Good</span>
                      <span className="mono" style={{ fontSize: 10 }}>{Math.max(1, card.reps ? Math.round((card.interval || 1) * (card.easeFactor || 2.5)) : 1)}d</span>
                    </button>
                    <button
                      type="button"
                      className="btn ghost"
                      style={{ borderColor: 'color-mix(in srgb, var(--green) 45%, transparent)', color: 'var(--green)', flexDirection: 'column', height: 'auto', padding: '8px 6px' }}
                      onClick={() => void submitReview(5)}
                      disabled={submitting}
                    >
                      <span style={{ fontWeight: 700, fontSize: 12.5 }}>[4] Easy</span>
                      <span className="mono" style={{ fontSize: 10 }}>{Math.max(2, Math.round((card.interval || 1) * (card.easeFactor || 2.5) * 1.3))}d</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="btn primary"
                style={{ alignSelf: 'flex-start', marginTop: 10 }}
                onClick={() => setRevealed(true)}
              >
                Reveal Answer (Space)
              </button>
            )}
          </div>

          <div className="flash-controls">
            <button type="button" className="btn ghost" onClick={handlePrev}>← Previous</button>
            <button type="button" className="btn" onClick={() => setRevealed((r) => !r)}>
              {revealed ? 'Hide' : 'Show'} Answer
            </button>
            <button type="button" className="btn ghost" onClick={handleNext}>Next →</button>
            <button type="button" className="btn ghost" onClick={handleShuffle}>Shuffle</button>
          </div>
          <div className="flash-progress mono">
            Card {safePos + 1} of {cards.length} · Space: flip · 1–4: rate · Arrows: step
          </div>
        </>
      )}
    </div>
  );
}
