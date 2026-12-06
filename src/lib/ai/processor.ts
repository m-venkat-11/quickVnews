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

const LLM_SYSTEM = `You are the editorial engine of MERIDIAN BRIEF, an Inshorts-crisp geopolitics, public-policy, and exam intelligence desk.
Return STRICT JSON with keys:
- quick_summary: 45-60 word crystal-clear plain-English summary (like Inshorts).
- summary: 2-3 clean sentences adding essential context.
- deep_summary: 4-5 concise sentences with policy context.
- simple_explanation: 1 plain sentence for a complete beginner.
- why_it_matters: 1 concrete sentence on practical or exam significance.
- india_angle: 1 sentence on India relevance, or "" if none.
- key_facts: array of 2-3 crisp bullet facts (numbers, actors, decisions) that do NOT repeat quick_summary.
Rules: Never fabricate facts or numbers. Zero filler phrases.`;

function buildShortBrief(cleanDesc: string, cleanTitle: string, sourceName: string, region: string): string {
  if (!cleanDesc || cleanDesc.toLowerCase() === cleanTitle.toLowerCase()) {
    const cleanSrc = sourceName.replace(/\s*\([^)]*\)$/, '');
    return `${cleanTitle}. Reported via ${cleanSrc}${region && region !== 'India' ? ` (${region})` : ''}.`;
  }
  const sentences = sentenceSplit(cleanDesc);
  if (sentences.length >= 2) {
    const combined = `${sentences[0]} ${sentences[1]}`;
    if (combined.length <= 360) return combined;
  }
  return truncate(cleanDesc, 320);
}

function buildStructuredFacts(
  cleanDesc: string,
  cleanTitle: string,
  entities: string[],
  countries: string[],
  concept: ReturnType<typeof matchConcepts>
): string[] {
  const facts: string[] = [];
  const sentences = cleanDesc ? sentenceSplit(cleanDesc) : [];

  // Pull sentences containing concrete metrics (percentages, currency, numbers)
  const metricMatch = cleanDesc.match(/[^.!?]*\b\d+(\.\d+)?\s*(%|per cent|percent|crore|lakh|billion|million|bps|basis points|gw|mw|km)\b[^.!?]*[.!?]?/gi);
  if (metricMatch) {
    for (const m of metricMatch.slice(0, 2)) {
      const cleaned = truncate(m.trim(), 140);
      if (cleaned && cleaned.toLowerCase() !== cleanTitle.toLowerCase()) facts.push(cleaned);
    }
  }

  // Add second/third distinct sentence if not already covered
  if (sentences.length >= 2 && facts.length < 2) {
    const extra = truncate(sentences[sentences.length > 2 ? 2 : 1], 145);
    if (!facts.some((f) => f.includes(extra.slice(0, 25)))) facts.push(extra);
  }

  if (entities.length > 0 && facts.length < 3) {
    facts.push(`Key institutions: ${entities.slice(0, 3).join(', ')}`);
  } else if (countries.length > 1 && facts.length < 3) {
    facts.push(`Theatres involved: ${countries.slice(0, 3).join(', ')}`);
  }

  if (concept.staticConcepts.length > 0 && facts.length < 3) {
    facts.push(`Syllabus link: ${concept.staticConcepts.slice(0, 2).join(' · ')}`);
  }

  return [...new Set(facts)].slice(0, 3);
}

function buildContextNote(concepts: string[], entities: string[], countries: string[]): string {
  const parts: string[] = [];
  if (concepts.length) parts.push(`Syllabus themes: ${concepts.slice(0, 3).join(', ')}`);
  if (entities.length) parts.push(`Actors: ${entities.slice(0, 3).join(', ')}`);
  if (countries.length > 1) parts.push(`Regions: ${countries.slice(0, 3).join(', ')}`);
  return parts.join(' · ');
}

function buildImpactNote(cat: string, concept: ReturnType<typeof matchConcepts>, countries: string[]): string {
  if (concept.upscAngle) return concept.upscAngle;
  if (concept.examRelevance) return concept.examRelevance;
  if (countries.includes('India') && cat === 'world') {
    return 'Directly affects India’s diplomatic balancing, trade, or security posture.';
  }
  const crispMap: Record<string, string> = {
    economy: 'Signals domestic monetary, fiscal, or market trajectory.',
    defence: 'Impacts India’s defence readiness and indigenous capability.',
    ai: 'Shapes AI governance, compute access, and tech regulation.',
    science: 'Advances strategic space or frontier research capability.',
    environment: 'Relevant to climate resilience, ecology, and disaster risk.',
    ap: 'Key state policy or infrastructure shift in Andhra Pradesh.',
    vizag: 'Directly affects Visakhapatnam port, transit, and civic development.',
    jobs: 'Check official portal for deadlines and eligibility.',
  };
  return crispMap[cat] ?? '';
}

function buildIndiaAngle(cat: string, countries: string[], entities: string[]): string {
  if (cat === 'vizag' || cat === 'ap') {
    return 'Regional development in Andhra Pradesh (APPSC relevant).';
  }
  if (
    countries.includes('India') ||
    entities.some((e) => ['RBI', 'SEBI', 'ISRO', 'DRDO', 'Supreme Court', 'Parliament', 'UPSC', 'APPSC', 'GVMC'].includes(e))
  ) {
    return 'India is directly involved in this development.';
  }
  if (cat === 'economy' || cat === 'ai' || cat === 'defence') {
    return 'Relevant to India’s macro, security, or digital-policy ecosystem.';
  }
  return '';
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
      keyFacts = Array.isArray(json.key_facts) ? (json.key_facts as string[]).map(String).slice(0, 3) : [];
    }
  }

  const contextNote = buildContextNote(concept.staticConcepts, entities, countries);

  if (!summary) {
    const shortBrief = buildShortBrief(cleanDesc, cleanTitle, raw.sourceName, region);
    quick = quick || shortBrief;
    summary = shortBrief;
    deep = cleanDesc.length > shortBrief.length + 25 ? truncate(cleanDesc, 560) : shortBrief;
    simple = '';
    why = why || buildImpactNote(category, concept, countries);
    india = india || buildIndiaAngle(category, countries, entities);
    keyFacts = keyFacts.length
      ? keyFacts
      : buildStructuredFacts(cleanDesc, cleanTitle, entities, countries, concept);
  }

  const whatHappened = cleanDesc.length > 260 ? cleanDesc : '';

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
    key_facts: keyFacts.slice(0, 3),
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
