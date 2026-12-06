import type { Metadata } from 'next';
import { RevisionDeck, type DeckCard } from '@/components/revision/RevisionDeck';
import { StudyTabs } from '@/components/study/StudyTabs';
import {
  listArticles, bookmarkedArticles, factsForDate, allFacts, getDueReviews,
  getAllReviews, reviewStats, getArticle,
} from '@/lib/db/queries';
import { getActiveUserContext } from '@/lib/user-state';
import { ensureLiveReady } from '@/lib/news/coldstart';
import { cleanNewsText } from '@/lib/utils/text';
import { articleHref } from '@/lib/utils/links';
import { Icon } from '@/components/icons';

export const metadata: Metadata = { title: 'Spaced Revision' };
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function cardFromArticle(
  a: NonNullable<ReturnType<typeof getArticle>>,
  opts: { isDue?: boolean; inSchedule?: boolean; interval?: number; reps?: number; easeFactor?: number } = {}
): DeckCard {
  const title = cleanNewsText(a.title.replace(/^Sample briefing\s*[—-]\s*/i, ''));
  const summary = cleanNewsText(a.quick_summary ?? a.summary ?? '');
  const extra = a.key_facts.map((f) => cleanNewsText(f)).find((f) => f.length > 10 && !summary.includes(f.slice(0, 24)));
  const answer = [summary, extra].filter(Boolean).join('\n• ') || title;
  return {
    id: a.id,
    itemType: 'article',
    question: `Key facts & implications: ${title}`,
    answer,
    why: a.why_it_matters ? cleanNewsText(a.why_it_matters) : null,
    source: a.source_name.replace(/ \(sample\)$/, ''),
    href: articleHref(a),
    ...opts,
  };
}

export default async function RevisionPage() {
  await ensureLiveReady();
  const { userId, prefs } = await getActiveUserContext();
  const saved = bookmarkedArticles(userId);
  const stats = reviewStats(userId);
  const dueReviews = getDueReviews(userId);
  const allScheduled = getAllReviews(userId);
  const scheduledSet = new Set(allScheduled.map((r) => r.item_id));

  const factsById = new Map(allFacts().map((f) => [f.id, f]));
  const dueCards: DeckCard[] = [];

  for (const r of dueReviews) {
    if (r.item_type === 'article') {
      const a = getArticle(r.item_id);
      if (a) {
        dueCards.push(
          cardFromArticle(a, {
            isDue: true,
            inSchedule: true,
            interval: r.interval_days,
            reps: r.repetitions,
            easeFactor: r.ease_factor,
          })
        );
      }
    } else {
      const f = factsById.get(r.item_id);
      if (f) {
        dueCards.push({
          id: f.id,
          itemType: f.kind === 'learning' ? 'learning' : 'fact',
          question: cleanNewsText(f.title.replace(/^Understand:\s*/i, 'Explain: ')),
          answer: cleanNewsText(f.body ?? ''),
          why: f.why_it_matters ? cleanNewsText(f.why_it_matters) : null,
          source: f.category || 'Concept capsule',
          href: '/facts',
          isDue: true,
          inSchedule: true,
          interval: r.interval_days,
          reps: r.repetitions,
          easeFactor: r.ease_factor,
        });
      }
    }
  }

  const { items: topItems } = listArticles({ pageSize: 16, prefs, sort: 'latest' });
  const daily = factsForDate();
  const allCards: DeckCard[] = [];

  for (const a of [...saved, ...topItems]) {
    if (allCards.some((c) => c.id === a.id)) continue;
    allCards.push(cardFromArticle(a, { inSchedule: scheduledSet.has(a.id) }));
  }

  for (const c of [...daily.learning, ...allFacts('fact').slice(0, 6)]) {
    if (allCards.some((x) => x.id === c.id)) continue;
    allCards.push({
      id: c.id,
      itemType: c.kind === 'learning' ? 'learning' : 'fact',
      question: cleanNewsText(c.title.replace(/^Understand:\s*/i, 'Explain: ')),
      answer: cleanNewsText(c.body ?? ''),
      why: c.why_it_matters ? cleanNewsText(c.why_it_matters) : null,
      source: c.category || 'Concept capsule',
      href: '/facts',
      inSchedule: scheduledSet.has(c.id),
    });
  }

  return (
    <>
      <StudyTabs active="revision" />

      <header className="panel">
        <div className="section-head" style={{ marginBottom: 4 }}>
          <h2>
            <span className="sh-glyph"><Icon name="revision" size={18} /></span>
            <span>Spaced Repetition Deck</span>
          </h2>
          <span className="sh-link mono">{stats.due} due · {allCards.length} cards</span>
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          Active recall powered by SM-2 scheduling. Reveal any card and rate recall (1–4) to schedule optimal revision intervals.
        </p>
      </header>

      <RevisionDeck dueCards={dueCards} allCards={allCards} stats={stats} />
    </>
  );
}
