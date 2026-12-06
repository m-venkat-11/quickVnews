/**
 * MERIDIAN BRIEF — central configuration.
 * Runs cleanly with zero required env vars; optional env vars upgrade LLM synthesis and auth.
 */

export const APP = {
  name: 'MERIDIAN BRIEF',
  shortName: 'MERIDIAN',
  tagline: 'Strategic & Civic Intelligence',
  subtitle: 'Live geopolitics, Indian policy, economy, and exam-mapped intelligence briefings.',
  description:
    'Live geopolitics, Indian national affairs, economy, Andhra Pradesh, and UPSC/APPSC exam-mapped intelligence briefings.',
  seoTitle: 'Meridian Brief — Strategic & Civic Intelligence Desk',
} as const;

/** Display timezone for all user-facing timestamps. */
export const IST = 'Asia/Kolkata';

/** Dynamic live feed sync cadence in minutes (runs automatically in-process). */
export const AUTO_SYNC_MINUTES = Math.max(5, Number(process.env.AUTO_SYNC_MINUTES || 30));

/** Legacy 6-hour briefing consolidation slots (IST). */
export const UPDATE_INTERVAL_HOURS = 6;
export const UPDATE_SLOTS_IST = ['00:00', '06:00', '12:00', '18:00'];

/** Enable in-process automatic live RSS sync on startup and background interval. */
export const AUTO_LIVE_SYNC = process.env.AUTO_LIVE_SYNC !== '0';

/** DB lives beside the app; overridable for deployments with a data volume. Uses /tmp on serverless/Vercel. */
export const DB_PATH =
  process.env.MERIDIAN_DB_PATH ||
  process.env.PRISM_DB_PATH ||
  (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME ? '/tmp/meridian.db' : 'data/meridian.db');

/** AI summarization (optional). Falls back to deterministic analytical processing. */
export const AI = {
  apiKey: process.env.AI_API_KEY || '',
  baseUrl: process.env.AI_API_BASE_URL || 'https://api.openai.com/v1',
  model: process.env.AI_MODEL || 'gpt-4o-mini',
  timeoutMs: 25_000,
};

export const ADMIN_ALLOWED_IPS = (process.env.ADMIN_ALLOWED_IPS || '127.0.0.1,::1,::ffff:127.0.0.1')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

export const CRON_SECRET = process.env.CRON_SECRET || '';

export interface CategoryDef {
  slug: string;
  label: string;
  short: string;
  description: string;
  parent: string | null;
  weight: number;
  icon: string;
}

export const CATEGORIES: CategoryDef[] = [
  { slug: 'top', label: 'Top Intelligence', short: 'All', description: 'Highest-ranked live developments across all theatres.', parent: null, weight: 0, icon: 'bolt' },
  { slug: 'india', label: 'India — National', short: 'India', description: 'Central government, Parliament, courts, policy and national affairs.', parent: null, weight: 6, icon: 'india' },
  { slug: 'politics', label: 'Governance & Parliament', short: 'Politics', description: 'Parliament, bills, cabinet decisions — reported with strict neutrality.', parent: 'india', weight: 4, icon: 'government' },
  { slug: 'world', label: 'World & Geopolitics', short: 'Geopolitics', description: 'Strategy, diplomacy and power across regions — with the India angle.', parent: null, weight: 6, icon: 'world' },
  { slug: 'ap', label: 'Andhra Pradesh', short: 'Andhra Pradesh', description: 'State policy, infrastructure, investments and APPSC developments.', parent: null, weight: 5, icon: 'ap' },
  { slug: 'vizag', label: 'Visakhapatnam', short: 'Visakhapatnam', description: 'Port, industry, transit, and civic developments across North Coastal AP.', parent: 'ap', weight: 5, icon: 'vizag' },
  { slug: 'economy', label: 'Economy & Markets', short: 'Economy', description: 'RBI monetary policy, inflation, fiscal policy, banking and trade.', parent: null, weight: 6, icon: 'economy' },
  { slug: 'ai', label: 'AI & Semiconductors', short: 'AI & Chips', description: 'Foundation models, regulation, compute infrastructure and semiconductor policy.', parent: null, weight: 5, icon: 'ai' },
  { slug: 'science', label: 'Science & Space', short: 'Science', description: 'ISRO, NASA, frontier physics, biotech and clean technology.', parent: null, weight: 5, icon: 'science' },
  { slug: 'defence', label: 'Defence & Security', short: 'Defence', description: 'Armed forces, DRDO, maritime posture, borders and cyber security.', parent: null, weight: 6, icon: 'defence' },
  { slug: 'environment', label: 'Environment & Climate', short: 'Climate', description: 'Climate resilience, biodiversity, energy transition and monsoons.', parent: null, weight: 5, icon: 'environment' },
  { slug: 'government', label: 'Schemes & Policy', short: 'Policy', description: 'Central schemes decoded: ministry, objective, scope and syllabus link.', parent: null, weight: 5, icon: 'government' },
  { slug: 'jobs', label: 'Exam & Recruitment', short: 'Exams & Jobs', description: 'UPSC, APPSC, SSC, RBI and public-sector exam notifications.', parent: null, weight: 4, icon: 'jobs' },
  { slug: 'upsc', label: 'UPSC / APPSC Radar', short: 'Exam Radar', description: 'Dispatches mapped to GS papers, prelims facts and mains frameworks.', parent: null, weight: 5, icon: 'upsc' },
];

export const CATEGORY_BY_SLUG: Record<string, CategoryDef> = Object.fromEntries(
  CATEGORIES.map((c) => [c.slug, c])
);

export const TIME_WINDOWS = [
  { slug: '6h', label: 'Last 6h', hours: 6 },
  { slug: '24h', label: 'Last 24h', hours: 24 },
  { slug: '7d', label: 'Last 7d', hours: 168 },
  { slug: 'all', label: 'All', hours: 0 },
] as const;

/** Importance scoring weights (0–100 composite). */
export const SCORING = {
  categoryWeight: 0.25,
  recencyWeight: 0.32,
  sourceWeight: 0.2,
  examWeight: 0.13,
  breadthWeight: 0.1,
  thresholds: { critical: 88, high: 74, medium: 58 },
} as const;

/** Countries surfaced on the interactive geopolitical map. */
export const MAP_COUNTRIES = [
  'India', 'United States', 'China', 'Russia', 'Ukraine', 'Israel', 'Palestine', 'Iran',
  'United Kingdom', 'France', 'Germany', 'Japan', 'Australia', 'Pakistan',
  'Bangladesh', 'Nepal', 'Sri Lanka', 'United Arab Emirates', 'Saudi Arabia',
  'Brazil', 'South Africa', 'Indonesia', 'Singapore', 'Vietnam', 'Canada',
] as const;
