import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArticleCard } from '@/components/article/ArticleCard';
import { GeoMap, type GeoArticleItem } from '@/components/home/GeoMap';
import { Icon } from '@/components/icons';
import { listArticles, getBookmarkedIdSet, getReadIds, getPrefs } from '@/lib/db/queries';
import { getSessionUserId } from '@/lib/session';
import { ensureLiveReady } from '@/lib/news/coldstart';
import type { Priority } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const SLUG_MAP: Record<string, { categories: string[]; title: string; blurb: string; icon: string }> = {
  india: { categories: ['india', 'politics'], title: 'India — National & Governance', blurb: 'Central government, Parliament, constitutional courts, and national policy.', icon: 'india' },
  geopolitics: { categories: ['world'], title: 'Geopolitics & Global Strategy', blurb: 'Power corridors, bilateral diplomacy, trade, and security with India’s strategic angle.', icon: 'globe' },
  world: { categories: ['world'], title: 'World Affairs', blurb: 'Global developments shaping the international order and India’s external environment.', icon: 'world' },
  ap: { categories: ['ap', 'vizag'], title: 'Andhra Pradesh Intelligence', blurb: 'State policy, industrial corridors, irrigation, and APPSC syllabus developments.', icon: 'ap' },
  visakhapatnam: { categories: ['vizag'], title: 'Visakhapatnam Regional Desk', blurb: 'Port logistics, steel, IT corridor, airport, transit, and civic governance in Vizag.', icon: 'vizag' },
  economy: { categories: ['economy'], title: 'Economy & Monetary Policy', blurb: 'RBI MPC decisions, inflation, fiscal trajectory, banking, and external trade.', icon: 'economy' },
  ai: { categories: ['ai'], title: 'AI & Semiconductors', blurb: 'Foundation models, regulation, compute capacity, and semiconductor geopolitics.', icon: 'ai' },
  science: { categories: ['science'], title: 'Science & Space', blurb: 'ISRO missions, NASA updates, frontier physics, biotech, and deep tech.', icon: 'science' },
  'science-ai': { categories: ['ai', 'science'], title: 'AI, Science & Space', blurb: 'Frontier artificial intelligence, semiconductors, space missions, and research.', icon: 'science' },
  defence: { categories: ['defence'], title: 'Defence & National Security', blurb: 'Armed forces modernization, DRDO programs, naval posture, and border security.', icon: 'defence' },
  environment: { categories: ['environment'], title: 'Environment & Climate', blurb: 'Climate resilience, renewable energy, biodiversity, wetlands, and disaster systems.', icon: 'environment' },
  government: { categories: ['government'], title: 'Schemes & Public Policy', blurb: 'Cabinet decisions, welfare architecture, and PIB policy briefs.', icon: 'government' },
  politics: { categories: ['politics'], title: 'Parliament & Constitutional Politics', blurb: 'Legislation, Election Commission updates, and institutional rulings.', icon: 'government' },
  jobs: { categories: ['jobs'], title: 'Exams & Public Recruitment', blurb: 'UPSC, APPSC, SSC, RBI, and central recruitment notifications.', icon: 'jobs' },
};

const WINDOWS = [
  { slug: 'all', label: 'All', hours: undefined as number | undefined },
  { slug: '6h', label: 'Last 6h', hours: 6 },
  { slug: '24h', label: 'Last 24h', hours: 24 },
  { slug: '7d', label: 'Last 7d', hours: 168 },
];
const PRIORITIES = ['', 'CRITICAL', 'HIGH', 'MEDIUM'] as const;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const def = SLUG_MAP[slug];
  return { title: def ? def.title : 'Topic' };
}

export default async function TopicPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ window?: string; priority?: string; page?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const def = SLUG_MAP[slug];
  if (!def) notFound();

  await ensureLiveReady();
  const userId = await getSessionUserId();
  const prefs = getPrefs(userId);
  const bookmarkedSet = getBookmarkedIdSet(userId, 'article');
  const readSet = getReadIds(userId);

  const win = WINDOWS.find((w) => w.slug === sp.window) ?? WINDOWS[0];
  const priority = PRIORITIES.includes((sp.priority ?? '') as (typeof PRIORITIES)[number])
    ? (sp.priority as Priority)
    : undefined;
  const page = Math.max(1, Number(sp.page ?? 1));

  const items = listArticles({
    categories: def.categories,
    hours: win.hours,
    priority,
    page,
    pageSize: 12,
    prefs,
  });

  let geoCounts: Record<string, number> = {};
  let geoArticles: GeoArticleItem[] = [];
  if (slug === 'geopolitics' || slug === 'world') {
    const week = listArticles({ category: 'world', hours: 168, pageSize: 60, prefs }).items;
    geoArticles = week.map((a) => ({
      id: a.id,
      title: a.title.replace(/^Sample briefing — /, ''),
      quick_summary: a.quick_summary,
      india_angle: a.india_angle,
      priority: a.priority,
      category: a.category,
      source_name: a.source_name,
      published_at: a.published_at,
      countries: a.countries,
    }));
    for (const a of week) {
      for (const c of a.countries) {
        geoCounts[c] = (geoCounts[c] ?? 0) + 1;
      }
    }
  }

  const qs = (over: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    const base = { window: win.slug, priority: priority ?? '', page: String(page), ...over };
    for (const [k, v] of Object.entries(base)) if (v) u.set(k, v);
    return `/topic/${slug}?${u.toString()}`;
  };

  return (
    <>
      <header className="panel">
        <div className="section-head" style={{ marginBottom: 4 }}>
          <h2>
            <span className="sh-glyph"><Icon name={def.icon} size={18} /></span>
            <span>{def.title}</span>
          </h2>
          <span className="sh-link mono">{items.total} dispatch{items.total === 1 ? '' : 'es'}</span>
        </div>
        <p className="muted small" style={{ margin: 0 }}>{def.blurb}</p>

        <div className="chips mt-3">
          {WINDOWS.map((w) => (
            <Link key={w.slug} className={`chip${win.slug === w.slug ? ' active' : ''}`} href={qs({ window: w.slug, page: '1' })}>
              {w.label}
            </Link>
          ))}
          <span style={{ width: 1, height: 20, background: 'var(--line-soft)', margin: '5px 4px' }} />
          {PRIORITIES.map((p) => (
            <Link key={p || 'any'} className={`chip${(priority ?? '') === p ? ' active' : ''}`} href={qs({ priority: p || undefined, page: '1' })}>
              {p || 'All Priority'}
            </Link>
          ))}
        </div>
      </header>

      {(slug === 'geopolitics' || slug === 'world') && (
        <GeoMap counts={geoCounts} articles={geoArticles} />
      )}

      {slug === 'visakhapatnam' && (
        <div className="panel" style={{ borderLeft: '3px solid var(--accent)' }}>
          <h3 style={{ margin: '0 0 6px', fontSize: 14 }}>North Coastal Andhra Context</h3>
          <p className="small muted" style={{ margin: 0 }}>
            Tracking Visakhapatnam Port Authority, Bhogapuram International Airport, steel &amp; maritime clusters,
            urban transit, and GVMC infrastructure — essential for regional intelligence and APPSC preparation.
          </p>
        </div>
      )}

      {items.items.length === 0 ? (
        <div className="empty">
          <h3>No dispatches in this filter</h3>
          <p>Widen the time window or clear the priority filter, or trigger a live sync in the top bar.</p>
        </div>
      ) : (
        <div className="grid-cards cols-2">
          {items.items.map((a) => (
            <ArticleCard
              key={a.id}
              article={a}
              isBookmarked={bookmarkedSet.has(a.id)}
              isRead={readSet.has(a.id)}
            />
          ))}
        </div>
      )}

      {items.total > 12 && (
        <div className="flex gap-3 items-center justify-between">
          {page > 1 ? (
            <Link className="btn ghost" href={qs({ page: String(page - 1) })}>← Previous</Link>
          ) : (
            <span />
          )}
          <span className="muted small mono">Page {page} of {Math.ceil(items.total / 12)}</span>
          {page * 12 < items.total ? (
            <Link className="btn ghost" href={qs({ page: String(page + 1) })}>Next →</Link>
          ) : (
            <span />
          )}
        </div>
      )}
    </>
  );
}
