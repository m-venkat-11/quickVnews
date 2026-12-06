'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { Article, Priority } from '@/lib/types';
import { CATEGORY_BY_SLUG } from '@/lib/config';
import { relTime } from '@/lib/utils/time';
import { cleanNewsText } from '@/lib/utils/text';
import { Icon } from '@/components/icons';
import { BookmarkButton } from '@/components/article/BookmarkButton';
import { ArticleCard } from '@/components/article/ArticleCard';
import { articleHref, useReader } from '@/components/article/ReaderContext';
import { BriefShorts } from '@/components/home/BriefShorts';
import { useFeedStatus, type SyncMetaUpdate } from '@/components/shell/FeedStatus';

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

export function LiveDesk({
  initialTop,
  initialItems,
  initialTotal,
  bookmarkedIds,
  readIds,
  focusLabel,
}: {
  initialTop: Article[];
  initialItems: Article[];
  initialTotal: number;
  bookmarkedIds: string[];
  readIds: string[];
  focusLabel: string;
}) {
  const status = useFeedStatus();
  const { openArticle } = useReader();
  const [viewMode, setViewMode] = useState<'grid' | 'briefs'>('grid');
  const [tab, setTab] = useState('all');
  const [hours, setHours] = useState<number>(0);
  const [priority, setPriority] = useState<Priority | ''>('');
  const [sort, setSort] = useState<'ranked' | 'latest'>('latest');
  const [personalized, setPersonalized] = useState(true);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(false);

  const bmSet = useRef(new Set(bookmarkedIds));
  const rdSet = useRef(new Set(readIds));

  const enrich = (arr: Article[]): StreamArticle[] =>
    arr.map((a) => ({
      ...a,
      isBookmarked: bmSet.current.has(a.id),
      isRead: rdSet.current.has(a.id),
    }));

  const [topItems, setTopItems] = useState<StreamArticle[]>(() => enrich(initialTop));
  const [items, setItems] = useState<StreamArticle[]>(() => enrich(initialItems));
  const [total, setTotal] = useState(initialTotal);

  const fetchDesk = useCallback(
    async (opts: {
      tabKey: string;
      winHours: number;
      prio: Priority | '';
      sortMode: 'ranked' | 'latest';
      pers: boolean;
      size: number;
      forceRefresh?: boolean;
    }) => {
      setLoading(true);
      try {
        const def = DOMAIN_TABS.find((t) => t.key === opts.tabKey) ?? DOMAIN_TABS[0];
        const params = new URLSearchParams();
        if (def.categories.length) params.set('categories', def.categories.join(','));
        if (opts.winHours > 0) params.set('hours', String(opts.winHours));
        if (opts.prio) params.set('priority', opts.prio);
        params.set('sort', opts.sortMode);
        params.set('personalize', opts.pers ? '1' : '0');
        params.set('pageSize', String(opts.size));
        if (opts.forceRefresh) {
          params.set('refresh', '1');
          params.set('includeTop', '1');
        }

        const res = await fetch(`/api/articles?${params.toString()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as {
          items: StreamArticle[];
          total: number;
          top?: StreamArticle[];
          syncInfo?: SyncMetaUpdate;
        };
        setItems(data.items);
        setTotal(data.total);
        if (data.top && data.top.length > 0) {
          setTopItems(data.top);
        }
        if (opts.forceRefresh && data.syncInfo) {
          status.applySyncMeta(data.syncInfo);
        }
      } finally {
        setLoading(false);
      }
    },
    [status]
  );

  // When user clicks Sync or background poll detects update, atomically refresh Lead + Wire + Stream
  const lastNonceRef = useRef(status.syncNonce);
  useEffect(() => {
    if (status.syncNonce > lastNonceRef.current) {
      lastNonceRef.current = status.syncNonce;
      void fetchDesk({
        tabKey: tab,
        winHours: hours,
        prio: priority,
        sortMode: sort,
        pers: personalized,
        size: pageSize,
        forceRefresh: true,
      });
    }
  }, [status.syncNonce, tab, hours, priority, sort, personalized, pageSize, fetchDesk]);

  const applyFilter = (
    next: Partial<{
      tabKey: string;
      winHours: number;
      prio: Priority | '';
      sortMode: 'ranked' | 'latest';
      pers: boolean;
      size: number;
    }>
  ) => {
    const t = next.tabKey ?? tab;
    const h = next.winHours ?? hours;
    const p = next.prio !== undefined ? next.prio : priority;
    const sm = next.sortMode ?? sort;
    const pr = next.pers !== undefined ? next.pers : personalized;
    const s = next.size ?? pageSize;
    setTab(t);
    setHours(h);
    setPriority(p);
    setSort(sm);
    setPersonalized(pr);
    setPageSize(s);
    void fetchDesk({ tabKey: t, winHours: h, prio: p, sortMode: sm, pers: pr, size: s });
  };

  const lead = topItems[0] ?? null;
  const wire = topItems.slice(1, 5);
  const leadHref = lead ? articleHref(lead) : '/';
  const leadTitle = lead ? cleanNewsText(lead.title.replace(/^Sample briefing\s*[—-]\s*/i, '')) : '';
  const leadSummary = lead ? cleanNewsText(lead.quick_summary || lead.summary || '') : '';
  const leadBullets = lead
    ? lead.key_facts
        .map((f) => cleanNewsText(f))
        .filter((f) => f.length > 12 && !leadSummary.toLowerCase().includes(f.toLowerCase().slice(0, 28)))
        .slice(0, 2)
    : [];

  return (
    <>
      {/* ---------------- LEAD BRIEFING BENTO ---------------- */}
      {lead ? (
        <section aria-label="Lead intelligence briefing" className="bento-lead">
          <article
            className="lead-card card-interactive"
            onClick={(e) => {
              const target = e.target as HTMLElement | null;
              if (target?.closest('a, button')) return;
              openArticle(lead, topItems, 0);
            }}
          >
            <div>
              <div className="card-top">
                <span className={`badge ${lead.priority.toLowerCase()}`}>{lead.priority}</span>
                <span className="tag">{CATEGORY_BY_SLUG[lead.category]?.short ?? lead.category}</span>
                {lead.gs_paper && <span className="badge gs">{lead.gs_paper}</span>}
                <span className="mono tiny muted" style={{ marginLeft: 'auto' }}>
                  {relTime(lead.published_at)}
                </span>
                <BookmarkButton
                  itemId={lead.id}
                  initial={Boolean(lead.isBookmarked)}
                  onToggle={(next) => {
                    if (next) bmSet.current.add(lead.id);
                    else bmSet.current.delete(lead.id);
                  }}
                />
              </div>
              <h2>
                <Link
                  href={leadHref}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                      e.preventDefault();
                      openArticle(lead, topItems, 0);
                    }
                  }}
                >
                  {leadTitle}
                </Link>
              </h2>
              {leadSummary && <p className="lead-dek">{leadSummary}</p>}
              {leadBullets.length > 0 && (
                <ul className="lead-bullets">
                  {leadBullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              )}
            </div>

            {lead.why_it_matters && cleanNewsText(lead.why_it_matters) && (
              <div className="lead-brief-box">
                <strong>IMPACT</strong>
                <span>{cleanNewsText(lead.why_it_matters)}</span>
              </div>
            )}

            <div className="card-meta" style={{ paddingTop: 10 }}>
              <a className="src" href={lead.source_url} target="_blank" rel="noopener noreferrer">
                {lead.source_name.replace(/ \(sample\)$/, '')}
              </a>
              {lead.region && lead.region !== 'India' && (
                <>
                  <span className="dotsep">·</span>
                  <span>{lead.region}</span>
                </>
              )}
              <span className="card-read-cue">
                Tap to read <Icon name="chevron-right" size={12} />
              </span>
            </div>
          </article>

          <div className="wire-stack">
            <div className="wire-head">
              <span>Top Headlines</span>
              <Link href="/brief" style={{ color: 'var(--accent)', textTransform: 'none', letterSpacing: 0 }}>
                Daily brief →
              </Link>
            </div>
            {wire.map((a, idx) => {
              const wHref = articleHref(a);
              return (
                <Link
                  key={a.id}
                  href={wHref}
                  className="wire-item"
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                      e.preventDefault();
                      openArticle(a, topItems, idx + 1);
                    }
                  }}
                >
                  <span className="wire-num">{String(idx + 1).padStart(2, '0')}</span>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2">
                        <span className={`badge ${a.priority.toLowerCase()}`}>{a.priority}</span>
                        <span className="tag">{CATEGORY_BY_SLUG[a.category]?.short ?? a.category}</span>
                      </div>
                      <span className="mono tiny muted">{relTime(a.published_at)}</span>
                    </div>
                    <div className="wire-item-title">{cleanNewsText(a.title.replace(/^Sample briefing\s*[—-]\s*/i, ''))}</div>
                    <span className="small muted">{a.source_name.replace(/ \(sample\)$/, '')}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="empty">
          <h3>Syncing Initial Intelligence</h3>
          <p>Click Sync in the top bar to fetch live RSS and official dispatches.</p>
        </div>
      )}

      {/* ---------------- INTERACTIVE INTELLIGENCE STREAM ---------------- */}
      <section aria-labelledby="stream-h">
        <div className="section-head">
          <h2 id="stream-h">
            <span className="sh-glyph"><Icon name="layers" size={17} /></span>
            <span>Live Intelligence Stream</span>
          </h2>
          <div className="flex items-center gap-2">
            <div className="view-switch" role="tablist" aria-label="Reading mode">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'grid'}
                className={viewMode === 'grid' ? 'active' : ''}
                onClick={() => setViewMode('grid')}
              >
                Feed
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'briefs'}
                className={viewMode === 'briefs' ? 'active' : ''}
                onClick={() => setViewMode('briefs')}
              >
                Briefs
              </button>
            </div>
            <span className="sh-link mono">{total}</span>
          </div>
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
              {(['latest', 'ranked'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`chip${sort === s ? ' active' : ''}`}
                  onClick={() => applyFilter({ sortMode: s })}
                  title={s === 'latest' ? 'Strict chronological newest first' : 'Importance + recency weighted'}
                >
                  {s === 'latest' ? 'Latest First' : 'Top Priority'}
                </button>
              ))}
              <span style={{ width: 1, height: 22, background: 'var(--line-soft)', margin: '4px 4px' }} />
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
              <span>{personalized ? `Focus: ${focusLabel}` : 'Focus: Global'}</span>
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
            <p>Try expanding the time window or clearing the priority filter, or trigger a live sync.</p>
            <div className="flex gap-2 mt-2">
              <button
                type="button"
                className="btn ghost"
                onClick={() => applyFilter({ tabKey: 'all', winHours: 0, prio: '', sortMode: 'latest' })}
              >
                Reset Filters
              </button>
              <button type="button" className="btn primary" onClick={() => void status.triggerSync()}>
                Sync Live Feeds
              </button>
            </div>
          </div>
        ) : viewMode === 'briefs' ? (
          <div className="mt-3">
            <BriefShorts articles={items} savedIds={bmSet.current} />
          </div>
        ) : (
          <>
            <div className="grid-cards cols-2 mt-3">
              {items.map((a, idx) => (
                <ArticleCard
                  key={a.id}
                  article={a}
                  isRead={Boolean(a.isRead)}
                  isBookmarked={Boolean(a.isBookmarked)}
                  queue={items}
                  index={idx}
                />
              ))}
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
    </>
  );
}
