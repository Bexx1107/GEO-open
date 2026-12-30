'use client';

import React, { useState } from 'react';
import {
  TechnicalGeoAudit,
  CrawlResult,
  TechnicalAuditPillar,
  AIBotProbeResult,
} from '@/lib/types';
import {
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  FileCode,
  Bot,
  Database,
  HelpCircle,
  Layers,
  Copy,
  Check,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Gauge as GaugeIcon,
  Activity,
} from 'lucide-react';
import { ChartCard } from './ui/chart-card';
import { KpiTile } from './ui/kpi-tile';
import { Gauge } from './ui/gauge';
import { HorizontalBarChart, BarDatum } from './ui/horizontal-bar-chart';
import { DonutChart } from './ui/donut-chart';
import { Heatmap, HeatmapCell } from './ui/heatmap';
import { ClayChip } from './clay/clay-chip';
import { ClayButton } from './clay/clay-button';
import { CHART_COLORS, scoreColor } from '@/lib/chart-theme';

interface TechnicalDashboardProps {
  technicalAudit?: TechnicalGeoAudit;
  crawlResult?: CrawlResult;
  brandName: string;
}

const PILLAR_ICONS: Record<string, React.ReactNode> = {
  bot_access: <Bot className="h-4 w-4" />,
  llms_txt: <FileCode className="h-4 w-4" />,
  rag_purity: <Layers className="h-4 w-4" />,
  aeo_structure: <HelpCircle className="h-4 w-4" />,
  fact_density: <Database className="h-4 w-4" />,
  schema_entities: <Sparkles className="h-4 w-4" />,
};

const PILLAR_FRIENDLY_NAMES: Record<string, string> = {
  bot_access: 'Dostopnost za AI robote',
  llms_txt: 'AI vizitka (llms.txt)',
  rag_purity: 'Čistoča vsebine za AI',
  aeo_structure: 'Jasni odgovori na vprašanja',
  fact_density: 'Konkretni podatki in cene',
  schema_entities: 'Povezave in Schema oznake',
};

const STATUS_TONE: Record<TechnicalAuditPillar['status'], 'mint' | 'butter' | 'rose'> = {
  pass: 'mint',
  warn: 'butter',
  fail: 'rose',
};

const STATUS_LABEL: Record<TechnicalAuditPillar['status'], string> = {
  pass: 'Ustreza',
  warn: 'Opozorilo',
  fail: 'Ne ustreza',
};

/**
 * Technical tab → diagnostics dashboard.
 *
 * Replaces the old essay-style `technical-audit-tab` with a chart-first
 * layout: headline gauge, KPI strip, pillar bars, crawler-access heatmap,
 * and expandable pillar detail cards. All data comes from the same
 * `TechnicalGeoAudit` / `CrawlResult` payloads — nothing is recomputed.
 */
export function TechnicalDashboard({
  technicalAudit,
  crawlResult,
  brandName,
}: TechnicalDashboardProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!technicalAudit) {
    return (
      <div className="clay-raised p-10 text-center">
        <p className="clay-muted text-sm">
          Tehnični podatki za to analizo niso na voljo.
        </p>
      </div>
    );
  }

  const pillars = technicalAudit.pillars ?? [];
  const probes = technicalAudit.botProbes ?? [];

  const toggle = (id: string) => setExpanded((p) => ({ ...p, [id]: !p[id] }));

  const copySnippet = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // ── Derived metrics ────────────────────────────────────────────
  const serverAllowed = probes.filter((p) => p.isAccessible && !p.isBlockedByWaf).length;

  const isBotAllowedByRobots = (botName: string) => {
    const details = crawlResult?.robotsTxt?.botDetails;
    if (details && details[botName] !== undefined) return details[botName];
    if (crawlResult?.robotsTxt?.allBotsDisallowed) return false;
    return true;
  };
  const robotsAllowed = probes.filter((p) => isBotAllowedByRobots(p.botName)).length;

  const passCount = pillars.filter((p) => p.status === 'pass').length;
  const warnCount = pillars.filter((p) => p.status === 'warn').length;
  const failCount = pillars.filter((p) => p.status === 'fail').length;

  const pillarBars: BarDatum[] = pillars.map((p) => {
    const title = PILLAR_FRIENDLY_NAMES[p.id] || p.title;
    return {
      label: title,
      value: p.score,
      color: scoreColor(p.score),
      hint: `${title} · utež ${Math.round(p.weight * 100)}% · ${STATUS_LABEL[p.status]}`,
    };
  });

  const statusDonut = [
    { label: 'Ustreza', value: passCount, color: CHART_COLORS.mint },
    { label: 'Opozorilo', value: warnCount, color: CHART_COLORS.butter },
    { label: 'Ne ustreza', value: failCount, color: CHART_COLORS.rose },
  ].filter((d) => d.value > 0);

  // Crawler access matrix: one row per category, two columns (server / robots).
  const CATEGORY_LABELS: Record<string, string> = {
    openai: 'OpenAI',
    anthropic: 'Anthropic',
    google: 'Google',
    perplexity: 'Perplexity',
    meta: 'Meta',
    apple: 'Apple',
    other_ai: 'Ostali AI',
  };

  const categoryGroups = new Map<string, AIBotProbeResult[]>();
  probes.forEach((p) => {
    const cat = p.category ?? 'other_ai';
    if (!categoryGroups.has(cat)) categoryGroups.set(cat, []);
    categoryGroups.get(cat)!.push(p);
  });

  const botRows = Array.from(categoryGroups.entries()).map(([cat]) => ({
    key: cat,
    label: CATEGORY_LABELS[cat] ?? cat,
  }));
  const botCols = [
    { key: 'server', label: 'Strežnik' },
    { key: 'robots', label: 'robots.txt' },
  ];
  const botCells: HeatmapCell[] = [];
  categoryGroups.forEach((bots, cat) => {
    const total = bots.length;
    const serverOkCount = bots.filter((p) => p.isAccessible && !p.isBlockedByWaf).length;
    const robotsOkCount = bots.filter((p) => isBotAllowedByRobots(p.botName)).length;
    botCells.push({
      row: cat,
      col: 'server',
      value: total > 0 ? Math.round((serverOkCount / total) * 100) : 0,
      hint: `${CATEGORY_LABELS[cat] ?? cat} · strežnik: ${serverOkCount}/${total} dostopnih`,
    });
    botCells.push({
      row: cat,
      col: 'robots',
      value: total > 0 ? Math.round((robotsOkCount / total) * 100) : 0,
      hint: `${CATEGORY_LABELS[cat] ?? cat} · robots.txt: ${robotsOkCount}/${total} dovoljenih`,
    });
  });

  const latencyBars: BarDatum[] = [...probes]
    .sort((a, b) => b.latencyMs - a.latencyMs)
    .slice(0, 5)
    .map((p) => ({
      label: p.botName,
      value: p.latencyMs,
      color: p.latencyMs > 2000 ? CHART_COLORS.rose : p.latencyMs > 800 ? CHART_COLORS.butter : CHART_COLORS.mint,
      hint: `${p.botName}: ${p.latencyMs} ms`,
    }));

  const maxLatency = Math.max(1, ...latencyBars.map((b) => b.value));

  const wafBlocked = probes.filter((p) => p.isBlockedByWaf).length;
  const needsVerifiedRule = probes.filter((p) => p.verifiedBotRuleRecommended).length;

  return (
    <div className="space-y-4">
      {/* ── Row 1: headline gauge + KPI strip ─────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <ChartCard
          title="Tehnična pripravljenost"
          subtitle={`${brandName} · Tehnična prilagojenost za AI iskalnike`}
          icon={<GaugeIcon className="h-4 w-4" />}
        >
          <div className="flex flex-col items-center gap-3 py-2">
            <Gauge
              value={technicalAudit.overallScore}
              size={148}
              strokeWidth={11}
              label="/ 100"
            />
            <div className="flex flex-wrap items-center justify-center gap-2">
              <ClayChip tone={technicalAudit.overallScore >= 80 ? 'mint' : technicalAudit.overallScore >= 60 ? 'sky' : 'butter'}>
                Razred {technicalAudit.grade}
              </ClayChip>
              {crawlResult?.fetchMethod === 'firecrawl_api' ? (
                <ClayChip tone="peach" dot>
                  Firecrawl (JS)
                </ClayChip>
              ) : (
                <ClayChip tone="neutral">Neposredni klic</ClayChip>
              )}
            </div>
            <p className="clay-muted max-w-[240px] text-center text-[11px] leading-snug">
              {technicalAudit.overallScore >= 80
                ? 'Odlična tehnična GEO osnova.'
                : technicalAudit.overallScore >= 60
                  ? 'Dobra osnova z nekaj pomanjkljivostmi.'
                  : 'Potrebne so tehnične optimizacije.'}
            </p>
          </div>
        </ChartCard>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <KpiTile
            label="Dostop za AI robote"
            value={`${serverAllowed}/${probes.length || 4}`}
            sub="Dostop prost"
            icon={<Bot className="h-3.5 w-3.5" />}
            progress={probes.length ? (serverAllowed / probes.length) * 100 : 0}
            progressColor={CHART_COLORS.mint}
            help={{
              title: 'Dostop za AI iskalne robote',
              whatIsThis: 'Preveri, ali vaš požarni zid ali varnostni sistem ne blokira uradnih robotov umetne inteligence (OpenAI, Perplexity, Anthropic, Google).',
              whyItMatters: 'Če vaša spletna stran robote blokira, ti ne morejo prebrati vaše ponudbe in kontaktov, zato vas AI sploh ne more priporočiti.',
              recommendation: 'Poskrbite, da imajo vsi uradni AI roboti prost dostop do vaše javne spletne strani.',
            }}
          />
          <KpiTile
            label="AI vizitka (llms.txt)"
            value={crawlResult?.llmsTxtFound ? 'Prisotna' : 'Ni zaznana'}
            sub={crawlResult?.llmsTxtFound ? 'Pripravljena za AI' : 'Priporočamo dodati'}
            icon={<FileCode className="h-3.5 w-3.5" />}
            accent={crawlResult?.llmsTxtFound ? 'text-[#2f8a72]' : 'text-[#b05a64]'}
            help={{
              title: 'AI vizitka (datoteka llms.txt)',
              whatIsThis: 'Standardna zgoščena besedilna datoteka na vaši spletni strani, ki je posebej prilagojena za takojšnje branje s strani umetne inteligence.',
              whyItMatters: 'Omogoča AI modelom, da v sekundi natančno razumejo vaše dejavnosti, cenik in kontakte brez ugibanja po celi kodi.',
              recommendation: 'Z dodano datoteko llms.txt znatno povečate natančnost podatkov, ki jih AI posreduje strankam.',
            }}
          />
          <KpiTile
            label="Čitljivost besedila"
            value={technicalAudit.ragCleanRatio}
            unit="%"
            sub="Čista vsebina za AI"
            icon={<Layers className="h-3.5 w-3.5" />}
            progress={technicalAudit.ragCleanRatio}
            progressColor={CHART_COLORS.sky}
            help={{
              title: 'Čitljivost vsebine za AI sisteme',
              whatIsThis: 'Delež koristnega besedila v primerjavi s programsko kodo, skriptami in elementi za oblikovanje strani.',
              whyItMatters: 'Če je stran nasičena s kodo ali pojavnimi okni, AI roboti bistveno težje izluščijo bistvo vaše ponudbe.',
              recommendation: 'Ciljajte na več kot 60 % jasnega besedila na straneh s ponudbo storitev.',
            }}
          />
          <KpiTile
            label="Gostota podatkov"
            value={technicalAudit.factCount}
            unit="dejstev"
            sub={`${technicalAudit.factDensityRatio} na 100 besed`}
            icon={<Database className="h-3.5 w-3.5" />}
            help={{
              title: 'Gostota konkretnih podatkov',
              whatIsThis: 'Število konkretnih preverljivih dejstev (številke, cene, delovni čas, naslovi, certifikati, garancije) v vaši vsebini.',
              whyItMatters: 'AI iskalniki ne marajo splošnih marketinških fraz, temveč iščejo trdna dejstva, s katerimi utemeljijo priporočilo kupcu.',
              recommendation: 'Vključite čim več točnih številk, let izkušenj, garancijskih pogojev in točnih cen.',
            }}
          />
          <KpiTile
            label="Podatkovne oznake"
            value={technicalAudit.schemaTypes.length}
            unit="oznak"
            sub={technicalAudit.schemaTypes.length > 0 ? 'Označena vsebina' : 'Brez oznak'}
            icon={<Sparkles className="h-3.5 w-3.5" />}
            help={{
              title: 'Strukturirane oznake (Schema & Entitete)',
              whatIsThis: 'Nevidne standardne oznake v kodi vaše strani (npr. "to je telefonska številka", "to je cena", "to je delovni čas podjetja").',
              whyItMatters: 'Strukturirani podatki računalnikom in umetni inteligenci brez ugibanja sporočijo, kdo ste, kje delate in kaj ponujate.',
              recommendation: 'Uredite oznako lokalnega podjetja (LocalBusiness) za maksimalno prepoznavnost.',
            }}
          />
          <KpiTile
            label="Jasni odgovori"
            value={technicalAudit.directAnswerRatio}
            unit="%"
            sub="Vprašanja in odgovori"
            icon={<HelpCircle className="h-3.5 w-3.5" />}
            progress={technicalAudit.directAnswerRatio}
            progressColor={CHART_COLORS.lavender}
            help={{
              title: 'Pripravljenost na neposredne odgovore kupcem',
              whatIsThis: 'Delež vsebine, pripravljene v obliki jasnih vprašanj in takojšnjih jedrnatih odgovorov.',
              whyItMatters: 'Kupci AI iskalnikom zastavljajo točna vprašanja. Če ima vaša stran pripravljen jedrnat odgovor, ga bo AI nemudoma povzel.',
              recommendation: 'Uredite rubriko "Pogosta vprašanja" z jasnimi odgovori v prvih dveh stavkih.',
            }}
          />
        </div>
      </div>

      {/* ── Row 2: pillar scores + status split ───────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
        <ChartCard
          title="Ključna področja tehnične ocene"
          subtitle="Pregled 6 tehničnih faktorjev za zanesljivo delovanje (0–100)"
          icon={<Activity className="h-4 w-4" />}
        >
          <HorizontalBarChart data={pillarBars} height={22} />
        </ChartCard>

        <ChartCard title="Porazdelitev statusov" subtitle={`${pillars.length} področij`}>
          {statusDonut.length > 0 ? (
            <DonutChart
              segments={statusDonut}
              size={150}
              centerValue={`${passCount}/${pillars.length}`}
              centerLabel="ustreza"
            />
          ) : (
            <p className="clay-muted py-8 text-center text-xs">Ni podatkov</p>
          )}
        </ChartCard>
      </div>

      {/* ── Row 3: crawler access matrix + latency ────────────────── */}
      {probes.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <ChartCard
            title="Pregledovalnik dostopa za AI iskalnike"
            subtitle={`${probes.length} preverjenih AI robotov · strežnik: ${serverAllowed}/${probes.length} prost · pravila: ${robotsAllowed}/${probes.length} dovoljeno`}
            icon={<Bot className="h-4 w-4" />}
          >
            <Heatmap
              rows={botRows}
              cols={botCols}
              cells={botCells}
              baseColor={CHART_COLORS.mint}
              cellSize={30}
              emptyLabel="?"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <ClayChip tone={serverAllowed === probes.length ? 'mint' : 'butter'}>
                Strežnik {serverAllowed}/{probes.length}
              </ClayChip>
              <ClayChip tone={robotsAllowed === probes.length ? 'mint' : 'butter'}>
                robots.txt {robotsAllowed}/{probes.length}
              </ClayChip>
              {wafBlocked > 0 && <ClayChip tone="rose" dot>{wafBlocked} zadržanih (požarni zid)</ClayChip>}
            </div>
          </ChartCard>

          <ChartCard
            title="Hitrost odziva za AI sisteme"
            subtitle="Odzivni čas vaše spletne strani (v milisekundah)"
            icon={<Activity className="h-4 w-4" />}
          >
            <HorizontalBarChart
              data={latencyBars}
              max={maxLatency}
              valueSuffix=" ms"
              height={18}
            />
          </ChartCard>
        </div>
      )}

      {/* ── Row 4: advisory banner ────────────────────────────────── */}
      {needsVerifiedRule > 0 && (
        <div
          className="flex flex-col gap-2 rounded-[var(--clay-radius)] p-4 sm:flex-row sm:items-center sm:justify-between"
          style={{
            background: 'rgba(242, 212, 146, 0.22)',
            border: '1px solid rgba(242, 212, 146, 0.55)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--clay-radius-xs)]"
              style={{ background: 'rgba(242, 212, 146, 0.5)', color: '#8a6d2f' }}
            >
              <ShieldAlert className="h-4 w-4" />
            </span>
            <div>
              <p className="clay-title text-xs font-bold">
                Priporočilo za skrbnika strani: odprite dostop za uradne AI sisteme
              </p>
              <p className="clay-muted text-[11px]">
                {needsVerifiedRule} AI robotov je priporočljivo vključiti med dovoljene obiskovalce v varnostnih nastavitvah (npr. Cloudflare).
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Row 5: pillar detail cards ────────────────────────────── */}
      <div className="space-y-3">
        <h3 className="clay-title px-1 text-sm font-bold tracking-tight">
          Podroben pregled tehničnih področij
        </h3>
        {pillars.map((p) => {
          const open = !!expanded[p.id];
          return (
            <div key={p.id} className="clay-raised overflow-hidden">
              <button
                type="button"
                onClick={() => toggle(p.id)}
                className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-white/40"
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--clay-radius-xs)]"
                  style={{ background: 'var(--clay-sunken)', color: 'var(--clay-ink-soft)' }}
                >
                  {PILLAR_ICONS[p.id] ?? <ShieldCheck className="h-4 w-4" />}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="clay-title truncate text-sm font-semibold">{PILLAR_FRIENDLY_NAMES[p.id] || p.title}</span>
                    <ClayChip tone={STATUS_TONE[p.status]}>{STATUS_LABEL[p.status]}</ClayChip>
                    <span className="clay-muted font-mono text-[10px]">utež {Math.round(p.weight * 100)}%</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div
                      className="clay-sunken-sm h-1.5 flex-1 overflow-hidden rounded-full"
                      style={{ borderRadius: 9999 }}
                    >
                      <div
                        className="h-full transition-all duration-700"
                        style={{
                          width: `${p.score}%`,
                          backgroundColor: scoreColor(p.score),
                          borderRadius: p.score >= 99 ? 9999 : '0 9999px 9999px 0',
                        }}
                      />
                    </div>
                    <span className="clay-title shrink-0 font-mono text-[11px] font-bold">
                      {p.score}
                    </span>
                  </div>
                </div>

                {open ? (
                  <ChevronUp className="h-4 w-4 shrink-0" style={{ color: 'var(--clay-ink-muted)' }} />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0" style={{ color: 'var(--clay-ink-muted)' }} />
                )}
              </button>

              {open && (
                <div
                  className="space-y-3 px-4 pb-4 pt-1"
                  style={{ borderTop: '1px solid var(--clay-sunken-deep)' }}
                >
                  <p className="clay-body text-xs leading-relaxed">{p.description}</p>

                  {p.findings.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="clay-muted text-[10px] font-bold uppercase tracking-wide">
                        Ugotovitve
                      </p>
                      {p.findings.map((f, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0"
                            style={{ color: 'var(--clay-ink-muted)' }}
                          />
                          <span className="clay-body text-xs leading-relaxed">{f}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {p.recommendation && (
                    <div
                      className="rounded-[var(--clay-radius-sm)] p-3"
                      style={{ background: 'var(--clay-sunken)' }}
                    >
                      <p className="clay-muted mb-1 text-[10px] font-bold uppercase tracking-wide">
                        Priporočilo
                      </p>
                      <p className="clay-body text-xs leading-relaxed">{p.recommendation}</p>
                    </div>
                  )}

                  {p.codeSnippet && (
                    <div className="relative">
                      <pre
                        className="no-scrollbar overflow-x-auto rounded-[var(--clay-radius-sm)] p-3 pt-9 font-mono text-[11px] leading-relaxed"
                        style={{ background: '#2f3542', color: '#e6e9ef' }}
                      >
                        <code>{p.codeSnippet}</code>
                      </pre>
                      <ClayButton
                        size="sm"
                        variant="ghost"
                        className="absolute right-2 top-2"
                        onClick={() => copySnippet(p.id, p.codeSnippet!)}
                      >
                        {copiedId === p.id ? (
                          <>
                            <Check className="h-3 w-3" /> Kopirano
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Kopiraj
                          </>
                        )}
                      </ClayButton>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ── Row 6: schema entities ────────────────────────────────── */}
      {(technicalAudit.schemaTypes.length > 0 || technicalAudit.sameAsLinks.length > 0) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartCard
            title="Zaznane podatkovne sheme"
            subtitle={`${technicalAudit.schemaTypes.length} standardnih struktur za prepoznavo`}
            icon={<Sparkles className="h-4 w-4" />}
          >
            <div className="flex flex-wrap gap-2">
              {technicalAudit.schemaTypes.map((s) => (
                <ClayChip key={s} tone="lavender">
                  {s}
                </ClayChip>
              ))}
            </div>
          </ChartCard>

          <ChartCard
            title="Povezave do uradnih profilov"
            subtitle={`${technicalAudit.sameAsLinks.length} zunanjih povezav za potrditev identitete`}
            icon={<Layers className="h-4 w-4" />}
          >
            {technicalAudit.sameAsLinks.length > 0 ? (
              <ul className="space-y-1.5">
                {technicalAudit.sameAsLinks.slice(0, 8).map((l, i) => (
                  <li key={i} className="clay-body truncate font-mono text-[11px]">
                    {l}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="clay-muted py-4 text-center text-xs">Ni povezav</p>
            )}
          </ChartCard>
        </div>
      )}
    </div>
  );
}
