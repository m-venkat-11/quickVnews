import {
  getBookmarks, getBookmarkedIdSet, getPrefs, setPrefs, syncBookmarksFromList,
} from '@/lib/db/queries';
import { getSessionUserId, readBookmarksCookie, readPrefsCookie } from '@/lib/session';

/**
 * Resolves user preferences & bookmark hydration across both local SQLite and
 * ephemeral multi-Lambda Vercel environments using browser cookies as mirror.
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

  return {
    userId,
    prefs,
    bookmarks: getBookmarks(userId),
    articleBookmarks: getBookmarkedIdSet(userId, 'article'),
  };
}
