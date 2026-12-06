import type { Metadata } from 'next';
import { LiveDesk } from '@/components/home/LiveDesk';
import { listArticles, getBriefing, getReadIds } from '@/lib/db/queries';
import { getActiveUserContext } from '@/lib/user-state';
import { ensureLiveReady } from '@/lib/news/coldstart';
import { APP, AUTO_SYNC_MINUTES } from '@/lib/config';
import { istDate, istWeekday } from '@/lib/utils/time';

export const metadata: Metadata = {
  title: APP.seoTitle,
  description: APP.description,
};

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export default async function HomePage() {
  await ensureLiveReady();
  const { userId, prefs, articleBookmarks: bookmarkedIds } = await getActiveUserContext();
  const readIds = getReadIds(userId);
  const streamInit = listArticles({ pageSize: 24, prefs, sort: 'latest' });
  const briefing = getBriefing();
  const focusLabel = `${prefs.exam} · ${prefs.location}`;
  const dateLabel = `${istWeekday(new Date())} · ${istDate(new Date())}`;

  return (
    <>
      <LiveDesk
        initialItems={streamInit.items}
        initialTotal={streamInit.total}
        bookmarkedIds={[...bookmarkedIds]}
        readIds={[...readIds]}
        focusLabel={focusLabel}
        dateLabel={dateLabel}
      />

      <footer className="footer">
        <span>{APP.name} — {APP.tagline}</span>
        <span>
          Auto-sync {AUTO_SYNC_MINUTES}m · Verified English Wires
          {briefing ? ` · ${briefing.date}` : ''}
        </span>
      </footer>
    </>
  );
}
