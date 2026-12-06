import type { Metadata } from 'next';
import { FactCard } from '@/components/facts/FactCard';
import { Icon } from '@/components/icons';
import { factsForDate, allFacts, getBookmarkedIdSet } from '@/lib/db/queries';
import { getActiveUserContext } from '@/lib/user-state';

export const metadata: Metadata = { title: 'Study Tools' };
export const dynamic = 'force-dynamic';

export default async function ToolsPage() {
  const { userId } = await getActiveUserContext();
  const bmTool = getBookmarkedIdSet(userId, 'tool');
  const daily = factsForDate();
  const tools = allFacts('tool');

  return (
    <>
      {daily.tool && <FactCard variant="tool" item={daily.tool} isBookmarked={bmTool.has(daily.tool.id)} />}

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
