import {
  getAllReviews, getBookmarks, getBookmarkedIdSet, getPrefs, getReadIds, setPrefs,
  syncBookmarksFromList, syncReadHistoryFromList, syncReviewsFromList,
} from '@/lib/db/queries';
import {
  getSessionUserId, readBookmarksCookie, readHistoryCookie, readPrefsCookie, readReviewsCookie,
} from '@/lib/session';

/**
 * Resolves user preferences, bookmarks, SM-2 review schedules, and reading history
 * across both local SQLite and ephemeral multi-Lambda Vercel deployments via cookies.
 */
export async function getActiveUserContext() {
  const userId = await getSessionUserId();

  const cookiePrefs = await readPrefsCookie();
  let prefs = getPrefs(userId);
  if (cookiePrefs && prefs.exam === 'All' && prefs.location === 'India' && prefs.topics.length === 0 && prefs.explain_level === 'standard' && prefs.theme === 'dark') {
    setPrefs(userId, cookiePrefs);
    prefs = getPrefs(userId);
  }

  const cookieBookmarks = await readBookmarksCookie();
  if (cookieBookmarks.length > 0 && getBookmarks(userId).length === 0) {
    syncBookmarksFromList(userId, cookieBookmarks);
  }

  const cookieReviews = await readReviewsCookie();
  if (cookieReviews.length > 0 && getAllReviews(userId).length === 0) {
    syncReviewsFromList(userId, cookieReviews);
  }

  const cookieHistory = await readHistoryCookie();
  if (cookieHistory.length > 0 && getReadIds(userId).size === 0) {
    syncReadHistoryFromList(userId, cookieHistory);
  }

  return {
    userId,
    prefs,
    bookmarks: getBookmarks(userId),
    articleBookmarks: getBookmarkedIdSet(userId, 'article'),
  };
}
