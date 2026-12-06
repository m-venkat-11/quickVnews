/** Text hygiene, entity decoding, relevance filtering, and similarity utilities. */

const STOPWORDS = new Set(
  ('a,an,and,are,as,at,be,by,for,from,has,have,he,in,is,it,its,of,on,or,that,the,to,was,were,will,with,' +
    'said,says,after,before,over,under,about,into,than,then,they,their,this,these,those,but,not,you,your,' +
    'his,her,she,him,who,whom,which,what,when,where,why,how,also,more,most,new,news,report,reports,amid,' +
    'against,among,because,been,being,between,during,further,here,out,same,some,such,no,nor,only,own,so,too,very')
    .split(',')
);

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  bull: '•',
  middot: '·',
  copy: '©',
  reg: '®',
  trade: '™',
  lsqb: '[',
  rsqb: ']',
  eacute: 'é',
  ntilde: 'ñ',
  inr: '₹',
};

/** Decode named, decimal (&#8217;), and hex (&#x2019;) HTML/XML entities. */
export function decodeHtmlEntities(input: string): string {
  let out = input;
  // Run up to 2 passes to handle double-encoded feeds (e.g. &amp;#8217;)
  for (let pass = 0; pass < 2; pass++) {
    const next = out
      .replace(/&#(\d+);/g, (_, num) => {
        const cp = Number(num);
        return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : _;
      })
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
        const cp = parseInt(hex, 16);
        return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : _;
      })
      .replace(/&([a-z]+);/gi, (m, name) => NAMED_ENTITIES[name.toLowerCase()] ?? m);
    if (next === out) break;
    out = next;
  }
  return out;
}

export function stripHtml(html: string): string {
  return html
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const BOILERPLATE_PATTERNS: RegExp[] = [
  /^this article was originally published on\s+[a-z0-9.-]+\.?\s*/i,
  /^the post .+ appeared first on\s+[a-z0-9.-]+\.?\s*/i,
  /\s*read more on [a-z0-9.-]+\.?\s*$/i,
  /\s*\[(\.\.\.|…|read more)\]\s*$/i,
  /\s*continue reading\s*$/i,
];

/** Clean RSS title/description text: strip tags, decode entities, strip boilerplate. */
export function cleanNewsText(raw: string): string {
  let s = decodeHtmlEntities(stripHtml(decodeHtmlEntities(raw)));
  for (const re of BOILERPLATE_PATTERNS) s = s.replace(re, '');
  s = s.replace(/^org\.\s*/i, '');
  return s.replace(/\s+/g, ' ').trim();
}

/** Reject feeds or items whose primary headline isn't predominantly English/Latin script. */
export function isMostlyEnglish(text: string): boolean {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length < 4) return false;
  const latin = letters.filter((ch) => /[A-Za-z\u00C0-\u024F]/.test(ch)).length;
  return latin / letters.length >= 0.72;
}

const NOISE_HEADLINE_RE = /\b(fortnite|valorant|pubg|bgmi|free fire|gta\s*v|playstation|xbox|nintendo|bigg boss|box office|bollywood|tollywood|kollywood|actress|actor's|celebrity|horoscope|zodiac|astrology|tarot|ipl auction|ipl\s+\d{4}|t20 world cup|cricket|cricketer|cricketers|test match|ipl match|ipl team|ranji|bcci|kohli|rohit sharma|shubman gill|sooryavanshi|nba|lakers|premier league|champions league|fifa world cup|kardashian|viral video|wedding in|honeymoon|weight loss|skincare|beauty tips|stock pick|multibagger|meme)\b/i;
const POLICY_OVERRIDE_RE = /\b(supreme court|high court|parliament|cabinet|ministry|policy|treaty|rbi|sebi|upsc|appsc|isro|drdo|gdp|inflation|sanctions|geopolit|tariff|bilateral|constitution|election commission|regulation)\b/i;

/** Filter out gaming, celebrity gossip, lifestyle, and sports entertainment fluff. */
export function isNoiseStory(title: string, description?: string | null): boolean {
  const blob = `${title} ${description ?? ''}`;
  if (POLICY_OVERRIDE_RE.test(blob)) return false;
  return NOISE_HEADLINE_RE.test(title);
}

export function normalizeTitle(t: string): string {
  return decodeHtmlEntities(t)
    .toLowerCase()
    .replace(/[''`]/g, "'")
    .replace(/[""]/g, '"')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(t: string): string[] {
  return normalizeTitle(t)
    .split(' ')
    .filter((w) => w.length > 1 && !STOPWORDS.has(w));
}

/** Jaccard similarity over token sets — cheap and effective for headline dedupe. */
export function similarity(a: string, b: string): number {
  const A = new Set(tokenize(a));
  const B = new Set(tokenize(b));
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

export function truncate(s: string, max = 220): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const idx = cut.lastIndexOf(' ');
  return (idx > max * 0.5 ? cut.slice(0, idx) : cut) + '…';
}

/** Deterministic top keywords from title + description. */
export function extractKeywords(text: string, limit = 8): string[] {
  const freq = new Map<string, number>();
  for (const w of tokenize(text)) freq.set(w, (freq.get(w) ?? 0) + 1);
  return [...freq.entries()]
    .sort((x, y) => y[1] - x[1] || y[0].length - x[0].length)
    .slice(0, limit)
    .map(([w]) => w);
}

const KNOWN_ENTITIES = [
  'RBI', 'SEBI', 'ISRO', 'DRDO', 'NASA', 'UPI', 'GST', 'NITI Aayog', 'Supreme Court', 'Parliament',
  'Lok Sabha', 'Rajya Sabha', 'Election Commission', 'PIB', 'IMF', 'World Bank', 'WHO', 'UN', 'NATO',
  'APPSC', 'UPSC', 'SSC', 'SBI', 'IBPS', 'RRB', 'NTA', 'Amaravati', 'Visakhapatnam', 'Polavaram',
  'OpenAI', 'Google', 'Microsoft', 'Nvidia', 'Apple', 'Meta', 'Anthropic', 'TSMC', 'G20', 'BRICS',
  'SCO', 'ASEAN', 'SAARC', 'COP', 'IPCC', 'IAEA', 'WTO', 'FATF', 'HAL', 'BHEL', 'ONGC', 'NTPC', 'CIL',
];

export function extractEntities(text: string, limit = 8): string[] {
  const found = new Set<string>();
  for (const ent of KNOWN_ENTITIES) {
    const re = new RegExp(`\\b${ent.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
    if (re.test(text)) found.add(ent);
  }
  const proper = text.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b/g) ?? [];
  for (const p of proper.slice(0, 30)) found.add(p);
  return [...found].slice(0, limit);
}

export function sentenceSplit(text: string): string[] {
  const protectedText = text
    .replace(/\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|Sh|Smt|St|No|Rs|Gen|Col|Lt|Brig|Maj|Capt|Adm|Hon)\./g, '$1\u0001')
    .replace(/\b([A-Z])\.([A-Z])\./g, '$1\u0001$2\u0001');
  return protectedText
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“'])/)
    .map((s) => s.replace(/\u0001/g, '.').trim())
    .filter((s) => s.length > 20);
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 80);
}
