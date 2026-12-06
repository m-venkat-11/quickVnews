'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';

export interface DeckCard {
  id: string;
  itemType?: string;
  question: string;
  answer: string;
  why: string | null;
  source: string;
  href: string;
  isDue?: boolean;
  interval?: number;
  reps?: number;
  easeFactor?: number;
}

interface RevisionDeckProps {
  dueCards: DeckCard[];
  allCards: DeckCard[];
  stats: { total: number; due: number; mastered: number };
}

export function RevisionDeck({ dueCards: initialDueCards, allCards, stats }: RevisionDeckProps) {
  const [mode, setMode] = useState<'due' | 'all'>(() => (initialDueCards.length > 0 ? 'due' : 'all'));
  const [dueList] = useState<DeckCard[]>(initialDueCards);
  const [reviewedIds, setReviewedIds] = useState<Set<string>>(new Set());
  const [pos, setPos] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const activeDueCards = useMemo(() => dueList.filter((c) => !reviewedIds.has(c.id)), [dueList, reviewedIds]);

  const cards = mode === 'due' ? activeDueCards : allCards;
  const card = cards[pos < cards.length ? pos : 0];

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

  const submitReview = useCallback(async (quality: number) => {
    if (!card || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'review',
          itemId: card.id,
          itemType: card.itemType || 'article',
          quality,
        }),
      });
      if (res.ok) {
        const labels: Record<number, string> = {
          1: 'Rescheduled for tomorrow',
          2: 'Rated Hard — shorter interval',
          4: 'Rated Good — interval extended',
          5: 'Mastered — long interval set',
        };
        setToast(labels[quality] || 'Review recorded');
        setTimeout(() => setToast(null), 2500);
        setReviewedIds((prev) => new Set(prev).add(card.id));
        setRevealed(false);
        if (pos >= cards.length - 1) setPos(0);
      }
    } catch {
      setToast('Could not save review');
      setTimeout(() => setToast(null), 2000);
    } finally {
      setSubmitting(false);
    }
  }, [card, submitting, pos, cards.length]);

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
      } else if (revealed && mode === 'due') {
        if (e.key === '1') void submitReview(1);
        else if (e.key === '2') void submitReview(2);
        else if (e.key === '3') void submitReview(4);
        else if (e.key === '4') void submitReview(5);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [revealed, mode, handleNext, handlePrev, submitReview]);

  return (
    <div className="flash-wrap">
      <div className="stat-tiles mb-4" style={{ marginBottom: 18 }}>
        <div className="stat-tile">
          <div className="st-label">Due Today</div>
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
          <div className="st-label">Session Done</div>
          <div className="st-value">{reviewedIds.size}</div>
        </div>
      </div>

      <div className="flex gap-2 mb-3" style={{ borderBottom: '1px solid var(--line-soft)', paddingBottom: 12, marginBottom: 16 }}>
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
          <span>Free Practice ({allCards.length})</span>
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
              ? 'All scheduled items for today are complete. Continue in Free Practice or add more dispatches from article pages.'
              : 'Bookmark or schedule articles for spaced repetition to build your deck.'}
          </p>
          <div className="flex gap-2 mt-2">
            {mode === 'due' && (
              <button type="button" className="btn primary" onClick={() => { setMode('all'); setPos(0); }}>
                Open Free Practice ({allCards.length})
              </button>
            )}
            <Link className="btn ghost" href="/">Command Desk</Link>
          </div>
        </div>
      ) : (
        <>
          <div className="flashcard" aria-live="polite">
            <div className="flex justify-between items-center">
              <span className="flash-q">
                {mode === 'due' ? 'SM-2 SPACED REPETITION' : 'ACTIVE RECALL'}
              </span>
              {card.isDue && card.reps !== undefined && (
                <span className="tag mono">
                  Interval {card.interval ?? 0}d · Rep #{card.reps}
                </span>
              )}
            </div>

            <div className="flash-question">{card.question}</div>

            {revealed ? (
              <div className="flash-answer">
                <span className="mono" style={{ color: 'var(--accent)', fontSize: 10.5, letterSpacing: '0.14em', fontWeight: 700 }}>
                  BRIEF ANSWER
                </span>
                <div style={{ fontSize: 15, lineHeight: 1.55 }}>{card.answer}</div>
                {card.why && (
                  <div className="card-why" style={{ marginTop: 6, marginBottom: 0 }}>
                    <span className="cw-label">IMPACT</span>
                    <span>{card.why}</span>
                  </div>
                )}
                <div className="small muted mt-2">
                  Source: {card.source} · <Link href={card.href} className="underline">Open full dossier</Link>
                </div>

                {mode === 'due' && (
                  <div style={{ marginTop: 14, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
                    <div className="small muted mb-2" style={{ fontWeight: 600 }}>
                      Rate recall (keys 1–4):
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                      <button type="button" className="btn ghost" style={{ borderColor: 'color-mix(in srgb, var(--red) 45%, transparent)', color: 'var(--red)', flexDirection: 'column', height: 'auto', padding: '8px 6px' }} onClick={() => void submitReview(1)} disabled={submitting}>
                        <span style={{ fontWeight: 700, fontSize: 12.5 }}>[1] Again</span>
                        <span className="mono" style={{ fontSize: 10 }}>1d</span>
                      </button>
                      <button type="button" className="btn ghost" style={{ borderColor: 'color-mix(in srgb, var(--amber) 45%, transparent)', color: 'var(--amber)', flexDirection: 'column', height: 'auto', padding: '8px 6px' }} onClick={() => void submitReview(2)} disabled={submitting}>
                        <span style={{ fontWeight: 700, fontSize: 12.5 }}>[2] Hard</span>
                        <span className="mono" style={{ fontSize: 10 }}>{Math.max(1, Math.round((card.interval || 1) * 1.2))}d</span>
                      </button>
                      <button type="button" className="btn ghost" style={{ borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)', color: 'var(--accent)', flexDirection: 'column', height: 'auto', padding: '8px 6px' }} onClick={() => void submitReview(4)} disabled={submitting}>
                        <span style={{ fontWeight: 700, fontSize: 12.5 }}>[3] Good</span>
                        <span className="mono" style={{ fontSize: 10 }}>{Math.max(2, Math.round((card.interval || 1) * (card.easeFactor || 2.5)))}d</span>
                      </button>
                      <button type="button" className="btn ghost" style={{ borderColor: 'color-mix(in srgb, var(--green) 45%, transparent)', color: 'var(--green)', flexDirection: 'column', height: 'auto', padding: '8px 6px' }} onClick={() => void submitReview(5)} disabled={submitting}>
                        <span style={{ fontWeight: 700, fontSize: 12.5 }}>[4] Easy</span>
                        <span className="mono" style={{ fontSize: 10 }}>{Math.max(4, Math.round((card.interval || 1) * (card.easeFactor || 2.5) * 1.3))}d</span>
                      </button>
                    </div>
                  </div>
                )}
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
            Card {pos + 1} of {cards.length} · Space: flip · Arrows: step
          </div>
        </>
      )}
    </div>
  );
}
