/**
 * auto-ingest.mjs — Background scheduler that triggers a live ingestion
 * cycle every 30 minutes (configurable via AUTO_SYNC_MINUTES or --interval=N).
 */
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { loadEnvFile } from './env.mjs';

loadEnvFile();
register('./scripts/alias-loader.mjs', pathToFileURL('./'));

const { runIngestion } = await import('../src/lib/news/ingest.ts');

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const argInterval = process.argv.find((a) => a.startsWith('--interval='))?.split('=')[1];
const INTERVAL_MINUTES = Math.max(5, Number(argInterval || process.env.AUTO_SYNC_MINUTES || 30));
const INTERVAL_MS = INTERVAL_MINUTES * 60_000;

function formatIST(ms) {
  const d = new Date(ms + IST_OFFSET_MS);
  return d.toISOString().replace('T', ' ').slice(0, 19) + ' IST';
}

async function runCycle() {
  const start = Date.now();
  console.log(`\n${'='.repeat(60)}`);
  console.log(`[SYNC] Starting live ingestion at ${formatIST(start)}`);
  console.log(`${'='.repeat(60)}`);

  try {
    const result = await runIngestion('live');
    const elapsed = ((Date.now() - start) / 1000).toFixed(1);
    console.log(`[SYNC] Complete in ${elapsed}s`);
    console.log(`  Status:     ${result.status}`);
    console.log(`  Fetched:    ${result.fetched}`);
    console.log(`  Processed:  ${result.processed}`);
    console.log(`  Duplicates: ${result.duplicates}`);
    console.log(`  High-pri:   ${result.highPriority}`);
    console.log(`  Failed src: ${result.failedSources}`);
    if (result.notes) console.log(`  Notes:      ${result.notes}`);
  } catch (err) {
    console.error(`[SYNC] Ingestion failed:`, err);
  }
}

async function loop() {
  console.log(`[SYNC] MERIDIAN BRIEF Dynamic Live Sync Scheduler`);
  console.log(`[SYNC] Interval: every ${INTERVAL_MINUTES} minutes`);
  console.log(`[SYNC] Current time: ${formatIST(Date.now())}`);

  await runCycle();

  while (true) {
    const nextTime = Date.now() + INTERVAL_MS;
    console.log(`\n[SYNC] Next cycle at ${formatIST(nextTime)} (in ${INTERVAL_MINUTES} minutes)`);
    await new Promise((resolve) => setTimeout(resolve, INTERVAL_MS));
    await runCycle();
  }
}

loop().catch((err) => {
  console.error('[SYNC] Fatal error:', err);
  process.exit(1);
});
