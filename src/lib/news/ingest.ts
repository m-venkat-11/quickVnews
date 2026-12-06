import {
  startRun, finishRun, saveArticle, saveBriefing, syncSources, recordSourceFetch,
  newId, getRun, getBriefing, rotateDailyContent, listArticles, liveArticleCount,
} from '@/lib/db/queries';
import type { Article, BriefingSection, DailyBriefing, UpdateRun } from '@/lib/types';
import { SOURCE_CATALOG } from './sources';
import { fetchFeed } from './rss';
import { demoRawItems } from './demo';
import { processItem } from '@/lib/ai/processor';
import { istDateKey, istSlotKey } from '@/lib/utils/time';

export interface IngestResult {
  runId: string;
  status: UpdateRun['status'];
  fetched: number;
  duplicates: number;
  processed: number;
  failedSources: number;
  highPriority: number;
  mode: UpdateRun['mode'];
  notes: string | null;
}

const MAX_PER_SOURCE = 25;
const MAX_LIVE_ITEMS = 320;
const LIVE_LOOKBACK_HOURS = 72;

const globalState = globalThis as typeof globalThis & {
  __meridianIngestLock?: Promise<IngestResult> | null;
  __meridianLastSyncAttempt?: number;
};

export function isIngestionRunning(): boolean {
  return Boolean(globalState.__meridianIngestLock);
}

function slotCycleIndex(slotKey: string): number {
  const [date, hour] = slotKey.split('T');
  const days = Math.floor(new Date(`${date}T00:00:00Z`).getTime() / 86_400_000);
  return days * 4 + Math.floor(Number(hour) / 6);
}

interface BatchItem {
  title: string;
  url: string;
  sourceName: string;
  sourceTier: number;
  description: string | null;
  publishedAt: Date;
  isDemo: boolean;
  declaredCategory?: string;
}

async function saveBatch(batch: BatchItem[], runId: string): Promise<{ fetched: number; duplicates: number; processed: number; highPriority: number }> {
  let fetched = 0, duplicates = 0, processed = 0, highPriority = 0;
  for (const item of batch) {
    try {
      const p = await processItem({
        title: item.title, url: item.url, sourceName: item.sourceName, sourceTier: item.sourceTier,
        description: item.description, publishedAt: item.publishedAt, isDemo: item.isDemo,
        declaredCategory: item.declaredCategory,
      });
      const outcome = saveArticle({
        id: newId(), title: p.title, url: item.url, sourceName: item.sourceName,
        sourceTier: item.sourceTier, publishedAt: item.publishedAt, runId,
        isDemo: item.isDemo, processed: p,
      });
      fetched++;
      if (outcome.saved) {
        processed++;
        if (p.priority === 'CRITICAL' || p.priority === 'HIGH') highPriority++;
      } else {
        duplicates++;
      }
    } catch {
      fetched++;
      duplicates++;
    }
  }
  return { fetched, duplicates, processed, highPriority };
}

async function tryRevalidateAll(): Promise<void> {
  if (!process.env.NEXT_RUNTIME) return;
  try {
    const { revalidatePath } = await import('next/cache');
    revalidatePath('/', 'layout');
  } catch {
    // Not inside Next.js request/cache context
  }
}

async function executeIngestion(mode: 'live' | 'demo' | 'manual'): Promise<IngestResult> {
  syncSources(SOURCE_CATALOG);
  const run = startRun(mode);
  globalState.__meridianLastSyncAttempt = Date.now();

  let fetched = 0, duplicates = 0, processed = 0, failedSources = 0, highPriority = 0;
  const failures: string[] = [];

  if (mode === 'live' || mode === 'manual') {
    const perSource = await Promise.all(
      SOURCE_CATALOG.map(async (src) => {
        const { items, error } = await fetchFeed(src.url);
        recordSourceFetch(src.name, !error, error ?? `OK (${items.length} items)`);
        if (error) {
          failures.push(`${src.name}: ${error}`);
          return [] as BatchItem[];
        }
        return items.slice(0, MAX_PER_SOURCE).map((it) => {
          const sourceLabel = it.publisher
            ? `${it.publisher} (${src.name.split(' — ')[0]})`
            : src.name;
          return {
            title: it.title,
            url: it.url,
            sourceName: sourceLabel,
            sourceTier: src.tier,
            description: it.description,
            publishedAt: it.publishedAt,
            isDemo: false,
            declaredCategory: src.categories[0],
          };
        });
      })
    );
    // Preserve fixed catalog order before timestamp sorting so dedupe IDs are deterministic across serverless instances
    const batch: BatchItem[] = perSource.flat();
    failedSources = failures.length;

    const cutoff = Date.now() - LIVE_LOOKBACK_HOURS * 3_600_000;
    const recent = batch
      .filter((b) => b.publishedAt.getTime() >= cutoff)
      .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime() || a.url.localeCompare(b.url))
      .slice(0, MAX_LIVE_ITEMS);

    const stats = await saveBatch(recent, run.id);
    fetched = stats.fetched;
    duplicates = stats.duplicates;
    processed = stats.processed;
    highPriority = stats.highPriority;

    // Only inject demo fallback if the entire database has zero live articles
    if (fetched === 0 && liveArticleCount() === 0) {
      const demoItems = demoRawItems(slotCycleIndex(istSlotKey()), new Date()).map<BatchItem>((r) => ({
        title: r.title, url: r.url, sourceName: r.sourceName, sourceTier: r.sourceTier,
        description: r.description ?? null, publishedAt: r.publishedAt, isDemo: true,
        declaredCategory: r.declaredCategory,
      }));
      const dstats = await saveBatch(demoItems, run.id);
      fetched += dstats.fetched; duplicates += dstats.duplicates; processed += dstats.processed; highPriority += dstats.highPriority;
      finishRun(run.id, {
        status: 'partial', fetched, duplicates, processed,
        failed_sources: failedSources, high_priority: highPriority,
        notes: failures.length
          ? `Live sources unreachable (${failures.slice(0, 3).join('; ')}). Showing labelled sample cycle.`
          : 'Live feeds returned no items in lookback window.',
      });
    } else if (fetched === 0 && failedSources === SOURCE_CATALOG.length) {
      finishRun(run.id, {
        status: 'failed', fetched, duplicates, processed,
        failed_sources: failedSources, high_priority: highPriority,
        notes: `All sources unreachable (${failures.slice(0, 3).join('; ')}). Retaining existing live archive.`,
      });
    } else {
      finishRun(run.id, {
        status: failures.length ? 'partial' : 'success',
        fetched, duplicates, processed, failed_sources: failedSources, high_priority: highPriority,
        notes: failures.length ? failures.slice(0, 5).join('; ') : null,
      });
    }
  } else {
    const demoItems = demoRawItems(slotCycleIndex(istSlotKey()), new Date()).map<BatchItem>((r) => ({
      title: r.title, url: r.url, sourceName: r.sourceName, sourceTier: r.sourceTier,
      description: r.description ?? null, publishedAt: r.publishedAt, isDemo: true,
      declaredCategory: r.declaredCategory,
    }));
    const dstats = await saveBatch(demoItems, run.id);
    fetched = dstats.fetched; duplicates = dstats.duplicates; processed = dstats.processed; highPriority = dstats.highPriority;
    finishRun(run.id, {
      status: 'success', fetched, duplicates, processed, failed_sources: 0,
      high_priority: highPriority,
      notes: 'Demo cycle — sample content, labelled SAMPLE in the UI.',
    });
  }

  generateBriefing(run.id);
  rotateDailyContent();
  await tryRevalidateAll();

  const finalRun = getRun(run.id)!;
  return {
    runId: run.id,
    status: finalRun.status,
    fetched: finalRun.fetched,
    duplicates: finalRun.duplicates,
    processed: finalRun.processed,
    failedSources: finalRun.failed_sources,
    highPriority: finalRun.high_priority,
    mode: finalRun.mode,
    notes: finalRun.notes,
  };
}

/**
 * Runs one full update cycle, coalescing concurrent calls onto the active in-flight run.
 */
export async function runIngestion(mode: 'live' | 'demo' | 'manual' = 'live'): Promise<IngestResult> {
  if (globalState.__meridianIngestLock) {
    return globalState.__meridianIngestLock;
  }
  const promise = executeIngestion(mode).finally(() => {
    globalState.__meridianIngestLock = null;
  });
  globalState.__meridianIngestLock = promise;
  return promise;
}

/**
 * Builds today's daily briefing from recent top articles (even if a run had 0 net-new inserts).
 */
export function generateBriefing(runId: string): void {
  const { items: arts } = listArticles({ hours: 48, pageSize: 60 });
  const fallback = arts.length ? arts : listArticles({ pageSize: 40 }).items;
  if (!fallback.length) return;

  const byCategory = (cats: string[], n: number): Article[] =>
    fallback.filter((a) => cats.includes(a.category)).slice(0, n);

  const sections: BriefingSection[] = (
    [
      { key: 'india', title: 'India — National & Governance', cats: ['india', 'politics'], n: 4 },
      { key: 'world', title: 'World & Geopolitics', cats: ['world'], n: 4 },
      { key: 'economy', title: 'Economy & Monetary Policy', cats: ['economy'], n: 3 },
      { key: 'science', title: 'AI, Science & Space', cats: ['science', 'ai'], n: 3 },
      { key: 'defence', title: 'Defence & Security', cats: ['defence'], n: 3 },
      { key: 'ap', title: 'Andhra Pradesh & Visakhapatnam', cats: ['ap', 'vizag'], n: 3 },
      { key: 'government', title: 'Schemes & Policy', cats: ['government'], n: 3 },
      { key: 'exam', title: 'Exam Radar & Recruitment', cats: ['jobs', 'upsc'], n: 4 },
    ] as const
  )
    .map((s) => ({ key: s.key, title: s.title, articleIds: byCategory([...s.cats], s.n).map((a) => a.id) }))
    .filter((s) => s.articleIds.length > 0);

  const headlines = fallback.slice(0, 6).map((a) => a.title);
  const remember = fallback.slice(0, 5).map((a) => {
    const fact = a.key_facts[0] || a.prelims_fact;
    const clean = a.title.replace(/^Sample briefing — /, '');
    return fact && fact.toLowerCase() !== clean.toLowerCase() ? `${clean} — ${fact}` : clean;
  });

  const briefing: DailyBriefing = {
    date: istDateKey(),
    run_id: runId,
    generated_at: new Date().toISOString(),
    headlines,
    remember,
    sections,
  };
  saveBriefing(briefing);
}

export { getBriefing };
