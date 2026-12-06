import type { Metadata } from 'next';
import Link from 'next/link';
import { FactCard } from '@/components/facts/FactCard';
import { StudyTabs } from '@/components/study/StudyTabs';
import { Icon } from '@/components/icons';
import { factsForDate, allFacts, getBookmarkedIdSet } from '@/lib/db/queries';
import { getActiveUserContext } from '@/lib/user-state';
import { ensureLiveReady } from '@/lib/news/coldstart';

export const metadata: Metadata = { title: 'Study Tools' };
export const dynamic = 'force-dynamic';

const STUDIO_WORKFLOWS: { href: string; title: string; desc: string; icon: string }[] = [
  {
    href: '/revision',
    title: 'SM-2 Active Recall Deck',
    desc: 'Flip current-affairs & concept flashcards with spaced intervals.',
    icon: 'revision',
  },
  {
    href: '/upsc',
    title: 'UPSC / APPSC Exam Radar',
    desc: 'Dispatches mapped by GS-I/II/III/IV papers and prelims anchors.',
    icon: 'upsc',
  },
  {
    href: '/brief',
    title: 'Daily Executive Digest',
    desc: 'Structured synthesis of top geopolitical and domestic developments.',
    icon: 'doc',
  },
  {
    href: '/facts',
    title: 'Static Syllabus Capsules',
    desc: 'Core polity, economy, and geography explainers tied to current news.',
    icon: 'sparkles',
  },
];

export default async function ToolsPage() {
  await ensureLiveReady();
  const { userId } = await getActiveUserContext();
  const bmTool = getBookmarkedIdSet(userId, 'tool');
  const daily = factsForDate();
  const tools = allFacts('tool');

  return (
    <>
      <StudyTabs active="tools" />

      <section aria-labelledby="wf-h">
        <div className="section-head">
          <h2 id="wf-h">
            <span className="sh-glyph"><Icon name="bolt" size={16} /></span>
            <span>Interactive Study Workflows</span>
          </h2>
        </div>
        <div className="study-launch-grid">
          {STUDIO_WORKFLOWS.map((w) => (
            <Link key={w.href} href={w.href} className="card card-interactive">
              <div className="card-top">
                <span className="badge gs">BUILT-IN</span>
                <span className="mono tiny muted" style={{ marginLeft: 'auto' }}>Launch →</span>
              </div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Icon name={w.icon} size={16} />
                <span>{w.title}</span>
              </h3>
              <p className="card-study-body" style={{ marginBottom: 0 }}>{w.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      {daily.tool && (
        <FactCard variant="tool" item={daily.tool} isBookmarked={bmTool.has(daily.tool.id)} />
      )}

      <section aria-labelledby="all-h">
        <div className="section-head">
          <h2 id="all-h">
            <span className="sh-glyph"><Icon name="wrench" size={16} /></span>
            <span>Vetted Research &amp; Study Tools</span>
          </h2>
          <span className="sh-link">Free-tier accessible</span>
        </div>
        <div className="grid-cards cols-3">
          {tools.map((t) => (
            <FactCard key={t.id} variant="tool" item={t} compact isBookmarked={bmTool.has(t.id)} />
          ))}
        </div>
      </section>

      <div className="panel">
        <h3 style={{ margin: '0 0 6px', fontSize: 14 }}>Curation Standard</h3>
        <p className="small muted" style={{ margin: 0 }}>
          Tools listed here offer usable free tiers from established providers for document synthesis, research,
          and quantitative exam preparation. No sponsored placements or affiliate links.
        </p>
      </div>
    </>
  );
}
