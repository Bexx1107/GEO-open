'use client';

import React, { useState } from 'react';
import { TechnicalGeoAudit, CrawlResult, TechnicalAuditPillar, AIBotProbeResult } from '@/lib/types';
import {
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  FileCode,
  Bot,
  Database,
  HelpCircle,
  Layers,
  Copy,
  Check,
  Sparkles,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface TechnicalAuditTabProps {
  technicalAudit?: TechnicalGeoAudit;
  crawlResult?: CrawlResult;
  brandName: string;
}

export function TechnicalAuditTab({
  technicalAudit,
  crawlResult,
  brandName,
}: TechnicalAuditTabProps) {
  const [filter, setFilter] = useState<'all' | 'pass' | 'warn_fail'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [botCategoryFilter, setBotCategoryFilter] = useState<string>('all');
  const [expandedPillars, setExpandedPillars] = useState<Record<string, boolean>>({
    bot_access: true,
    crawl_indexability: true,
    llms_txt: true,
  });

  if (!technicalAudit) {
    return (
      <div className="p-8 text-center text-slate-500 ">
        Tehnični podatki za to analizo niso na voljo.
      </div>
    );
  }

  const toggleExpand = (id: string) => {
    setExpandedPillars((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copySnippet = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const pillars = technicalAudit.pillars || [];
  const filteredPillars = pillars.filter((p) => {
    if (filter === 'pass') return p.status === 'pass';
    if (filter === 'warn_fail') return p.status === 'warn' || p.status === 'fail';
    return true;
  });

  const getPillarIcon = (id: string) => {
    switch (id) {
      case 'bot_access':
        return <Bot className="w-4 h-4 text-blue-500" />;
      case 'crawl_indexability':
      case 'llms_txt':
        return <FileCode className="w-4 h-4 text-indigo-500" />;
      case 'rag_purity':
        return <Layers className="w-4 h-4 text-teal-500" />;
      case 'aeo_structure':
        return <HelpCircle className="w-4 h-4 text-amber-500" />;
      case 'fact_density':
        return <Database className="w-4 h-4 text-purple-500" />;
      case 'schema_entities':
        return <Sparkles className="w-4 h-4 text-emerald-500" />;
      default:
        return <ShieldCheck className="w-4 h-4 text-blue-500" />;
    }
  };

  // Grade badge formatting
  const getGradeCol = (score: number) => {
    if (score >= 80) return 'text-emerald-700  bg-emerald-50  border-emerald-200 ';
    if (score >= 60) return 'text-blue-700  bg-blue-50  border-blue-200 ';
    if (score >= 40) return 'text-amber-700  bg-amber-50  border-amber-200 ';
    return 'text-rose-700  bg-rose-50  border-rose-200 ';
  };

  return (
    <div className="space-y-6">
      {/* Hero Overview Card - Lighthouse Style */}
      <div className="surface-card p-6 rounded-2xl border border-zinc-200/80  shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-zinc-200/80 ">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-2 px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-700  text-xs font-bold font-mono border border-blue-500/20">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600 " />
              <span>PAGE SPEED INSIGHTS ZA GEO • ON-PAGE AUDIT</span>
            </div>
            <h2 className="text-xl font-bold text-zinc-900  tracking-tight">
              Tehnična pripravljenost za AI pajke & RAG sisteme
            </h2>
            <p className="text-xs text-zinc-500  max-w-2xl leading-relaxed">
              Celovita analiza tehničnih temeljev vaše spletne strani za AI iskalnike (OpenAI, Anthropic, Google, Perplexity). 
              Stran, ki jo AI pajki zlahka preberejo in razumejo, dosega bistveno večjo citiranost v generativnih odgovorih.
            </p>
          </div>

          {/* Big Gauge */}
          <div className="flex items-center space-x-4 pr-2">
            <div className="relative w-24 h-24 flex-shrink-0 flex items-center justify-center">
              <svg className="w-24 h-24 transform -rotate-90" viewBox="0 0 96 96">
                <circle cx="48" cy="48" r="38" strokeWidth="5" className="stroke-zinc-100  fill-none" />
                <circle
                  cx="48"
                  cy="48"
                  r="38"
                  strokeWidth="5"
                  strokeDasharray={2 * Math.PI * 38}
                  strokeDashoffset={2 * Math.PI * 38 - (technicalAudit.overallScore / 100) * (2 * Math.PI * 38)}
                  strokeLinecap="round"
                  className={`fill-none transition-all duration-1000 ease-out ${
                    technicalAudit.overallScore >= 80 ? 'stroke-emerald-500' : technicalAudit.overallScore >= 60 ? 'stroke-blue-500' : 'stroke-amber-500'
                  }`}
                />
              </svg>
              <div className="absolute flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-black text-zinc-900  font-mono tracking-tight">
                  {technicalAudit.overallScore}
                </span>
                <span className="text-[10px] text-zinc-400 font-semibold -mt-0.5">/ 100</span>
              </div>
            </div>

            <div>
              <span className={`text-xs px-2.5 py-1 rounded-md border font-bold ${getGradeCol(technicalAudit.overallScore)}`}>
                Razred {technicalAudit.grade}
              </span>
              <div className="text-[11px] text-zinc-500  mt-1 font-medium">
                {technicalAudit.overallScore >= 80
                  ? 'Odlična tehnična GEO osnova'
                  : technicalAudit.overallScore >= 60
                  ? 'Dobra osnova z nekaj pomanjkljivostmi'
                  : 'Potrebne so tehnične optimizacije'}
              </div>
              <div className="mt-2">
                {crawlResult?.fetchMethod === 'firecrawl_api' ? (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium bg-zinc-100 text-zinc-700 border border-zinc-200/80">
                    Zajem: Firecrawl API (JS Rendered)
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-medium text-zinc-500  bg-zinc-100  border border-zinc-200/60 ">
                    <span>Zajem: Neposredni klic</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 6 Quick Metrics Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <div className="p-3.5 rounded-xl border border-zinc-200/80  bg-zinc-50/60  space-y-1">
            <div className="text-[10px] sm:text-[11px] font-mono text-zinc-400  uppercase tracking-wider">AI Pajki (WAF)</div>
            <div className="text-base font-bold text-zinc-900  font-mono">
              {technicalAudit.botProbes.filter((p) => p.isAccessible && !p.isBlockedByWaf).length} / {technicalAudit.botProbes.length || 4}
            </div>
            <div className="text-[10px] text-emerald-600  flex items-center space-x-1 font-mono">
              <CheckCircle2 className="w-3 h-3" />
              <span>Dostop odprt</span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-zinc-200/80  bg-zinc-50/60  space-y-1">
            <div className="text-[10px] sm:text-[11px] font-mono text-zinc-400  uppercase tracking-wider">Sitemap &amp; Hitrost</div>
            <div className="text-base font-bold text-zinc-900  font-mono">
              {crawlResult?.sitemap?.found ? 'Sitemap OK' : 'Brez sitemap'}
            </div>
            <div className={`text-[10px] font-mono ${crawlResult?.sitemap?.found ? 'text-emerald-600 ' : 'text-amber-600'} flex items-center space-x-1`}>
              {crawlResult?.sitemap?.found ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
              <span>{crawlResult?.fetchTimeMs ? `TTFB ${(crawlResult.fetchTimeMs / 1000).toFixed(1)}s` : 'Indeksacija'}</span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-zinc-200/80  bg-zinc-50/60  space-y-1">
            <div className="text-[10px] sm:text-[11px] font-mono text-zinc-400  uppercase tracking-wider">RAG Čistoča</div>
            <div className="text-base font-bold text-zinc-900  font-mono">
              {technicalAudit.ragCleanRatio}%
            </div>
            <div className="text-[10px] text-zinc-400 font-mono">
              Besedilo / HTML
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-zinc-200/80  bg-zinc-50/60  space-y-1">
            <div className="text-[10px] sm:text-[11px] font-mono text-zinc-400  uppercase tracking-wider">Fakturna gostota</div>
            <div className="text-base font-bold text-zinc-900  font-mono">
              {technicalAudit.factCount} dejstev
            </div>
            <div className="text-[10px] text-zinc-400 font-mono">
              {technicalAudit.factDensityRatio} / 100 besed
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-zinc-200/80  bg-zinc-50/60  space-y-1">
            <div className="text-[10px] sm:text-[11px] font-mono text-zinc-400  uppercase tracking-wider">Schema Entitete</div>
            <div className="text-base font-bold text-zinc-900  font-mono">
              {technicalAudit.schemaTypes.length} shem
            </div>
            <div className="text-[10px] text-zinc-400 font-mono">
              {technicalAudit.sameAsLinks.length} sameAs povezav
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-zinc-200/80  bg-zinc-50/60  space-y-1">
            <div className="text-[10px] sm:text-[11px] font-mono text-zinc-400  uppercase tracking-wider">Jasni odgovori</div>
            <div className="text-base font-bold text-zinc-900  font-mono">
              {technicalAudit.directAnswerRatio}%
            </div>
            <div className="text-[10px] text-zinc-400 font-mono">
              Q&A Struktura
            </div>
          </div>
        </div>
      </div>

      {/* 21 AI Crawler Crawlability Checker */}
      {technicalAudit.botProbes.length > 0 && (() => {
        const probes = technicalAudit.botProbes;
        const serverAllowedCount = probes.filter((p) => p.isAccessible && !p.isBlockedByWaf).length;
        
        const isBotAllowedByRobots = (botName: string) => {
          if (crawlResult?.robotsTxt?.botDetails && crawlResult.robotsTxt.botDetails[botName] !== undefined) {
            return crawlResult.robotsTxt.botDetails[botName];
          }
          if (crawlResult?.robotsTxt?.allBotsDisallowed) return false;
          return true;
        };

        const robotsAllowedCount = probes.filter((p) => isBotAllowedByRobots(p.botName)).length;

        const categories = ['all', 'OpenAI', 'Anthropic', 'Google', 'Perplexity', 'Meta', 'Apple', 'Other'];

        const filteredBots = probes.filter((bot) => {
          if (botCategoryFilter === 'all') return true;
          const cat = bot.category || 'Other';
          if (botCategoryFilter === 'Other') {
            return !['OpenAI', 'Anthropic', 'Google', 'Perplexity', 'Meta', 'Apple'].includes(cat);
          }
          return cat.toLowerCase() === botCategoryFilter.toLowerCase();
        });

        return (
          <div className="surface-card p-6 space-y-5 rounded-2xl border border-zinc-200/80  shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-200/80 ">
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <span className="p-1 rounded-md bg-blue-500/10 text-blue-600 ">
                    <Bot className="w-4 h-4" />
                  </span>
                  <h3 className="text-base font-bold text-zinc-900  tracking-tight">
                    Crawlability Checker
                  </h3>
                </div>
                <p className="text-xs text-zinc-500  max-w-2xl leading-relaxed">
                  See which AI search engine crawlers can access your site. We check both your server&apos;s direct response (Server Access) and your robots.txt file to determine if crawlers are allowed or blocked.
                </p>
              </div>

              <div className="flex items-center space-x-2 text-xs font-mono">
                <span className="px-2.5 py-1 rounded-lg bg-zinc-100  border border-zinc-200  text-zinc-700  font-semibold">
                  {probes.length} AI Crawlers Checked
                </span>
              </div>
            </div>

            {/* 2 Summary Cards: Server Access Check & Robots.txt Check (Image 3) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-zinc-200/80  bg-zinc-50/60  space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-900  uppercase tracking-wider font-mono">
                    Server Access Check
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                    serverAllowedCount === probes.length
                      ? 'bg-emerald-500/10 text-emerald-600  border border-emerald-500/20'
                      : 'bg-amber-500/10 text-amber-600  border border-amber-500/20'
                  }`}>
                    {serverAllowedCount} / {probes.length} Allowed
                  </span>
                </div>
                <p className="text-xs text-zinc-500  leading-relaxed">
                  Direct connection check from AI crawlers. Passing (Allow) means your server lets the crawler access your site without being blocked by firewalls, Cloudflare WAF, or IP security filters.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-zinc-200/80  bg-zinc-50/60  space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-900  uppercase tracking-wider font-mono">
                    Robots.txt Check
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                    robotsAllowedCount === probes.length
                      ? 'bg-emerald-500/10 text-emerald-600  border border-emerald-500/20'
                      : 'bg-amber-500/10 text-amber-600  border border-amber-500/20'
                  }`}>
                    {robotsAllowedCount} / {probes.length} Allowed
                  </span>
                </div>
                <p className="text-xs text-zinc-500  leading-relaxed">
                  Rule check in your robots.txt file. Passing (Allow) means your robots.txt file permits the crawler to access and index your site&apos;s content.
                </p>
              </div>
            </div>

            {/* Agency IT Advisory Banner for Cloudflare Verified Bots */}
            {probes.some((p) => p.verifiedBotRuleRecommended || (p.isCloudflare && (p.isBlockedByWaf || !p.isAccessible))) && (
              <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-700 ">
                      <ShieldAlert className="w-4 h-4" />
                    </div>
                    <h4 className="text-xs font-bold font-mono text-zinc-900  uppercase tracking-wider">
                      Agencijsko IT priporočilo: Nastavitev Cloudflare za AI modele
                    </h4>
                  </div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-800  border border-amber-500/30">
                    Visoka prioriteta za real-time AI
                  </span>
                </div>
                <p className="text-xs text-zinc-600  leading-relaxed">
                  Spletna stran uporablja <strong>Cloudflare WAF</strong>. Pravila v <code className="px-1.5 py-0.5 rounded bg-zinc-200/80  text-[11px] font-mono">robots.txt</code> pravilno dovoljujejo AI pajke, vendar Cloudflare samodejno izziva ali blokira zahteve z AI User-Agenti, če ne prihajajo iz potrjenih uradnih IP naslovov.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
                  <div className="p-3 rounded-lg bg-white/70  border border-amber-500/20 space-y-1">
                    <div className="font-bold text-zinc-900  flex items-center space-x-1.5">
                      <span className="w-4 h-4 rounded-full bg-amber-500/20 text-amber-700  flex items-center justify-center text-[10px] font-mono">1</span>
                      <span>Cloudflare Dashboard</span>
                    </div>
                    <p className="text-[11px] text-zinc-500 ">Prijavite se v Cloudflare &gt; izberite domeno &gt; <strong>Security</strong> &gt; <strong>Bots</strong>.</p>
                  </div>
                  <div className="p-3 rounded-lg bg-white/70  border border-amber-500/20 space-y-1">
                    <div className="font-bold text-zinc-900  flex items-center space-x-1.5">
                      <span className="w-4 h-4 rounded-full bg-amber-500/20 text-amber-700  flex items-center justify-center text-[10px] font-mono">2</span>
                      <span>Vklop Verified Bots</span>
                    </div>
                    <p className="text-[11px] text-zinc-500 ">Vklopite stikalo <strong>»Allow Verified Bots«</strong> (OpenAI, Google, Bing, Perplexity).</p>
                  </div>
                  <div className="p-3 rounded-lg bg-white/70  border border-amber-500/20 space-y-1">
                    <div className="font-bold text-zinc-900  flex items-center space-x-1.5">
                      <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-700  flex items-center justify-center text-[10px] font-mono">✓</span>
                      <span>Rezultat za GEO</span>
                    </div>
                    <p className="text-[11px] text-zinc-500 ">ChatGPT Search in Perplexity lahko v živo berejo vsebino in citirajo vašo stran ob vprašanjih kupcev.</p>
                  </div>
                </div>
              </div>
            )}

            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-xs text-zinc-400 mr-1 font-mono">Ecosystem:</span>
              {categories.map((cat) => {
                const count = cat === 'all'
                  ? probes.length
                  : probes.filter((p) => {
                      const c = p.category || 'Other';
                      if (cat === 'Other') return !['OpenAI', 'Anthropic', 'Google', 'Perplexity', 'Meta', 'Apple'].includes(c);
                      return c.toLowerCase() === cat.toLowerCase();
                    }).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setBotCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      botCategoryFilter === cat
                        ? 'bg-zinc-900 text-white   border-zinc-900  shadow-2xs'
                        : 'bg-white  text-zinc-600  border-zinc-200  hover:border-zinc-300 '
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>

            {/* 21 Bots Responsive Table */}
            <div className="overflow-x-auto rounded-xl border border-zinc-200/80 ">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-zinc-100/70  border-b border-zinc-200/80  text-zinc-600  font-mono">
                    <th className="py-2.5 px-4 font-semibold">AI Crawler</th>
                    <th className="py-2.5 px-3 font-semibold">Ecosystem</th>
                    <th className="py-2.5 px-4 font-semibold">Server Access (WAF)</th>
                    <th className="py-2.5 px-4 font-semibold">Robots.txt</th>
                    <th className="py-2.5 px-4 font-semibold">Latency / Diagnostic</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/60  bg-white/40 ">
                  {filteredBots.map((bot, idx) => {
                    const isServerAllow = bot.isAccessible && !bot.isBlockedByWaf;
                    const isRobotsAllow = isBotAllowedByRobots(bot.botName);
                    const isCloudflareChallenge = !isServerAllow && (bot.isCloudflare || bot.wafType === 'cloudflare') && isRobotsAllow;

                    return (
                      <tr key={idx} className="hover:bg-zinc-50/80  transition-colors">
                        <td className="py-3 px-4 font-semibold text-zinc-900  font-mono">
                          {bot.botName}
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-medium bg-zinc-100  text-zinc-600  border border-zinc-200 ">
                            {bot.category || 'Other'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {isServerAllow ? (
                            <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold font-mono bg-emerald-500/10 text-emerald-700  border border-emerald-500/20">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Allow (200)</span>
                            </span>
                          ) : isCloudflareChallenge ? (
                            <span
                              className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold font-mono bg-amber-500/10 text-amber-700  border border-amber-500/20 cursor-help"
                              title="Cloudflare WAF izziva neoverjene poizvedbe. Preverite 'Allow Verified Bots' v Cloudflare."
                            >
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>Cloudflare WAF</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold font-mono bg-rose-500/10 text-rose-700  border border-rose-500/20">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Blocked</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold font-mono ${
                            isRobotsAllow
                              ? 'bg-emerald-500/10 text-emerald-700  border border-emerald-500/20'
                              : 'bg-rose-500/10 text-rose-700  border border-rose-500/20'
                          }`}>
                            {isRobotsAllow ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                            <span>{isRobotsAllow ? 'Allow' : 'Blocked'}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 text-zinc-500  font-mono text-[11px]">
                          <div className="flex items-center space-x-2">
                            <span className={isCloudflareChallenge ? 'text-amber-600  font-bold' : ''}>
                              {bot.httpStatus ? `HTTP ${bot.httpStatus}` : 'Timeout'}
                            </span>
                            <span>•</span>
                            <span>{bot.latencyMs}ms</span>
                          </div>
                          {bot.diagnosticNote && (
                            <div className="text-[10px] text-zinc-400  truncate max-w-xs mt-0.5" title={bot.diagnosticNote}>
                              {bot.diagnosticNote}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="p-1 rounded-xl bg-zinc-100  border border-zinc-200/80  shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] flex items-center space-x-1">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              filter === 'all'
                ? 'bg-white  text-zinc-900  shadow-xs border border-zinc-200/80 '
                : 'text-zinc-500  hover:text-zinc-900  hover:bg-zinc-200/40 '
            }`}
          >
            Vsi stebri ({pillars.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('warn_fail')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              filter === 'warn_fail'
                ? 'bg-white  text-amber-600  shadow-xs border border-zinc-200/80 '
                : 'text-zinc-500  hover:text-zinc-900  hover:bg-zinc-200/40 '
            }`}
          >
            Pomanjkljivosti ({pillars.filter((p) => p.status !== 'pass').length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('pass')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              filter === 'pass'
                ? 'bg-white  text-emerald-600  shadow-xs border border-zinc-200/80 '
                : 'text-zinc-500  hover:text-zinc-900  hover:bg-zinc-200/40 '
            }`}
          >
            Uspešni ({pillars.filter((p) => p.status === 'pass').length})
          </button>
        </div>

        <span className="text-zinc-400  text-xs font-mono">
          Uteženo točkovanje za RAG & LLM pajke
        </span>
      </div>

      {/* Pillars Breakdown List */}
      <div className="space-y-3">
        {filteredPillars.map((pillar) => {
          const isExpanded = !!expandedPillars[pillar.id];

          return (
            <div
              key={pillar.id}
              className="surface-card p-5 rounded-xl border border-zinc-200/80  hover:border-zinc-300  transition-all space-y-4"
            >
              {/* Header */}
              <div
                className="flex items-center justify-between cursor-pointer select-none"
                onClick={() => toggleExpand(pillar.id)}
              >
                <div className="flex items-center space-x-3">
                  <div className="p-2 rounded-lg bg-zinc-100  border border-zinc-200/60  flex-shrink-0">
                    {getPillarIcon(pillar.id)}
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h4 className="text-sm font-bold text-zinc-900 ">
                        {pillar.title}
                      </h4>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-100  text-zinc-500  font-mono">
                        Utež: {Math.round(pillar.weight * 100)}%
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500  mt-0.5">
                      {pillar.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <div className="text-right">
                    <span className="text-lg font-black font-mono text-zinc-900 ">
                      {pillar.score}
                    </span>
                    <span className="text-xs text-zinc-400 font-mono"> / 100</span>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center space-x-1 border font-mono ${
                      pillar.status === 'pass'
                        ? 'bg-emerald-500/10 text-emerald-700  border-emerald-500/20'
                        : pillar.status === 'warn'
                        ? 'bg-amber-500/10 text-amber-700  border-amber-500/20'
                        : 'bg-rose-500/10 text-rose-700  border-rose-500/20'
                    }`}
                  >
                    {pillar.status === 'pass' ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Uspešno</span>
                      </>
                    ) : pillar.status === 'warn' ? (
                      <>
                        <AlertTriangle className="w-3 h-3" />
                        <span>Opozorilo</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3 h-3" />
                        <span>Kritično</span>
                      </>
                    )}
                  </span>

                  <button type="button" className="text-zinc-400 hover:text-zinc-600 ">
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Expandable Details */}
              {isExpanded && (
                <div className="pt-3 border-t border-zinc-200/80  space-y-3.5 text-xs">
                  {/* Findings */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-zinc-700  uppercase tracking-wider font-mono">
                      Ugotovitve pregleda:
                    </div>
                    <ul className="space-y-1">
                      {pillar.findings.map((f, fIdx) => (
                        <li key={fIdx} className="flex items-start space-x-2 text-zinc-600 ">
                          <span className="text-blue-500 font-bold mt-0.5">•</span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Recommendation */}
                  <div className="p-3.5 rounded-xl bg-blue-500/[0.05]  border border-blue-500/20 space-y-1 text-zinc-700 ">
                    <div className="font-bold text-blue-900  flex items-center space-x-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-blue-600 " />
                      <span>Priporočeni ukrep za razvijalce:</span>
                    </div>
                    <p className="leading-relaxed">
                      {pillar.recommendation}
                    </p>
                  </div>

                  {/* Ready-to-copy code snippet */}
                  {pillar.codeSnippet && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                        <span>Pripravljena koda za implementacijo:</span>
                        <button
                          type="button"
                          onClick={() => copySnippet(pillar.id, pillar.codeSnippet!)}
                          className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-white  hover:bg-zinc-100  text-zinc-800  border border-zinc-200/90  text-xs font-semibold shadow-2xs transition-all active:scale-[0.98] cursor-pointer"
                        >
                          {copiedId === pillar.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-500" />
                              <span className="text-emerald-600  font-semibold">Kopirano!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Kopiraj kodo</span>
                            </>
                          )}
                        </button>
                      </div>

                      <pre className="p-3.5 rounded-xl bg-zinc-50 text-zinc-900 text-[11px] font-mono overflow-x-auto leading-relaxed border border-zinc-200">
                        {pillar.codeSnippet}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
