'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Article, Priority } from '@/lib/types';
import { Icon } from '@/components/icons';
import { ArticleCard } from '@/components/article/ArticleCard';
import { BriefShorts } from '@/components/home/BriefShorts';
import { useFeedStatus, type SyncMetaUpdate } from '@/components/shell/FeedStatus';

interface StreamArticle extends Article {
  isBookmarked?: boolean;
  isRead?: boolean;
}

const DOMAIN_TABS = [
  { key: 'all', label: 'All Stories', categories: [] as string[] },
  { key: 'india', label: 'India', categories: ['india', 'politics'] },
  { key: 'world', label: 'World', categories: ['world'] },
  { key: 'economy', label: 'Economy', categories: ['economy'] },
  { key: 'tech', label: 'AI & Tech', categories: ['ai', 'science'] },
  { key: 'defence', label: 'Defence', categories: ['defence'] },
  { key: 'ap', label: 'AP & Vizag', categories: ['ap', 'vizag'] },
  { key: 'environment', label: 'Climate', categories: ['environment'] },
  { key: 'policy', label: 'Policy', categories: ['government'] },
  { key: 'jobs', label: 'Exams', categories: ['jobs', 'upsc'] },
];

const WINDOWS = [
  { key: '24', label: '24h', hours: 24 },
  { key: '72', label: '72h', hours: 72 },
  { key: '168', label: '7d', hours: 168 },
  { key: '0', label: 'All', hours: 0 },
];

export function LiveDesk({
  initialItems,
  initialTotal,
  bookmarkedIds,
  readIds,
  focusLabel,
  dateLabel,
}: {
  initialItems: Article[];
  initialTotal: number;
  bookmarkedIds: string[];
  readIds: string[];
  focusLabel: string;
  dateLabel: string;
}) {
  const status = useFeedStatus();
  const [viewMode, setViewMode] = useState<'shorts' | 'scroll'>('shorts');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [tab, setTab] = useState('all');
  const [hours, setHours] = useState<number>(0);
  const [priority, setPriority] = useState<Priority | ''>('');
  const [sort, setSort] = useState<'ranked' | 'latest'>('latest');
  const [personalized, setPersonalized] = useState(true);
  const [pageSize, setPageSize] = useState(24);
  const [loading, setLoading] = useState(false);

  const bmSet = useRef(new Set(bookmarkedIds));
  const rdSet = useRef(new Set(readIds));

  useEffect(() => {
    const saved = localStorage.getItem('meridian-view-mode');
    if (saved === 'scroll' || saved === 'shorts') setViewMode(saved);
  }, []);

  const switchMode = (next: 'shorts' | 'scroll') => {
    setViewMode(next);
    localStorage.setItem('meridian-view-mode', next);
  };

  const enrich = (arr: Article[]): StreamArticle[] =>
    arr.map((a) => ({
      ...a,
      isBookmarked: bmSet.current.has(a.id),
      isRead: rdSet.current.has(a.id),
    }));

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
        if (opts.forceRefresh) params.set('refresh', '1');

        const res = await fetch(`/api/articles?${params.toString()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as {
          items: StreamArticle[];
          total: number;
          syncInfo?: SyncMetaUpdate;
        };
        setItems(data.items);
        setTotal(data.total);
        if (opts.forceRefresh && data.syncInfo) {
          status.applySyncMeta(data.syncInfo);
        }
      } finally {
        setLoading(false);
      }
    },
    [status]
  );

  // When user triggers Sync or auto-poll updates, refresh active stream cleanly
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

  const activeFilterCount = (hours > 0 ? 1 : 0) + (priority ? 1 : 0) + (sort !== 'latest' ? 1 : 0) + (!personalized ? 1 : 0);

  return (
    <div className="desk-clean">
      {/* ---------------- SLIM HEADER + VIEW SWITCH ---------------- */}
      <div className="desk-toprow">
        <div>
          <span className="desk-date-kicker">{dateLabel} · {total} stories</span>
          <h1 className="desk-clean-title">Today’s Briefings</h1>
        </div>

        <div className="desk-toprow-actions">
          <div className="mode-pill" role="tablist" aria-label="Reading mode">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'shorts'}
              className={viewMode === 'shorts' ? 'active' : ''}
              onClick={() => switchMode('shorts')}
            >
              <Icon name="layers" size={14} />
              <span>Swipe</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'scroll'}
              className={viewMode === 'scroll' ? 'active' : ''}
              onClick={() => switchMode('scroll')}
            >
              <Icon name="doc" size={14} />
              <span>Scroll</span>
            </button>
          </div>

          <button
            type="button"
            className={`chip${filtersOpen || activeFilterCount > 0 ? ' active' : ''}`}
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
          >
            <Icon name="settings" size={13} />
            <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
          </button>
        </div>
      </div>

      {/* ---------------- CLEAN SINGLE-ROW TOPIC TABS ---------------- */}
      <nav className="topic-strip" aria-label="Topics">
        {DOMAIN_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`topic-pill${tab === t.key ? ' active' : ''}`}
            onClick={() => applyFilter({ tabKey: t.key, size: 24 })}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* ---------------- COLLAPSIBLE FILTERS DRAWER ---------------- */}
      {filtersOpen && (
        <div className="filter-drawer">
          <div className="chips">
            {(['latest', 'ranked'] as const).map((s) => (
              <button
                key={s}
                type="button"
                className={`chip${sort === s ? ' active' : ''}`}
                onClick={() => applyFilter({ sortMode: s })}
              >
                {s === 'latest' ? 'Latest First' : 'Top Priority'}
              </button>
            ))}
            <span className="filter-sep" />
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
            <span className="filter-sep" />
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
          >
            <Icon name="upsc" size={12} />
            <span>{personalized ? focusLabel : 'Global Focus'}</span>
          </button>
        </div>
      )}

      {/* ---------------- PRIMARY READING STAGE ---------------- */}
      {loading ? (
        <div className="shorts-deck">
          <div className="skeleton" style={{ height: 420, borderRadius: 18 }} />
        </div>
      ) : items.length === 0 ? (
        <div className="empty">
          <h3>No dispatches match these filters</h3>
          <p>Reset filters or tap Sync to fetch the latest live news wires.</p>
          <div className="flex gap-2 mt-2">
            <button
              type="button"
              className="btn ghost"
              onClick={() => applyFilter({ tabKey: 'all', winHours: 0, prio: '', sortMode: 'latest' })}
            >
              Reset Filters
            </button>
            <button type="button" className="btn primary" onClick={() => void status.triggerSync()}>
              Sync Feeds
            </button>
          </div>
        </div>
      ) : viewMode === 'shorts' ? (
        <BriefShorts
          articles={items}
          savedIds={bmSet.current}
          hasMore={items.length < total}
          onNeedMore={() => applyFilter({ size: Math.min(60, pageSize + 16) })}
        />
      ) : (
        <div className="scroll-feed-col">
          {items.map((a, idx) => (
            <div
              key={a.id}
              className="scroll-card-enter"
              style={{ animationDelay: `${Math.min(idx, 6) * 35}ms` }}
            >
              <ArticleCard
                article={a}
                isRead={Boolean(a.isRead)}
                isBookmarked={Boolean(a.isBookmarked)}
                queue={items}
                index={idx}
              />
            </div>
          ))}

          {items.length < total && (
            <div className="flex justify-between items-center pt-2">
              <span className="small muted">Showing {items.length} of {total} stories</span>
              <button
                type="button"
                className="btn ghost"
                onClick={() => applyFilter({ size: Math.min(60, pageSize + 16) })}
              >
                Load more stories
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
