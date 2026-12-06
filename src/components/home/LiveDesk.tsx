'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { Article, Priority } from '@/lib/types';
import { CATEGORY_BY_SLUG } from '@/lib/config';
import { relTime } from '@/lib/utils/time';
import { truncate } from '@/lib/utils/text';
import { Icon } from '@/components/icons';
import { BookmarkButton } from '@/components/article/BookmarkButton';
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

  return (
    <>
      {/* ---------------- LEAD BRIEFING BENTO ---------------- */}
      {lead ? (
        <section aria-label="Lead intelligence briefing" className="bento-lead">
          <article className="lead-card">
            <div>
              <div className="card-top">
                <span className={`badge ${lead.priority.toLowerCase()}`}>{lead.priority}</span>
                <span className="tag">{CATEGORY_BY_SLUG[lead.category]?.short ?? lead.category}</span>
                {lead.gs_paper && <span className="badge gs">{lead.gs_paper}</span>}
                {lead.is_demo === 1 && <span className="badge sample">SAMPLE</span>}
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
                <Link href={`/article/${lead.id}`}>{lead.title.replace(/^Sample briefing — /, '')}</Link>
              </h2>
              <p className="lead-dek">{lead.summary || lead.quick_summary}</p>
            </div>

            {lead.why_it_matters && (
              <div className="lead-brief-box">
                <strong>STRATEGIC &amp; EXAM IMPACT</strong>
                <span>{lead.why_it_matters}</span>
              </div>
            )}

            <div className="card-meta" style={{ paddingTop: 10 }}>
              <span>{relTime(lead.published_at)}</span>
              <span className="dotsep">·</span>
              <span className="mono" style={{ fontSize: 10.5, color: lead.source_tier === 1 ? 'var(--green)' : 'var(--accent)' }}>
                Tier {lead.source_tier}
              </span>
              <a className="src" href={lead.source_url} target="_blank" rel="noopener noreferrer">
                {lead.source_name.replace(/ \(sample\)$/, '')}
              </a>
              {lead.region && (
                <>
                  <span className="dotsep">·</span>
                  <span>{lead.region}</span>
                </>
              )}
              <Link href={`/article/${lead.id}`} style={{ marginLeft: 'auto', color: 'var(--accent)', fontWeight: 600 }}>
                Read dossier →
              </Link>
            </div>
          </article>

          <div className="wire-stack">
            <div className="wire-head">
              <span>Priority Dispatches</span>
              <Link href="/brief" style={{ color: 'var(--accent)', textTransform: 'none', letterSpacing: 0 }}>
                Full brief →
              </Link>
            </div>
            {wire.map((a, idx) => (
              <Link key={a.id} href={`/article/${a.id}`} className="wire-item">
                <span className="wire-num">{String(idx + 1).padStart(2, '0')}</span>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <span className={`badge ${a.priority.toLowerCase()}`}>{a.priority}</span>
                      <span className="tag">{CATEGORY_BY_SLUG[a.category]?.short ?? a.category}</span>
                      {a.gs_paper && <span className="badge gs">{a.gs_paper}</span>}
                    </div>
                    <span className="mono small muted">{relTime(a.published_at)}</span>
                  </div>
                  <div className="wire-item-title">{a.title.replace(/^Sample briefing — /, '')}</div>
                  <span className="small muted">{a.source_name.replace(/ \(sample\)$/, '')}</span>
                </div>
              </Link>
            ))}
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
    </>
  );
}
