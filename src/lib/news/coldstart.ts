import { liveArticleCount } from '@/lib/db/queries';
import { runIngestion } from './ingest';
import { isFeedStale } from './scheduler';

const globalCold = globalThis as typeof globalThis & {
  __meridianColdPromise?: Promise<void> | null;
  __meridianLastCheck?: number;
};

/**
 * Ensures live articles are loaded in the active runtime DB.
 * Critical for Vercel Serverless where each lambda starts with an ephemeral /tmp DB:
 * - If zero live articles exist (cold start), awaits one fast parallel live RSS sync.
 * - On Vercel, if stored live data is >30m stale, refreshes before serving.
 */
export async function ensureLiveReady(opts?: { forceIfMissing?: boolean }): Promise<void> {
  const isVercel = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  const hasLive = liveArticleCount() > 0;
  const stale = isFeedStale();

  // Local persistent server uses background instrumentation unless DB has 0 live items
  if (!isVercel && hasLive && !opts?.forceIfMissing) return;

  // On Vercel, avoid re-running if already fresh or checked in the last 5 minutes
  if (hasLive && !stale && !opts?.forceIfMissing) return;
  if (
    opts?.forceIfMissing &&
    globalCold.__meridianLastCheck &&
    Date.now() - globalCold.__meridianLastCheck < 60_000
  ) {
    return;
  }

  if (globalCold.__meridianColdPromise) {
    await globalCold.__meridianColdPromise;
    return;
  }

  globalCold.__meridianLastCheck = Date.now();
  globalCold.__meridianColdPromise = runIngestion('live')
    .then(() => {})
    .catch((err) => {
      console.error('[MERIDIAN COLDSTART] Live sync error:', err);
    })
    .finally(() => {
      globalCold.__meridianColdPromise = null;
    });

  await globalCold.__meridianColdPromise;
}
