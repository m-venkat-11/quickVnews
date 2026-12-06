import Link from 'next/link';
import { Icon } from '@/components/icons';
import { factsForDate, listArticles, articleCount, sourceStats, latestLiveRun } from '@/lib/db/queries';
import { AUTO_SYNC_MINUTES } from '@/lib/config';
import type { Article } from '@/lib/types';
import { istDateShort, relTime } from '@/lib/utils/time';

function RailItem({ a }: { a: Article }) {
  return (
    <div className="rail-item">
      <span className="ri-time">{relTime(a.published_at)}</span>
      <Link href={`/article/${a.id}`}>{a.title.length > 82 ? `${a.title.slice(0, 82)}…` : a.title}</Link>
    </div>
  );
}

export function IntelligenceRail() {
  const learning = factsForDate();
  const { items: examItems } = listArticles({ category: 'jobs', pageSize: 4 });
  const { items: alertItems } = listArticles({ priority: 'CRITICAL', pageSize: 4 });
  const stats = sourceStats();
  const liveRun = latestLiveRun();

  return (
    <aside className="shell-rail" aria-label="Intelligence panel">
      {alertItems.length > 0 && (
        <div className="rail-block">
          <h3><span className="rb-glyph" style={{ color: 'var(--red)' }}><Icon name="alert" size={13} /></span>Priority Watch</h3>
          <div className="rail-list">
            {alertItems.map((a) => <RailItem key={a.id} a={a} />)}
          </div>
        </div>
      )}

      <div className="rail-block">
        <h3><span className="rb-glyph"><Icon name="jobs" size={13} /></span>Exam & Notification Radar</h3>
        <div className="rail-list">
          {examItems.length === 0 && <span className="muted small">Syncing official notification wires.</span>}
          {examItems.map((a) => <RailItem key={a.id} a={a} />)}
        </div>
        <Link className="sh-link small muted" href="/topic/jobs" style={{ display: 'inline-block', marginTop: 10 }}>
          All exam alerts →
        </Link>
      </div>

      {learning.fact && (
        <div className="rail-block">
          <h3><span className="rb-glyph"><Icon name="sparkles" size={13} /></span>Static Anchor</h3>
          <p className="small" style={{ margin: '0 0 6px', color: 'var(--text)', fontWeight: 600 }}>{learning.fact.title}</p>
          <p className="small muted" style={{ margin: 0 }}>{learning.fact.body}</p>
          <Link className="sh-link small muted" href="/facts" style={{ display: 'inline-block', marginTop: 10 }}>
            Concept capsules →
          </Link>
        </div>
      )}

      <div className="rail-block">
        <h3><span className="rb-glyph"><Icon name="activity" size={13} /></span>Desk Telemetry</h3>
        <div className="rail-list">
          <div className="rail-mini"><span>Active dispatches</span><b>{articleCount()}</b></div>
          <div className="rail-mini"><span>Healthy wires</span><b>{stats.enabled}/{stats.total}</b></div>
          <div className="rail-mini"><span>Auto-sync cadence</span><b>Every {AUTO_SYNC_MINUTES}m</b></div>
          <div className="rail-mini"><span>Last live cycle</span><b>{liveRun ? relTime(liveRun.finished_at ?? liveRun.started_at) : 'Pending'}</b></div>
          <div className="rail-mini"><span>Date (IST)</span><b>{istDateShort(new Date())}</b></div>
        </div>
        <Link className="sh-link small muted" href="/admin" style={{ display: 'inline-block', marginTop: 10 }}>
          Pipeline diagnostics →
        </Link>
      </div>
    </aside>
  );
}
