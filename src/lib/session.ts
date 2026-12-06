import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';

const COOKIE = 'meridian_uid';
const PREFS_COOKIE = 'meridian_prefs';
const BM_COOKIE = 'meridian_bm';
const SECRET = process.env.SESSION_SECRET || 'meridian-brief-dev-secret';
const MAX_AGE = 60 * 60 * 24 * 365;

function sign(value: string): string {
  return createHmac('sha256', SECRET).update(value).digest('base64url');
}

function verify(value: string, sig: string): boolean {
  const expected = Buffer.from(sign(value));
  const got = Buffer.from(sig);
  return expected.length === got.length && timingSafeEqual(expected, got);
}

/** Reads the anonymous session user id; creates a signed cookie if absent. */
export async function getSessionUserId(): Promise<string> {
  const store = await cookies();
  const existing = store.get(COOKIE)?.value;
  if (existing) {
    const idx = existing.lastIndexOf('.');
    if (idx > 0) {
      const value = existing.slice(0, idx);
      const sig = existing.slice(idx + 1);
      if (verify(value, sig)) return value;
    }
  }
  const id = `user_${randomUUID()}`;
  try {
    store.set(COOKIE, `${id}.${sign(id)}`, {
      httpOnly: true, sameSite: 'lax', maxAge: MAX_AGE, path: '/',
    });
  } catch {
    // Read-only RSC context
  }
  return id;
}

export interface CookiePrefs {
  exam: string;
  location: string;
  topics: string[];
  explain_level: string;
  theme: string;
}

export async function readPrefsCookie(): Promise<CookiePrefs | null> {
  try {
    const raw = (await cookies()).get(PREFS_COOKIE)?.value;
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<CookiePrefs>;
    return {
      exam: typeof p.exam === 'string' ? p.exam : 'All',
      location: typeof p.location === 'string' ? p.location : 'India',
      topics: Array.isArray(p.topics) ? p.topics.map(String) : [],
      explain_level: typeof p.explain_level === 'string' ? p.explain_level : 'standard',
      theme: p.theme === 'light' ? 'light' : 'dark',
    };
  } catch {
    return null;
  }
}

export async function writePrefsCookie(prefs: CookiePrefs): Promise<void> {
  try {
    (await cookies()).set(PREFS_COOKIE, JSON.stringify(prefs), {
      httpOnly: false,
      sameSite: 'lax',
      maxAge: MAX_AGE,
      path: '/',
    });
  } catch {
    // Ignore in read-only context
  }
}

export interface CookieBookmark {
  t: string;
  id: string;
}

export async function readBookmarksCookie(): Promise<CookieBookmark[]> {
  try {
    const raw = (await cookies()).get(BM_COOKIE)?.value;
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((x) => x && typeof x.id === 'string' && typeof x.t === 'string')
      .slice(0, 80);
  } catch {
    return [];
  }
}

export async function writeBookmarksCookie(items: { item_type: string; item_id: string }[]): Promise<void> {
  try {
    const compact = items.slice(0, 80).map((b) => ({ t: b.item_type, id: b.item_id }));
    (await cookies()).set(BM_COOKIE, JSON.stringify(compact), {
      httpOnly: false,
      sameSite: 'lax',
      maxAge: MAX_AGE,
      path: '/',
    });
  } catch {
    // Ignore in read-only context
  }
}

export interface CookieReview {
  t: string;
  id: string;
  ef: number;
  int: number;
  rep: number;
  next: string;
  q?: number | null;
}

const REV_COOKIE = 'meridian_rev';
const READ_COOKIE = 'meridian_read';

export async function readReviewsCookie(): Promise<CookieReview[]> {
  try {
    const raw = (await cookies()).get(REV_COOKIE)?.value;
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((x) => x && typeof x.id === 'string' && typeof x.t === 'string' && typeof x.next === 'string')
      .slice(0, 50);
  } catch {
    return [];
  }
}

export async function writeReviewsCookie(
  items: { item_type: string; item_id: string; ease_factor: number; interval_days: number; repetitions: number; next_review: string; last_quality?: number | null }[]
): Promise<void> {
  try {
    const compact: CookieReview[] = items.slice(0, 50).map((r) => ({
      t: r.item_type,
      id: r.item_id,
      ef: Number(r.ease_factor.toFixed(2)),
      int: r.interval_days,
      rep: r.repetitions,
      next: r.next_review,
      q: r.last_quality ?? null,
    }));
    (await cookies()).set(REV_COOKIE, JSON.stringify(compact), {
      httpOnly: false,
      sameSite: 'lax',
      maxAge: MAX_AGE,
      path: '/',
    });
  } catch {
    // Ignore in read-only context
  }
}

export interface CookieReadItem {
  id: string;
  at: string;
}

export async function readHistoryCookie(): Promise<CookieReadItem[]> {
  try {
    const raw = (await cookies()).get(READ_COOKIE)?.value;
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter((x) => x && typeof x.id === 'string' && typeof x.at === 'string').slice(0, 80);
  } catch {
    return [];
  }
}

export async function writeHistoryCookie(items: CookieReadItem[]): Promise<void> {
  try {
    (await cookies()).set(READ_COOKIE, JSON.stringify(items.slice(0, 80)), {
      httpOnly: false,
      sameSite: 'lax',
      maxAge: MAX_AGE,
      path: '/',
    });
  } catch {
    // Ignore in read-only context
  }
}

export const SESSION_COOKIE = COOKIE;
