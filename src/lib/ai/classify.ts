import type { Confidence } from '@/lib/types';

/** Country detection for the geopolitical map + "countries" field. */
const COUNTRY_PATTERNS: [string, RegExp][] = [
  ['India', /\b(india|indian|new delhi|modi|lok sabha|rbi|isro)\b/i],
  ['United States', /\b(u\.?s\.?a?|united states|america|washington|white house|pentagon|trump)\b/i],
  ['China', /\b(china|chinese|beijing|xi jinping)\b/i],
  ['Russia', /\b(russia|russian|moscow|kremlin|putin)\b/i],
  ['Ukraine', /\b(ukraine|ukrainian|kyiv)\b/i],
  ['Israel', /\b(israel|israeli|tel aviv|jerusalem)\b/i],
  ['Palestine', /\b(palestin(e|ian)s?|gaza|west bank)\b/i],
  ['Iran', /\b(iran|iranian|tehran)\b/i],
  ['United Kingdom', /\b(britain|british|\buk\b|united kingdom|london)\b/i],
  ['France', /\b(france|french|paris|macron)\b/i],
  ['Germany', /\b(germany|german|berlin)\b/i],
  ['Japan', /\b(japan|japanese|tokyo)\b/i],
  ['Australia', /\b(australia|australian|canberra)\b/i],
  ['Pakistan', /\b(pakistan|pakistani|islamabad)\b/i],
  ['Bangladesh', /\b(bangladesh|dhaka)\b/i],
  ['Nepal', /\b(nepal|kathmandu)\b/i],
  ['Sri Lanka', /\b(sri lanka|colombo)\b/i],
  ['United Arab Emirates', /\b(uae|abu dhabi|dubai|emirates)\b/i],
  ['Saudi Arabia', /\b(saudi|riyadh)\b/i],
  ['Brazil', /\b(brazil|brazilian)\b/i],
  ['South Africa', /\b(south africa)\b/i],
  ['Indonesia', /\b(indonesia|jakarta)\b/i],
  ['Singapore', /\b(singapore)\b/i],
  ['Vietnam', /\b(vietnam|hanoi)\b/i],
  ['Canada', /\b(canada|canadian|ottawa)\b/i],
];

export function detectCountries(text: string): string[] {
  const out: string[] = [];
  for (const [name, re] of COUNTRY_PATTERNS) if (re.test(text)) out.push(name);
  return out.slice(0, 5);
}

export function regionFor(text: string, countries: string[], category: string): string {
  if (/\b(visakhapatnam|vizag|bheemili|gvmc|gangavaram|bhogapuram)\b/i.test(text) || category === 'vizag') {
    return 'Visakhapatnam';
  }
  if (/\b(andhra pradesh|amaravati|vijayawada|tirupati|polavaram)\b/i.test(text) || category === 'ap') {
    return 'Andhra Pradesh';
  }
  if (countries.includes('India') && countries.length === 1) return 'India';
  if (countries.length >= 2) return 'Global';
  const re = /\b(south asia|indo-?pacific|middle east|europe|africa|asean|americas|east asia|central asia)\b/i;
  const m = text.match(re);
  return m ? m[1].replace(/\b\w/g, (c) => c.toUpperCase()) : countries[0] ?? 'India';
}

const CATEGORY_RULES: [string, RegExp][] = [
  ['vizag', /\b(visakhapatnam|vizag|gvmc|bhogapuram|gangavaram|waltaire?|simhachalam|rushikonda)\b/i],
  ['ap', /\b(andhra pradesh|amaravati|appsc|polavaram|vijayawada|tirupati|ap assembly|ap government|chandrababu|pawan kalyan)\b/i],
  ['jobs', /\b(upsc|appsc|ssc|ibps|sbi po|rrb|nta|recruitment|notification|vacanc(y|ies)|apply online|exam date|admit card)\b/i],
  ['upsc', /\b(upsc key|upsc weekly|knowledge nugget|prelims \d{4}|mains \d{4}|gs paper|current affairs quiz)\b/i],
  ['ai', /\b(artificial intelligence|\bai\b|openai|anthropic|chatgpt|llm|gpu|semiconductor|chip foundry|nvidia|deepmind|model release|agentic ai)\b/i],
  ['defence', /\b(defence ministry|ministry of defence|army chief|indian army|indian navy|indian air force|missile|drdo|brahmos|agni|submarine|fighter jet|military exercise|border troops|nasm|air defence)\b/i],
  ['economy', /\b(rbi|repo rate|inflation|gdp|fiscal|gst|budget|trade deficit|exports|imports|sensex|nifty|banking|monetary policy|mpc|central bank)\b/i],
  ['science', /\b(isro|nasa|space|satellite|quantum|genome|physics|astronomy|telescope|research breakthrough|vaccine trial|chandrayaan|gaganyaan|artemis)\b/i],
  ['environment', /\b(climate|cop\d|emissions|biodiversity|wildlife|pollution|renewable|solar|heatwave|monsoon|flood|cyclone|wetland|ramsar)\b/i],
  ['government', /\b(scheme|yojana|abhiyan|portal launched|union cabinet|cabinet approves|ministry of|press information bureau)\b/i],
  ['politics', /\b(parliament|lok sabha|rajya sabha|bill passed|ordinance|election commission|opposition|alliance|delimitation)\b/i],
  ['world', /\b(g20|united nations|\bun\b|nato|eu\b|european union|geopolitic|treaty|bilateral|summit|diplomat|sanctions|strait|indo-?pacific|middle east|ukraine|russia|china|israel|palestine|iran|asean|saarc|foreign minister|white house|tariff)\b/i],
  ['india', /\b(india|indian|new delhi|supreme court|high court|centre)\b/i],
];

export function routeCategory(text: string, fallback = 'india', declared?: string): string {
  // Always honor hyper-local Vizag/AP and exam-prep/jobs specificity first
  for (const [slug, re] of CATEGORY_RULES.slice(0, 4)) {
    if (re.test(text)) return slug;
  }

  // Respect explicit domain feeds when the headline doesn't strongly trigger another domain
  if (declared && declared !== 'india') {
    if (declared === 'upsc') return 'upsc';
    const strongDomain = CATEGORY_RULES.slice(4, 11).find(([, re]) => re.test(text));
    if (strongDomain) return strongDomain[0];
    return declared;
  }

  for (const [slug, re] of CATEGORY_RULES) {
    if (re.test(text)) return slug;
  }
  return fallback;
}

export interface ConfidenceInput {
  sourceTier: number;
  sourceCount: number;
  developingKeywords: boolean;
  conflictKeywords: boolean;
}

export function confidenceFor(input: ConfidenceInput): Confidence {
  if (input.developingKeywords) return 'developing';
  if (input.conflictKeywords) return 'reports-differ';
  if (input.sourceTier === 1) return 'official';
  if (input.sourceCount >= 2) return 'multi-source';
  return 'source-verified';
}

const DEVELOPING_RE = /\b(reports (say|suggest)|unconfirmed|still unclear|developing story|emerging reports)\b/i;
const CONFLICT_RE = /\b(however|on the contrary|contradict(ing|ed)?|dispute[sd]?|denied|sources differ)\b/i;

export function developingFlags(text: string): { developing: boolean; conflict: boolean } {
  return { developing: DEVELOPING_RE.test(text), conflict: CONFLICT_RE.test(text) };
}
