import type { FactCapsule } from '@/lib/types';
import { Icon } from '@/components/icons';
import { BookmarkButton } from '@/components/article/BookmarkButton';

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
}: {
  item: FactCapsule;
  variant: 'fact' | 'fun' | 'learning' | 'tool';
  compact?: boolean;
  isBookmarked?: boolean;
}) {
  const badge = BADGE[variant] ?? BADGE.fact;
  const url = item.meta.url ?? null;

  return (
    <article className={`card${compact ? '' : ' panel'}`} style={compact ? undefined : { padding: 22 }}>
      <div className="card-top">
        <span className={`badge ${badge.cls}`}>{badge.label}</span>
        {item.category && <span className="tag">{item.category}</span>}
        {variant === 'tool' && <span className="tag">FREE TIER</span>}
        <BookmarkButton
          itemId={item.id}
          itemType={variant === 'learning' ? 'learning' : variant === 'tool' ? 'tool' : 'fact'}
          initial={isBookmarked}
        />
      </div>
      <h3 className="card-title" style={{ fontSize: compact ? 14.5 : 16.5 }}>
        {url ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
            <span>{item.title}</span>
            <Icon name="external" size={13} />
          </a>
        ) : (
          item.title
        )}
      </h3>
      <p className="card-summary">{item.body}</p>
      {item.why_it_matters && (
        <div className="card-why">
          <span className="cw-label">{variant === 'tool' ? 'WORKFLOW' : 'SYLLABUS LINK'}</span>
          <span>{item.why_it_matters}</span>
        </div>
      )}
      {(item.exam_relevance || item.meta.free_limits) && (
        <div className="card-meta">
          {item.exam_relevance && <span>{item.exam_relevance}</span>}
          {item.meta.free_limits && <span>Free limits: {item.meta.free_limits}</span>}
        </div>
      )}
    </article>
  );
}
