import { CompanyProfile, GEOScoreResult, BrandProfilingResult } from '../types';
import { CopilotChatPayload } from './types';

function extractHostname(urlOrDomain?: string | null): string {
  if (!urlOrDomain) return '';
  return urlOrDomain
    .toLowerCase()
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .split('/')[0]
    .split('?')[0];
}

export function matchAuditToCompany(
  audit: GEOScoreResult,
  company?: Pick<CompanyProfile, 'id' | 'name' | 'domain'> | null,
  targetUrl?: string,
  brandName?: string
): boolean {
  if (company?.id && audit.companyId && audit.companyId === company.id) {
    return true;
  }

  const targetHost = extractHostname(company?.domain || targetUrl);
  const auditHost = extractHostname(audit.targetUrl);
  if (targetHost && auditHost && (auditHost === targetHost || auditHost.endsWith(`.${targetHost}`) || targetHost.endsWith(`.${auditHost}`))) {
    return true;
  }

  const compName = (company?.name || brandName || '').toLowerCase().trim();
  if (compName && compName !== 'znamka' && audit.brandName) {
    const aBrand = audit.brandName.toLowerCase().trim();
    if (aBrand === compName || aBrand.includes(compName) || compName.includes(aBrand)) {
      return true;
    }
  }

  return false;
}

export interface CopilotResolvedContext {
  primaryAudit: GEOScoreResult | null;
  companyAudits: GEOScoreResult[];
  brandName: string;
  targetUrl: string;
  industry: string;
  location: string;
  keywords: string;
  brandProfile: BrandProfilingResult | undefined;
  geoScore: number | string;
  grade: string;
  technicalScore: number | string;
  shareOfModel: number | string;
  factCheckAccuracy: number | string;
  sourcesFormatted: string;
  competitorsFormatted: string;
  gapsFormatted: string;
  actionsFormatted: string;
  observationsFormatted: string;
  observationsSummary: string;
  technicalDetailsFormatted: string;
  companyScanHistoryFormatted: string;
  userPortfolioFormatted: string;
}

export function buildCopilotContext(params: {
  auditSnapshot?: CopilotChatPayload['auditSnapshot'];
  activeCompany?: CompanyProfile | null;
  userAudits: GEOScoreResult[];
  userCompanies: CompanyProfile[];
}): CopilotResolvedContext {
  const { auditSnapshot, activeCompany, userAudits, userCompanies } = params;

  const sortedAudits = [...userAudits].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  // Resolve target company from DB if client sent only companyId / targetUrl
  const effectiveCompany =
    activeCompany ||
    (auditSnapshot?.companyId
      ? userCompanies.find((c) => c.id === auditSnapshot.companyId) || null
      : null) ||
    (auditSnapshot?.targetUrl
      ? userCompanies.find(
          (c) => extractHostname(c.domain) === extractHostname(auditSnapshot.targetUrl)
        ) || null
      : null);

  const rawBrand = auditSnapshot?.brandName || effectiveCompany?.name || '';
  const rawUrl = auditSnapshot?.targetUrl || effectiveCompany?.domain || '';

  const companyAudits =
    effectiveCompany || (rawUrl && rawUrl.trim()) || (rawBrand && rawBrand !== 'Znamka')
      ? sortedAudits.filter((a) => matchAuditToCompany(a, effectiveCompany, rawUrl, rawBrand))
      : [];

  let primaryAudit: GEOScoreResult | null = null;
  if (auditSnapshot?.id) {
    primaryAudit = sortedAudits.find((a) => a.id === auditSnapshot.id) || null;
  }
  if (!primaryAudit && companyAudits.length > 0) {
    primaryAudit = companyAudits[0];
  }
  if (!primaryAudit && !effectiveCompany && !rawUrl && sortedAudits.length > 0) {
    primaryAudit = sortedAudits[0];
  }

  const brandName =
    rawBrand && rawBrand !== 'Znamka'
      ? rawBrand
      : primaryAudit?.brandName || effectiveCompany?.name || 'Znamka';
  const targetUrl = rawUrl || primaryAudit?.targetUrl || effectiveCompany?.domain || '';
  const industry =
    (auditSnapshot as any)?.industry || effectiveCompany?.industry || primaryAudit?.industry || '';
  const location =
    (auditSnapshot as any)?.location || effectiveCompany?.location || primaryAudit?.location || '';
  const kwList =
    ((auditSnapshot as any)?.seoKeywords?.length ? (auditSnapshot as any).seoKeywords : effectiveCompany?.seoKeywords) ||
    [];
  const keywords = Array.isArray(kwList) ? kwList.slice(0, 12).join(', ') : '';

  const brandProfile =
    primaryAudit?.brandProfile ||
    auditSnapshot?.brandProfile ||
    companyAudits.find((a) => a.brandProfile)?.brandProfile;

  const geoScore = primaryAudit?.geoScore ?? auditSnapshot?.geoScore ?? 'N/A';
  const grade = primaryAudit?.grade ?? auditSnapshot?.grade ?? 'N/A';
  const technicalScore =
    primaryAudit?.technicalGeoScore ?? auditSnapshot?.technicalScore ?? 'N/A';
  const shareOfModel = primaryAudit?.shareOfModel ?? auditSnapshot?.shareOfModel ?? 'N/A';
  const factCheckAccuracy =
    primaryAudit?.factCheckReport?.accuracyScore ?? auditSnapshot?.factCheckAccuracy ?? 'N/A';

  const topSources = primaryAudit?.topCitedSources?.length
    ? primaryAudit.topCitedSources.slice(0, 20)
    : auditSnapshot?.topCitedSources || [];
  const sourcesFormatted =
    topSources.length > 0
      ? topSources
          .map(
            (s) =>
              `  - ${s.domain} (${s.count}x priporočilo, kategorija: ${s.category}${s.url ? `, URL: ${s.url}` : ''})`
          )
          .join('\n')
      : '  (Ni zabeleženih zunanjih citiranih virov ali forumov)';

  const leaderboard = primaryAudit?.competitorLeaderboard?.length
    ? primaryAudit.competitorLeaderboard.slice(0, 10)
    : auditSnapshot?.competitorLeaderboard || [];
  const competitorsFormatted =
    leaderboard.length > 0
      ? leaderboard
          .map(
            (c) =>
              `  - ${c.name}${c.domain ? ` (${c.domain})` : ''}: SoM ${c.shareOfModel}%, Najboljša pozicija: #${c.bestPosition ?? 'N/A'}, Zmage: ${c.winRate ?? 0}%, Stopnja stopničk: ${c.podiumRate ?? 0}%`
          )
          .join('\n')
      : auditSnapshot?.topCompetitors?.length
        ? auditSnapshot.topCompetitors.map((c) => `  - ${c}`).join('\n')
        : '  (Ni zaznanih konkurentov)';

  const gaps = primaryAudit?.gaps?.length
    ? primaryAudit.gaps.slice(0, 8)
    : auditSnapshot?.topGaps || [];
  const gapsFormatted =
    gaps.length > 0
      ? gaps
          .map(
            (g) =>
              `  - ${g.category}: trenutno ${g.currentScore} točk (primerjalni benchmark: ${g.benchmarkScore}, vpliv: ${g.potentialImpact})`
          )
          .join('\n')
      : '  (Ni kritičnih vrzeli)';

  const actions = primaryAudit?.actionPlan?.length
    ? primaryAudit.actionPlan.slice(0, 8).map((a) => ({
        title: a.title,
        priority: a.effort || 'medium',
        action: a.action,
      }))
    : auditSnapshot?.topActionPlan || [];
  const actionsFormatted =
    actions.length > 0
      ? actions
          .map((a) => `  - [${a.priority.toUpperCase()}] ${a.title}: ${a.action}`)
          .join('\n')
      : '  (Ni predlaganih ukrepov)';

  // Observations: prefer full DB observations (up to 25 across engines), fall back to snapshot
  let observationsFormatted = '  (Ni vzorčnih opazovanj)';
  if (primaryAudit?.observations && primaryAudit.observations.length > 0) {
    observationsFormatted = primaryAudit.observations
      .slice(0, 25)
      .map((o) => {
        const comps = (o.competitorsFound || []).map((c) => c.name).filter(Boolean);
        const snippet = o.text ? o.text.replace(/\s+/g, ' ').trim().slice(0, 220) : '';
        return `  - [${o.engine}] "${o.promptText}" -> ${o.cited ? `PRIPOROČEN (poz: #${o.position ?? '?'}, sentiment: ${o.sentiment})` : `NI priporočen`}${comps.length ? ` | konkurenti: ${comps.join(', ')}` : ''}${snippet ? `\n    Izsek: "${snippet}..."` : ''}`;
      })
      .join('\n');
  } else if (auditSnapshot?.sampleObservations && auditSnapshot.sampleObservations.length > 0) {
    observationsFormatted = auditSnapshot.sampleObservations
      .map(
        (o) =>
          `  - [${o.engine}] "${o.prompt}" -> ${o.cited ? 'PRIPOROČEN' : 'NI priporočen'}${o.competitors?.length ? ` (zaznani konkurenti: ${o.competitors.join(', ')})` : ''}${o.textSnippet ? `\n    Izsek odgovora modela: "${o.textSnippet}..."` : ''}`
      )
      .join('\n');
  }

  // Technical crawl status from primaryAudit (or latest company audit with crawlResult)
  const crawlAudit = primaryAudit?.crawlResult
    ? primaryAudit
    : companyAudits.find((a) => a.crawlResult) || null;
  let technicalDetailsFormatted = '  (Tehnični pregled še ni na voljo)';
  if (crawlAudit?.crawlResult) {
    const cr = crawlAudit.crawlResult;
    const blockedBots = (cr.aiBotProbes || [])
      .filter((p) => !p.isAccessible || p.isBlockedByWaf || !p.allowedInRobotsTxt)
      .map((p) => `${p.botName} (HTTP ${p.httpStatus}, robots=${p.allowedInRobotsTxt ? 'allow' : 'disallow'}${p.isBlockedByWaf ? ', WAF_BLOCK' : ''})`);
    const allowedBots = (cr.aiBotProbes || [])
      .filter((p) => p.isAccessible && p.allowedInRobotsTxt && !p.isBlockedByWaf)
      .map((p) => p.botName);
    technicalDetailsFormatted = [
      `  - URL preiskave: ${cr.finalUrl || cr.url} (HTTP ${cr.statusCode}, metodologija: ${cr.fetchMethod}, besed: ${cr.wordCount})`,
      `  - llms.txt: ${cr.llmsTxtFound ? `NAJDEN (${cr.llmsTxtUrl})` : 'MANJKA (ni najden)'}${cr.llmsTxtFullFound ? ' | llms-full.txt NAJDEN' : ''}`,
      `  - robots.txt: ${cr.robotsTxt?.found ? `NAJDEN (GPTBot: ${cr.robotsTxt.gptBotAllowed ? 'OK' : 'BLOKIRAN'}, ClaudeBot: ${cr.robotsTxt.claudeBotAllowed ? 'OK' : 'BLOKIRAN'}, PerplexityBot: ${cr.robotsTxt.perplexityBotAllowed ? 'OK' : 'BLOKIRAN'})` : 'NI NAJDEN'}`,
      `  - Schema.org JSON-LD: ${cr.hasSchema ? `DA (${(cr.schemaTypes || []).join(', ') || 'prisoten'})` : 'MANJKA'} | FAQ sekcija: ${cr.hasFaqSection ? 'DA' : 'NE'} | OpenGraph: ${cr.hasOpenGraph ? 'DA' : 'NE'}`,
      allowedBots.length ? `  - Dostopni AI pajki: ${allowedBots.join(', ')}` : '',
      blockedBots.length ? `  - Blokirani / omejeni AI pajki: ${blockedBots.join('; ')}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  // History of ALL scans for the current company/brand
  const scansForHistory = companyAudits.length > 0 ? companyAudits : primaryAudit ? [primaryAudit] : [];
  const companyScanHistoryFormatted =
    scansForHistory.length > 0
      ? scansForHistory
          .slice(0, 20)
          .map((a, idx) => {
            const older = scansForHistory[idx + 1];
            const delta =
              older && typeof older.geoScore === 'number' && typeof a.geoScore === 'number'
                ? Math.round((a.geoScore - older.geoScore) * 10) / 10
                : null;
            const deltaStr = delta !== null ? ` (${delta >= 0 ? `+${delta}` : delta} vs prejšnji)` : '';
            const scanType = a.id.startsWith('mon_') ? 'Dnevni monitoring' : 'Ročni audit';
            const topComps = (a.competitorLeaderboard || [])
              .slice(0, 3)
              .map((c) => `${c.name} ${c.shareOfModel}%`)
              .join(', ');
            const dateStr = (a.timestamp || '').slice(0, 16).replace('T', ' ');
            return `  - [${dateStr}] ${scanType} (${a.id})${a.id === primaryAudit?.id ? ' [TRENUTNO ODPRT]' : ''}: GEO ${a.geoScore}/100 (${a.grade})${deltaStr}, SoM ${a.shareOfModel}%, Tehnična ${a.technicalGeoScore ?? 'N/A'}/100, Citiranost ${a.citationRate}%, Opazovanj: ${a.observations?.length || 0}, Brand Profile: ${a.brandProfile ? 'DA' : 'NE'}${topComps ? ` | Konkurenti: ${topComps}` : ''}`;
          })
          .join('\n')
      : '  (Za to podjetje še ni shranjenih preteklih skenov)';

  // Cross-account portfolio across ALL companies & domains scanned by this user
  const portfolioLines: string[] = [];
  const coveredAuditIds = new Set<string>();

  for (const comp of userCompanies) {
    const compScans = sortedAudits.filter((a) => matchAuditToCompany(a, comp));
    compScans.forEach((a) => coveredAuditIds.add(a.id));
    if (compScans.length === 0) {
      portfolioLines.push(`  - ${comp.name} (${comp.domain}): 0 opravljenih skenov`);
      continue;
    }
    const latest = compScans[0];
    const hasBp = compScans.some((a) => !!a.brandProfile);
    portfolioLines.push(
      `  - ${comp.name} (${comp.domain}${comp.industry ? `, ${comp.industry}` : ''}): ${compScans.length} skenov | Zadnji GEO ${latest.geoScore}/100 (${latest.grade}), SoM ${latest.shareOfModel}%, Brand Profile: ${hasBp ? 'DA' : 'NE'}`
    );
  }

  // Standalone audits without a matching CompanyProfile record
  const standaloneAudits = sortedAudits.filter((a) => !coveredAuditIds.has(a.id));
  const byHost = new Map<string, GEOScoreResult[]>();
  for (const a of standaloneAudits) {
    const key = extractHostname(a.targetUrl) || a.brandName || a.id;
    const list = byHost.get(key) || [];
    list.push(a);
    byHost.set(key, list);
  }
  for (const [host, list] of byHost.entries()) {
    const latest = list[0];
    const hasBp = list.some((a) => !!a.brandProfile);
    portfolioLines.push(
      `  - ${latest.brandName || host} (${latest.targetUrl || host}): ${list.length} skenov | Zadnji GEO ${latest.geoScore}/100 (${latest.grade}), SoM ${latest.shareOfModel}%, Brand Profile: ${hasBp ? 'DA' : 'NE'}`
    );
  }

  const userPortfolioFormatted =
    portfolioLines.length > 0
      ? portfolioLines.slice(0, 25).join('\n')
      : '  (Uporabnik še nima shranjenih podjetij ali analiz)';

  return {
    primaryAudit,
    companyAudits,
    brandName,
    targetUrl,
    industry,
    location,
    keywords,
    brandProfile,
    geoScore,
    grade,
    technicalScore,
    shareOfModel,
    factCheckAccuracy,
    sourcesFormatted,
    competitorsFormatted,
    gapsFormatted,
    actionsFormatted,
    observationsFormatted,
    observationsSummary: primaryAudit?.citationGapSummary || auditSnapshot?.observationsSummary || '',
    technicalDetailsFormatted,
    companyScanHistoryFormatted,
    userPortfolioFormatted,
  };
}
