'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { Article, Priority } from '@/lib/types';
import { CATEGORY_BY_SLUG } from '@/lib/config';
import { relTime } from '@/lib/utils/time';
import { truncate } from '@/lib/utils/text';
import { Icon } from '@/components/icons';
import { BookmarkButton } from '@/components/article/BookmarkButton';
import { useFeedStatus } from '@/components/shell/FeedStatus';

interface StreamArticle extends Article {
  isBookmarked?: boolean;
  isRead?: boolean;
}

const DOMAIN_TABS = [
  { key: 'all', label: 'All Intelligence', categories: [] as string[] },
  { key: 'india', label: 'India', categories: ['india', 'politics'] },
  { key: 'world', label: 'Geopolitics', categories: ['world'] },
  { key: 'ap', label: 'AP & Vizag', categories: ['ap', 'vizag'] },
  { key: 'economy', label: 'Economy & RBI', categories: ['economy'] },
  { key: 'tech', label: 'AI & Science', categories: ['ai', 'science'] },
  { key: 'defence', label: 'Defence', categories: ['defence'] },
  { key: 'environment', label: 'Climate', categories: ['environment'] },
  { key: 'policy', label: 'Schemes & Policy', categories: ['government'] },
  { key: 'jobs', label: 'Exams & Jobs', categories: ['jobs', 'upsc'] },
];

const WINDOWS = [
  { key: '24', label: '24h', hours: 24 },
  { key: '72', label: '72h', hours: 72 },
  { key: '168', label: '7d', hours: 168 },
  { key: '0', label: 'All', hours: 0 },
];

export function CommandFeed({
  initialItems,
  initialTotal,
  bookmarkedIds,
  readIds,
  focusLabel,
}: {
  initialItems: Article[];
  initialTotal: number;
  bookmarkedIds: string[];
  readIds: string[];
  focusLabel: string;
}) {
  const status = useFeedStatus();
  const [tab, setTab] = useState('all');
  const [hours, setHours] = useState<number>(0);
  const [priority, setPriority] = useState<Priority | ''>('');
  const [personalized, setPersonalized] = useState(true);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(false);

  const bmSet = useRef(new Set(bookmarkedIds));
  const rdSet = useRef(new Set(readIds));

  const [items, setItems] = useState<StreamArticle[]>(() =>
    initialItems.map((a) => ({
      ...a,
      isBookmarked: bmSet.current.has(a.id),
      isRead: rdSet.current.has(a.id),
    }))
  );
  const [total, setTotal] = useState(initialTotal);

  const fetchSlice = useCallback(
    async (opts: { tabKey: string; winHours: number; prio: Priority | ''; pers: boolean; size: number; forceRefresh?: boolean }) => {
      setLoading(true);
      try {
        const def = DOMAIN_TABS.find((t) => t.key === opts.tabKey) ?? DOMAIN_TABS[0];
        const params = new URLSearchParams();
        if (def.categories.length) params.set('categories', def.categories.join(','));
        if (opts.winHours > 0) params.set('hours', String(opts.winHours));
        if (opts.prio) params.set('priority', opts.prio);
        params.set('personalize', opts.pers ? '1' : '0');
        params.set('pageSize', String(opts.size));
        if (opts.forceRefresh) params.set('refresh', '1');

        const res = await fetch(`/api/articles?${params.toString()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { items: StreamArticle[]; total: number };
        setItems(data.items);
        setTotal(data.total);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Sync automatically whenever user triggers Sync or background sync finishes
  const lastNonceRef = useRef(status.syncNonce);
  useEffect(() => {
    if (status.syncNonce > lastNonceRef.current) {
      lastNonceRef.current = status.syncNonce;
      void fetchSlice({ tabKey: tab, winHours: hours, prio: priority, pers: personalized, size: pageSize, forceRefresh: true });
    }
  }, [status.syncNonce, tab, hours, priority, personalized, pageSize, fetchSlice]);

  const applyFilter = (next: Partial<{ tabKey: string; winHours: number; prio: Priority | ''; pers: boolean; size: number }>) => {
    const t = next.tabKey ?? tab;
    const h = next.winHours ?? hours;
    const p = next.prio !== undefined ? next.prio : priority;
    const pr = next.pers !== undefined ? next.pers : personalized;
    const s = next.size ?? pageSize;
    setTab(t);
    setHours(h);
    setPriority(p);
    setPersonalized(pr);
    setPageSize(s);
    void fetchSlice({ tabKey: t, winHours: h, prio: p, pers: pr, size: s });
  };

  return (
    <section aria-labelledby="stream-h">
      <div className="section-head">
        <h2 id="stream-h">
          <span className="sh-glyph"><Icon name="layers" size={17} /></span>
          <span>Live Intelligence Stream</span>
        </h2>
        <span className="sh-link mono">{total} dispatches</span>
      </div>

      <div className="stream-bar">
        <div className="stream-tabs" role="tablist" aria-label="Domain filter">
          {DOMAIN_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              className={`chip${tab === t.key ? ' active' : ''}`}
              onClick={() => applyFilter({ tabKey: t.key, size: 10 })}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="stream-controls">
          <div className="chips">
            {WINDOWS.map((w) => (
              <button
                key={w.key}
                type="button"
                className={`chip${hours === w.hours ? ' active' : ''}`}
                onClick={() => applyFilter({ winHours: w.hours })}
              >
                {w.label}
              </button>
            ))}
            <span style={{ width: 1, height: 22, background: 'var(--line-soft)', margin: '4px 4px' }} />
            {(['', 'CRITICAL', 'HIGH'] as const).map((p) => (
              <button
                key={p || 'any'}
                type="button"
                className={`chip${priority === p ? ' active' : ''}`}
                onClick={() => applyFilter({ prio: p })}
              >
                {p || 'All Priority'}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`chip${personalized ? ' active' : ''}`}
            onClick={() => applyFilter({ pers: !personalized })}
            title="Boost stories matching your exam, location, and topic preferences"
          >
            <Icon name="upsc" size={12} />
            <span>{personalized ? `Ranked: ${focusLabel}` : 'Ranked: Global'}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid-cards cols-2 mt-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 175, borderRadius: 14 }} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="empty mt-3">
          <h3>No dispatches match these filters</h3>
          <p>Try expanding the time window or clearing the priority filter, or run a live feed sync.</p>
          <div className="flex gap-2 mt-2">
            <button
              type="button"
              className="btn ghost"
              onClick={() => applyFilter({ tabKey: 'all', winHours: 0, prio: '' })}
            >
              Reset Filters
            </button>
            <button type="button" className="btn primary" onClick={() => void status.triggerSync()}>
              Sync Live Feeds
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid-cards cols-2 mt-3">
            {items.map((a) => {
              const cat = CATEGORY_BY_SLUG[a.category];
              const cleanTitle = a.title.replace(/^Sample briefing — /, '');
              const dek = a.quick_summary || a.summary || '';
              const showDek = Boolean(dek && dek.trim().toLowerCase() !== cleanTitle.trim().toLowerCase());
              return (
                <article key={a.id} className={`card${a.priority === 'CRITICAL' ? ' critical' : ''}`}>
                  <div className="card-top">
                    <span className={`badge ${a.priority.toLowerCase()}`}>{a.priority}</span>
                    <span className="tag">{cat?.short ?? a.category}</span>
                    {a.gs_paper && <span className="badge gs">{a.gs_paper}</span>}
                    {a.isRead && (
                      <span className="tag" style={{ color: 'var(--green)' }}>Read</span>
                    )}
                    {a.is_demo === 1 && <span className="badge sample">SAMPLE</span>}
                    <BookmarkButton
                      itemId={a.id}
                      initial={Boolean(a.isBookmarked)}
                      onToggle={(next) => {
                        if (next) bmSet.current.add(a.id);
                        else bmSet.current.delete(a.id);
                      }}
                    />
                  </div>

                  <h3 className="card-title">
                    <Link href={`/article/${a.id}`}>{cleanTitle}</Link>
                  </h3>

                  {showDek && <p className="card-summary">{dek}</p>}

                  {a.why_it_matters && (
                    <div className="card-why">
                      <span className="cw-label">IMPACT</span>
                      <span>{truncate(a.why_it_matters, 160)}</span>
                    </div>
                  )}

                  <div className="card-meta">
                    <span>{relTime(a.published_at)}</span>
                    <span className="dotsep">·</span>
                    <span className="mono" style={{ fontSize: 10.5, color: a.source_tier === 1 ? 'var(--green)' : 'var(--accent)' }}>
                      Tier {a.source_tier}
                    </span>
                    <a className="src" href={a.source_url} target="_blank" rel="noopener noreferrer">
                      {a.source_name.replace(/ \(sample\)$/, '')}
                    </a>
                    {a.region && (
                      <>
                        <span className="dotsep">·</span>
                        <span>{a.region}</span>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {items.length < total && (
            <div className="flex justify-between items-center mt-3">
              <span className="small muted">Showing {items.length} of {total} dispatches</span>
              <button
                type="button"
                className="btn ghost"
                onClick={() => applyFilter({ size: Math.min(60, pageSize + 10) })}
              >
                Load more dispatches
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
