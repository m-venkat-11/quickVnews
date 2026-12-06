import type { Article, Priority } from '@/lib/types';
import { cleanNewsText, sentenceSplit, truncate } from '@/lib/utils/text';
import { matchConcepts, prelimsFactFor } from './concepts';
import { developingFlags, routeCategory, detectCountries, regionFor, confidenceFor } from './classify';
import { scoreImportance, priorityFor } from '@/lib/utils/scoring';
import { chat, parseJsonReply, aiEnabled } from './provider';

export interface RawItem {
  title: string;
  url: string;
  sourceName: string;
  sourceTier: number;
  description?: string | null;
  publishedAt: Date;
  isDemo?: boolean;
  declaredCategory?: string;
}

export interface ProcessedItem {
  title: string;
  quick_summary: string;
  summary: string;
  deep_summary: string;
  simple_explanation: string;
  what_happened: string;
  background: string;
  why_it_matters: string;
  india_angle: string;
  key_facts: string[];
  category: string;
  subcategory: string | null;
  keywords: string[];
  entities: string[];
  countries: string[];
  region: string;
  gs_paper: string | null;
  prelims_fact: string | null;
  upsc_angle: string | null;
  static_concepts: string[];
  exam_relevance: string | null;
  importance: number;
  priority: Priority;
  confidence: Article['confidence'];
  ai_processed: 0 | 1;
}

const LLM_SYSTEM = `You are the editorial engine of MERIDIAN BRIEF, an institutional geopolitics, public-policy, and competitive-exam intelligence service (UPSC, APPSC, SSC, Banking).
Return STRICT JSON with keys: quick_summary (max 30 words), summary (2-3 crisp sentences), deep_summary (4-6 sentences with policy context), simple_explanation (1-2 clear sentences for beginners), why_it_matters (1-2 specific sentences), india_angle (India-specific significance, 1-2 sentences; if none, say "No direct India policy angle."), key_facts (array of 2-4 concrete bullet facts from the text).
Rules: Never fabricate facts, quotes, or numbers. Maintain strict neutrality — attribute statements clearly.`;

function buildContextNote(cat: string, concepts: string[], countries: string[], entities: string[]): string {
  const refs: string[] = [];
  if (concepts.length) refs.push(`Connects directly to ${concepts.slice(0, 2).join(' and ')}`);
  if (entities.length) refs.push(`Key institutional actors: ${entities.slice(0, 3).join(', ')}`);
  if (countries.length > 1) refs.push(`Cross-border actors involved: ${countries.slice(0, 3).join(', ')}`);
  if (refs.length) return `${refs.join('. ')}.`;

  const fallbackByCat: Record<string, string> = {
    economy: 'Relevant to India’s monetary policy, fiscal balance, and external-sector stability.',
    defence: 'Sits within India’s defence preparedness, indigenisation, and regional security posture.',
    world: 'Reflects shifting geopolitical alignments and strategic trade corridors.',
    ai: 'Part of global AI governance, semiconductor capacity, and sovereign compute competition.',
    science: 'Tracks sovereign space, frontier science, and translational research capability.',
    environment: 'Feeds into India’s climate commitments, ecological protection, and disaster resilience.',
    ap: 'Relevant to Andhra Pradesh infrastructure, state governance, and APPSC syllabus themes.',
    vizag: 'Tied to Visakhapatnam’s port, industrial corridor, transit, and civic development.',
    jobs: 'Official notification window — verify closing dates and eligibility directly on the commission portal.',
    upsc: 'Curated analytical explainer mapped to General Studies syllabus themes.',
  };
  return fallbackByCat[cat] ?? 'Tracked for institutional policy, governance, and current-affairs significance.';
}

function buildImpactNote(cat: string, concept: ReturnType<typeof matchConcepts>, countries: string[]): string {
  if (concept.upscAngle) return concept.upscAngle;
  if (concept.examRelevance) return concept.examRelevance;
  if (countries.includes('India') && cat === 'world') {
    return 'Shapes India’s diplomatic options, trade resilience, and strategic balancing.';
  }
  const map: Record<string, string> = {
    economy: 'Influences borrowing costs, price stability, and domestic investment sentiment.',
    defence: 'Strengthens deterrence, border readiness, and indigenous defence capability.',
    world: 'Alters regional stability and supply-chain or diplomatic calculations.',
    ai: 'Impacts enterprise adoption, regulatory compliance, and technology competitiveness.',
    science: 'Advances research capability and strategic technological self-reliance.',
    environment: 'Affects ecological sustainability, agrarian planning, and disaster preparedness.',
    ap: 'Drives regional economic growth, welfare delivery, and state-level exam focus.',
    vizag: 'Directly affects local infrastructure, port logistics, and employment in North Coastal AP.',
    jobs: 'Time-sensitive recruitment timeline for civil and public-sector aspirants.',
  };
  return map[cat] ?? 'Relevant to ongoing public policy, governance, and analytical current affairs.';
}

function buildIndiaAngle(cat: string, countries: string[], entities: string[]): string {
  if (cat === 'vizag' || cat === 'ap') {
    return 'Direct sub-national development in Andhra Pradesh; monitor state implementation and APPSC relevance.';
  }
  if (countries.includes('India') || entities.some((e) => ['RBI', 'SEBI', 'ISRO', 'DRDO', 'Supreme Court', 'Parliament', 'UPSC', 'APPSC'].includes(e))) {
    return 'India is directly involved; watch follow-on regulatory, ministerial, or institutional steps.';
  }
  if (cat === 'world') {
    return 'Assess secondary impact on Indian energy imports, diaspora, trade corridors, and diplomatic balancing.';
  }
  if (cat === 'ai') {
    return 'Relevant to IndiaAI Mission, semiconductor supply chains, and domestic digital regulation.';
  }
  return 'Tracked for domestic policy and macroeconomic spillover effects.';
}

export async function processItem(raw: RawItem): Promise<ProcessedItem> {
  const cleanTitle = cleanNewsText(raw.title.replace(/^sample briefing\s*[—-]\s*/i, ''));
  const cleanDesc = raw.description ? cleanNewsText(raw.description) : '';
  const textBlob = [cleanTitle, cleanDesc].filter(Boolean).join('. ');

  const concept = matchConcepts(textBlob);
  const countries = detectCountries(textBlob);
  const region = regionFor(textBlob, countries, raw.declaredCategory ?? '');
  const flags = developingFlags(textBlob);
  const entities = entitiesOf(textBlob);

  const category = routeCategory(
    textBlob,
    concept.keywords.includes('jobs-recruitment') ? 'jobs' : 'india',
    raw.declaredCategory
  );
  const isGovt =
    raw.sourceTier === 1 ||
    /\b(pib|press information bureau|ministry|rbi|supreme court|election commission|isro|drdo|gazette|nasa)\b/i.test(
      raw.sourceName
    );

  let quick = '';
  let summary = '';
  let deep = '';
  let simple = '';
  let why = '';
  let india = '';
  let keyFacts: string[] = [];
  let aiUsed: 0 | 1 = 0;

  if (aiEnabled()) {
    const reply = await chat({
      system: LLM_SYSTEM,
      user: `TITLE: ${cleanTitle}\nSOURCE: ${raw.sourceName}\nPUBLISHED: ${raw.publishedAt.toISOString()}\nTEXT: ${truncate(cleanDesc, 1500)}`,
      maxTokens: 700,
    });
    const json = parseJsonReply(reply);
    if (json && json.summary) {
      aiUsed = 1;
      quick = String(json.quick_summary ?? '').trim();
      summary = String(json.summary ?? '').trim();
      deep = String(json.deep_summary ?? '').trim();
      simple = String(json.simple_explanation ?? '').trim();
      why = String(json.why_it_matters ?? '').trim();
      india = String(json.india_angle ?? '').trim();
      keyFacts = Array.isArray(json.key_facts) ? (json.key_facts as string[]).map(String).slice(0, 4) : [];
    }
  }

  const contextNote = buildContextNote(category, concept.staticConcepts, countries, entities);

  if (!summary) {
    const sentences = cleanDesc ? sentenceSplit(cleanDesc) : [];
    const hasRichDesc = cleanDesc.length >= 60 && cleanDesc.toLowerCase() !== cleanTitle.toLowerCase();

    summary = hasRichDesc ? truncate(cleanDesc, 260) : cleanTitle;
    quick = quick || (sentences[0] ? truncate(sentences[0], 145) : truncate(cleanTitle, 145));
    deep = deep || (hasRichDesc ? `${truncate(cleanDesc, 420)} ${contextNote}` : `${cleanTitle}. ${contextNote}`);
    simple = simple || (sentences[0] ? truncate(sentences[0], 160) : `${cleanTitle} — reported by ${raw.sourceName}.`);
    why = why || buildImpactNote(category, concept, countries);
    india = india || buildIndiaAngle(category, countries, entities);
    keyFacts = keyFacts.length ? keyFacts : extractFacts(cleanDesc || cleanTitle);
  }

  // Ensure what_happened provides distinct detail instead of mirroring summary identically
  const whatHappened =
    cleanDesc.length > summary.length + 20
      ? truncate(cleanDesc, 520)
      : `${summary} Reported by ${raw.sourceName}${region ? ` (${region})` : ''}.`;

  const importance = scoreImportance({
    category,
    publishedAt: raw.publishedAt,
    sourceTier: raw.sourceTier,
    examRelevant: Boolean(concept.gsPaper) || concept.prelims,
    breadth: countries.length + Math.min(3, concept.staticConcepts.length),
    isGovtOrOfficial: isGovt,
  });

  return {
    title: cleanTitle,
    quick_summary: quick,
    summary,
    deep_summary: deep,
    simple_explanation: simple,
    what_happened: whatHappened,
    background: contextNote,
    why_it_matters: why,
    india_angle: india,
    key_facts: keyFacts.slice(0, 4),
    category,
    subcategory: concept.staticConcepts[0] ?? null,
    keywords: [...new Set([...concept.keywords, ...textKeywords(textBlob)])].slice(0, 10),
    entities,
    countries,
    region,
    gs_paper: concept.gsPaper,
    prelims_fact: concept.prelims ? prelimsFactFor(textBlob) : null,
    upsc_angle: concept.upscAngle,
    static_concepts: concept.staticConcepts,
    exam_relevance: concept.examRelevance,
    importance,
    priority: priorityFor(importance),
    confidence: confidenceFor({
      sourceTier: raw.sourceTier,
      sourceCount: 1,
      developingKeywords: flags.developing,
      conflictKeywords: flags.conflict,
    }),
    ai_processed: aiUsed,
  };
}

function entitiesOf(text: string): string[] {
  const ents: string[] = [];
  const patterns: [RegExp, string][] = [
    [/\bRBI\b|\bReserve Bank of India\b/, 'RBI'],
    [/\bSEBI\b/, 'SEBI'],
    [/\bISRO\b/, 'ISRO'],
    [/\bNASA\b/, 'NASA'],
    [/\bDRDO\b/, 'DRDO'],
    [/\bSupreme Court\b/, 'Supreme Court'],
    [/\bElection Commission\b/, 'ECI'],
    [/\bParliament\b/, 'Parliament'],
    [/\bNITI Aayog\b/, 'NITI Aayog'],
    [/\bIMF\b/, 'IMF'],
    [/\bWorld Bank\b/, 'World Bank'],
    [/\bNATO\b/, 'NATO'],
    [/\bUnited Nations\b|\bUN\b/, 'UN'],
    [/\bUPSC\b/, 'UPSC'],
    [/\bAPPSC\b/, 'APPSC'],
    [/\bGVMC\b/, 'GVMC'],
  ];
  for (const [re, name] of patterns) if (re.test(text)) ents.push(name);
  return [...new Set(ents)].slice(0, 6);
}

function textKeywords(text: string): string[] {
  const words = text.toLowerCase().match(/[a-z][a-z-]{3,}/g) ?? [];
  const stop = new Set(['this', 'that', 'with', 'from', 'have', 'will', 'been', 'said', 'more', 'after', 'over', 'about', 'what', 'when']);
  const freq = new Map<string, number>();
  for (const w of words) if (!stop.has(w)) freq.set(w, (freq.get(w) ?? 0) + 1);
  return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([w]) => w);
}

function extractFacts(text: string): string[] {
  const facts: string[] = [];
  const percent = text.match(/[^.!?]*\b\d+(\.\d+)?\s*(%|per cent|percent|basis points|bps)[^.!?]*[.!?]?/gi);
  if (percent) facts.push(...percent.slice(0, 2).map((s) => truncate(s.trim(), 140)));
  const money = text.match(/[^.!?]*\b(₹|rs\.?|usd\s*\$?\s*\d|\$\s?\d|\bbillion|\bcrore|\blakh)[^.!?]*[.!?]?/gi);
  if (money) facts.push(...money.slice(0, 2).map((s) => truncate(s.trim(), 140)));
  if (!facts.length) {
    const first = text.split(/(?<=[.!?])\s/).find((s) => s.length > 35);
    if (first) facts.push(truncate(first.trim(), 140));
  }
  return [...new Set(facts)].slice(0, 3);
}
