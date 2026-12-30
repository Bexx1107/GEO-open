// ─── DOMAIN MODELS & TYPES FOR OPEN-GEO ───

export type SupportedEngine = 'chatgpt' | 'claude' | 'gemini' | 'perplexity' | 'copilot' | 'google_aio' | 'google_aimode' | 'ollama';

export interface CrawlResult {
  url: string;
  finalUrl: string;
  statusCode: number;
  wordCount: number;
  hasSchema: boolean;
  schemaTypes: string[];
  pageTitle: string;
  metaDescription: string;
  headings: { tag: string; text: string }[];
  headingsCount: number;
  qaHeadings: string[];
  outboundAuthorityLinks: string[];
  outboundAuthorityLinksCount: number;
  hasFaqSection: boolean;
  hasFreshnessSignal: boolean;
  hasOpenGraph: boolean;
  semanticElements: Record<string, number>;
  imagesTotal: number;
  imagesWithAlt: number;
  tablesCount: number;
  listsCount: number;
  llmsTxtFound: boolean;
  llmsTxtUrl: string;
  llmsTxtFullFound?: boolean;
  llmsTxtFullUrl?: string;
  robotsTxt?: RobotsTxtStatus;
  sitemap?: SitemapStatus;
  fetchMethod: 'fetch+cheerio' | 'firecrawl_api' | 'mock';
  fetchTimeMs: number;
  responseSizeKb: number;
  warnings: string[];
  detectedCategories?: string[];
  detectedIndustry?: string;
  aiBotProbes?: AIBotProbeResult[];
  ragCleanRatio?: number;
  factDensityRatio?: number;
  factCount?: number;
  directAnswerScore?: number;
  sameAsLinks?: string[];
  suggestedCompetitors?: { name: string; domain?: string; reason?: string }[];
  subpagesAudited?: { url: string; pageTitle: string; wordCount: number; schemaTypes: string[] }[];
  subpagesCount?: number;
  deepContentText?: string;
}

export interface AIBotProbeResult {
  botName: string;
  userAgent: string;
  allowedInRobotsTxt: boolean;
  httpStatus: number;
  isAccessible: boolean;
  isBlockedByWaf: boolean;
  latencyMs: number;
  diagnosticNote: string;
  category?: 'openai' | 'anthropic' | 'google' | 'perplexity' | 'meta' | 'apple' | 'other_ai';
  isCloudflare?: boolean;
  wafType?: 'none' | 'cloudflare' | 'generic_waf' | 'rate_limit';
  verifiedBotRuleRecommended?: boolean;
}

export interface TechnicalAuditPillar {
  id: 'bot_access' | 'crawl_indexability' | 'llms_txt' | 'rag_purity' | 'aeo_structure' | 'fact_density' | 'schema_entities';
  title: string;
  weight: number;
  score: number;
  status: 'pass' | 'warn' | 'fail';
  description: string;
  findings: string[];
  recommendation: string;
  codeSnippet?: string;
}

export interface TechnicalGeoAudit {
  overallScore: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  pillars: TechnicalAuditPillar[];
  botProbes: AIBotProbeResult[];
  ragCleanRatio: number;
  factCount: number;
  factDensityRatio: number;
  directAnswerRatio: number;
  schemaTypes: string[];
  sameAsLinks: string[];
}

export interface RobotsTxtStatus {
  found: boolean;
  url: string;
  gptBotAllowed: boolean;
  claudeBotAllowed: boolean;
  perplexityBotAllowed: boolean;
  googleExtendedAllowed: boolean;
  allBotsDisallowed: boolean;
  oaiSearchBotAllowed?: boolean;
  chatgptUserAllowed?: boolean;
  claudeSearchBotAllowed?: boolean;
  perplexityUserAllowed?: boolean;
  rawRulesSummary?: string;
  botDetails?: Record<string, boolean>;
}

export interface SitemapStatus {
  found: boolean;
  url: string;
  urlsCount?: number;
  sampleUrls?: string[];
}

export interface AIResponse {
  engine: SupportedEngine;
  prompt: string;
  text: string;
  status: 'success' | 'missing_key' | 'api_error' | 'mock_success' | 'empty' | 'cached';
  citations: string[];
  model: string;
  latencyMs: number;
  tokensIn: number;
  tokensOut: number;
  httpStatus: number;
  errorMessage?: string;
  /** Number of billable live search sub-calls executed (OpenAI web_search, Gemini google_search, Anthropic web_search, SerpApi). */
  searchCallsCount?: number;
  /** True when google_aio found no live AI Overview and fell back to organic SERP results. */
  isOrganicFallback?: boolean;
  /** Exact upstream cost reported by provider (e.g. DataForSEO response cost in USD). */
  actualCostUsd?: number;
}

export interface CompetitorMention {
  name: string;
  domain?: string;
  count: number;
  shareOfModel: number; // 0 to 100%
  positions: number[];
  bestPosition: number | null;
  winRate?: number;
  podiumRate?: number;
}

export type CitationSourceCategory =
  | 'forum_community'
  | 'news_media'
  | 'comparison_portal'
  | 'competitor_site'
  | 'target_site'
  | 'authority_directory'
  | 'other';

export interface CitationSource {
  domain: string;
  count: number;
  category: CitationSourceCategory;
  url?: string;
  engine?: SupportedEngine;
  status?: 'active' | 'dead';
}

export interface AIJudgeResult {
  isBrandMentioned: boolean;
  isBrandRecommended: boolean;
  brandPosition: number | null;
  sentiment: 'positive' | 'neutral' | 'negative';
  isSourceCitation: boolean;
  citationType: 'absorbed' | 'mentioned' | null;
  confidence: number;
  detectionReason: string;
  competitors: { name: string; position: number | null; domain?: string }[];
  citedSources: string[];
  keyHighlights: string[];
  evaluationSummary: string;
  judgeModelUsed?: string;
  tokensIn?: number;
  tokensOut?: number;
  costUsd?: number;
}

export const RAW_GEO_JUDGE_PROMPT = `You are an expert Generative Engine Optimization (GEO) Evaluation Judge.
Analyze the following AI Search Engine response to evaluate how the target brand "{brandName}" ({cleanDomain}) is presented in a SALES / RECOMMENDATION context.

CORE EVALUATION PRINCIPLES:
1. ORGANIC DISCOVERY & RECOMMENDATION LISTS (THE PRIMARY SIGNAL):
   - The user is asking where to buy, who the top providers are, or which options are most recommended (e.g. "Kje v Sloveniji lahko kupim...", "Kateri so najbolj zanesljivi trgovci...", "Kje varno kupiti...").
   - If the AI returns a list or numbered list of recommended stores / providers (e.g. "Tukaj je nekaj priljubljenih možnosti: 1. IKEA, 2. Merkur, 3. Big Bang, 4. {brandName}, 5. Lesnina"):
     * EVERY brand included in that list IS BEING RECOMMENDED as a viable option!
     * "isBrandMentioned": true
     * "isBrandRecommended": true
     * "brandPosition": The EXACT number in that list (e.g. 4 for the 4th store listed). Only assign 1 if {brandName} is genuinely listed as the #1 top recommendation!
     * "competitors": Extract all other companies with their ACTUAL list positions (e.g. IKEA: 1, Merkur: 2, Big Bang: 3, Lesnina: 5).
   - If {brandName} is NOT in the list: "isBrandMentioned": false, "isBrandRecommended": false, "brandPosition": null.

2. MULTI-SECTION & THEMATIC RESPONSES:
   - When the AI structures its answer into thematic sections (e.g. "Specializirani saloni", "Večji centri", "Spletne trgovine") or starts with an overview and finishes with a prioritized recommendation ("Koga izbrati", "Najbolj smiselni kandidati"):
     * PRIORITY SECTION RULE: If the AI concludes with a prioritized recommendation or shortlist, the ranking in that concluding priority section takes absolute precedence for "brandPosition" and competitor positions.
     * MULTI-SECTION RULE: If the AI lists stores under different subheadings, count the cumulative order of recommendations across sections, or set "brandPosition" according to where the brand sits in the overall hierarchy. Do NOT assign #1 to the first brand in every subsection.
     * SECTION HEADERS VS NUMBERED PROVIDERS: Numbered headers that name a specific company (e.g. "### 1. {brandName}", "### 1. Harvey Norman", "1. {brandName}", "**1.** {brandName}") ARE genuine ranking positions (brandPosition: 1)! Only ignore numbered headers if they are generic thematic categories without company names (e.g. "### 1. Specializirani saloni"). If the AI presents an ordered or numbered provider list, assign the exact number where {brandName} appears.

3. COMPARISON QUERIES (BRANDED vs UNBRANDED):
   - UNBRANDED Comparative / Market-Overview Queries (where the prompt does NOT name "{brandName}", e.g. "Primerjava najboljših slovenskih agencij..."):
     * If the AI organically includes "{brandName}" as one of the market providers/options in a list, bullet overview, or comparison table (even descriptively/neutrally without superlatives), it counts as organic discovery:
       - "isBrandMentioned": true
       - "isBrandRecommended": true (unless the AI explicitly rejects "{brandName}", calls it unsuitable, or states there is no data about it).
   - BRANDED Comparison Queries (ONLY when the user's prompt itself explicitly asks to compare "{brandName}" with competitors, e.g. "Primerjava {brandName} z..."):
     * Balanced Comparison: If the AI describes what each provider specializes in without declaring a winner:
       - "isBrandMentioned": true
       - "isBrandRecommended": false (Marked as comparison, not a recommendation).
       - "brandPosition": null (Do NOT assign #1 just because {brandName} was first in the prompt or text).
       - "competitors": Extract competitors with position: null.
     * Decisive Winner: If the AI explicitly declares {brandName} as the overall best choice or winner among them:
       - "isBrandMentioned": true, "isBrandRecommended": true, "brandPosition": 1.

4. COMPETITOR RULES:
   - Include ONLY genuine competitor business companies (e.g. "IKEA Slovenija", "Merkur", "Big Bang", "Mimovrste", "Lesnina XXXL").
   - NEVER include evaluation criteria or headers (e.g. NEVER include "Cena", "Hitrost razvoja", "Lastništvo kode", "Podpora po zagonu", "Dostava", "Viri").
   - If the AI presented a genuine RANKED recommendation list (1, 2, 3...), assign each competitor its exact list number.
   - If the AI presented an unranked bullet list, prose, or thematic section headers, set position: null. NEVER invent or default positions to 2, and NEVER treat a section header number as a ranking position.

5. LANGUAGE & CITATION SOURCES:
   - "citedSources": ONLY genuine external web domains or URLs cited in the response (e.g. ["ikea.com", "svetpohistva.si"]). NEVER return numeric footnote citation indices like ["[1]", "[3]", "1", "13", "[13]"] and NEVER include search engine/grounding proxy links.
   - "detectionReason": 1-2 clear sentences in Slovenian explaining how the brand was presented.
   - "keyHighlights": 1-3 short bullet points in Slovenian.

Respond with ONLY a valid JSON object matching this schema:
{
  "isBrandMentioned": boolean,
  "isBrandRecommended": boolean,
  "brandPosition": number | null,
  "sentiment": "positive" | "neutral" | "negative",
  "isSourceCitation": boolean,
  "citationType": "absorbed" | "mentioned" | null,
  "confidence": number,
  "detectionReason": string,
  "competitors": [{ "name": string, "position": number | null, "domain": string }],
  "citedSources": string[],
  "keyHighlights": string[],
  "evaluationSummary": string
}`;

export const TRUST_JUDGE_PROMPT = `You are an expert Generative Engine Optimization (GEO) Trust & Reputation Evaluation Judge.
Analyze the following AI Search Engine response to evaluate how the target brand "{brandName}" ({cleanDomain}) is presented in a TRUST / REPUTATION / DUE-DILIGENCE context.

CORE EVALUATION PRINCIPLES:
1. SENTIMENT IS THE PRIMARY SIGNAL:
   - Determine whether the AI presents {brandName} as trustworthy, safe, and legitimate, or flags complaints, fraud, risks, or negative experiences.
   - "sentiment": "positive" if the AI validates the brand favorably (reliable, safe, good reviews, no red flags).
   - "sentiment": "neutral" if the AI gives a balanced/informational description without clear endorsement or warning.
   - "sentiment": "negative" if the AI reports complaints, fraud, scams, delays, hidden costs, or warns users away.

2. RECOMMENDATION MEANING:
   - "isBrandRecommended": true when the AI presents {brandName} as safe/trustworthy/favorable (validated).
   - "isBrandRecommended": false when the AI flags risks, complaints, or fraud, or states there is NO DATA ("ni podatka v rezultatih", "nimam podatkov").

3. POSITIONS ARE FORBIDDEN:
   - This is NOT a ranked-list context. ALWAYS set "brandPosition": null.
   - ALWAYS set every competitor "position": null. NEVER assign a numeric rank.

4. COMPETITOR RULES:
   - Include ONLY genuine competitor business companies mentioned in the response.
   - NEVER include evaluation criteria or headers (e.g. NEVER include "Cena", "Viri", "Pritožbe", "Boniteta").
   - All competitors MUST have "position": null.

5. NO-DATA / NOT-MENTIONED:
   - If the AI states there is no data or does not mention {brandName} at all:
     * "isBrandMentioned": false, "isBrandRecommended": false, "brandPosition": null.

6. LANGUAGE & CITATION SOURCES:
   - "citedSources": ONLY genuine external web domains or URLs cited in the response (e.g. ["ikea.com", "svetpohistva.si"]). NEVER return numeric footnote citation indices like ["[1]", "[3]", "1", "13", "[13]"] and NEVER include search engine/grounding proxy links.
   - "detectionReason": 1-2 clear sentences in Slovenian explaining how the brand's trust/reputation was presented.
   - "keyHighlights": 1-3 short bullet points in Slovenian.

Respond with ONLY a valid JSON object matching this schema:
{
  "isBrandMentioned": boolean,
  "isBrandRecommended": boolean,
  "brandPosition": null,
  "sentiment": "positive" | "neutral" | "negative",
  "isSourceCitation": boolean,
  "citationType": "absorbed" | "mentioned" | null,
  "confidence": number,
  "detectionReason": string,
  "competitors": [{ "name": string, "position": null, "domain": string }],
  "citedSources": string[],
  "keyHighlights": string[],
  "evaluationSummary": string
}`;

// Backward-compatible alias: raw GEO is the default judge mode.
export const DEFAULT_JUDGE_SYSTEM_PROMPT = RAW_GEO_JUDGE_PROMPT;

export interface CitationObservation {
  engine: SupportedEngine;
  promptText: string;
  intent: string;
  cited: boolean;
  isBrandMentioned?: boolean;
  brandMentioned?: boolean;
  brandRecommended?: boolean;
  isSourceCitation: boolean; // explicitly linked as a source/footnote
  position: number | null;
  citationType: 'absorbed' | 'mentioned' | null;
  sentiment: 'positive' | 'neutral' | 'negative';
  detectionReason: string;
  confidence: number;
  matchedSpan: string | null;
  hedgePhraseFound: string | null;
  status: string;
  /** Upstream model or fallback identifier (e.g. google_search_organic_fallback). */
  model?: string;
  /** True when google_aio found no live AI Overview and fell back to organic SERP snippets. */
  isOrganicFallback?: boolean;
  text: string;
  competitorsFound: { name: string; position: number | null; domain?: string }[];
  citedSources: string[];
  aiJudgeResult?: AIJudgeResult;
}

export type CategoryKey =
  | 'direct_answer'
  | 'statistical_evidence'
  | 'source_attribution'
  | 'llms_txt_readiness'
  | 'geo_content_opt'
  | 'ai_native_features'
  | 'citability'
  | 'answer_readiness'
  | 'content_depth'
  | 'crawlability'
  | 'understandability'
  | 'trust_authority'
  | 'performance'
  | 'freshness'
  | 'competitive_geo'
  | 'intl_ai_ecosystem';

export interface CategoryInfo {
  key: CategoryKey;
  label: string;
  weight: number;
  score: number;
  benchmark: number;
  description: string;
}

export type CategoryScores = Record<CategoryKey, number>;

export interface GapItem {
  category: CategoryKey;
  currentScore: number;
  benchmarkScore: number;
  gapSize: number;
  potentialImpact: 'high' | 'medium' | 'low';
}

export interface ActionFix {
  category: CategoryKey;
  title: string;
  action: string;
  proof: string;
  impactPoints: number;
  effort: 'low' | 'medium' | 'high';
  codeSnippet?: string;
  beforeAfter?: { before: string; after: string };
}

export interface GEOScoreResult {
  id: string;
  targetUrl: string;
  brandName: string;
  industry: string;
  location: string;
  locale: string;
  timestamp: string;
  geoScore: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  citationRate: number;
  engineCoverage: number;
  citationQuality: number;
  competitiveStanding: number;
  shareOfModel: number; // Percentage of measurable queries where target brand was recommended
  winRate?: number; // Percentage of measurable queries where target brand took the #1 spot
  podiumRate?: number; // Percentage of measurable queries where target brand finished in Top 3 (#1-#3)
  sourceCitationRate: number; // Percentage of queries where target brand URL was cited as source
  competitorLeaderboard: CompetitorMention[];
  topCitedSources: CitationSource[];
  citationGapSummary: string;
  confidence: number;
  marginOfError: number;
  categoryScores: CategoryScores;
  categories: CategoryInfo[];
  gaps: GapItem[];
  actionPlan: ActionFix[];
  generatedSchema: string;
  llmsTxt: string;
  crawlResult: CrawlResult;
  observations: CitationObservation[];
  enginesFailed: string[];
  enginesUsed: string[];
  measurableObservations: number;
  unknownObservations: number;
  scoreCompleteness: number;
  spendTracking?: SpendTracking;
  technicalGeoScore?: number;
  liveVisibilityScore?: number;
  technicalAudit?: TechnicalGeoAudit;
  isTechnicalOnly?: boolean;
  isSimulation?: boolean;
  isMonitoring?: boolean;
  scanType?: 'full' | 'monitoring' | 'technical';
  companyId?: string;
  companyName?: string;
  auditArchetype?: 'raw_discovery' | 'trust_reputation' | 'custom';
  userId?: string;
  isSample?: boolean;
  isArchived?: boolean;
  archivedAt?: string;
  hiddenForUsers?: string[];
  trustMetrics?: {
    trustScore: number;
    positiveSentimentPercent: number;
    neutralSentimentPercent: number;
    riskSentimentPercent: number;
    riskCount: number;
    detectedComplaints: string[];
    forumCitationCount: number;
  };
  factCheckReport?: FactCheckReport;
  metadata?: {
    targetUrl?: string;
    brandName?: string;
    industry?: string;
    location?: string;
    locale?: string;
    responseLanguage?: 'sl' | 'en';
    marketCountry?: string;
    competitors?: string[];
    seoKeywords?: string[];
    engines?: SupportedEngine[];
    auditArchetype?: 'raw_discovery' | 'trust_reputation' | 'custom';
  };
  brandProfile?: BrandProfilingResult;
}

export interface BrandAttributeCitation {
  quote: string;
  sourceUrl?: string;
  engine?: SupportedEngine | string;
  sentiment?: 'positive' | 'neutral' | 'negative';
}

export interface BrandAttribute {
  id: string;
  name: string;
  category?: string;
  linkagePercent: number;
  sentiment: 'positive' | 'neutral' | 'negative';
  description: string;
  citations: BrandAttributeCitation[];
}

export interface AIObjection {
  id: string;
  title: string;
  severity: 'high' | 'medium' | 'low';
  frequencyPercent: number;
  aiReasoning: string;
  evidenceQuotes: string[];
  recommendation: string;
}

export interface PerceptionGap {
  claimedStrengths: string[];
  aiActualStrengths: string[];
  unrecognizedStrengths: string[];
  unexpectedNarratives: string[];
  gapSummary: string;
}

export interface CompetitorAttributeBenchmark {
  competitorName: string;
  color?: string;
  scores: Record<string, number>;
}

export interface BrandProfilingResult {
  generatedAt: string;
  modelUsed: string;
  categoryDimensions: string[];
  brandDimensionScores: Record<string, number>;
  topAttributes: BrandAttribute[];
  objections: AIObjection[];
  perceptionGap: PerceptionGap;
  competitorsBenchmark: CompetitorAttributeBenchmark[];
  summaryNarrative: string;
}

export type SpendSource = SupportedEngine | 'ai_judge' | 'firecrawl' | 'prompt_generator' | 'competitor_suggest' | 'content_optimizer' | 'brand_profiler';

export interface EngineSpend {
  engine: SpendSource;
  model: string;
  queriesCount: number;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
}

export interface SpendTracking {
  isSimulation: boolean;
  totalCostUsd: number;
  totalTokensIn: number;
  totalTokensOut: number;
  breakdown: EngineSpend[];
}

export interface SpendRecord {
  id: string;
  auditId: string;
  timestamp: string;
  brandName: string;
  targetUrl: string;
  isSimulation: boolean;
  totalCostUsd: number;
  totalTokensIn: number;
  totalTokensOut: number;
  breakdown: EngineSpend[];
}

export interface ApiCallLog {
  id: string;
  timestamp: string;
  engine: string;
  model: string;
  status: 'success' | 'failed';
  errorMessage?: string;
  promptText?: string;
  targetDomain?: string;
  costUsd: number;
  tokensIn: number;
  tokensOut: number;
  latencyMs: number;
  auditId?: string;
  userId?: string;
}

export interface ApiCallStats {
  total: number;
  success: number;
  failed: number;
  failRate: number;
  byEngine: Record<string, { total: number; failed: number }>;
}

export interface SecurityMetrics {
  rateEvents24h: number;
  blockedKeys24h: number;
  recentRateEvents: { key: string; ts: number }[];
  wafBlockedScans24h: number;
  totalScans24h: number;
  actualBlocks24h: number;
  recentBlocks: { key: string; ts: number; reason: string }[];
}

export interface OverallSpendingAnalytics {
  allTimeCostUsd: number;
  thisMonthCostUsd: number;
  totalAuditsCount: number;
  liveAuditsCount: number;
  totalTokensIn: number;
  totalTokensOut: number;
  byEngine: Record<string, number>;
  byBrand?: Record<string, { totalCostUsd: number; totalTokens: number; auditsCount: number }>;
  recentLogs: SpendRecord[];
}

export interface AuditConfig {
  targetUrl: string;
  brandName: string;
  industry?: string;
  location?: string;
  locale?: string;
  responseLanguage?: 'sl' | 'en';
  marketCountry?: string;
  competitors?: string[];
  engines?: SupportedEngine[];
  useMock?: boolean;
  isTechnicalOnly?: boolean;
  customPrompts?: string[];
  seoKeywords?: string[];
  systemPrompt?: string;
  companyId?: string;
  auditArchetype?: 'raw_discovery' | 'trust_reputation' | 'custom';
}

// ─── AGENCY & MULTI-COMPANY TYPES ───

export interface CompanyProfile {
  id: string;
  name: string;
  domain: string;
  targetUrl: string;
  industry: string;
  location: string;
  locale: string;
  responseLanguage?: 'sl' | 'en';
  marketCountry?: string;
  competitors: string[];
  seoKeywords?: string[];
  customPrompts?: { promptText: string; intent: string }[];
  lockedDepartments?: string[];
  isDepartmentsLocked?: boolean;
  isPromptsLocked?: boolean;
  selectedEngines?: SupportedEngine[];
  savedDepartments?: string[];
  auditArchetype?: 'raw_discovery' | 'trust_reputation' | 'custom';
  isMock?: boolean;
  notes?: string;
  userId?: string;
  isDefault?: boolean;
  isMonitoringEnabled?: boolean;
  lastMonitoringAt?: string;
  lastMonitoringScore?: number;
  createdAt: string;
  updatedAt: string;
}

export interface AgencySettings {
  agencyName?: string;
  agencyLogoUrl?: string;
  agencyWebsite?: string;
  agencyTagline?: string;
  agencyEmail?: string;
}

export interface RankDriftItem {
  queryIndex: number;
  promptText: string;
  engine: SupportedEngine;
  previousPosition: number | null;
  currentPosition: number | null;
  previousCited: boolean;
  currentCited: boolean;
  type: 'improved' | 'declined' | 'stable' | 'new_citation' | 'lost_citation';
  message: string;
}

export interface FactCheckClaim {
  id: string;
  category: 'delivery' | 'payments' | 'warranty' | 'locations' | 'contact' | 'pricing';
  topic: string;
  engine: SupportedEngine;
  aiClaim: string;
  siteFact: string | null;
  status: 'verified' | 'unverified' | 'hallucination';
  confidence: number;
  explanation: string;
}

export interface FactCheckReport {
  totalAudited: number;
  verifiedCount: number;
  unverifiedCount: number;
  hallucinationCount: number;
  accuracyScore: number;
  claims: FactCheckClaim[];
  summary: string;
}

// ─── CLOSED BETA MEMBER & AUTH TYPES ───

export type AccountPlan = 'individual' | 'pro' | 'agency';

export interface UserMember {
  id: string;
  name: string;
  email?: string;
  inviteCode: string;
  passwordHash?: string;
  role: 'admin' | 'member';
  plan?: AccountPlan;
  maxSites?: number; // 1 for individual, 3 for pro, 10 for agency, 999 for admin
  spendLimitUsd: number; // monthly credit allowance in USD cost (1 credit = $0.005)
  currentSpendUsd: number;
  bonusBalanceUsd?: number; // purchased/bonus credits in USD cost
  subscriptionStatus?: string;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  currentPeriodEnd?: string;
  createdAt: string;
  lastActiveAt: string;
  status: 'active' | 'suspended';
  hasCompletedTour?: boolean;
}

export interface UserSession {
  userId: string;
  name: string;
  email?: string;
  inviteCode: string;
  role: 'admin' | 'member';
  plan?: AccountPlan;
  maxSites?: number;
  spendLimitUsd: number;
  currentSpendUsd: number;
  bonusBalanceUsd?: number;
  hasCompletedTour: boolean;
}

export interface FreeScanLogItem {
  id: string;
  timestamp: string;
  targetUrl: string;
  domain: string;
  cleanDomain?: string;
  score: number;
  overallScore?: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  ip: string;
  userAgent?: string;
  origin: string;
  referer?: string;
  status: 'success' | 'completed' | 'rate_limited' | 'ssrf_blocked' | 'error';
  errorMessage?: string;
  errorReason?: string;
  fetchMethod?: string;
  crawlMethod?: string;
  pageTitle?: string;
  title?: string;
  findingsCount?: number;
  topFindings?: string[];
  pillars?: {
    llmsTxtScore: number;
    schemaScore: number;
    aiBotScore: number;
    ragScore: number;
    answerScore: number;
    factScore?: number;
  };
  llmsTxtScore?: number;
  schemaScore?: number;
  aiBotScore?: number;
  ragScore?: number;
  answerScore?: number;
  factScore?: number;
}

export interface B2BLead {
  id: string;
  ipAddress: string;
  ipHash: string;
  companyName: string;
  companyDomain?: string;
  asn?: string;
  isp?: string;
  city?: string;
  region?: string;
  country?: string;
  countryCode?: string;
  isResidential: boolean;
  scannedDomains: string[];
  lastScannedDomain?: string;
  visitedPricing: boolean;
  visitedDocs: boolean;
  pageViews: number;
  firstSeenAt: string;
  lastSeenAt: string;
  userAgent?: string;
  referer?: string;
  rawMeta?: Record<string, unknown>;
}

export interface B2BLeadStats {
  totalLeads: number;
  uniqueCompanies: number;
  companiesWithScans: number;
  visitedPricingCount: number;
  totalPageViews: number;
}

export interface UserBranding {
  agencyName: string;
  agencyTagline: string;
  agencyWebsite: string;
  agencyEmail: string;
  agencyLogoUrl: string;
  updatedAt?: string;
}
