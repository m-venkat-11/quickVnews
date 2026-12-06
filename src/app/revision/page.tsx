import type { Metadata } from 'next';
import { RevisionDeck, type DeckCard } from '@/components/revision/RevisionDeck';
import { listArticles, bookmarkedArticles, factsForDate, getDueReviews, reviewStats, getArticle } from '@/lib/db/queries';
import { getSessionUserId } from '@/lib/session';
import { ensureLiveReady } from '@/lib/news/coldstart';
import { Icon } from '@/components/icons';

export const metadata: Metadata = { title: 'Spaced Revision' };
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export default async function RevisionPage() {
  await ensureLiveReady();
  const userId = await getSessionUserId();
  const saved = bookmarkedArticles(userId);
  const stats = reviewStats(userId);
  const dueReviews = getDueReviews(userId);

  const dueCards: DeckCard[] = [];
  for (const r of dueReviews) {
    if (r.item_type === 'article') {
      const a = getArticle(r.item_id);
      if (a) {
        const org = a.key_facts.find((f) => /\b(organization|organisation|ministry|commission|bank|court|WHO|UN|RBI|SEBI|ISRO|DRDO)\b/i.test(f));
        dueCards.push({
          id: a.id,
          itemType: 'article',
          question: org
            ? `Which institution is central to: “${a.title.replace(/^Sample briefing — /, '')}”?`
            : `Brief recall: ${a.title.replace(/^Sample briefing — /, '')}`,
          answer: org ?? (a.quick_summary ?? a.summary ?? ''),
          why: a.why_it_matters,
          source: a.source_name.replace(/ \(sample\)$/, ''),
          href: `/article/${a.id}`,
          isDue: true,
          interval: r.interval_days,
          reps: r.repetitions,
          easeFactor: r.ease_factor,
        });
      }
    }
  }

  const { items: topItems } = listArticles({ pageSize: 16 });
  const daily = factsForDate();
  const allCards: DeckCard[] = [];

  for (const a of [...saved, ...topItems]) {
    if (allCards.some((c) => c.id === a.id)) continue;
    const org = a.key_facts.find((f) => /\b(organization|organisation|ministry|commission|bank|court|WHO|UN|RBI|SEBI|ISRO|DRDO)\b/i.test(f));
    allCards.push({
      id: a.id,
      itemType: 'article',
      question: org
        ? `Which institution is central to: “${a.title.replace(/^Sample briefing — /, '')}”?`
        : `Brief recall: ${a.title.replace(/^Sample briefing — /, '')}`,
      answer: org ?? (a.quick_summary ?? a.summary ?? ''),
      why: a.why_it_matters,
      source: a.source_name.replace(/ \(sample\)$/, ''),
      href: `/article/${a.id}`,
    });
  }

  for (const c of daily.learning) {
    allCards.push({
      id: c.id,
      itemType: 'fact',
      question: c.title.replace(/^Understand: /, 'Explain: '),
      answer: c.body ?? '',
      why: c.why_it_matters,
      source: 'Concept capsule',
      href: '/facts',
    });
  }

  return (
    <>
      <header className="panel">
        <div className="section-head" style={{ marginBottom: 4 }}>
          <h2>
            <span className="sh-glyph"><Icon name="revision" size={18} /></span>
            <span>Spaced Repetition Deck</span>
          </h2>
          <span className="sh-link mono">{stats.due} due · {allCards.length} cards</span>
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          Active recall powered by SM-2 scheduling. Rate your retention to space reviews at optimal memory intervals.
        </p>
      </header>
      <RevisionDeck dueCards={dueCards} allCards={allCards} stats={stats} />
    </>
  );
}
