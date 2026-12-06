export async function register() {
  if (
    process.env.NEXT_RUNTIME === 'nodejs' &&
    process.env.NEXT_PHASE !== 'phase-production-build' &&
    !process.argv.includes('build')
  ) {
    const { ensureBackgroundScheduler } = await import('@/lib/news/scheduler');
    ensureBackgroundScheduler();
  }
}
