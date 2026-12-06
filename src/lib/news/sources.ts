/**
 * Curated FREE verified English RSS & Google News official-site feeds.
 * tier 1 = official / primary / exam editorial, tier 2 = reputable national & global, tier 3 = specialist.
 */
export interface SourceCatalogEntry {
  id: string;
  name: string;
  url: string;
  kind: 'rss' | 'official' | 'api';
  tier: number;
  categories: string[];
}

export const SOURCE_CATALOG: SourceCatalogEntry[] = [
  // ---- Official, Primary & Exam Editorial (Tier 1) ----
  {
    id: 'pib-english',
    name: 'PIB — Press Information Bureau',
    url: 'https://news.google.com/rss/search?q=site:pib.gov.in+when:7d&hl=en-IN&gl=IN&ceid=IN:en',
    kind: 'official',
    tier: 1,
    categories: ['government', 'india', 'politics'],
  },
  {
    id: 'rbi-policy',
    name: 'RBI & Monetary Policy Wire',
    url: 'https://news.google.com/rss/search?q=("Reserve+Bank+of+India"+OR+"RBI+MPC"+OR+site:rbi.org.in)+when:7d&hl=en-IN&gl=IN&ceid=IN:en',
    kind: 'official',
    tier: 1,
    categories: ['economy'],
  },
  {
    id: 'isro-space',
    name: 'ISRO & Indian Space Wire',
    url: 'https://news.google.com/rss/search?q=(ISRO+OR+Gaganyaan+OR+Chandrayaan+OR+site:isro.gov.in)+when:14d&hl=en-IN&gl=IN&ceid=IN:en',
    kind: 'official',
    tier: 1,
    categories: ['science'],
  },
  {
    id: 'nasa-breaking',
    name: 'NASA Breaking News',
    url: 'https://www.nasa.gov/rss/dyn/breaking_news.rss',
    kind: 'official',
    tier: 1,
    categories: ['science'],
  },
  {
    id: 'upsc-appsc-alerts',
    name: 'UPSC & APPSC Notifications',
    url: 'https://news.google.com/rss/search?q=(UPSC+OR+APPSC+OR+"SSC+CGL")+("notification"+OR+"calendar"+OR+"exam"+OR+"recruitment")+when:14d&hl=en-IN&gl=IN&ceid=IN:en',
    kind: 'official',
    tier: 1,
    categories: ['jobs'],
  },
  {
    id: 'ie-upsc',
    name: 'Indian Express — UPSC Current Affairs',
    url: 'https://indianexpress.com/section/upsc-current-affairs/feed/',
    kind: 'rss',
    tier: 1,
    categories: ['upsc', 'india'],
  },
  {
    id: 'thehindu-editorial',
    name: 'The Hindu — Editorial',
    url: 'https://www.thehindu.com/opinion/editorial/feeder/default.rss',
    kind: 'rss',
    tier: 1,
    categories: ['india', 'politics', 'government', 'world'],
  },

  // ---- National & Governance (Tier 2) ----
  {
    id: 'thehindu-national',
    name: 'The Hindu — National',
    url: 'https://www.thehindu.com/news/national/feeder/default.rss',
    kind: 'rss',
    tier: 2,
    categories: ['india', 'politics'],
  },
  {
    id: 'indianexpress-india',
    name: 'Indian Express — India',
    url: 'https://indianexpress.com/section/india/feed/',
    kind: 'rss',
    tier: 2,
    categories: ['india', 'politics'],
  },
  {
    id: 'ht-india',
    name: 'Hindustan Times — India',
    url: 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml',
    kind: 'rss',
    tier: 2,
    categories: ['india', 'government'],
  },
  {
    id: 'ndtv-india',
    name: 'NDTV — Top Stories',
    url: 'https://feeds.feedburner.com/ndtvnews-top-stories',
    kind: 'rss',
    tier: 2,
    categories: ['india', 'politics'],
  },

  // ---- World & Geopolitics (Tier 2) ----
  {
    id: 'thehindu-world',
    name: 'The Hindu — World',
    url: 'https://www.thehindu.com/news/international/feeder/default.rss',
    kind: 'rss',
    tier: 2,
    categories: ['world'],
  },
  {
    id: 'bbc-world',
    name: 'BBC World',
    url: 'https://feeds.bbci.co.uk/news/world/rss.xml',
    kind: 'rss',
    tier: 2,
    categories: ['world'],
  },
  {
    id: 'aljazeera',
    name: 'Al Jazeera',
    url: 'https://www.aljazeera.com/xml/rss/all.xml',
    kind: 'rss',
    tier: 2,
    categories: ['world'],
  },
  {
    id: 'dw-world',
    name: 'Deutsche Welle',
    url: 'https://rss.dw.com/rdf/rss-en-world',
    kind: 'rss',
    tier: 2,
    categories: ['world'],
  },
  {
    id: 'toi-world',
    name: 'Times of India — World',
    url: 'https://timesofindia.indiatimes.com/rssfeeds/296589292.cms',
    kind: 'rss',
    tier: 2,
    categories: ['world'],
  },

  // ---- Andhra Pradesh & Visakhapatnam (Tier 2) ----
  {
    id: 'thehindu-ap',
    name: 'The Hindu — Andhra Pradesh',
    url: 'https://www.thehindu.com/news/national/andhra-pradesh/feeder/default.rss',
    kind: 'rss',
    tier: 2,
    categories: ['ap'],
  },
  {
    id: 'thehindu-vizag',
    name: 'The Hindu — Visakhapatnam',
    url: 'https://www.thehindu.com/news/cities/Visakhapatnam/feeder/default.rss',
    kind: 'rss',
    tier: 2,
    categories: ['vizag'],
  },
  {
    id: 'nie-ap',
    name: 'New Indian Express — Andhra Pradesh',
    url: 'https://www.newindianexpress.com/states/andhra-pradesh/rssfeed',
    kind: 'rss',
    tier: 2,
    categories: ['ap', 'vizag'],
  },

  // ---- Economy & Trade (Tier 2) ----
  {
    id: 'thehindu-business',
    name: 'The Hindu — Economy',
    url: 'https://www.thehindu.com/business/Economy/feeder/default.rss',
    kind: 'rss',
    tier: 2,
    categories: ['economy'],
  },
  {
    id: 'businessline-econ',
    name: 'The Hindu BusinessLine — Economy',
    url: 'https://www.thehindubusinessline.com/economy/feeder/default.rss',
    kind: 'rss',
    tier: 2,
    categories: ['economy'],
  },
  {
    id: 'livemint-econ',
    name: 'Livemint — Economy',
    url: 'https://www.livemint.com/rss/economy',
    kind: 'rss',
    tier: 2,
    categories: ['economy'],
  },
  {
    id: 'bs-econ',
    name: 'Business Standard — Economy',
    url: 'https://news.google.com/rss/search?q=site:business-standard.com+economy+when:3d&hl=en-IN&gl=IN&ceid=IN:en',
    kind: 'rss',
    tier: 2,
    categories: ['economy'],
  },

  // ---- AI, Science & Technology (Tier 2/3) ----
  {
    id: 'ie-ai',
    name: 'Indian Express — AI',
    url: 'https://indianexpress.com/section/technology/artificial-intelligence/feed/',
    kind: 'rss',
    tier: 2,
    categories: ['ai'],
  },
  {
    id: 'livemint-tech',
    name: 'Livemint — Technology',
    url: 'https://www.livemint.com/rss/technology',
    kind: 'rss',
    tier: 2,
    categories: ['ai', 'science'],
  },
  {
    id: 'thehindu-sci',
    name: 'The Hindu — Science & Tech',
    url: 'https://www.thehindu.com/sci-tech/feeder/default.rss',
    kind: 'rss',
    tier: 2,
    categories: ['science'],
  },
  {
    id: 'techcrunch',
    name: 'TechCrunch',
    url: 'https://techcrunch.com/feed/',
    kind: 'rss',
    tier: 3,
    categories: ['ai', 'science'],
  },

  // ---- Defence & Security (Tier 2/3) ----
  {
    id: 'defence-wire',
    name: 'India Defence & Security Wire',
    url: 'https://news.google.com/rss/search?q=("Indian+Army"+OR+"Indian+Navy"+OR+"Indian+Air+Force"+OR+DRDO+OR+"defence+ministry")+when:7d&hl=en-IN&gl=IN&ceid=IN:en',
    kind: 'rss',
    tier: 2,
    categories: ['defence'],
  },
  {
    id: 'idrw',
    name: 'IDRW — Defence Research',
    url: 'https://idrw.org/feed/',
    kind: 'rss',
    tier: 3,
    categories: ['defence'],
  },

  // ---- Environment & Climate (Tier 2) ----
  {
    id: 'dte',
    name: 'Down To Earth',
    url: 'https://www.downtoearth.org.in/feed',
    kind: 'rss',
    tier: 2,
    categories: ['environment'],
  },
  {
    id: 'thehindu-env',
    name: 'The Hindu — Environment',
    url: 'https://www.thehindu.com/sci-tech/energy-and-environment/feeder/default.rss',
    kind: 'rss',
    tier: 2,
    categories: ['environment'],
  },
];

export function sourcesForCategories(cats: string[]): SourceCatalogEntry[] {
  return SOURCE_CATALOG.filter((s) => s.categories.some((c) => cats.includes(c))).sort(
    (a, b) => a.tier - b.tier
  );
}
