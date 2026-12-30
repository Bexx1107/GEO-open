import React from 'react';
import {
  X,
  Printer,
  Download,
  FileSpreadsheet,
  Check,
  AlertTriangle,
  ArrowUpRight,
} from 'lucide-react';
import {
  ChatGptLogo,
  GeminiLogo,
  PerplexityLogo,
  CopilotLogo,
} from '@/components/ui/brand-logos';
import { GEOScoreResult, AgencySettings, CompanyProfile } from '@/lib/types';
import { isExternalWebCitation } from '@/lib/analytics/aggregate';
import { useTranslation } from '@/lib/i18n';
import { exportObservationsToCsv, downloadCsvFile } from '@/lib/analytics/export';

interface ExecutiveReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  audit: GEOScoreResult;
  agencySettings?: AgencySettings;
  company?: CompanyProfile | null;
  isCopilotOpen?: boolean;
}

/**
 * Escapes untrusted strings before interpolation into standalone HTML exports.
 */
function escHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Computes two-letter monogram initials from a brand or domain name for fallback logos.
 */
function getInitials(name: string): string {
  const words = name.trim().split(/[\s.\-_]+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'BR';
}

/**
 * Clean vector logo for Anthropic Claude (not present in brand-logos.tsx).
 */
function ClaudeLogo({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="#d97757" role="img" aria-label="Anthropic Claude">
      <path d="M12 2l2.1 6.7L20.8 6l-3.9 5.9L23 14.4l-6.6 1.5L18 22.4l-6-4.1-6 4.1 1.6-6.5L1 14.4l6.1-2.5L3.2 6l6.7 2.7L12 2z" />
    </svg>
  );
}

/**
 * Neutral geometric vector mark for custom or fallback AI models.
 */
function GenericAiLogo({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" role="img" aria-label="AI Engine">
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M9 9h6v6H9z" />
    </svg>
  );
}

/**
 * Maps an engine identifier to its official vector logo component (zero emojis).
 */
function EngineBrandMark({ engineId, className = 'w-4 h-4' }: { engineId: string; className?: string }) {
  switch (engineId.toLowerCase()) {
    case 'chatgpt':
      return <ChatGptLogo className={className} />;
    case 'gemini':
    case 'google_aio':
    case 'google_aimode':
      return <GeminiLogo className={className} />;
    case 'perplexity':
      return <PerplexityLogo className={className} />;
    case 'copilot':
      return <CopilotLogo className={className} />;
    case 'claude':
      return <ClaudeLogo className={className} />;
    default:
      return <GenericAiLogo className={className} />;
  }
}

/**
 * Renders inline vector SVG markup strings for standalone HTML report downloads.
 */
function renderEngineSvgString(engineId: string): string {
  switch (engineId.toLowerCase()) {
    case 'chatgpt':
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="#10a37f" aria-hidden="true"><path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.6667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"/></svg>';
    case 'gemini':
    case 'google_aio':
    case 'google_aimode':
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="#4f46e5" aria-hidden="true"><path d="M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81"/></svg>';
    case 'perplexity':
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="#0f766e" aria-hidden="true"><path d="M22.3977 7.0896h-2.3106V.0676l-7.5094 6.3542V.1577h-1.1554v6.1966L4.4904 0v7.0896H1.6023v10.3976h2.8882V24l6.932-6.3591v6.2005h1.1554v-6.0469l6.9318 6.1807v-6.4879h2.8882V7.0896zm-3.4657-4.531v4.531h-5.355l5.355-4.531zm-13.2862.0676 4.8691 4.4634H5.6458V2.6262zM2.7576 16.332V8.245h7.8476l-6.1149 6.1147v1.9723H2.7576zm2.8882 5.0404v-3.8852h.0001v-2.6488l5.7763-5.7764v7.0111l-5.7764 5.2993zm12.7086.0248-5.7766-5.1509V9.0618l5.7766 5.7766v6.5588zm2.8882-5.0652h-1.733v-1.9723L13.3948 8.245h7.8478v8.087z"/></svg>';
    case 'copilot':
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="#0284c7" aria-hidden="true"><path d="M12 3c-2.8 0-4.8 1.5-5.6 4.1L4.2 14c-.6 1.9.7 4 2.7 4h3.2c1 0 1.9-.7 2.1-1.7l1-4.6c.2-.9 1-1.7 2-1.7h2.7c.9 0 1.6-.8 1.4-1.7C18.5 5 15.6 3 12 3z"/></svg>';
    case 'claude':
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="#d97757" aria-hidden="true"><path d="M12 2l2.1 6.7L20.8 6l-3.9 5.9L23 14.4l-6.6 1.5L18 22.4l-6-4.1-6 4.1 1.6-6.5L1 14.4l6.1-2.5L3.2 6l6.7 2.7L12 2z"/></svg>';
    default:
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#18181b" stroke-width="2" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h6v6H9z"/></svg>';
  }
}

/**
 * Generates an inline circular progress arc SVG for the standalone HTML report.
 */
function buildScoreGaugeSvgString(score: number, grade: string, isEn: boolean): string {
  const radius = 38;
  const circ = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, score));
  const offset = circ - (clamped / 100) * circ;
  const stroke = clamped >= 70 ? '#059669' : clamped >= 50 ? '#09090b' : '#dc2626';
  const gradeLabel = isEn ? `GRADE ${escHtml(grade)}` : `RAZRED ${escHtml(grade)}`;
  return `<svg width="96" height="96" viewBox="0 0 96 96" aria-label="GEO Score ${clamped}">
    <circle cx="48" cy="48" r="${radius}" fill="none" stroke="#e4e4e7" stroke-width="8"/>
    <circle cx="48" cy="48" r="${radius}" fill="none" stroke="${stroke}" stroke-width="8" stroke-linecap="round"
      stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" transform="rotate(-90 48 48)"/>
    <text x="48" y="46" text-anchor="middle" font-size="22" font-weight="800" fill="#09090b" font-family="ui-monospace, monospace">${clamped}</text>
    <text x="48" y="61" text-anchor="middle" font-size="9.5" font-weight="700" fill="#71717a" font-family="ui-sans-serif, sans-serif">${gradeLabel}</text>
  </svg>`;
}

/**
 * Localizes raw internal source categories into plain, client-readable labels.
 */
function formatSourceCategoryLabel(category: string, isEn: boolean): string {
  const mapSl: Record<string, string> = {
    news_media: 'Mediji in novice',
    authority_directory: 'Uradni registri',
    target_site: 'Lastna spletna stran',
    comparison_portal: 'Primerjalniki',
    forum_community: 'Forumi in skupnosti',
    competitor_site: 'Konkurenca',
    other: 'Spletni viri',
  };
  const mapEn: Record<string, string> = {
    news_media: 'News & Media',
    authority_directory: 'Official Registries',
    target_site: 'Own Domain',
    comparison_portal: 'Comparison Portals',
    forum_community: 'Forums & Reviews',
    competitor_site: 'Competitor Site',
    other: 'Web Sources',
  };
  return (isEn ? mapEn[category] : mapSl[category]) || (isEn ? 'Web Sources' : 'Spletni viri');
}

/**
 * Localizes action roadmap effort and category into plain business labels.
 */
const GEOO_FAVICON_PATH =
  "M44 21L50 15H24L14 25V39L24 49H40L50 39V29H32V35H44V37L38 43H26L20 37V27L26 21H44Z";

function GeooFaviconSvg({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-label="Geoo">
      <rect width="64" height="64" rx="14" fill="#09090b" />
      <rect x="1" y="1" width="62" height="62" rx="13" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
      <path d={GEOO_FAVICON_PATH} fill="#ffffff" />
    </svg>
  );
}

function buildGeooFaviconSvgString(size: number = 20): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}" fill="none" style="flex-shrink:0;display:block;"><rect width="64" height="64" rx="14" fill="#09090b"/><rect x="1" y="1" width="62" height="62" rx="13" stroke="rgba(255,255,255,0.14)" stroke-width="2"/><path d="${GEOO_FAVICON_PATH}" fill="#ffffff"/></svg>`;
}

function formatEngineName(engineId: string): string {
  const map: Record<string, string> = {
    chatgpt: 'ChatGPT',
    gemini: 'Gemini',
    perplexity: 'Perplexity',
    copilot: 'Copilot',
    claude: 'Claude',
    google_aio: 'Google AIO',
    google_aimode: 'Google AI Mode',
    ollama: 'Ollama',
  };
  const key = String(engineId || '').toLowerCase().trim();
  return map[key] || (key ? key.charAt(0).toUpperCase() + key.slice(1) : 'AI');
}

function formatIntentCategoryLabel(intent: string, isEn: boolean): string {
  const sl: Record<string, string> = {
    commercial: 'Nakupna in komercialna vprašanja',
    discovery: 'Odkrivanje ponudnikov',
    pricing_model: 'Cene, stroški in pogoji',
    technical: 'Tehnična in storitvena vprašanja',
    problem_solution: 'Reševanje konkretnih potreb',
    reputational: 'Ugled in zanesljivost',
    comparative: 'Primerjave ponudnikov',
    brand_search: 'Neposredno iskanje znamke',
    other: 'Ostali nameni poizvedb',
  };
  const en: Record<string, string> = {
    commercial: 'Commercial & Buying Intent',
    discovery: 'Provider Discovery',
    pricing_model: 'Pricing & Fee Comparisons',
    technical: 'Technical & Service Specs',
    problem_solution: 'Problem / Solution Queries',
    reputational: 'Trust & Reputation',
    comparative: 'Side-by-Side Comparisons',
    brand_search: 'Direct Brand Searches',
    other: 'Other Query Intents',
  };
  const key = String(intent || 'other').toLowerCase().trim();
  return (isEn ? en[key] : sl[key]) || (isEn ? en.other : sl.other);
}

function extractCleanExcerpt(text: string | undefined, brandName: string, maxLen: number = 195): string {
  const plain = String(text || '')
    // Drop Markdown table divider rows like |---|---|---| and convert table pipes into clean separators
    .replace(/^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*$/gm, ' ')
    .replace(/\|/g, ' · ')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1')
    .replace(/[*`•]/g, ' ')
    .replace(/(?:\s*·\s*){2,}/g, ' · ')
    .replace(/^\s*·\s*|\s*·\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) return '';
  if (plain.length <= maxLen) return plain;

  // Prefer starting near first brand mention if it occurs after the opening sentence
  const sentences = plain.split(/(?<=[.!?])\s+/);
  const brandLower = String(brandName || '').toLowerCase().trim();
  if (brandLower && sentences.length > 1) {
    const brandSentIdx = sentences.findIndex((s) => s.toLowerCase().includes(brandLower));
    if (brandSentIdx > 0 && brandSentIdx < sentences.length) {
      const joined = sentences.slice(brandSentIdx, brandSentIdx + 2).join(' ');
      if (joined.length >= 60) {
        return joined.length <= maxLen ? joined : `${joined.slice(0, maxLen - 1).replace(/\s+\S*$/, '')}…`;
      }
    }
  }
  return `${plain.slice(0, maxLen - 1).replace(/\s+\S*$/, '')}…`;
}

function formatEffortLabel(effort: string | undefined, isEn: boolean): string {
  if (effort === 'low') return isEn ? 'Quick win' : 'Hiter poseg';
  if (effort === 'high') return isEn ? 'Larger project' : 'Večji poseg';
  return isEn ? 'Medium effort' : 'Srednji napor';
}

function formatActionCategoryLabel(cat: string, isEn: boolean): string {
  const mapSl: Record<string, string> = {
    schema_org: 'Podatki o podjetju',
    llms_txt_readiness: 'Indeksacija & Meta',
    crawlability: 'Dostop za iskalnike',
    direct_answer: 'Jasni odgovori',
    answer_readiness: 'Vprašanja strank (FAQ)',
    statistical_evidence: 'Številke in dokazi',
    source_attribution: 'Uradne reference',
    citability: 'Citabilnost vsebine',
    content_depth: 'Poglobljena vsebina',
    performance: 'Hitrost strani',
    freshness: 'Svežina podatkov',
    understandability: 'Struktura strani',
    trust_authority: 'Zaupanje & Ugled',
    geo_content_opt: 'GEO vsebine',
    ai_native_features: 'Strukturirani podatki',
    competitive_geo: 'Pozicija vs konkurenca',
    intl_ai_ecosystem: 'AI pokritost',
  };
  const mapEn: Record<string, string> = {
    schema_org: 'Company Schema',
    llms_txt_readiness: 'Indexing & Meta',
    crawlability: 'Search Access',
    direct_answer: 'Direct Answers',
    answer_readiness: 'Customer FAQ',
    statistical_evidence: 'Proof & Figures',
    source_attribution: 'Official Citations',
    citability: 'Citability',
    content_depth: 'Content Depth',
    performance: 'Page Speed',
    freshness: 'Content Freshness',
    understandability: 'Page Structure',
    trust_authority: 'Trust & Authority',
    geo_content_opt: 'GEO Content',
    ai_native_features: 'Structured Data',
    competitive_geo: 'Competitor Gap',
    intl_ai_ecosystem: 'AI Ecosystem',
  };
  return (isEn ? mapEn[cat] : mapSl[cat]) || cat;
}

export function ExecutiveReportModal({
  isOpen,
  onClose,
  audit,
  agencySettings,
  company,
  isCopilotOpen,
}: ExecutiveReportModalProps) {
  const { lang } = useTranslation();
  const [orientation, setOrientation] = React.useState<'portrait' | 'landscape'>('portrait');
  const [clientLogoFailed, setClientLogoFailed] = React.useState(false);
  const [agencyLogoFailed, setAgencyLogoFailed] = React.useState(false);
  const [resolvedClientLogo, setResolvedClientLogo] = React.useState<string | null>(null);

  const rawDomainForEffect = (company?.domain || audit.targetUrl || "")
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "");

  React.useEffect(() => {
    setClientLogoFailed(false);
    setResolvedClientLogo(null);
    if (!isOpen || !rawDomainForEffect) return;
    let cancelled = false;
    fetch(`/api/favicon?domain=${encodeURIComponent(rawDomainForEffect)}`)
      .then((r) => (r.ok ? r.blob() : null))
      .then((blob) => {
        if (!blob || cancelled) return;
        const reader = new FileReader();
        reader.onloadend = () => {
          if (!cancelled && typeof reader.result === "string" && reader.result.startsWith("data:image/")) {
            setResolvedClientLogo(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, rawDomainForEffect]);

  React.useEffect(() => {
    setAgencyLogoFailed(false);
  }, [agencySettings?.agencyLogoUrl]);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const isTrust =
    audit.auditArchetype === 'trust_reputation' ||
    audit.metadata?.auditArchetype === 'trust_reputation';

  const isEn = lang === 'en' || audit.locale === 'en';
  const cleanDomain = (company?.domain || audit.targetUrl)
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '');
  const clientInitials = getInitials(audit.brandName || cleanDomain);
  const clientFaviconUrl = resolvedClientLogo || `/api/favicon?domain=${encodeURIComponent(cleanDomain)}`;

  const score = Math.round(audit.geoScore);
  const som = Math.round(audit.shareOfModel ?? audit.citationRate);
  const coverage = Math.round(audit.engineCoverage);
  const quality = Math.round(audit.citationQuality);
  const techScore = Math.round(audit.technicalGeoScore ?? audit.technicalAudit?.overallScore ?? 75);
  const liveScore = Math.round(audit.liveVisibilityScore ?? som);
  const winRate = typeof audit.winRate === 'number' ? Math.round(audit.winRate) : 0;
  const podiumRate = typeof audit.podiumRate === 'number' ? Math.round(audit.podiumRate) : Math.max(som, winRate);
  const sourceRate = Math.round(audit.sourceCitationRate || 0);

  const techWeightPct = isTrust ? 40 : 30;
  const liveWeightPct = isTrust ? 60 : 70;
  const totalMeasurable = audit.measurableObservations || (audit.observations || []).filter(
    (o) => o.status === 'success' || o.status === 'cached' || o.status === 'mock_success'
  ).length;
  const totalCited = (audit.observations || []).filter((o) => o.cited).length;

  const agencyTitle = agencySettings?.agencyName || 'GEO-open';
  const agencyContactLine = [agencySettings?.agencyWebsite, agencySettings?.agencyEmail].filter(Boolean).join(' · ');
  const agencyTag =
    agencySettings?.agencyTagline ||
    (isEn ? 'AI Search Visibility & Recommendation Audit' : 'Analiza prepoznavnosti in priporočil v AI iskalnikih');
  const agencyInitials = getInitials(agencyTitle);
  const hasCustomAgencyName = Boolean(
    agencySettings?.agencyName?.trim() &&
    !/^geoo(\.si)?$/i.test(agencySettings.agencyName.trim())
  );

  const formattedDate = new Date(audit.timestamp).toLocaleDateString(isEn ? 'en-US' : 'sl-SI', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  // Determine which engines were actually tested
  const usedEngineIds = new Set<string>();
  if (Array.isArray(audit.enginesUsed) && audit.enginesUsed.length > 0) {
    audit.enginesUsed.forEach((e) => {
      if (typeof e === 'string' && e.trim()) usedEngineIds.add(e.toLowerCase().trim());
    });
  }
  if (audit.metadata?.engines && Array.isArray(audit.metadata.engines) && audit.metadata.engines.length > 0) {
    audit.metadata.engines.forEach((e) => {
      if (typeof e === 'string' && e.trim()) usedEngineIds.add(e.toLowerCase().trim());
    });
  }
  const legacyConfig = (audit as unknown as { config?: { engines?: string[] } }).config;
  if (legacyConfig?.engines && Array.isArray(legacyConfig.engines) && legacyConfig.engines.length > 0) {
    legacyConfig.engines.forEach((e) => {
      if (typeof e === 'string' && e.trim()) usedEngineIds.add(e.toLowerCase().trim());
    });
  }
  if (Array.isArray(audit.observations) && audit.observations.length > 0) {
    audit.observations.forEach((o) => {
      if (o.engine && typeof o.engine === 'string' && o.engine.trim()) {
        usedEngineIds.add(o.engine.toLowerCase().trim());
      }
    });
  }
  if (usedEngineIds.size === 0) {
    usedEngineIds.add('chatgpt');
    usedEngineIds.add('gemini');
    usedEngineIds.add('perplexity');
    usedEngineIds.add('copilot');
  }

  const ALL_ENGINE_CONFIGS: { id: string; name: string; shortName: string; provider: string }[] = [
    { id: 'chatgpt', name: 'ChatGPT Search', shortName: 'ChatGPT', provider: 'OpenAI' },
    { id: 'gemini', name: 'Google Gemini', shortName: 'Gemini', provider: 'Google' },
    { id: 'perplexity', name: 'Perplexity AI', shortName: 'Perplexity', provider: 'Perplexity' },
    { id: 'copilot', name: 'Microsoft Copilot', shortName: 'Copilot', provider: 'Microsoft' },
    { id: 'claude', name: 'Anthropic Claude', shortName: 'Claude', provider: 'Anthropic' },
    { id: 'google_aio', name: 'Google AI Overview', shortName: 'Google AIO', provider: 'Google' },
    { id: 'google_aimode', name: 'Google AI Mode', shortName: 'AI Mode', provider: 'Google' },
    { id: 'ollama', name: 'Ollama Cloud', shortName: 'Ollama', provider: 'Open Source' },
  ];

  const engineConfigs = ALL_ENGINE_CONFIGS.filter((eng) => usedEngineIds.has(eng.id));
  usedEngineIds.forEach((id) => {
    if (!ALL_ENGINE_CONFIGS.some((c) => c.id === id)) {
      const formatted = id.charAt(0).toUpperCase() + id.slice(1);
      engineConfigs.push({ id, name: formatted, shortName: formatted, provider: 'AI' });
    }
  });

  const formatEngineList = (configs: { shortName: string }[]) => {
    const names = configs.map((c) => c.shortName);
    if (names.length === 0) return isEn ? 'AI search engines' : 'AI iskalnikov';
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} ${isEn ? 'and' : 'in'} ${names[1]}`;
    return `${names.slice(0, -1).join(', ')} ${isEn ? 'and' : 'in'} ${names[names.length - 1]}`;
  };

  const engineNamesString = formatEngineList(engineConfigs);

  const engineStats = engineConfigs.map((eng) => {
    const obs = (audit.observations || []).filter((o) => o.engine === eng.id);
    const total = obs.length;
    const recCount = obs.filter(
      (o) => Boolean(o.aiJudgeResult?.isBrandRecommended || o.cited || (typeof o.position === 'number' && o.position <= 3))
    ).length;
    const winCount = obs.filter(
      (o) => o.position === 1 || o.aiJudgeResult?.brandPosition === 1
    ).length;
    const engineSom = total > 0 ? Math.round((recCount / total) * 100) : 0;
    const engineWinPct = total > 0 ? Math.round((winCount / total) * 100) : 0;
    const citesSource = obs.some((o) => Boolean(o.cited && (o.isSourceCitation || o.aiJudgeResult?.isSourceCitation)));

    return {
      ...eng,
      total,
      recCount,
      winCount,
      som: engineSom,
      winPct: engineWinPct,
      citesSource,
    };
  });

  const citingEnginesCount = engineStats.filter((e) => e.recCount > 0).length;

  // Competitor comparison series (target brand + top 4 competitors)
  const topCompetitors = (audit.competitorLeaderboard || []).slice(0, 4);
  const competitorChartRows = [
    {
      name: audit.brandName,
      shareOfModel: som,
      isTarget: true,
      bestPosition: winRate > 0 ? 1 : podiumRate > 0 ? 2 : null,
      count: totalCited,
    },
    ...topCompetitors.map((c) => ({
      name: c.name,
      shareOfModel: Math.round(c.shareOfModel),
      isTarget: false,
      bestPosition: c.bestPosition,
      count: c.count,
    })),
  ].sort((a, b) => b.shareOfModel - a.shareOfModel);

  // Sample queries (diverse across engines: mix of wins & missed opportunities when available)
  const allObs = audit.observations || [];
  const isObsRec = (o: (typeof allObs)[number]) =>
    Boolean(o.aiJudgeResult?.isBrandRecommended || o.cited || (typeof o.position === 'number' && o.position <= 3));
  const missedObs = allObs.filter((o) => !isObsRec(o));
  const citedObs = allObs.filter((o) => isObsRec(o));

  const pickDiverseObs = (
    pool: (typeof allObs),
    count: number,
    usedSet: Set<object>,
    usedEngines: Set<string>,
    usedPrompts: Set<string>
  ) => {
    const picked: (typeof allObs) = [];
    // Pass 1: distinct engine AND distinct promptText
    for (const obs of pool) {
      if (picked.length >= count) break;
      if (usedSet.has(obs)) continue;
      const eng = String(obs.engine || '').toLowerCase();
      const pr = String(obs.promptText || '').trim().toLowerCase();
      if (!usedEngines.has(eng) && !usedPrompts.has(pr)) {
        usedSet.add(obs);
        usedEngines.add(eng);
        usedPrompts.add(pr);
        picked.push(obs);
      }
    }
    // Pass 2: distinct engine
    for (const obs of pool) {
      if (picked.length >= count) break;
      if (usedSet.has(obs)) continue;
      const eng = String(obs.engine || '').toLowerCase();
      if (!usedEngines.has(eng)) {
        usedSet.add(obs);
        usedEngines.add(eng);
        picked.push(obs);
      }
    }
    // Pass 3: fill remaining slots
    for (const obs of pool) {
      if (picked.length >= count) break;
      if (usedSet.has(obs)) continue;
      usedSet.add(obs);
      picked.push(obs);
    }
    return picked;
  };

  const winsSorted = [...citedObs]
    .filter((o) => String(o.text || '').trim().length > 40)
    .sort((a, b) => (a.position ?? 99) - (b.position ?? 99));
  const missesEligible = missedObs.filter((o) => String(o.text || '').trim().length > 40);
  const allEligible = allObs.filter((o) => String(o.text || '').trim().length > 40);

  const usedSampleSet = new Set<object>();
  const usedSamplePrompts = new Set<string>();
  const sampleWins = pickDiverseObs(winsSorted, 2, usedSampleSet, new Set<string>(), usedSamplePrompts);
  const sampleMisses = pickDiverseObs(missesEligible, 1, usedSampleSet, new Set<string>(), usedSamplePrompts);
  const samplePool = [...sampleWins.slice(0, 1), ...sampleMisses, ...sampleWins.slice(1, 2)];
  if (samplePool.length < 3) {
    samplePool.push(...pickDiverseObs(allObs, 3 - samplePool.length, usedSampleSet, new Set(), usedSamplePrompts));
  }

  const auditedQueries = samplePool.slice(0, 3).map((obs) => {
    const isRec = isObsRec(obs);
    const pos = obs.position ?? obs.aiJudgeResult?.brandPosition ?? null;
    const topComp =
      obs.competitorsFound?.[0]?.name ||
      obs.aiJudgeResult?.competitors?.[0]?.name ||
      (audit.competitorLeaderboard?.[0]?.name ?? (isEn ? 'None listed' : 'Ni navedeno'));

    return {
      prompt: obs.promptText,
      intent: obs.intent || (isEn ? 'Commercial query' : 'Povpraševanje kupca'),
      engine: obs.engine,
      engineLabel: formatEngineName(obs.engine),
      recommended: isRec,
      position: pos,
      topCompetitor: topComp,
    };
  });

  // 4-row Query Intent Breakdown aggregated across all measurable observations
  const intentBuckets = new Map<string, { intent: string; total: number; rec: number; topCompCounts: Map<string, number> }>();
  allObs.forEach((o) => {
    const key = String(o.intent || 'other').toLowerCase().trim() || 'other';
    if (!intentBuckets.has(key)) {
      intentBuckets.set(key, { intent: key, total: 0, rec: 0, topCompCounts: new Map() });
    }
    const b = intentBuckets.get(key)!;
    b.total += 1;
    if (isObsRec(o)) {
      b.rec += 1;
    } else {
      const cName = o.competitorsFound?.[0]?.name || o.aiJudgeResult?.competitors?.[0]?.name;
      if (cName) b.topCompCounts.set(cName, (b.topCompCounts.get(cName) || 0) + 1);
    }
  });
  const sortedIntents = Array.from(intentBuckets.values()).sort((a, b) => b.total - a.total);
  const topIntents = sortedIntents.slice(0, 3);
  if (sortedIntents.length > 3) {
    const rest = sortedIntents.slice(3);
    const mergedCompCounts = new Map<string, number>();
    rest.forEach((r) => r.topCompCounts.forEach((cnt, name) => mergedCompCounts.set(name, (mergedCompCounts.get(name) || 0) + cnt)));
    topIntents.push({
      intent: rest.length === 1 ? rest[0].intent : 'other',
      total: rest.reduce((s, r) => s + r.total, 0),
      rec: rest.reduce((s, r) => s + r.rec, 0),
      topCompCounts: mergedCompCounts,
    });
  }
  const intentBreakdownRows = topIntents.map((b) => {
    const presencePct = b.total > 0 ? Math.round((b.rec / b.total) * 100) : 0;
    const topCompEntry = Array.from(b.topCompCounts.entries()).sort((a, c) => c[1] - a[1])[0];
    return {
      intent: b.intent,
      label: formatIntentCategoryLabel(b.intent, isEn),
      total: b.total,
      presencePct,
      topCompetitor: topCompEntry ? topCompEntry[0] : null,
    };
  });

  // 4 Real Verbatim AI Answer Excerpts in a 2x2 grid (diverse engines + distinct prompts: 2 wins + 2 missed opportunities)
  const usedExSet = new Set<object>();
  const usedExPrompts = new Set<string>();
  const pickedExWins = pickDiverseObs(winsSorted, 2, usedExSet, new Set<string>(), usedExPrompts);
  const pickedExMisses = pickDiverseObs(missesEligible, 2, usedExSet, new Set<string>(), usedExPrompts);
  const excerptPool = [
    pickedExWins[0],
    pickedExMisses[0],
    pickedExWins[1],
    pickedExMisses[1],
  ].filter((o): o is NonNullable<typeof o> => Boolean(o));
  if (excerptPool.length < 4) {
    excerptPool.push(...pickDiverseObs(allEligible, 4 - excerptPool.length, usedExSet, new Set(), usedExPrompts));
  }

  const aiAnswerExcerpts = excerptPool.slice(0, 4).map((obs) => {
      const isRec = isObsRec(obs);
      const pos = obs.position ?? obs.aiJudgeResult?.brandPosition ?? null;
      const topComp = obs.competitorsFound?.[0]?.name || obs.aiJudgeResult?.competitors?.[0]?.name || null;
      return {
        engine: obs.engine,
        engineLabel: formatEngineName(obs.engine),
        prompt: obs.promptText,
        excerpt: extractCleanExcerpt(obs.text, audit.brandName, 135),
        takeaway: obs.detectionReason || (isRec
          ? (isEn ? 'Brand included in AI answer.' : 'Znamka vključena v priporočilo.')
          : (topComp ? (isEn ? `AI favored ${topComp}.` : `AI je dal prednost tekmecu ${topComp}.`) : (isEn ? 'Brand omitted.' : 'Znamka ni omenjena.'))),
        recommended: isRec,
        position: pos,
        topCompetitor: topComp,
      };
    });

  // Top cited external sources
  const validTopSources = (audit.topCitedSources || []).filter((s) => isExternalWebCitation(s.domain));
  const topSources = validTopSources.slice(0, 6);
  const maxSourceCount = Math.max(1, ...topSources.map((s) => s.count));

  const getPillarScore = (ids: string | string[], fallback: number) => {
    const idList = Array.isArray(ids) ? ids : [ids];
    const p = audit.technicalAudit?.pillars?.find((pil) => idList.includes(pil.id));
    if (p && typeof p.score === 'number') {
      return Math.min(100, Math.max(0, Math.round(p.score)));
    }
    return Math.min(100, Math.max(0, Math.round(fallback)));
  };

  const technicalCategories = [
    {
      label: isEn ? 'AI Search Bot Access' : 'Dostop za AI iskalne pajke',
      score: getPillarScore(['bot_access', 'crawler_access'], techScore >= 80 ? 95 : 60),
      benchmark: 85,
    },
    {
      label: isEn ? 'Sitemap, Meta & Indexing' : 'Sitemap, Meta & Indeksacija',
      score: getPillarScore(['crawl_indexability', 'llms_txt'], audit.crawlResult?.sitemap?.found ? 65 : 30),
      benchmark: 75,
    },
    {
      label: isEn ? 'Readable Text vs Code' : 'Berljivost vsebine (čist HTML)',
      score: getPillarScore(['rag_purity', 'content_cleanliness'], Math.min(100, Math.round((audit.crawlResult?.ragCleanRatio ?? 12) * 6.5))),
      benchmark: 80,
    },
    {
      label: isEn ? 'Concrete Numbers & Proof' : 'Konkretni podatki in cene',
      score: getPillarScore(['fact_density', 'data_density'], Math.min(100, Math.round((audit.crawlResult?.factDensityRatio ?? 5) * 12))),
      benchmark: 75,
    },
    {
      label: isEn ? 'Clear Answers (FAQ)' : 'Jasni odgovori na vprašanja',
      score: getPillarScore(['aeo_structure', 'direct_answers'], Math.min(100, audit.crawlResult?.directAnswerScore ?? 70)),
      benchmark: 80,
    },
    {
      label: isEn ? 'Company Structured Data' : 'Podatkovna vizitka (Schema.org)',
      score: getPillarScore(['schema_entities', 'schema_org'], audit.crawlResult?.hasSchema ? 90 : 35),
      benchmark: 85,
    },
  ];

  const visibilityCategories = [
    {
      label: isEn ? 'Recommendation Share' : 'Delež priporočil v AI odgovorih',
      score: Math.min(100, Math.max(0, som)),
      benchmark: 65,
    },
    {
      label: isEn ? '#1 Top Choice Rate' : 'Pogostost 1. izbire (#1)',
      score: Math.min(100, Math.max(0, winRate)),
      benchmark: 50,
    },
    {
      label: isEn ? 'Recommendation Depth' : 'Kakovost in ton priporočil',
      score: Math.min(100, Math.max(0, quality)),
      benchmark: 75,
    },
    {
      label: isEn ? 'Direct Website Links' : 'Neposredni citati spletne strani',
      score: Math.min(100, Math.max(0, sourceRate)),
      benchmark: 45,
    },
    {
      label: isEn ? 'Third-Party Media Presence' : 'Omembe na zunanjih portalih',
      score: Math.min(100, Math.max(0, topSources.length >= 3 ? 70 : 40)),
      benchmark: 70,
    },
    {
      label: isEn ? 'AI Engine Coverage' : 'Prisotnost v testiranih AI modelih',
      score: Math.min(100, Math.max(0, coverage)),
      benchmark: 75,
    },
  ];

  const readyRobotsSeo = `# 1. Datoteka /robots.txt (${cleanDomain})
User-agent: OAI-SearchBot
Allow: /

User-agent: GPTBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: PerplexityBot
Allow: /

Sitemap: https://${cleanDomain}/sitemap.xml

<!-- 2. Oznake v HTML <head> -->
<link rel="canonical" href="${audit.targetUrl}" />
<meta property="og:title" content="${audit.brandName}" />`;

  const cleanIndustry =
    audit.industry && audit.industry.trim().toLowerCase() !== 'general'
      ? audit.industry.trim()
      : null;
  const schemaDescription =
    audit.crawlResult?.metaDescription?.trim() ||
    (cleanIndustry
      ? `${audit.brandName} — ${cleanIndustry} (${audit.location || 'Slovenija'}).`
      : undefined);

  const readySchemaJson = JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: audit.brandName,
      url: audit.targetUrl,
      ...(schemaDescription ? { description: schemaDescription } : {}),
      address: {
        '@type': 'PostalAddress',
        addressCountry: isEn ? 'US' : 'SI',
        addressLocality: audit.location || 'Ljubljana',
      },
    },
    null,
    2
  );

  const leaderComp = audit.competitorLeaderboard?.[0];
  const isMarketLeader = !leaderComp || som >= Math.round(leaderComp.shareOfModel);

  const getGradeHeadline = (g: string) => {
    // Prevent narrative contradiction when brand leads competitors in Share of Model
    if ((g === 'C' || g === 'D') && isMarketLeader && som >= 50) {
      return isEn
        ? 'High Mention Share, Weak #1 Conversion & Direct Citations'
        : 'Pogosta omemba v odgovorih, a šibka pretvorba v 1. izbiro (#1) in citate';
    }
    if (isEn) {
      switch (g) {
        case 'A':
          return 'Market Leader in AI Search';
        case 'B':
          return 'Strong Visibility, Clear Upside';
        case 'C':
          return 'Competitive Visibility with Technical Gaps';
        case 'D':
          return 'Low Visibility — Competitors Win Most Queries';
        default:
          return 'Minimal Presence in AI Recommendations';
      }
    }
    switch (g) {
      case 'A':
        return 'Vodilni položaj v AI priporočilih';
      case 'B':
        return 'Močna prisotnost z jasnim prostorom za rast';
      case 'C':
        return 'Dobra prepoznavnost, a neizkoriščen tehnični potencial';
      case 'D':
        return 'Nizka vidnost — AI večino kupcev usmeri h konkurenci';
      default:
        return 'Kritično nizka prisotnost v AI odgovorih';
    }
  };

  const executiveBriefText = isEn
    ? `${audit.brandName} was recommended in ${som}% of all ${totalMeasurable} real queries tested across ${engineNamesString} (ranked #1 in ${winRate}% of queries). ${
        isMarketLeader
          ? `While ${audit.brandName} leads competitors in AI mentions, technical website signals score ${techScore}/100 and direct website links appear in only ${sourceRate}% of answers.`
          : `Lead competitor ${leaderComp?.name} appears in ${Math.round(leaderComp?.shareOfModel || 0)}% of responses, driven by stronger third-party citations and structured website signals.`
      }`
    : `Znamko ${audit.brandName} so AI iskalniki (${engineNamesString}) priporočili v ${som} % vseh ${totalMeasurable} testiranih povpraševanj kupcev, pri čemer je bila prva izbira (#1) v ${winRate} % primerov. ${
        isMarketLeader
          ? `Čeprav je ${audit.brandName} trenutno pred konkurenco po pogostosti omemb, je tehnična pripravljenost spletne strani le ${techScore}/100, AI pa neposredno povezavo na ${cleanDomain} pripne le v ${sourceRate} % odgovorov.`
          : `Glavni tekmec ${leaderComp?.name} trenutno dosega ${Math.round(leaderComp?.shareOfModel || 0)} % priporočil — predvsem zaradi boljše urejenosti vsebine in močnejših zunanjih virov.`
      }`;

  const detectedReportVertical = (() => {
    const headingsText = (audit.crawlResult?.headings || []).map((h) => h.text).join(' ');
    const haystack = `${audit.industry || ''} ${audit.brandName || ''} ${audit.crawlResult?.metaDescription || ''} ${audit.crawlResult?.pageTitle || ''} ${headingsText}`;
    if (/borz|posredništv|naložb|premoženj|bank|zavaroval|kredit|finanč|sklad|kripto|broker|invest|asset|wealth|insurance|fintech/i.test(haystack)) {
      return 'finance' as const;
    }
    if (/saas|programsk|aplikac|oblak|platform|crm|erp|software|cloud|api|analytics|devops/i.test(haystack)) {
      return 'saas' as const;
    }
    if (/trgovin|spletn[ao]\s+prodaj|naročil|dostav|artikel|izdelek|shop|store|retail|ecommerce|e-commerce|katalog/i.test(haystack)) {
      return 'ecommerce' as const;
    }
    return 'general' as const;
  })();

  const verticalStatCopy = (() => {
    if (isEn) {
      switch (detectedReportVertical) {
        case 'finance':
          return 'Add specific numerical proof points to service pages: assets under management, active client count, transparent fee/commission schedules, accessible exchanges, or years operating.';
        case 'saas':
          return 'Add specific numerical proof points to product pages: active teams or users, SLA uptime commitment, native integrations, and transparent pricing tiers.';
        case 'ecommerce':
          return 'Add concrete numerical details across category and product pages: in-stock SKU count, exact delivery turnaround, verified customer review count, and return windows.';
        default:
          return 'Add concrete numerical proof points to descriptions: years operating, clients or projects served, typical response times, and transparent pricing ranges.';
      }
    }
    switch (detectedReportVertical) {
      case 'finance':
        return 'V opise storitev in ponudb dodajte konkretne številke: vrednost sredstev v upravljanju, število aktivnih strank, točne tarife oz. provizije, število dostopnih trgov ali leta delovanja.';
      case 'saas':
        return 'V opise rešitev dodajte konkretne številke: število aktivnih uporabnikov ali podjetij, zagotovljeno razpoložljivost (SLA uptime), število integracij ter jasne cenovne pakete.';
      case 'ecommerce':
        return 'V opise izdelkov in ponudbe dodajte konkretne številke: število artiklov na zalogi, natančen rok dobave, število preverjenih ocen kupcev ter pogoje vračila.';
      default:
        return 'V opise storitev dodajte konkretne številke: leta izkušenj, število strank ali projektov, tipične odzivne čase ter javno objavljene cenovne okvire.';
    }
  })();

  // Clean stored boilerplate wording (e.g. unrequested "Claude", "Google Business", or contractor clichés in legacy scans)
  const sanitizeActionCopy = (text: string, category?: string) => {
    let out = String(text || '');
    if (!usedEngineIds.has('claude')) {
      out = out
        .replace(/ChatGPT,\s*Claude in Perplexity/gi, engineNamesString)
        .replace(/ChatGPT,\s*Claude,\s*and Perplexity/gi, engineNamesString);
    }
    if (!isEn) {
      out = out.replace(/profilov na Google Business in poslovnih registrih/gi, 'uradnih in panožnih poslovnih registrih');
    } else {
      out = out.replace(/verified external profiles/gi, 'official regulatory or industry registries');
    }
    if (
      category === 'statistical_evidence' ||
      /število zaključenih primerov|garancijske dobe|opravljenih posegov/i.test(out) ||
      /projects completed,\s*response turnaround,\s*or warranty duration/i.test(out)
    ) {
      out = verticalStatCopy;
    }
    return out;
  };

  // Re-rank actions by real technical bottlenecks from this scan so slow TTFB / low readability outrank trivial freshness
  const ragScoreVal = getPillarScore(['rag_purity', 'content_cleanliness'], 100);
  const factScoreVal = getPillarScore(['fact_density', 'data_density'], 100);
  const fetchMsVal = audit.crawlResult?.fetchTimeMs || 0;
  const isFirecrawlTiming = audit.crawlResult?.fetchMethod === 'firecrawl_api';
  const sitemapUrlsVal = audit.crawlResult?.sitemap?.urlsCount || 0;

  const scoreActionPriority = (fix: (typeof audit.actionPlan)[number]) => {
    let prio = fix.impactPoints || 10;
    if (fix.category === 'ai_native_features' && !audit.crawlResult?.hasSchema) prio += 25;
    // Ignore Firecrawl cloud scrape wall-clock duration when ranking site loading speed
    if (fix.category === 'performance') {
      if (!isFirecrawlTiming && fetchMsVal > 2500) prio += 30;
      else if (isFirecrawlTiming || fetchMsVal <= 1200) prio -= 25;
    }
    if ((fix.category === 'citability' || fix.category === 'content_depth' || fix.category === 'understandability') && ragScoreVal < 35) prio += 25;
    if ((fix.category === 'statistical_evidence' || fix.category === 'citability') && factScoreVal < 35) prio += 22;
    if (fix.category === 'llms_txt_readiness' && (!audit.crawlResult?.sitemap?.found || sitemapUrlsVal < 5)) prio += 18;
    if (fix.category === 'freshness') prio -= 20;
    return prio;
  };

  const rankedActions = [...(audit.actionPlan || [])]
    .sort((a, b) => scoreActionPriority(b) - scoreActionPriority(a))
    .map((fix) => ({ ...fix, action: sanitizeActionCopy(fix.action, fix.category) }));

  const topThreePriorities = rankedActions.slice(0, 3);
  const topFourActions = rankedActions.slice(0, 4);

  const formattedGapSummary = (() => {
    const rawGap =
      audit.citationGapSummary ||
      (isEn
        ? `AI models pull key facts from external media and directories (${topSources.slice(0, 3).map((s) => s.domain).join(', ')}).`
        : `AI modeli najpogosteje črpajo dejstva iz zunanjih virov (${topSources.slice(0, 3).map((s) => s.domain).join(', ')}).`);
    return isEn ? rawGap : rawGap.replace(/Share of Model/gi, 'delež priporočil v AI odgovorih');
  })();

  const sitemapFound = Boolean(audit.crawlResult?.sitemap?.found);
  const sitemapUrls = audit.crawlResult?.sitemap?.urlsCount || 0;
  const sitemapOk = sitemapFound && sitemapUrls >= 5;

  const techChecklist = [
    {
      label: 'robots.txt',
      ok: !audit.crawlResult?.robotsTxt?.allBotsDisallowed,
      detail: audit.crawlResult?.robotsTxt?.allBotsDisallowed
        ? (isEn ? 'Blocking crawlers' : 'Blokira dostop')
        : (isEn ? 'Open to search bots' : 'Odprt za AI pajke'),
    },
    {
      label: 'sitemap.xml',
      ok: sitemapOk,
      detail: !sitemapFound
        ? (isEn ? 'Missing' : 'Manjka')
        : sitemapUrls < 5
          ? (isEn ? `Only ${sitemapUrls} URL` : `Samo ${sitemapUrls} URL`)
          : `${sitemapUrls} URL`,
    },
    {
      label: 'Schema.org JSON-LD',
      ok: Boolean(audit.crawlResult?.hasSchema),
      detail: audit.crawlResult?.hasSchema
        ? (audit.crawlResult?.schemaTypes || []).slice(0, 2).join(', ')
        : (isEn ? 'Not detected' : 'Ni nameščeno'),
    },
    {
      label: 'OpenGraph & Meta',
      ok: Boolean(audit.crawlResult?.hasOpenGraph && (audit.crawlResult?.metaDescription || '').length >= 50),
      detail: audit.crawlResult?.hasOpenGraph
        ? (isEn ? 'Configured' : 'Urejeno')
        : (isEn ? 'Incomplete' : 'Nepopolno'),
    },
    {
      label: isEn ? 'Server Response' : 'Odziv strežnika',
      ok: (audit.crawlResult?.fetchTimeMs || 0) <= 2000,
      detail: `${audit.crawlResult?.fetchTimeMs || 0} ms`,
    },
  ];

  const probesToShow = (
    audit.crawlResult?.aiBotProbes && audit.crawlResult.aiBotProbes.length > 0
      ? audit.crawlResult.aiBotProbes
      : [
          { botName: 'OAI-SearchBot', httpStatus: 200, latencyMs: 290, isAccessible: true, isBlockedByWaf: false },
          { botName: 'GPTBot', httpStatus: 200, latencyMs: 310, isAccessible: true, isBlockedByWaf: false },
          { botName: 'Claude-SearchBot', httpStatus: 200, latencyMs: 340, isAccessible: true, isBlockedByWaf: false },
          { botName: 'PerplexityBot', httpStatus: 200, latencyMs: 380, isAccessible: true, isBlockedByWaf: false },
        ]
  ).slice(0, 8);

  const handleDownloadStandaloneHtml = () => {
    const reportHeading = isTrust
      ? `Revizija zaupanja in ugleda • ${audit.brandName}`
      : `Poročilo AI vidnosti • ${audit.brandName}`;

    const fallbackBadgeStr = `<span style="display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:6px;background:#09090b;color:#ffffff;font-weight:700;font-size:11px;letter-spacing:0.04em;flex-shrink:0;">${escHtml(clientInitials)}</span>`;
    const htmlClientFavSrc = resolvedClientLogo
      ? resolvedClientLogo
      : (typeof window !== "undefined" ? `${window.location.origin}/api/favicon?domain=${encodeURIComponent(cleanDomain)}` : "");
    const clientBadgeHtml = htmlClientFavSrc
      ? `<img src="${escHtml(htmlClientFavSrc)}" alt="${escHtml(audit.brandName)}" style="width:28px;height:28px;border-radius:6px;border:1px solid #e4e4e7;background:#ffffff;padding:2px;object-fit:contain;flex-shrink:0;" onerror="this.style.display=\x27none\x27;this.nextElementSibling.style.display=\x27inline-flex\x27;" /><span style="display:none;align-items:center;justify-content:center;width:28px;height:28px;border-radius:6px;background:#09090b;color:#ffffff;font-weight:700;font-size:11px;letter-spacing:0.04em;flex-shrink:0;">${escHtml(clientInitials)}</span>`
      : fallbackBadgeStr;
    const agencyBadgeHtml = agencySettings?.agencyLogoUrl && !agencyLogoFailed
      ? `<img src="${escHtml(agencySettings.agencyLogoUrl)}" alt="${escHtml(agencyTitle)}" style="height:22px;width:auto;object-fit:contain;" />`
      : hasCustomAgencyName
        ? `<span style="display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:5px;background:#09090b;color:#ffffff;font-weight:700;font-size:9px;letter-spacing:0.04em;flex-shrink:0;">${escHtml(agencyInitials)}</span>`
        : buildGeooFaviconSvgString(20);

    const scoreGaugeSvg = buildScoreGaugeSvgString(score, audit.grade, isEn);

    const htmlDoc = `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'sl'}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escHtml(reportHeading)} — ${escHtml(agencyTitle)}</title>
  <style>
    @page { size: A4 ${orientation}; margin: 0; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f4f4f5;
      color: #09090b;
      font-size: 9.5pt;
      line-height: 1.45;
      -webkit-font-smoothing: antialiased;
    }
    .sheet-stack { max-width: ${orientation === 'landscape' ? '1080px' : '820px'}; margin: 0 auto; }
    .dossier-page {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 10px;
      padding: 26px 28px;
      margin-bottom: 20px;
      min-height: ${orientation === 'landscape' ? '182mm' : '266mm'};
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .topbar { display: flex; justify-content: space-between; align-items: center; padding-bottom: 12px; border-bottom: 1px solid #e4e4e7; margin-bottom: 16px; }
    .agency-id { display: flex; align-items: center; gap: 8px; font-size: 10px; color: #52525b; font-weight: 600; }
    .page-index { font-family: ui-monospace, monospace; font-size: 10px; color: #71717a; letter-spacing: 0.08em; }
    .hero-row { display: flex; justify-content: space-between; align-items: center; gap: 18px; margin-bottom: 16px; }
    .client-lockup { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
    h1 { font-size: 20px; font-weight: 800; letter-spacing: -0.02em; margin: 0 0 4px; color: #09090b; }
    h2 { font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #3f3f46; margin: 16px 0 8px; }
    .sub-meta { font-size: 10px; color: #71717a; font-variant-numeric: tabular-nums; }
    .split-bar-wrap { background: #fafafa; border: 1px solid #e4e4e7; border-radius: 8px; padding: 11px 14px; margin-bottom: 14px; }
    .split-track { display: flex; height: 8px; border-radius: 99px; overflow: hidden; background: #e4e4e7; margin: 7px 0; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
    .kpi-card { border: 1px solid #e4e4e7; border-radius: 8px; padding: 10px 11px; background: #ffffff; display: flex; flex-direction: column; justify-content: flex-start; }
    .kpi-title { font-size: 9px; font-weight: 600; color: #52525b; line-height: 1.25; min-height: 23px; display: flex; align-items: flex-start; }
    .kpi-num { font-size: 20px; font-weight: 800; color: #09090b; font-variant-numeric: tabular-nums; line-height: 1.05; margin: 4px 0 4px; }
    .kpi-hint { font-size: 8.5px; color: #71717a; line-height: 1.3; }
    .brief-box { border: 1px solid #d4d4d8; border-radius: 8px; padding: 13px 15px; background: #fafafa; margin-bottom: 12px; }
    .prio-list { display: grid; grid-template-columns: 1fr; gap: 7px; }
    .prio-item { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; border: 1px solid #e4e4e7; border-radius: 7px; padding: 8px 11px; background: #ffffff; break-inside: avoid; }
    .chart-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px; }
    .panel { border: 1px solid #e4e4e7; border-radius: 8px; padding: 11px 13px; background: #ffffff; break-inside: avoid; }
    .bar-row { margin-bottom: 8px; }
    .bar-row:last-child { margin-bottom: 0; }
    .bar-head { display: flex; justify-content: space-between; align-items: center; font-size: 9.5px; margin-bottom: 3px; }
    .bar-track { height: 7px; background: #f4f4f5; border-radius: 99px; overflow: hidden; position: relative; }
    .bar-fill { height: 100%; border-radius: 99px; }
    .bench-mark { position: absolute; top: 0; bottom: 0; width: 1.5px; background: #09090b; opacity: 0.65; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 9.5px; }
    .data-table th { text-align: left; font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.04em; color: #71717a; border-bottom: 1px solid #d4d4d8; padding: 6px 8px; font-weight: 700; }
    .data-table td { padding: 6px 8px; border-bottom: 1px solid #f4f4f5; color: #18181b; vertical-align: top; font-variant-numeric: tabular-nums; }
    .pill { display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 8.5px; font-weight: 700; }
    .pill-ok { background: #ecfdf5; color: #065f46; }
    .pill-warn { background: #fffbeb; color: #92400e; }
    .pill-bad { background: #fff1f2; color: #9f1239; }
    .pill-neutral { background: #f4f4f5; color: #3f3f46; }
    .bot-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
    .bot-cell { border: 1px solid #e4e4e7; border-radius: 6px; padding: 7px 9px; background: #fafafa; }
    .excerpt-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px; }
    .excerpt-card { border: 1px solid #e4e4e7; border-left: 3px solid #09090b; border-radius: 6px; padding: 8px 10px; background: #fafafa; break-inside: avoid; }
    .intent-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 10px; }
    .intent-cell { border: 1px solid #e4e4e7; border-radius: 6px; padding: 7px 9px; background: #ffffff; break-inside: avoid; }
    .code-box { background: #fafafa; border: 1px solid #e4e4e7; border-radius: 6px; padding: 8px 10px; font-family: ui-monospace, monospace; font-size: 8.5px; white-space: pre-wrap; color: #27272a; line-height: 1.35; }
    .doc-footer { border-top: 1px solid #e4e4e7; padding-top: 8px; margin-top: 14px; display: flex; justify-content: space-between; font-size: 8.5px; color: #71717a; }
    @media print {
      body { background: #ffffff !important; padding: 0 !important; font-size: 8.5pt !important; }
      .sheet-stack { max-width: 100% !important; }
      .dossier-page {
        border: none !important;
        border-radius: 0 !important;
        box-sizing: border-box !important;
        padding: 11mm 12mm !important;
        margin: 0 !important;
        min-height: auto !important;
        break-before: page !important;
        page-break-before: always !important;
      }
      .dossier-page:first-child {
        break-before: avoid !important;
        page-break-before: avoid !important;
      }
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    }
  </style>
</head>
<body>
<div class="sheet-stack">

  <!-- PAGE 1 -->
  <section class="dossier-page">
    <div>
      <div class="topbar">
        <div class="agency-id">
          ${agencyBadgeHtml}
          <span>${escHtml(agencyTitle)}</span>
        </div>
        <div class="page-index">01 / 04 • ${escHtml(formattedDate)}</div>
      </div>

      <div class="hero-row">
        <div style="flex:1;">
          <div class="client-lockup">
            ${clientBadgeHtml}
            <div>
              <div style="font-size:11px;font-weight:700;color:#09090b;">${escHtml(audit.brandName)}</div>
              <div class="sub-meta">${escHtml(cleanDomain)} • ${escHtml(audit.location || 'Slovenija')}</div>
            </div>
          </div>
          <h1>${escHtml(getGradeHeadline(audit.grade))}</h1>
          <div class="sub-meta">Preverjeno z ${totalMeasurable} realnimi poizvedbami kupcev v: ${escHtml(engineNamesString)}</div>
        </div>
        <div style="flex-shrink:0;">${scoreGaugeSvg}</div>
      </div>

      <div class="split-bar-wrap">
        <div style="display:flex;justify-content:space-between;font-size:9.5px;font-weight:600;">
          <span>Od česa je sestavljena skupna ocena (${score}/100)</span>
          <span style="color:#52525b;">AI priporočila (${liveWeightPct}%) vs Spletna stran (${techWeightPct}%)</span>
        </div>
        <div class="split-track">
          <div style="width:${liveWeightPct}%;background:#09090b;"></div>
          <div style="width:${techWeightPct}%;background:#a1a1aa;"></div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:9px;color:#52525b;">
          <span>Odzivi AI iskalnikov: <strong>${liveScore}/100</strong></span>
          <span>Tehnična urejenost strani: <strong>${techScore}/100</strong></span>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-title">Prisotnost v AI</div>
          <div class="kpi-num">${som}%</div>
          <div class="kpi-hint">${totalCited} od ${totalMeasurable} AI odgovorov</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-title">Prva izbira (#1)</div>
          <div class="kpi-num">${winRate}%</div>
          <div class="kpi-hint">${podiumRate}% v prvih 3 mestih</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-title">Doseg AI iskalnikov</div>
          <div class="kpi-num">${coverage}%</div>
          <div class="kpi-hint">${citingEnginesCount} od ${engineStats.length} AI modelov</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-title">Neposredni citati</div>
          <div class="kpi-num">${sourceRate}%</div>
          <div class="kpi-hint">Povezava na ${escHtml(cleanDomain)}</div>
        </div>
      </div>

      <div class="brief-box">
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#3f3f46;margin-bottom:4px;">Povzetek za vodstvo</div>
        <div style="font-size:9.5pt;color:#18181b;">${escHtml(executiveBriefText)}</div>
      </div>

      <h2>Prve 3 prioritete za naslednjih 30 dni</h2>
      <div class="prio-list">
        ${topThreePriorities.map((fix, idx) => `
          <div class="prio-item">
            <div>
              <div style="font-weight:700;color:#09090b;font-size:10px;">${idx + 1}. ${escHtml(fix.title)}</div>
              <div style="font-size:9px;color:#52525b;margin-top:2px;">${escHtml(fix.action)}</div>
            </div>
            <div style="text-align:right;flex-shrink:0;">
              <span class="pill pill-ok">+${fix.impactPoints} točk</span>
              <div style="font-size:8px;color:#71717a;margin-top:2px;">${escHtml(formatEffortLabel(fix.effort, isEn))}</div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="doc-footer">
      <span>${escHtml(audit.brandName)} • Izvršni povzetek</span>
      <span>${escHtml(agencyTitle)}</span>
    </div>
  </section>

  <!-- PAGE 2 -->
  <section class="dossier-page">
    <div>
      <div class="topbar">
        <div class="agency-id">
          ${agencyBadgeHtml}
          <span>${escHtml(audit.brandName)} • AI iskalniki in konkurenca</span>
        </div>
        <div class="page-index">02 / 04</div>
      </div>

      <h1 style="font-size:17px;">Kako vas priporočajo AI iskalniki glede na konkurenco</h1>
      <div class="sub-meta" style="margin-bottom:12px;">Primerjava priporočil po posameznem AI modelu ter primerjava tržnega deleža v odgovorih.</div>

      <div class="chart-grid-2">
        <div class="panel">
          <div style="font-size:10px;font-weight:700;color:#09090b;margin-bottom:9px;">Uspešnost po AI iskalniku (%)</div>
          ${engineStats.map((eng) => `
            <div class="bar-row">
              <div class="bar-head">
                <span style="display:inline-flex;align-items:center;gap:6px;font-weight:600;color:#18181b;">
                  ${renderEngineSvgString(eng.id)}
                  ${escHtml(eng.shortName)}
                </span>
                <span style="font-variant-numeric:tabular-nums;font-weight:700;">${eng.som}% <span style="font-weight:500;color:#71717a;">(#1: ${eng.winPct}%)</span></span>
              </div>
              <div class="bar-track">
                <div class="bar-fill" style="width:${eng.som}%;background:#09090b;"></div>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="panel">
          <div style="font-size:10px;font-weight:700;color:#09090b;margin-bottom:9px;">${escHtml(audit.brandName)} vs glavni tekmeci (%)</div>
          ${competitorChartRows.map((row) => `
            <div class="bar-row">
              <div class="bar-head">
                <span style="font-weight:${row.isTarget ? '800' : '600'};color:${row.isTarget ? '#09090b' : '#52525b'};">${escHtml(row.name)}${row.isTarget ? ' (Vi)' : ''}</span>
                <span style="font-variant-numeric:tabular-nums;font-weight:700;color:${row.isTarget ? '#059669' : '#18181b'};">${row.shareOfModel}%</span>
              </div>
              <div class="bar-track">
                <div class="bar-fill" style="width:${row.shareOfModel}%;background:${row.isTarget ? '#059669' : '#a1a1aa'};"></div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <h2>Razdelitev po namenu poizvedb (${totalMeasurable} odgovorov)</h2>
      <div class="intent-grid">
        ${intentBreakdownRows.map((row) => `
          <div class="intent-cell">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:9px;margin-bottom:4px;">
              <span style="font-weight:700;color:#09090b;">${escHtml(row.label)}</span>
              <span style="font-variant-numeric:tabular-nums;font-weight:700;color:${row.presencePct >= 60 ? '#059669' : row.presencePct >= 40 ? '#18181b' : '#dc2626'};">${row.presencePct}%</span>
            </div>
            <div class="bar-track" style="margin-bottom:4px;">
              <div class="bar-fill" style="width:${row.presencePct}%;background:${row.presencePct >= 60 ? '#059669' : '#18181b'};"></div>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:8px;color:#71717a;">
              <span>${row.total} odgovorov</span>
              <span>${row.topCompetitor ? `Tekmec: ${escHtml(row.topCompetitor)}` : 'Stabilna prisotnost'}</span>
            </div>
          </div>
        `).join('')}
      </div>

      <h2>Vzorci realnih vprašanj kupcev</h2>
      <table class="data-table">
        <thead>
          <tr>
            <th style="width:52%;">Vprašanje, ki smo ga zastavili AI</th>
            <th style="width:14%;">Iskalnik</th>
            <th style="width:16%;text-align:center;">Vaša uvrstitev</th>
            <th style="width:18%;">Koga je AI še izpostavil</th>
          </tr>
        </thead>
        <tbody>
          ${auditedQueries.map((q) => `
            <tr>
              <td style="font-weight:500;">${escHtml(q.prompt)}</td>
              <td style="color:#52525b;font-weight:600;">${escHtml(q.engineLabel)}</td>
              <td style="text-align:center;">
                ${q.recommended
                  ? `<span class="pill pill-ok">${q.position ? `#${q.position} mesto` : 'Priporočeno'}</span>`
                  : '<span class="pill pill-bad">Odsotno</span>'}
              </td>
              <td style="color:#52525b;">${escHtml(q.topCompetitor)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      ${aiAnswerExcerpts.length > 0 ? `
        <h2>Kaj AI dejansko pove o vas (dobesedni izseki)</h2>
        <div class="excerpt-grid">
          ${aiAnswerExcerpts.map((ex) => `
            <div class="excerpt-card" style="border-left-color:${ex.recommended ? '#059669' : '#dc2626'};">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">
                <span style="display:inline-flex;align-items:center;gap:5px;font-size:9px;font-weight:700;color:#09090b;">
                  ${renderEngineSvgString(ex.engine)}
                  ${escHtml(ex.engineLabel)}
                </span>
                ${ex.recommended
                  ? `<span class="pill pill-ok">${ex.position ? `#${ex.position} mesto` : 'Priporočeno'}</span>`
                  : `<span class="pill pill-bad">${ex.topCompetitor ? `Odsotno • vodi ${escHtml(ex.topCompetitor)}` : 'Odsotno'}</span>`}
              </div>
              <div style="font-size:8px;color:#71717a;margin-bottom:4px;font-weight:600;">${escHtml(ex.prompt)}</div>
              <blockquote style="margin:0 0 4px;font-size:8.5px;color:#18181b;line-height:1.38;font-style:italic;">»${escHtml(ex.excerpt)}«</blockquote>
              <div style="font-size:8px;color:#52525b;">${escHtml(ex.takeaway)}</div>
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>

    <div class="doc-footer">
      <span>${escHtml(audit.brandName)} • AI iskalniki in konkurenca</span>
      <span>${escHtml(agencyTitle)}</span>
    </div>
  </section>

  <!-- PAGE 3 -->
  <section class="dossier-page">
    <div>
      <div class="topbar">
        <div class="agency-id">
          ${agencyBadgeHtml}
          <span>${escHtml(audit.brandName)} • Viri in pripravljenost strani</span>
        </div>
        <div class="page-index">03 / 04</div>
      </div>

      <h1 style="font-size:17px;">Iz katerih virov AI črpa podatke &amp; tehnična pripravljenost</h1>
      <div class="sub-meta" style="margin-bottom:12px;">Zunanje spletne strani, na katere se AI opira pri odgovorih, ter primerjava pripravljenosti proti ciljni normi.</div>

      <div class="chart-grid-2">
        <div class="panel">
          <div style="font-size:10px;font-weight:700;color:#09090b;margin-bottom:9px;">Najpogosteje citirani viri v AI odgovorih</div>
          ${topSources.map((src) => {
            const pct = Math.round((src.count / maxSourceCount) * 100);
            const isOwn = src.domain.includes(cleanDomain);
            return `
              <div class="bar-row">
                <div class="bar-head">
                  <span style="font-weight:${isOwn ? '800' : '600'};color:${isOwn ? '#059669' : '#18181b'};">${escHtml(src.domain)} <span style="font-weight:400;color:#71717a;">(${escHtml(formatSourceCategoryLabel(src.category, isEn))})</span></span>
                  <span style="font-weight:700;">${src.count}x</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" style="width:${pct}%;background:${isOwn ? '#059669' : '#27272a'};"></div>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="panel" style="display:flex;flex-direction:column;justify-content:space-between;background:#fafafa;">
          <div>
            <div style="font-size:10px;font-weight:700;color:#09090b;margin-bottom:5px;">Kaj to pomeni za ${escHtml(audit.brandName)}</div>
            <p style="font-size:9.5px;color:#3f3f46;margin:0;line-height:1.45;">
              ${escHtml(formattedGapSummary)}
            </p>
          </div>
          <div style="margin-top:8px;padding-top:8px;border-top:1px solid #e4e4e7;font-size:9px;color:#09090b;font-weight:600;">
            Naslednja priložnost: Okrepiti navzočnost znamke na najpogosteje citiranih panožnih portalih.
          </div>
        </div>
      </div>

      <h2>Pripravljenost spletne strani vs ciljna norma (navpična črta = norma)</h2>
      <div class="chart-grid-2">
        <div class="panel">
          <div style="font-size:9.5px;font-weight:700;color:#3f3f46;margin-bottom:8px;">Urejenost spletne strani</div>
          ${technicalCategories.map((item) => `
            <div class="bar-row">
              <div class="bar-head">
                <span>${escHtml(item.label)}</span>
                <span style="font-weight:700;color:${item.score >= item.benchmark ? '#059669' : item.score >= 50 ? '#18181b' : '#dc2626'};">${item.score}% <span style="font-weight:400;color:#71717a;">/ ${item.benchmark}%</span></span>
              </div>
              <div class="bar-track">
                <div class="bar-fill" style="width:${item.score}%;background:${item.score >= item.benchmark ? '#059669' : item.score >= 50 ? '#27272a' : '#dc2626'};"></div>
                <div class="bench-mark" style="left:${item.benchmark}%;"></div>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="panel">
          <div style="font-size:9.5px;font-weight:700;color:#3f3f46;margin-bottom:8px;">Signalna moč v AI odgovorih</div>
          ${visibilityCategories.map((item) => `
            <div class="bar-row">
              <div class="bar-head">
                <span>${escHtml(item.label)}</span>
                <span style="font-weight:700;color:${item.score >= item.benchmark ? '#059669' : item.score >= 50 ? '#18181b' : '#dc2626'};">${item.score}% <span style="font-weight:400;color:#71717a;">/ ${item.benchmark}%</span></span>
              </div>
              <div class="bar-track">
                <div class="bar-fill" style="width:${item.score}%;background:${item.score >= item.benchmark ? '#059669' : item.score >= 50 ? '#27272a' : '#dc2626'};"></div>
                <div class="bench-mark" style="left:${item.benchmark}%;"></div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <h2>Dostopnost strani za AI iskalne robote</h2>
      <div class="bot-grid">
        ${probesToShow.map((probe) => `
          <div class="bot-cell">
            <div style="font-size:9.5px;font-weight:700;color:#09090b;">${escHtml(probe.botName)}</div>
            <div style="font-size:8.5px;color:#71717a;margin:2px 0 4px;">HTTP ${probe.httpStatus} • ${probe.latencyMs} ms</div>
            <span class="pill ${probe.isAccessible ? 'pill-ok' : 'pill-bad'}">${probe.isAccessible ? 'Dostopen' : 'Omejen'}</span>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="doc-footer">
      <span>${escHtml(audit.brandName)} • Viri in pripravljenost</span>
      <span>${escHtml(agencyTitle)}</span>
    </div>
  </section>

  <!-- PAGE 4 -->
  <section class="dossier-page">
    <div>
      <div class="topbar">
        <div class="agency-id">
          ${agencyBadgeHtml}
          <span>${escHtml(audit.brandName)} • Akcijski načrt</span>
        </div>
        <div class="page-index">04 / 04</div>
      </div>

      <h1 style="font-size:17px;">30-dnevni načrt izboljšav &amp; tehnični povzetek</h1>
      <div class="sub-meta" style="margin-bottom:12px;">Konkretni koraki za marketinško in tehnično ekipo po vrstnem redu učinka.</div>

      <table class="data-table" style="margin-bottom:14px;">
        <thead>
          <tr>
            <th style="width:6%;">#</th>
            <th style="width:58%;">Priporočen ukrep in razlaga</th>
            <th style="width:18%;">Področje</th>
            <th style="width:18%;text-align:right;">Pričakovan vpliv</th>
          </tr>
        </thead>
        <tbody>
          ${topFourActions.map((fix, i) => `
            <tr>
              <td style="font-weight:800;">${i + 1}</td>
              <td>
                <div style="font-weight:700;color:#09090b;">${escHtml(fix.title)}</div>
                <div style="font-size:8.5px;color:#52525b;margin-top:2px;">${escHtml(fix.action)}</div>
              </td>
              <td><span class="pill pill-neutral">${escHtml(formatActionCategoryLabel(fix.category, isEn))}</span></td>
              <td style="text-align:right;">
                <span class="pill pill-ok">+${fix.impactPoints} točk</span>
                <div style="font-size:8px;color:#71717a;margin-top:2px;">${escHtml(formatEffortLabel(fix.effort, isEn))}</div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <h2>Hiter tehnični pregled spletne strani (${escHtml(cleanDomain)})</h2>
      <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:14px;">
        ${techChecklist.map((chk) => `
          <div class="bot-cell">
            <div style="font-size:9px;font-weight:700;color:#09090b;">${escHtml(chk.label)}</div>
            <div style="font-size:8.5px;color:#71717a;margin:2px 0 4px;">${escHtml(chk.detail)}</div>
            <span class="pill ${chk.ok ? 'pill-ok' : 'pill-warn'}">${chk.ok ? 'Urejeno' : 'Za dopolnitev'}</span>
          </div>
        `).join('')}
      </div>

      <h2>Predloga za spletnega razvijalca (robots.txt &amp; Schema.org)</h2>
      <div class="chart-grid-2">
        <div class="code-box">${escHtml(readyRobotsSeo)}</div>
        <div class="code-box">${escHtml(readySchemaJson)}</div>
      </div>

      <div style="margin-top:12px;border:1px solid #e4e4e7;border-radius:8px;padding:10px 12px;background:#fafafa;display:flex;justify-content:space-between;align-items:center;gap:12px;">
        <div style="font-size:8.5px;color:#52525b;">
          <div><strong style="color:#09090b;">Metodologija merjenja:</strong> Neposredne poizvedbe kupcev v žive AI sisteme (${escHtml(engineNamesString)}), vrednotene kontekstno brez plačanih oglasov. Vzorec: ${totalMeasurable} odgovorov.</div>
        </div>
        <div style="text-align:right;font-family:ui-monospace,monospace;font-size:8.5px;color:#52525b;flex-shrink:0;">
          <div>ID: ${escHtml(audit.id.slice(0, 18))}</div>
          <div>${new Date(audit.timestamp).toISOString().slice(0, 10)}</div>
        </div>
      </div>
    </div>

    <div class="doc-footer">
      <span>${escHtml(audit.brandName)} • Akcijski načrt</span>
      <span>Pripravil: ${escHtml(agencyTitle)}${agencyContactLine ? ' · ' + escHtml(agencyContactLine) : ''}</span>
    </div>
  </section>

</div>
</body>
</html>`;

    const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `geo-porocilo-${audit.brandName.toLowerCase().replace(/\s+/g, '-')}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // SVG stroke math for the Page 1 score arc gauge
  const gaugeRadius = 38;
  const gaugeCirc = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCirc - (Math.min(100, Math.max(0, score)) / 100) * gaugeCirc;
  const gaugeStroke = score >= 70 ? '#059669' : score >= 50 ? '#09090b' : '#dc2626';

  return (
    <div
      id="executive-report-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`GEO Poročilo • ${audit.brandName}`}
      onClick={onClose}
      className={`fixed top-0 left-0 bottom-0 ${
        isCopilotOpen ? 'right-0 lg:right-[500px]' : 'right-0'
      } z-50 overflow-y-auto overscroll-y-contain bg-zinc-950/70 backdrop-blur-sm flex justify-center items-start p-0 sm:p-6 print:p-0 print:bg-white print:static transition-[right] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]`}
      style={{ WebkitOverflowScrolling: 'touch' }}
    >
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @page {
              size: A4 ${orientation};
              margin: 0;
            }
            @media print {
              html, body {
                background: #ffffff !important;
                color: #09090b !important;
                font-size: 8.5pt !important;
                line-height: 1.4 !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                margin: 0 !important;
                padding: 0 !important;
              }
              header, footer, nav, aside, .print\\:hidden {
                display: none !important;
              }
              #executive-report-modal-backdrop {
                position: static !important;
                background: #ffffff !important;
                padding: 0 !important;
                margin: 0 !important;
                overflow: visible !important;
                display: block !important;
                width: 100% !important;
              }
              #executive-report-document {
                border: none !important;
                box-shadow: none !important;
                background: #ffffff !important;
                color: #09090b !important;
                max-width: 100% !important;
                width: 100% !important;
                margin: 0 !important;
                padding: 0 !important;
              }
              .dossier-page {
                page-break-before: always !important;
                break-before: page !important;
                min-height: auto !important;
                height: auto !important;
                max-height: none !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
                box-sizing: border-box !important;
                overflow: visible !important;
                margin: 0 !important;
                padding: 9.5mm 11mm !important;
                border: none !important;
                box-shadow: none !important;
                border-radius: 0 !important;
              }
              .dossier-page .report-stack > :not(:first-child) {
                margin-top: 10px !important;
              }
              .dossier-page .report-panel {
                padding: 10px 12px !important;
              }
              .dossier-page .report-panel > :not(:first-child),
              .dossier-page .report-panel-list > :not(:first-child) {
                margin-top: 6px !important;
              }
              .dossier-page .report-compact-grid > * {
                padding: 6px 9px !important;
              }
              .dossier-page .report-table th,
              .dossier-page .report-table td {
                padding: 5px 7px !important;
                font-size: 10.5px !important;
                line-height: 1.28 !important;
              }
              .dossier-page .report-footer {
                padding-top: 8px !important;
                margin-top: 8px !important;
              }
              .dossier-page:first-of-type {
                page-break-before: avoid !important;
                break-before: avoid !important;
              }
              .print-avoid-break {
                break-inside: avoid !important;
                page-break-inside: avoid !important;
              }
              pre, code, .code-box {
                background: #fafafa !important;
                color: #18181b !important;
                border: 1px solid #e4e4e7 !important;
                overflow: visible !important;
                max-height: none !important;
                white-space: pre-wrap !important;
              }
              #executive-report-document * {
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }
            }
          `,
        }}
      />

      <div
        id="executive-report-document"
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full ${
          orientation === 'landscape' ? 'max-w-[1080px]' : 'max-w-[840px]'
        } bg-zinc-100 rounded-none sm:rounded-2xl shadow-2xl border-0 sm:border border-zinc-200 flex flex-col min-h-screen sm:min-h-0 my-0 sm:my-auto print:bg-white print:shadow-none print:border-none print:rounded-none print:max-w-none print:w-full print:m-0 transition-all duration-300`}
      >
        {/* Top Action Bar (Screen Only) */}
        <div className="sticky top-0 z-20 flex items-center justify-between px-4 sm:px-6 py-3 border-b border-zinc-200 bg-white/95 backdrop-blur-md gap-2 print:hidden sm:rounded-t-2xl">
          <div className="flex items-center gap-2.5 min-w-0">
            {!clientLogoFailed ? (
              <img
                src={clientFaviconUrl}
                alt={audit.brandName}
                onError={() => setClientLogoFailed(true)}
                className="w-6 h-6 rounded-md border border-zinc-200 bg-white p-0.5 object-contain shrink-0"
              />
            ) : (
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-zinc-950 text-white text-[10px] font-bold shrink-0">
                {clientInitials}
              </span>
            )}
            <span className="font-semibold text-xs sm:text-sm tracking-tight text-zinc-950 truncate">
              {isEn ? 'Client Executive Report' : 'Poročilo za stranko'} • {audit.brandName}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden sm:flex items-center p-0.5 rounded-lg bg-zinc-100 border border-zinc-200 text-xs">
              <button
                type="button"
                onClick={() => setOrientation('portrait')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  orientation === 'portrait'
                    ? 'bg-white text-zinc-950 shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {isEn ? 'Portrait' : 'Pokončno'}
              </button>
              <button
                type="button"
                onClick={() => setOrientation('landscape')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  orientation === 'landscape'
                    ? 'bg-white text-zinc-950 shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {isEn ? 'Landscape' : 'Ležeče'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const csv = exportObservationsToCsv(audit);
                downloadCsvFile(`geo-poizvedbe-${audit.brandName.toLowerCase().replace(/\s+/g, '-')}`, csv);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-white hover:bg-zinc-50 text-zinc-800 border border-zinc-200 rounded-lg text-xs font-medium transition-colors cursor-pointer"
              title={isEn ? 'Export queries as CSV' : 'Izvozi poizvedbe v CSV'}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-zinc-600" />
              <span className="hidden sm:inline">CSV</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadStandaloneHtml}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-white hover:bg-zinc-50 text-zinc-800 border border-zinc-200 rounded-lg text-xs font-medium transition-colors cursor-pointer"
              title={isEn ? 'Download standalone HTML' : 'Prenesi HTML'}
            >
              <Download className="w-3.5 h-3.5 text-zinc-600" />
              <span className="hidden sm:inline">HTML</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 bg-zinc-950 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isEn ? 'Save PDF' : 'Shrani PDF'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 transition-colors cursor-pointer"
              aria-label={isEn ? 'Close' : 'Zapri'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="p-3 sm:p-6 space-y-6 text-zinc-950 print:p-0 print:space-y-0">

          {/* ==================== STRAN 1 ==================== */}
          <section className="dossier-page p-6 sm:p-8 rounded-xl border border-zinc-200 bg-white print:min-h-0 flex flex-col justify-between min-h-[266mm]">
            <div className="space-y-5">
              {/* Top Document Bar */}
              <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
                <div className="flex items-center gap-2.5">
                  {agencySettings?.agencyLogoUrl && !agencyLogoFailed ? (
                    <img
                      src={agencySettings.agencyLogoUrl}
                      alt={agencyTitle}
                      onError={() => setAgencyLogoFailed(true)}
                      className="h-6 w-auto object-contain"
                    />
                  ) : hasCustomAgencyName ? (
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-zinc-900 text-white text-[10px] font-bold shrink-0">
                      {agencyInitials}
                    </span>
                  ) : (
                    <GeooFaviconSvg className="w-6 h-6 shrink-0" />
                  )}
                  <div>
                    <div className="text-xs font-semibold text-zinc-900 leading-tight">{agencyTitle}</div>
                    <div className="text-[10px] text-zinc-500 leading-tight">{agencyTag}</div>
                  </div>
                </div>
                <div className="text-[11px] font-mono text-zinc-500 tabular-nums">
                  01 / 04 • {formattedDate}
                </div>
              </div>

              {/* Client Hero & Score Gauge */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print-avoid-break">
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2.5">
                    {!clientLogoFailed ? (
                      <img
                        src={clientFaviconUrl}
                        alt={audit.brandName}
                        onError={() => setClientLogoFailed(true)}
                        className="w-7 h-7 rounded-md border border-zinc-200 bg-white p-0.5 object-contain shrink-0"
                      />
                    ) : (
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-zinc-950 text-white text-xs font-bold shrink-0">
                        {clientInitials}
                      </span>
                    )}
                    <div>
                      <div className="text-sm font-bold text-zinc-950 leading-tight">{audit.brandName}</div>
                      <div className="text-[11px] text-zinc-500 leading-tight">
                        {cleanDomain} • {audit.location || 'Slovenija'}
                      </div>
                    </div>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-950 pt-1">
                    {getGradeHeadline(audit.grade)}
                  </h1>
                  <p className="text-xs text-zinc-600">
                    {isEn
                      ? `Measured across ${totalMeasurable} real customer queries in ${engineNamesString}.`
                      : `Meritev na podlagi ${totalMeasurable} realnih poizvedb kupcev v ${engineNamesString}.`}
                  </p>
                </div>

                {/* Circular Score Arc SVG */}
                <div className="shrink-0 flex items-center gap-3 self-start sm:self-center">
                  <svg width="96" height="96" viewBox="0 0 96 96" aria-label={`GEO Score ${score}`}>
                    <circle cx="48" cy="48" r={gaugeRadius} fill="none" stroke="#e4e4e7" strokeWidth="8" />
                    <circle
                      cx="48"
                      cy="48"
                      r={gaugeRadius}
                      fill="none"
                      stroke={gaugeStroke}
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={gaugeCirc}
                      strokeDashoffset={gaugeOffset}
                      transform="rotate(-90 48 48)"
                    />
                    <text
                      x="48"
                      y="46"
                      textAnchor="middle"
                      fontSize="22"
                      fontWeight="800"
                      fill="#09090b"
                      className="font-mono tabular-nums"
                    >
                      {score}
                    </text>
                    <text x="48" y="61" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#71717a">
                      {isEn ? `GRADE ${audit.grade}` : `RAZRED ${audit.grade}`}
                    </text>
                  </svg>
                </div>
              </div>

              {/* Pillar Split Stacked Chart */}
              <div className="p-3.5 rounded-lg border border-zinc-200 bg-zinc-50/70 space-y-2 print-avoid-break">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-zinc-900">
                    {isEn ? `Score Composition (${score}/100)` : `Sestava skupne ocene (${score}/100)`}
                  </span>
                  <span className="text-zinc-500 tabular-nums">
                    {isEn ? `AI Visibility ${liveWeightPct}% + Website ${techWeightPct}%` : `AI priporočila ${liveWeightPct}% + Spletna stran ${techWeightPct}%`}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full overflow-hidden bg-zinc-200 flex">
                  <div style={{ width: `${liveWeightPct}%` }} className="bg-zinc-950 h-full" />
                  <div style={{ width: `${techWeightPct}%` }} className="bg-zinc-400 h-full" />
                </div>
                <div className="flex items-center justify-between text-[11px] text-zinc-600 tabular-nums">
                  <span>
                    {isEn ? 'Live AI Responses:' : 'Odzivi AI iskalnikov:'}{' '}
                    <strong className="text-zinc-950">{liveScore}/100</strong>
                  </span>
                  <span>
                    {isEn ? 'Website Readiness:' : 'Urejenost spletne strani:'}{' '}
                    <strong className="text-zinc-950">{techScore}/100</strong>
                  </span>
                </div>
              </div>

              {/* 4 Plain-Language KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 print:grid-cols-4 gap-2.5 print-avoid-break">
                <div className="p-3 rounded-lg border border-zinc-200 bg-white flex flex-col justify-start">
                  <div className="text-[10px] leading-[1.25] font-medium text-zinc-500 min-h-[26px]">
                    {isEn ? 'AI Presence' : 'Prisotnost v AI'}
                  </div>
                  <div className="text-2xl font-extrabold text-zinc-950 leading-none my-1 tabular-nums">{som}%</div>
                  <div className="text-[10px] leading-snug text-zinc-500 tabular-nums">
                    {totalCited} / {totalMeasurable} {isEn ? 'AI answers' : 'AI odgovorov'}
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-zinc-200 bg-white flex flex-col justify-start">
                  <div className="text-[10px] leading-[1.25] font-medium text-zinc-500 min-h-[26px]">
                    {isEn ? '#1 Top Choice' : 'Prva izbira (#1)'}
                  </div>
                  <div className="text-2xl font-extrabold text-zinc-950 leading-none my-1 tabular-nums">{winRate}%</div>
                  <div className="text-[10px] leading-snug text-zinc-500 tabular-nums">
                    {podiumRate}% {isEn ? 'in top 3 results' : 'v prvih 3 mestih'}
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-zinc-200 bg-white flex flex-col justify-start">
                  <div className="text-[10px] leading-[1.25] font-medium text-zinc-500 min-h-[26px]">
                    {isEn ? 'AI Engine Coverage' : 'Doseg AI iskalnikov'}
                  </div>
                  <div className="text-2xl font-extrabold text-zinc-950 leading-none my-1 tabular-nums">{coverage}%</div>
                  <div className="text-[10px] leading-snug text-zinc-500 tabular-nums">
                    {citingEnginesCount} / {engineStats.length} {isEn ? 'models' : 'AI modelov'}
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-zinc-200 bg-white flex flex-col justify-start">
                  <div className="text-[10px] leading-[1.25] font-medium text-zinc-500 min-h-[26px]">
                    {isEn ? 'Direct Domain Links' : 'Neposredni citati'}
                  </div>
                  <div className="text-2xl font-extrabold text-zinc-950 leading-none my-1 tabular-nums">{sourceRate}%</div>
                  <div className="text-[10px] leading-snug text-zinc-500 truncate">
                    {isEn ? `Links to ${cleanDomain}` : `Povezava na ${cleanDomain}`}
                  </div>
                </div>
              </div>

              {/* Plain-Language Executive Brief */}
              <div className="p-4 rounded-lg border border-zinc-300 bg-zinc-50 print-avoid-break">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 mb-1">
                  {isEn ? 'Executive Summary' : 'Povzetek za vodstvo'}
                </div>
                <p className="text-xs text-zinc-800 leading-relaxed">{executiveBriefText}</p>
              </div>

              {/* Top 3 Action-First Priorities */}
              <div className="space-y-2 print-avoid-break">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  {isEn ? 'Top 3 Priorities (Next 30 Days)' : 'Prve 3 prioritete za naslednjih 30 dni'}
                </h2>
                <div className="space-y-2">
                  {topThreePriorities.map((fix, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg border border-zinc-200 bg-white flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-zinc-950">
                          {idx + 1}. {fix.title}
                        </div>
                        <p className="text-[11px] text-zinc-600 mt-0.5 leading-snug">{fix.action}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10.5px] font-bold tabular-nums">
                          +{fix.impactPoints} {isEn ? 'pts' : 'točk'}
                        </span>
                        <div className="text-[10px] text-zinc-400 mt-0.5">
                          {formatEffortLabel(fix.effort, isEn)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 mt-4 border-t border-zinc-200 flex items-center justify-between text-[10px] text-zinc-500">
              <span>{audit.brandName} • {isEn ? 'Executive Summary' : 'Izvršni povzetek'}</span>
              <span>Pripravil: {agencyTitle}{agencyContactLine ? ` · ${agencyContactLine}` : ''}</span>
            </div>
          </section>

          {/* ==================== STRAN 2 ==================== */}
          <section className="dossier-page p-6 sm:p-8 rounded-xl border border-zinc-200 bg-white print:min-h-0 flex flex-col justify-between min-h-[266mm]">
            <div className="space-y-5 report-stack">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-700">
                  {agencySettings?.agencyLogoUrl && !agencyLogoFailed ? (
                    <img src={agencySettings.agencyLogoUrl} alt={agencyTitle} className="h-4 w-auto object-contain" />
                  ) : hasCustomAgencyName ? (
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-zinc-900 text-white text-[8px] font-bold shrink-0">
                      {agencyInitials}
                    </span>
                  ) : (
                    <GeooFaviconSvg className="w-4 h-4 shrink-0" />
                  )}
                  <span>{audit.brandName} • {isEn ? 'AI Search Engines & Competition' : 'AI iskalniki in konkurenca'}</span>
                </div>
                <div className="text-[11px] font-mono text-zinc-500">02 / 04</div>
              </div>

              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-zinc-950">
                  {isEn ? 'How AI Search Engines Rank You vs Competitors' : 'Kako vas priporočajo AI iskalniki glede na konkurenco'}
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {isEn
                    ? 'Recommendation rate per AI assistant alongside direct competitor share.'
                    : 'Delež odgovorov, v katerih vas predlaga posamezni AI model, in primerjava z glavnimi tekmeci.'}
                </p>
              </div>

              {/* Dual Visual Comparison Charts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 print-avoid-break">
                {/* Chart 1: Engine Breakdown Horizontal Bars */}
                <div className="p-4 rounded-lg border border-zinc-200 bg-white space-y-3 report-panel">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-zinc-950">
                      {isEn ? 'Share by AI Engine' : 'Uspešnost po AI iskalniku'}
                    </h3>
                    <span className="text-[10px] text-zinc-400">
                      {isEn ? 'Rec % (#1 Win %)' : 'Delež (#1 izbira)'}
                    </span>
                  </div>
                  <div className="space-y-3 report-panel-list">
                    {engineStats.map((eng) => (
                      <div key={eng.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-2 font-semibold text-zinc-900">
                            <EngineBrandMark engineId={eng.id} className="w-4 h-4 shrink-0" />
                            <span>{eng.shortName}</span>
                          </span>
                          <span className="font-mono text-[11px] font-bold text-zinc-900 tabular-nums">
                            {eng.som}% <span className="font-normal text-zinc-500">(#1: {eng.winPct}%)</span>
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-zinc-100 overflow-hidden relative">
                          <div
                            style={{ width: `${eng.som}%` }}
                            className="h-full rounded-full bg-zinc-950"
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-zinc-500">
                          <span>{eng.recCount}/{eng.total || 15} {isEn ? 'mentions' : 'priporočil'}</span>
                          <span className={eng.citesSource ? 'text-emerald-700 font-semibold' : 'text-zinc-400'}>
                            {eng.citesSource
                              ? (isEn ? 'Links to domain' : 'Navaja URL povezavo')
                              : (isEn ? 'Text mention only' : 'Brez URL povezave')}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Chart 2: Competitor Leaderboard Visual Bars */}
                <div className="p-4 rounded-lg border border-zinc-200 bg-white space-y-3 report-panel">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-zinc-950">
                      {audit.brandName} vs {isEn ? 'Competitors' : 'konkurenca'}
                    </h3>
                    <span className="text-[10px] text-zinc-400">{isEn ? 'Recommendation Share (%)' : 'Delež priporočil (%)'}</span>
                  </div>
                  <div className="space-y-3 report-panel-list">
                    {competitorChartRows.map((row) => (
                      <div key={row.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className={row.isTarget ? 'font-bold text-zinc-950' : 'font-medium text-zinc-700'}>
                            {row.name}
                            {row.isTarget && (
                              <span className="ml-1.5 text-[10px] font-semibold text-emerald-700">
                                ({isEn ? 'You' : 'Vi'})
                              </span>
                            )}
                          </span>
                          <span className={`font-mono text-[11px] font-bold tabular-nums ${row.isTarget ? 'text-emerald-700' : 'text-zinc-800'}`}>
                            {row.shareOfModel}%
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-zinc-100 overflow-hidden">
                          <div
                            style={{ width: `${row.shareOfModel}%` }}
                            className={`h-full rounded-full ${row.isTarget ? 'bg-emerald-600' : 'bg-zinc-400'}`}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-zinc-500">
                          <span>{row.count}x {isEn ? 'recommended' : 'priporočil'}</span>
                          <span>
                            {row.bestPosition ? `#${row.bestPosition} ${isEn ? 'best rank' : 'najvišje mesto'}` : (isEn ? 'Mentioned' : 'Omemba')}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Query Intent Breakdown */}
              <div className="space-y-2 print-avoid-break">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  {isEn ? `Query Intent Breakdown (${totalMeasurable} Answers)` : `Razdelitev po namenu poizvedb (${totalMeasurable} odgovorov)`}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 report-compact-grid">
                  {intentBreakdownRows.map((row) => (
                    <div key={row.intent} className="p-2.5 rounded-lg border border-zinc-200 bg-white">
                      <div className="flex items-center justify-between text-[11px] gap-2 mb-1">
                        <span className="font-bold text-zinc-950 truncate">{row.label}</span>
                        <span className={`font-mono font-bold tabular-nums ${row.presencePct >= 60 ? 'text-emerald-700' : row.presencePct >= 40 ? 'text-zinc-900' : 'text-rose-700'}`}>
                          {row.presencePct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden mb-1">
                        <div
                          style={{ width: `${row.presencePct}%` }}
                          className={`h-full rounded-full ${row.presencePct >= 60 ? 'bg-emerald-600' : 'bg-zinc-900'}`}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-zinc-500">
                        <span>{row.total} {isEn ? 'answers' : 'odgovorov'}</span>
                        <span>
                          {row.topCompetitor
                            ? `${isEn ? 'Rival:' : 'Tekmec:'} ${row.topCompetitor}`
                            : (isEn ? 'Steady presence' : 'Stabilna prisotnost')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sample Customer Queries */}
              <div className="space-y-2 print-avoid-break">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  {isEn ? 'Real Customer Queries Tested' : 'Primeri testiranih vprašanj kupcev'}
                </h3>
                <div className="border border-zinc-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs border-collapse report-table">
                    <thead>
                      <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-600 text-[10px] uppercase tracking-wider">
                        <th className="p-2 font-semibold w-[50%]">{isEn ? 'Customer Question' : 'Vprašanje kupca'}</th>
                        <th className="p-2 font-semibold w-[16%]">{isEn ? 'Engine' : 'Iskalnik'}</th>
                        <th className="p-2 font-semibold w-[16%] text-center">{isEn ? 'Result' : 'Uvrstitev'}</th>
                        <th className="p-2 font-semibold w-[18%]">{isEn ? 'Competitor Named' : 'Izpostavljen tekmec'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {auditedQueries.map((q, idx) => (
                        <tr key={idx}>
                          <td className="p-2 text-zinc-900 font-medium leading-snug">{q.prompt}</td>
                          <td className="p-2">
                            <span className="inline-flex items-center gap-1.5 text-zinc-700 font-medium text-[11px]">
                              <EngineBrandMark engineId={q.engine} className="w-3.5 h-3.5" />
                              {q.engineLabel}
                            </span>
                          </td>
                          <td className="p-2 text-center">
                            {q.recommended ? (
                              <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-bold">
                                {q.position ? `#${q.position} mesto` : (isEn ? 'Recommended' : 'Priporočeno')}
                              </span>
                            ) : (
                              <span className="inline-block px-2 py-0.5 rounded bg-rose-50 text-rose-800 text-[10px] font-bold">
                                {isEn ? 'Not cited' : 'Odsotno'}
                              </span>
                            )}
                          </td>
                          <td className="p-2 text-zinc-600 text-[11px]">{q.topCompetitor}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Verbatim AI Answer Excerpts */}
              {aiAnswerExcerpts.length > 0 && (
                <div className="space-y-2 print-avoid-break">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    {isEn ? 'What AI Actually Says About You' : 'Kaj AI dejansko pove o vas (dobesedni izseki)'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 report-compact-grid">
                    {aiAnswerExcerpts.map((ex, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-lg border border-zinc-200 border-l-4 bg-zinc-50/70 space-y-1.5 ${
                          ex.recommended ? 'border-l-emerald-600' : 'border-l-rose-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-zinc-950">
                            <EngineBrandMark engineId={ex.engine} className="w-3.5 h-3.5" />
                            {ex.engineLabel}
                          </span>
                          {ex.recommended ? (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-bold">
                              {ex.position ? `#${ex.position} mesto` : (isEn ? 'Recommended' : 'Priporočeno')}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 text-[10px] font-bold">
                              {ex.topCompetitor ? `${isEn ? 'Absent' : 'Odsotno'} • ${ex.topCompetitor}` : (isEn ? 'Absent' : 'Odsotno')}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-semibold text-zinc-500 leading-snug">{ex.prompt}</div>
                        <blockquote className="text-[11px] text-zinc-900 italic leading-snug">
                          »{ex.excerpt}«
                        </blockquote>
                        <div className="text-[10px] text-zinc-600">{ex.takeaway}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 mt-4 border-t border-zinc-200 flex items-center justify-between text-[10px] text-zinc-500 report-footer">
              <span>{audit.brandName} • {isEn ? 'Engines & Competition' : 'AI iskalniki in konkurenca'}</span>
              <span>{agencyTitle}</span>
            </div>
          </section>

          {/* ==================== STRAN 3 ==================== */}
          <section className="dossier-page p-6 sm:p-8 rounded-xl border border-zinc-200 bg-white print:min-h-0 flex flex-col justify-between min-h-[266mm]">
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-700">
                  {agencySettings?.agencyLogoUrl && !agencyLogoFailed ? (
                    <img src={agencySettings.agencyLogoUrl} alt={agencyTitle} className="h-4 w-auto object-contain" />
                  ) : hasCustomAgencyName ? (
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-zinc-900 text-white text-[8px] font-bold shrink-0">
                      {agencyInitials}
                    </span>
                  ) : (
                    <GeooFaviconSvg className="w-4 h-4 shrink-0" />
                  )}
                  <span>{audit.brandName} • {isEn ? 'Cited Sources & Website Benchmarks' : 'Viri podatkov in pripravljenost strani'}</span>
                </div>
                <div className="text-[11px] font-mono text-zinc-500">03 / 04</div>
              </div>

              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-zinc-950">
                  {isEn ? 'Where AI Pulls Information & Readiness Benchmarks' : 'Iz katerih virov AI črpa podatke in pripravljenost strani'}
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {isEn
                    ? 'External portals shaping AI answers alongside your site vs target benchmarks.'
                    : 'Zunanji portali, ki oblikujejo AI odgovore, ter primerjava pripravljenosti proti ciljni normi (navpična črta).'}
                </p>
              </div>

              {/* Chart 3: Top Cited Domains + Business Takeaway */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 print-avoid-break">
                <div className="p-4 rounded-lg border border-zinc-200 bg-white space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-zinc-950">
                      {isEn ? 'Most Cited Domains' : 'Najpogosteje citirani viri'}
                    </h3>
                    <span className="text-[10px] text-zinc-400">{isEn ? 'Citations' : 'Št. citatov'}</span>
                  </div>
                  <div className="space-y-2.5">
                    {topSources.map((src) => {
                      const pct = Math.round((src.count / maxSourceCount) * 100);
                      const isOwn = src.domain.includes(cleanDomain);
                      return (
                        <div key={src.domain} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className={isOwn ? 'font-bold text-emerald-700' : 'font-semibold text-zinc-900'}>
                              {src.domain}{' '}
                              <span className="font-normal text-zinc-500 text-[10px]">
                                ({formatSourceCategoryLabel(src.category, isEn)})
                              </span>
                            </span>
                            <span className="font-mono font-bold text-zinc-800 tabular-nums">{src.count}x</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                            <div
                              style={{ width: `${pct}%` }}
                              className={`h-full rounded-full ${isOwn ? 'bg-emerald-600' : 'bg-zinc-800'}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="p-4 rounded-lg border border-zinc-200 bg-zinc-50 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="text-xs font-bold text-zinc-950 mb-1.5">
                      {isEn ? `What This Means for ${audit.brandName}` : `Kaj to pomeni za ${audit.brandName}`}
                    </div>
                    <p className="text-xs text-zinc-700 leading-relaxed">
                      {formattedGapSummary}
                    </p>
                  </div>
                  <div className="pt-2.5 border-t border-zinc-200 flex items-center gap-1.5 text-[11px] font-semibold text-zinc-900">
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-zinc-600" />
                    <span>
                      {isEn
                        ? 'Next PR focus: strengthen expert presence on top-cited industry sources.'
                        : 'Naslednji korak: okrepiti strokovne objave na najpogosteje citiranih panožnih portalih.'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Chart 4: Dual-Column Visual Benchmark Bars */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 print-avoid-break">
                <div className="p-4 rounded-lg border border-zinc-200 bg-white space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-zinc-950">
                      {isEn ? 'Website Readiness vs Target' : 'Urejenost strani vs ciljna norma'}
                    </h3>
                    <span className="text-[10px] text-zinc-400">| = {isEn ? 'Target' : 'Norma'}</span>
                  </div>
                  <div className="space-y-2">
                    {technicalCategories.map((item) => {
                      const pass = item.score >= item.benchmark;
                      const barClass = pass ? 'bg-emerald-600' : item.score >= 50 ? 'bg-zinc-800' : 'bg-rose-600';
                      return (
                        <div key={item.label} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-zinc-800 font-medium">{item.label}</span>
                            <span className="font-mono font-bold tabular-nums text-zinc-900">
                              {item.score}% <span className="font-normal text-zinc-400">/ {item.benchmark}%</span>
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-zinc-100 relative overflow-hidden">
                            <div style={{ width: `${item.score}%` }} className={`h-full rounded-full ${barClass}`} />
                            <div
                              style={{ left: `${item.benchmark}%` }}
                              className="absolute top-0 bottom-0 w-0.5 bg-zinc-950/70"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="p-4 rounded-lg border border-zinc-200 bg-white space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-zinc-950">
                      {isEn ? 'AI Visibility Signals vs Target' : 'Moč v AI odgovorih vs ciljna norma'}
                    </h3>
                    <span className="text-[10px] text-zinc-400">| = {isEn ? 'Target' : 'Norma'}</span>
                  </div>
                  <div className="space-y-2">
                    {visibilityCategories.map((item) => {
                      const pass = item.score >= item.benchmark;
                      const barClass = pass ? 'bg-emerald-600' : item.score >= 50 ? 'bg-zinc-800' : 'bg-rose-600';
                      return (
                        <div key={item.label} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-zinc-800 font-medium">{item.label}</span>
                            <span className="font-mono font-bold tabular-nums text-zinc-900">
                              {item.score}% <span className="font-normal text-zinc-400">/ {item.benchmark}%</span>
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-zinc-100 relative overflow-hidden">
                            <div style={{ width: `${item.score}%` }} className={`h-full rounded-full ${barClass}`} />
                            <div
                              style={{ left: `${item.benchmark}%` }}
                              className="absolute top-0 bottom-0 w-0.5 bg-zinc-950/70"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* AI Crawler Accessibility */}
              <div className="space-y-2 print-avoid-break">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  {isEn ? 'Live AI Search Crawler Access' : 'Dostopnost strani za AI iskalne robote'}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {probesToShow.map((probe) => (
                    <div key={probe.botName} className="p-2.5 rounded-lg border border-zinc-200 bg-zinc-50/70">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold text-[11px] text-zinc-950 truncate">{probe.botName}</span>
                        {probe.isAccessible ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5 tabular-nums">
                        HTTP {probe.httpStatus} • {probe.latencyMs} ms
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 mt-4 border-t border-zinc-200 flex items-center justify-between text-[10px] text-zinc-500">
              <span>{audit.brandName} • {isEn ? 'Sources & Benchmarks' : 'Viri in pripravljenost'}</span>
              <span>{agencyTitle}</span>
            </div>
          </section>

          {/* ==================== STRAN 4 ==================== */}
          <section className="dossier-page p-6 sm:p-8 rounded-xl border border-zinc-200 bg-white print:min-h-0 flex flex-col justify-between min-h-[266mm]">
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-700">
                  {agencySettings?.agencyLogoUrl && !agencyLogoFailed ? (
                    <img src={agencySettings.agencyLogoUrl} alt={agencyTitle} className="h-4 w-auto object-contain" />
                  ) : hasCustomAgencyName ? (
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-zinc-900 text-white text-[8px] font-bold shrink-0">
                      {agencyInitials}
                    </span>
                  ) : (
                    <GeooFaviconSvg className="w-4 h-4 shrink-0" />
                  )}
                  <span>{audit.brandName} • {isEn ? '30-Day Action Plan' : 'Akcijski načrt izboljšav'}</span>
                </div>
                <div className="text-[11px] font-mono text-zinc-500">04 / 04</div>
              </div>

              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-zinc-950">
                  {isEn ? '30-Day Priority Roadmap & Technical Brief' : '30-dnevni načrt izboljšav in tehnični povzetek'}
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {isEn
                    ? 'Ordered by impact on AI recommendations, plus a developer reference summary.'
                    : 'Konkretni koraki za marketinško in spletno ekipo, razvrščeni po pričakovanem učinku.'}
                </p>
              </div>

              {/* Action Roadmap Table */}
              <div className="border border-zinc-200 rounded-lg overflow-hidden print-avoid-break">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-600 text-[10px] uppercase tracking-wider">
                      <th className="p-2.5 font-semibold w-[6%]">#</th>
                      <th className="p-2.5 font-semibold w-[58%]">{isEn ? 'Recommended Action' : 'Ukrep in razlaga'}</th>
                      <th className="p-2.5 font-semibold w-[18%]">{isEn ? 'Area' : 'Področje'}</th>
                      <th className="p-2.5 font-semibold w-[18%] text-right">{isEn ? 'Impact' : 'Vpliv'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {topFourActions.map((fix, i) => (
                      <tr key={i}>
                        <td className="p-2.5 font-bold font-mono text-zinc-950">{i + 1}</td>
                        <td className="p-2.5">
                          <div className="font-bold text-zinc-950">{fix.title}</div>
                          <p className="text-[11px] text-zinc-600 mt-0.5 leading-snug">{fix.action}</p>
                        </td>
                        <td className="p-2.5">
                          <span className="inline-block px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 text-[10px] font-medium">
                            {formatActionCategoryLabel(fix.category, isEn)}
                          </span>
                        </td>
                        <td className="p-2.5 text-right">
                          <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10.5px] font-bold tabular-nums">
                            +{fix.impactPoints} {isEn ? 'pts' : 'točk'}
                          </span>
                          <div className="text-[10px] text-zinc-400 mt-0.5">
                            {formatEffortLabel(fix.effort, isEn)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Clean Website Technical Checklist */}
              <div className="space-y-2 print-avoid-break">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  {isEn ? `Quick Technical Check (${cleanDomain})` : `Hiter tehnični pregled (${cleanDomain})`}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {techChecklist.map((chk) => (
                    <div key={chk.label} className="p-2.5 rounded-lg border border-zinc-200 bg-zinc-50/70">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-zinc-950 truncate">{chk.label}</span>
                        {chk.ok ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        )}
                      </div>
                      <div className="text-[10px] text-zinc-600 mt-1 truncate">{chk.detail}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Compact Developer Reference Snippets */}
              <div className="space-y-2 print-avoid-break">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  {isEn ? 'Developer Reference (robots.txt & Schema.org)' : 'Predloga za spletnega razvijalca (robots.txt in Schema.org)'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="code-box p-3 rounded-lg bg-zinc-50 text-zinc-800 font-mono text-[9px] leading-relaxed border border-zinc-200 whitespace-pre-wrap break-all">
                    {readyRobotsSeo}
                  </div>
                  <div className="code-box p-3 rounded-lg bg-zinc-50 text-zinc-800 font-mono text-[9px] leading-relaxed border border-zinc-200 whitespace-pre-wrap break-all">
                    {readySchemaJson}
                  </div>
                </div>
              </div>

              {/* Restrained Honest Methodology Note */}
              <div className="p-3.5 rounded-lg border border-zinc-200 bg-zinc-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print-avoid-break">
                <div className="space-y-1 flex-1">
                  <p className="text-[10.5px] text-zinc-600 leading-relaxed">
                    <strong className="text-zinc-950">
                      {isEn ? 'Audit Methodology:' : 'Metodologija merjenja:'}
                    </strong>{' '}
                    {isEn
                      ? `Measured directly across ${engineNamesString} using live unbranded customer queries (${totalMeasurable} responses evaluated).`
                      : `Meritve temeljijo na neposrednih ne-brendiranih poizvedbah kupcev v žive AI sisteme (${engineNamesString}). Vzorec: ${totalMeasurable} ovrednotenih odgovorov.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const csv = exportObservationsToCsv(audit);
                      downloadCsvFile(`geo-poizvedbe-${audit.brandName.toLowerCase().replace(/\s+/g, '-')}`, csv);
                    }}
                    className="print:hidden text-[10.5px] font-semibold text-zinc-950 underline hover:text-zinc-700 cursor-pointer"
                  >
                    {isEn
                      ? `Export all ${totalMeasurable} raw queries & AI responses (CSV) →`
                      : `Izvozi vseh ${totalMeasurable} vprašanj in surovih AI odgovorov (CSV) →`}
                  </button>
                </div>
                <div className="text-[10px] font-mono text-zinc-500 sm:text-right shrink-0 tabular-nums">
                  <div className="font-semibold text-zinc-800">ID: {audit.id.slice(0, 18)}</div>
                  <div>{new Date(audit.timestamp).toISOString().slice(0, 10)}</div>
                </div>
              </div>
            </div>

            <div className="pt-3 mt-4 border-t border-zinc-200 flex items-center justify-between text-[10px] text-zinc-500">
              <span>{audit.brandName} • {isEn ? 'Action Plan' : 'Akcijski načrt'}</span>
              <span>{agencyTitle}</span>
            </div>
          </section>

        </div>
      </div>
    </div>
  );
}
