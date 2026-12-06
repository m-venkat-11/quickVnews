import type { Metadata } from 'next';
import { db } from '@/lib/db/index';
import { latestRun, sourceStats, articleCount, liveArticleCount } from '@/lib/db/queries';
import { AdminActions } from '@/components/admin/AdminActions';
import { Icon } from '@/components/icons';
import { AUTO_SYNC_MINUTES } from '@/lib/config';
import { ensureLiveReady } from '@/lib/news/coldstart';
import { istFull, relTime } from '@/lib/utils/time';

export const metadata: Metadata = { title: 'Pipeline Health', robots: { index: false } };
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export default async function AdminPage() {
  await ensureLiveReady();

  const run = latestRun();
  const stats = sourceStats();
  const total = articleCount();
  const liveCount = liveArticleCount();
  const runs = db().prepare('SELECT * FROM update_runs ORDER BY started_at DESC LIMIT 12').all() as Record<string, unknown>[];
  const sources = db().prepare('SELECT name, tier, enabled, fail_count, last_status, last_fetched_at FROM sources ORDER BY tier, name').all() as Record<string, unknown>[];
  const demoCount = (db().prepare('SELECT COUNT(*) AS c FROM articles WHERE is_demo = 1').get() as { c: number }).c;

  return (
    <div style={{ maxWidth: 1000 }}>
      <header className="panel">
        <div className="section-head" style={{ marginBottom: 6 }}>
          <h2>
            <span className="sh-glyph"><Icon name="activity" size={18} /></span>
            <span>Ingestion Pipeline &amp; Source Health</span>
          </h2>
          <span className="sh-link mono">Auto-sync every {AUTO_SYNC_MINUTES}m</span>
        </div>

        <div className="stat-tiles mt-3">
          <div className="stat-tile">
            <div className="st-label">Last Cycle</div>
            <div className="st-value">{run ? relTime(run.finished_at ?? run.started_at) : '—'}</div>
          </div>
          <div className="stat-tile">
            <div className="st-label">Status</div>
            <div className={`st-value ${run?.status === 'success' ? 'good' : run?.status === 'partial' || run?.status === 'failed' ? 'warn' : ''}`}>
              {run?.status ?? 'none'}
            </div>
          </div>
          <div className="stat-tile">
            <div className="st-label">Live Dispatches</div>
            <div className="st-value good">{liveCount}</div>
          </div>
          <div className="stat-tile">
            <div className="st-label">Active Feed Total</div>
            <div className="st-value">{total}</div>
          </div>
          <div className="stat-tile">
            <div className="st-label">Sample Seed Rows</div>
            <div className="st-value warn">{demoCount}</div>
          </div>
          <div className="stat-tile">
            <div className="st-label">Healthy Sources</div>
            <div className="st-value good">{stats.enabled}/{stats.total}</div>
          </div>
        </div>

        {run?.notes && <p className="small muted mt-3" style={{ marginBottom: 0 }}>Latest cycle notes: {run.notes}</p>}
        <AdminActions />
      </header>

      <section className="panel mt-3">
        <div className="section-head"><h2 style={{ fontSize: 15 }}>Recent Ingestion Cycles</h2></div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Run</th>
                <th>Started (IST)</th>
                <th className="num">Fetched</th>
                <th className="num">Dupes</th>
                <th className="num">New</th>
                <th className="num">High-Pri</th>
                <th className="num">Failed</th>
                <th>Status</th>
                <th>Mode</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={String(r.id)}>
                  <td className="mono small">{String(r.id).slice(4, 24)}</td>
                  <td>{istFull(String(r.started_at))}</td>
                  <td className="num">{String(r.fetched)}</td>
                  <td className="num">{String(r.duplicates)}</td>
                  <td className="num">{String(r.processed)}</td>
                  <td className="num">{String(r.high_priority)}</td>
                  <td className="num">{String(r.failed_sources)}</td>
                  <td>{String(r.status)}</td>
                  <td>{String(r.mode)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel mt-3">
        <div className="section-head"><h2 style={{ fontSize: 15 }}>Configured RSS &amp; Official Wires</h2></div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Source</th>
                <th className="num">Tier</th>
                <th>Active</th>
                <th className="num">Fails</th>
                <th>Last Status</th>
                <th>Last Fetch</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((s) => (
                <tr key={String(s.name)}>
                  <td>{String(s.name)}</td>
                  <td className="num">{String(s.tier)}</td>
                  <td>
                    {Number(s.enabled) === 1 ? (
                      <span style={{ color: 'var(--green)' }}><Icon name="check" size={14} /></span>
                    ) : (
                      <span style={{ color: 'var(--red)' }}><Icon name="x" size={14} /></span>
                    )}
                  </td>
                  <td className="num">{String(s.fail_count)}</td>
                  <td className="small">{String(s.last_status ?? '—')}</td>
                  <td className="small">{s.last_fetched_at ? istFull(String(s.last_fetched_at)) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
