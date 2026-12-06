/**
 * Curated static-concept engine — MERIDIAN BRIEF's syllabus intelligence layer.
 * Maps live news to static UPSC/APPSC syllabus concepts, GS papers, and prelims facts.
 */

export interface ConceptMatch {
  gsPaper: string | null;
  prelims: boolean;
  staticConcepts: string[];
  keywords: string[];
  examRelevance: string | null;
  upscAngle: string | null;
}

interface Rule {
  id: string;
  match: RegExp;
  gsPaper: string | null;
  prelims: boolean;
  concepts: string[];
  relevance: string;
  angle?: string;
  prelimsFact?: string;
}

const RULES: Rule[] = [
  {
    id: 'rbi-monetary',
    match: /\b(rbi|reserve bank|repo rate|monetary policy|policy rate|inflation|cpi|wpi|mpc|basis points|central bank)\b/i,
    gsPaper: 'GS-III',
    prelims: true,
    concepts: ['Monetary Policy Committee', 'Repo Rate & Liquidity', 'CPI vs WPI inflation', 'Inflation targeting (4% ±2%)'],
    relevance: 'UPSC GS-III (Economy) — monetary policy and inflation management.',
    angle: 'Link the policy decision to the growth–inflation trade-off and liquidity transmission.',
    prelimsFact: 'The Monetary Policy Committee (MPC) has 6 members — 3 from RBI and 3 appointed by the Union Government.',
  },
  {
    id: 'india-china',
    match: /\b(india[- ]china|lac|line of actual control|mcmahon|galwan|doklam|arunachal)\b/i,
    gsPaper: 'GS-II',
    prelims: true,
    concepts: ['Line of Actual Control (LAC)', 'McMahon Line', 'India–China relations', 'Border infrastructure'],
    relevance: 'UPSC GS-II (International Relations) + Prelims (border geography).',
    angle: 'Connect border diplomacy to bilateral trade dependency and Indo-Pacific balance.',
    prelimsFact: 'The McMahon Line dates to the 1914 Simla Convention.',
  },
  {
    id: 'india-pakistan',
    match: /\b(india[- ]pakistan|\bLoC\b|pakistan[- ]occupied|cross[- ]border|indus waters)\b/i,
    gsPaper: 'GS-II',
    prelims: true,
    concepts: ['India–Pakistan relations', 'Line of Control (LoC)', 'Simla Agreement (1972)', 'Indus Waters Treaty'],
    relevance: 'UPSC GS-II (IR) — neighbourhood security and transboundary rivers.',
  },
  {
    id: 'geopolitics-general',
    match: /\b(nato|ukraine|russia|middle east|gaza|israel|iran|taiwan|indo[- ]pacific|quad|brics|sco|g20|un security council|trump|tariff|sanctions|foreign minister|bilateral|summit|treaty)\b/i,
    gsPaper: 'GS-II',
    prelims: true,
    concepts: ['Strategic autonomy & multi-alignment', 'Multilateral institutions', 'Energy & supply-chain security', 'Global trade rules'],
    relevance: 'UPSC GS-II (International Relations) — shifting global order and India’s strategic posture.',
  },
  {
    id: 'parliament',
    match: /\b(parliament|lok sabha|rajya sabha|bill passed|ordinance|cabinet approved|union cabinet|delimitation)\b/i,
    gsPaper: 'GS-II',
    prelims: true,
    concepts: ['Legislative procedure', 'Money Bill vs Financial Bill', 'Ordinance power (Art. 123)', 'Delimitation & Representation'],
    relevance: 'UPSC GS-II (Polity) — parliamentary functioning and representation.',
    prelimsFact: 'Ordinances promulgated under Article 123 lapse six weeks after Parliament reassembles.',
  },
  {
    id: 'supreme-court',
    match: /\b(supreme court|constitution bench|high court|judgment|verdict|petition|cji|tribunal|judicial)\b/i,
    gsPaper: 'GS-II',
    prelims: true,
    concepts: ['Judicial review', 'Basic Structure doctrine', 'Article 32 / 226 writs', 'Separation of powers'],
    relevance: 'UPSC GS-II (Polity) — judiciary and constitutional interpretation.',
    angle: 'Examine whether the ruling expands fundamental rights or clarifies Centre–State limits.',
  },
  {
    id: 'constitutional',
    match: /\b(articl(e|es)?\s+\d+|constitutional amendment|constitution|governor|federalism|panchayats?|ambedkar|quota|reservation)\b/i,
    gsPaper: 'GS-II',
    prelims: true,
    concepts: ['Constitutional amendment (Art. 368)', 'Fundamental Rights vs DPSP', 'Cooperative federalism'],
    relevance: 'UPSC GS-II (Polity) — constitutional framework and institutions.',
  },
  {
    id: 'schemes',
    match: /\b(scheme|yojana|mission|abhiyan|beneficiar(y|ies)|welfare|digital public|upi|aadhaar|pib)\b/i,
    gsPaper: 'GS-II',
    prelims: true,
    concepts: ['Welfare delivery & DBT', 'Digital Public Infrastructure (DPI)', 'Cooperative federalism'],
    relevance: 'UPSC GS-II (Governance) — public delivery, inclusion and accountability.',
  },
  {
    id: 'economy-macro',
    match: /\b(gdp|fiscal deficit|budget|taxation|gst|direct tax|indirect tax|exports?|imports?|trade deficit|rupee|forex|fpo|msp|agriculture)\b/i,
    gsPaper: 'GS-III',
    prelims: true,
    concepts: ['Fiscal policy & FRBM', 'GST Council & structure', 'Balance of payments', 'Agricultural market linkages'],
    relevance: 'UPSC GS-III (Economy) — macro growth, fiscal health and external trade.',
  },
  {
    id: 'banking',
    match: /\b(bank|npa|banking|insolvency|ibc|sebi|bond|debt market|fintech|credit)\b/i,
    gsPaper: 'GS-III',
    prelims: true,
    concepts: ['Banking sector & Basel norms', 'IBC 2016 resolution', 'Capital & corporate bond markets'],
    relevance: 'UPSC GS-III (Economy) — financial intermediation and regulation.',
  },
  {
    id: 'defence',
    match: /\b(defence|defense|army|navy|air force|missile|drdo|hal|exercise|brahmos|agni|submarine|maritime|border|starlink)\b/i,
    gsPaper: 'GS-III',
    prelims: true,
    concepts: ['Defence indigenisation (iDEX / Make in India)', 'DRDO strategic programmes', 'Maritime security & Indo-Pacific'],
    relevance: 'UPSC GS-III (Internal & External Security) — deterrence and indigenisation.',
    prelimsFact: 'DRDO operates under the Ministry of Defence and was established in 1958.',
  },
  {
    id: 'space',
    match: /\b(isro|nasa|esa|space|satellite|launch vehicle|chandrayaan|gaganyaan|lunar|mars|artemis|orbit)\b/i,
    gsPaper: 'GS-III',
    prelims: true,
    concepts: ['Indian space programme (PSLV/GSLV/LVM3)', 'Space sector liberalisation (IN-SPACe)', 'Deep-space exploration'],
    relevance: 'UPSC GS-III (Science & Tech) — space capability and commercial spin-offs.',
    angle: 'Connect launch capability to earth observation, navigation (NavIC), and strategic resilience.',
    prelimsFact: 'IN-SPACe acts as the single-window autonomous nodal agency for private space activity in India.',
  },
  {
    id: 'climate',
    match: /\b(climate|cop\d*|emissions|renewable|solar|carbon|net zero|global warming|biodiversity|pollution|heatwave|monsoon|el ni[nñ]o|earthquake|disaster)\b/i,
    gsPaper: 'GS-III',
    prelims: true,
    concepts: ['India’s Panchamrit & NDCs', 'International Solar Alliance', 'ENSO / Monsoon dynamics', 'NDMA disaster cycle'],
    relevance: 'UPSC GS-III (Environment & Disaster Management) + GS-I (Geography).',
    angle: 'Link climate shocks directly to food inflation, agrarian distress, and urban resilience.',
  },
  {
    id: 'environment-nature',
    match: /\b(wildlife|tiger|elephant|forest|national park|sanctuary|wetland|ramsar|species|crop variet|barc)\b/i,
    gsPaper: 'GS-III',
    prelims: true,
    concepts: ['Wildlife Protection Act 1972', 'Protected area network', 'Ramsar wetlands & biodiversity'],
    relevance: 'UPSC Prelims — species, sanctuaries, climate-resilient crops and conventions.',
  },
  {
    id: 'science-tech',
    match: /\b(quantum|semiconductor|chip|ai\b|artificial intelligence|genome|biotech|vaccine|clinical trial|robot|agentic|compute|gpu)\b/i,
    gsPaper: 'GS-III',
    prelims: true,
    concepts: ['IndiaAI Mission & governance', 'India Semiconductor Mission', 'National Quantum Mission', 'Frontier biotech'],
    relevance: 'UPSC GS-III (Science & Tech) — sovereign compute, chips and AI governance.',
  },
  {
    id: 'ap-state',
    match: /\b(andhra pradesh|amaravati|visakhapatnam|vizag|polavaram|appsc|vijayawada|tirupati|godavari|krishna|gvmc|bhogapuram)\b/i,
    gsPaper: 'APPSC',
    prelims: true,
    concepts: ['AP Reorganisation Act 2014', 'Polavaram national irrigation project', 'Visakhapatnam port-industrial corridor', 'State governance'],
    relevance: 'APPSC Group-I & II — state infrastructure, urban bodies and regional economy.',
    angle: 'Connect North Coastal AP projects to port-led industrialisation and maritime logistics.',
    prelimsFact: 'Andhra Pradesh became the first linguistic state in India on 1 October 1953 (reorganised 1 Nov 1956).',
  },
  {
    id: 'elections',
    match: /\b(election commission|elections|poll|assembly election|lok sabha election|ladakh|hill council)\b/i,
    gsPaper: 'GS-II',
    prelims: true,
    concepts: ['Election Commission of India (Art. 324)', 'Model Code of Conduct', 'Representation of the People Act 1950/51'],
    relevance: 'UPSC GS-II (Polity) — electoral reforms and autonomous councils.',
  },
  {
    id: 'health',
    match: /\b(health|disease|vaccination|who|outbreak|hospital|ayushman)\b/i,
    gsPaper: 'GS-II',
    prelims: true,
    concepts: ['Public health systems', 'Ayushman Bharat (PM-JAY)', 'Global health governance'],
    relevance: 'UPSC GS-II (Social Justice & Governance) — health infrastructure.',
  },
  {
    id: 'education',
    match: /\b(education|university|neet|jee|ugc|school|literacy|nep\b)\b/i,
    gsPaper: 'GS-II',
    prelims: true,
    concepts: ['National Education Policy 2020', 'Skill & higher-education reform'],
    relevance: 'UPSC GS-II (Governance) — human capital and education.',
  },
  {
    id: 'jobs-recruitment',
    match: /\b(recruitment|notification|vacanc(y|ies)|upsc cse|upsc nda|appsc group|ssc cgl|ibps|rrb)\b/i,
    gsPaper: 'GS-II',
    prelims: false,
    concepts: ['Public Service Commissions (Art. 315–323)', 'Civil services recruitment'],
    relevance: 'Exam Notification — track eligibility, deadlines and constitutional mandate of PSCs.',
    prelimsFact: 'UPSC and State PSCs are constitutional bodies established under Articles 315–323.',
  },
  {
    id: 'energy',
    match: /\b(energy|power grid|coal|nuclear|hydro|thermal|electricity|discom|lithium)\b/i,
    gsPaper: 'GS-III',
    prelims: true,
    concepts: ['Energy security & critical minerals', 'Power distribution reforms', 'Nuclear & clean energy mix'],
    relevance: 'UPSC GS-III (Economy & Infrastructure) — energy transition.',
  },
];

const STATE_TAGS = [
  { state: 'Andhra Pradesh', re: /\b(andhra pradesh|ap assembly|amaravati|visakhapatnam|vizag|polavaram|appsc)\b/i },
];

export function matchConcepts(text: string): ConceptMatch {
  const concepts = new Set<string>();
  const keywords = new Set<string>();
  let gsPaper: string | null = null;
  let prelims = false;
  const relevance: string[] = [];
  const angles: string[] = [];

  for (const rule of RULES) {
    if (rule.match.test(text)) {
      rule.concepts.forEach((c) => concepts.add(c));
      keywords.add(rule.id);
      if (!gsPaper && rule.gsPaper) gsPaper = rule.gsPaper;
      if (rule.prelims) prelims = true;
      relevance.push(rule.relevance);
      if (rule.angle) angles.push(rule.angle);
    }
  }

  if (STATE_TAGS.some((s) => s.re.test(text))) {
    keywords.add('andhra-pradesh');
  }

  return {
    gsPaper,
    prelims,
    staticConcepts: [...concepts].slice(0, 6),
    keywords: [...keywords],
    examRelevance: relevance.length ? [...new Set(relevance)].slice(0, 2).join(' ') : null,
    upscAngle: angles.length ? angles[0] : null,
  };
}

export function prelimsFactFor(text: string): string | null {
  for (const rule of RULES) {
    if (rule.prelimsFact && rule.match.test(text)) return rule.prelimsFact;
  }
  return null;
}
