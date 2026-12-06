'use client';

import { useState } from 'react';
import type { FactCapsule } from '@/lib/types';
import { Icon } from '@/components/icons';
import { BookmarkButton } from '@/components/article/BookmarkButton';
import { ReviewButton } from '@/components/article/ReviewButton';

const BADGE: Record<string, { cls: string; label: string }> = {
  fact: { cls: 'high', label: 'STATIC ANCHOR' },
  fun: { cls: 'low', label: 'NOTABLE FACT' },
  learning: { cls: 'gs', label: 'CONCEPT CAPSULE' },
  tool: { cls: 'medium', label: 'STUDY TOOL' },
};

export function FactCard({
  item,
  variant,
  compact = false,
  isBookmarked = false,
  inReview = false,
}: {
  item: FactCapsule;
  variant: 'fact' | 'fun' | 'learning' | 'tool';
  compact?: boolean;
  isBookmarked?: boolean;
  inReview?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const badge = BADGE[variant] ?? BADGE.fact;
  const url = item.meta.url ?? null;
  const itemType = variant === 'learning' ? 'learning' : variant === 'tool' ? 'tool' : 'fact';

  return (
    <article className={`card${compact ? '' : ' panel'}`} style={compact ? undefined : { padding: 22 }}>
      <div className="card-top">
        <span className={`badge ${badge.cls}`}>{badge.label}</span>
        {item.category && <span className="tag">{item.category}</span>}
        {variant === 'tool' && <span className="tag">FREE TIER</span>}
        <BookmarkButton itemId={item.id} itemType={itemType} initial={isBookmarked} />
      </div>

      <h3 className="card-title" style={{ fontSize: compact ? 15.5 : 17.5 }}>
        {url ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
            <span>{item.title}</span>
            <Icon name="external" size={14} />
          </a>
        ) : (
          item.title
        )}
      </h3>

      <p className="card-study-body">{item.body}</p>

      {item.why_it_matters && (
        <div className="card-why">
          <span className="cw-label">{variant === 'tool' ? 'WORKFLOW' : 'SYLLABUS LINK'}</span>
          <span>{item.why_it_matters}</span>
        </div>
      )}

      {expanded && item.context && (
        <div className="muted small" style={{ marginBottom: 10, padding: '8px 10px', background: 'var(--panel-2)', borderRadius: 8 }}>
          <strong>Extra note:</strong> {item.context}
        </div>
      )}

      {(item.exam_relevance || item.meta.free_limits) && (
        <div className="card-meta" style={{ marginBottom: 10 }}>
          {item.exam_relevance && <span>{item.exam_relevance}</span>}
          {item.meta.free_limits && <span>Free tier: {item.meta.free_limits}</span>}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 mt-auto pt-2" style={{ borderTop: '1px solid var(--line-soft)' }}>
        {variant === 'tool' && url ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className="btn primary" style={{ fontSize: 12.5, padding: '6px 12px' }}>
            <span>Open Tool</span>
            <Icon name="external" size={13} />
          </a>
        ) : (
          <ReviewButton itemId={item.id} itemType={itemType} initial={inReview} />
        )}

        {item.context && (
          <button
            type="button"
            className="btn ghost"
            style={{ fontSize: 12, padding: '5px 10px' }}
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? 'Hide note' : 'Prelims note'}
          </button>
        )}
      </div>
    </article>
  );
}
