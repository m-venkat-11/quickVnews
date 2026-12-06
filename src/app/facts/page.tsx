import type { Metadata } from 'next';
import Link from 'next/link';
import { FactCard } from '@/components/facts/FactCard';
import { StudyTabs } from '@/components/study/StudyTabs';
import { Icon } from '@/components/icons';
import { factsForDate, allFacts, getBookmarkedIdSet, getAllReviews } from '@/lib/db/queries';
import { getActiveUserContext } from '@/lib/user-state';
import { ensureLiveReady } from '@/lib/news/coldstart';

export const metadata: Metadata = { title: 'Concept Capsules & Facts' };
export const dynamic = 'force-dynamic';

export default async function FactsPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  await ensureLiveReady();
  const sp = await searchParams;
  const { userId } = await getActiveUserContext();
  const bmFact = getBookmarkedIdSet(userId, 'fact');
  const bmLearn = getBookmarkedIdSet(userId, 'learning');
  const bmTool = getBookmarkedIdSet(userId, 'tool');
  const reviewSet = new Set(getAllReviews(userId).map((r) => r.item_id));

  const daily = factsForDate();
  const kind = ['fact', 'fun', 'learning', 'tool'].includes(sp.kind ?? '') ? sp.kind! : undefined;
  const archive = allFacts(kind).filter((f) => f.kind !== 'tool' || kind === 'tool').slice(0, 30);

  const isBm = (id: string, k: string) =>
    k === 'learning' ? bmLearn.has(id) : k === 'tool' ? bmTool.has(id) : bmFact.has(id);

  return (
    <>
      <StudyTabs active="facts" />

      <div className="grid-cards cols-2">
        {daily.fact && (
          <FactCard
            variant="fact"
            item={daily.fact}
            isBookmarked={bmFact.has(daily.fact.id)}
            inReview={reviewSet.has(daily.fact.id)}
          />
        )}
        {daily.fun && (
          <FactCard
            variant="fun"
            item={daily.fun}
            isBookmarked={bmFact.has(daily.fun.id)}
            inReview={reviewSet.has(daily.fun.id)}
          />
        )}
      </div>

      {daily.learning.length > 0 && (
        <section aria-labelledby="dl-h">
          <div className="section-head">
            <h2 id="dl-h">
              <span className="sh-glyph"><Icon name="sparkles" size={16} /></span>
              <span>Today’s Concept Capsules</span>
            </h2>
            <Link className="sh-link" href="/revision">Practice in Revision →</Link>
          </div>
          <div className="grid-cards cols-3">
            {daily.learning.map((c) => (
              <FactCard
                key={c.id}
                variant="learning"
                item={c}
                compact
                isBookmarked={bmLearn.has(c.id)}
                inReview={reviewSet.has(c.id)}
              />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="arch-h">
        <div className="section-head">
          <h2 id="arch-h">
            <span className="sh-glyph"><Icon name="layers" size={16} /></span>
            <span>Capsule Archive</span>
          </h2>
          <div className="chips">
            {['', 'fact', 'learning', 'fun'].map((k) => (
              <Link key={k || 'all'} className={`chip${(kind ?? '') === k ? ' active' : ''}`} href={`/facts${k ? `?kind=${k}` : ''}`}>
                {k === '' ? 'All' : k === 'fact' ? 'Anchors' : k === 'learning' ? 'Capsules' : 'Notable'}
              </Link>
            ))}
          </div>
        </div>
        <div className="grid-cards cols-3">
          {archive.map((f) => (
            <FactCard
              key={f.id}
              variant={f.kind}
              item={f}
              compact
              isBookmarked={isBm(f.id, f.kind)}
              inReview={reviewSet.has(f.id)}
            />
          ))}
        </div>
      </section>
    </>
  );
}
