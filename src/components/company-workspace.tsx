'use client';

import React, { useState } from 'react';
import {
  Building2,
  ExternalLink,
  MapPin,
  Tag,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Minus,
  Calendar,
  Layers,
  ArrowRight,
  Printer,
  Swords,
  Coins,
  Edit2,
  Trash2,
  Plus,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  CheckCircle2,
  FileText,
  FileCode,
} from 'lucide-react';
import { CompanyProfile, GEOScoreResult, UserMember } from '@/lib/types';
import { AuditForm } from './audit-form';
import { useTranslation } from '@/lib/i18n';

interface CompanyWorkspaceProps {
  company: CompanyProfile;
  audits: GEOScoreResult[];
  onSelectAudit: (
    audit: GEOScoreResult,
    targetTab?: 'overview' | 'technical' | 'competitors' | 'table' | 'responses' | 'actions'
  ) => void;
  onDeleteAudit: (id: string) => void;
  onOpenExecutiveReport: (audit: GEOScoreResult) => void;
  onCompareAudits?: (auditA: GEOScoreResult, auditB: GEOScoreResult) => void;
  onOpenCompanyManager: () => void;
  onOpenQueryBundles: () => void;
  onStartAudit: (params: any) => void;
  onUpdateCompany?: (company: CompanyProfile) => Promise<void>;
  isAuditLoading: boolean;
  spendingData?: { totalCostUsd: number; totalTokens: number; auditsCount: number };
  externalPrompts?: { promptText: string; intent: string }[];
  externalArchetype?: 'raw_discovery' | 'trust_reputation' | 'custom';
  currentUser?: { role?: 'admin' | 'member'; remainingUsd?: number } | null;
}

export function CompanyWorkspace({
  company,
  audits,
  onSelectAudit,
  onDeleteAudit,
  onOpenExecutiveReport,
  onCompareAudits,
  onOpenCompanyManager,
  onOpenQueryBundles,
  onStartAudit,
  onUpdateCompany,
  isAuditLoading,
  spendingData,
  externalPrompts,
  externalArchetype,
  currentUser,
}: CompanyWorkspaceProps) {
  const { lang, t } = useTranslation();
  const [isFormExpanded, setIsFormExpanded] = useState(false);
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);

  // Filter audits that belong to this company
  const companyAudits = audits.filter(
    (a) =>
      a.companyId === company.id ||
      (a.brandName && a.brandName.toLowerCase() === company.name.toLowerCase())
  );

  const latestAudit = companyAudits[0] || null;
  const previousAudit = companyAudits[1] || null;

  // Rank drift calculation between latest and previous
  const scoreDiff =
    latestAudit && previousAudit
      ? Math.round(latestAudit.geoScore - previousAudit.geoScore)
      : null;

  const avgSom =
    companyAudits.length > 0
      ? Math.round(
          companyAudits.reduce((acc, a) => acc + (a.shareOfModel ?? a.citationRate ?? 0), 0) /
            companyAudits.length
        )
      : null;

  const totalCost = spendingData?.totalCostUsd ??
    companyAudits.reduce((sum, a) => sum + (a.spendTracking?.totalCostUsd || 0), 0);

  const toggleCompareSelect = (id: string) => {
    setSelectedForCompare((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleTriggerCompare = () => {
    if (selectedForCompare.length === 2 && onCompareAudits) {
      const a = companyAudits.find((x) => x.id === selectedForCompare[0]);
      const b = companyAudits.find((x) => x.id === selectedForCompare[1]);
      if (a && b) {
        onCompareAudits(a, b);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Client Profile Banner */}
      <div className="surface-card rounded-2xl border border-zinc-200/80  p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100 ">
          <div className="space-y-1.5">
            <div className="flex items-center space-x-2.5 flex-wrap gap-y-1">
              <div className="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-600  flex items-center justify-center font-bold">
                <Building2 className="w-4 h-4" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-zinc-900  tracking-tight">
                {company.name}
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-zinc-100  text-zinc-600  border border-zinc-200/80 ">
                {lang === 'en' ? 'Client Workspace' : 'Naročniški delovni prostor'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 ">
              {company.targetUrl && (
                <a
                  href={company.targetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-1 font-mono text-blue-600  hover:underline"
                >
                  <span>{company.domain || company.targetUrl.replace(/^https?:\/\//, '')}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {company.industry && (
                <span className="inline-flex items-center space-x-1">
                  <Tag className="w-3 h-3 text-zinc-400" />
                  <span>{company.industry}</span>
                </span>
              )}
              {company.location && (
                <span className="inline-flex items-center space-x-1">
                  <MapPin className="w-3 h-3 text-zinc-400" />
                  <span>{company.location}</span>
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onOpenCompanyManager}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-100/80  hover:bg-zinc-200  text-zinc-800  border border-zinc-200/80  transition-colors cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5 text-zinc-400" />
              <span>Uredi profil</span>
            </button>

            <button
              type="button"
              onClick={onOpenQueryBundles}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-500/10 hover:bg-blue-500/20 text-blue-700  border border-blue-500/30 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Paketi poizvedb</span>
            </button>

            <button
              type="button"
              onClick={() => setIsFormExpanded(!isFormExpanded)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-950 hover:bg-zinc-800 text-white    shadow-sm transition-all cursor-pointer"
            >
              {isFormExpanded ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Skrij obrazec</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nova GEO revizija</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 2. KPI Cards Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* KPI 1: Latest Score & Drift */}
          <div className="p-3.5 rounded-xl border border-zinc-200/70  bg-zinc-50/60 ">
            <span className="text-[11px] font-medium text-zinc-500  block uppercase tracking-wider">
              Najnovejša GEO ocena
            </span>
            <div className="flex items-baseline space-x-2 mt-1">
              <span className="text-2xl font-bold font-mono text-zinc-900 ">
                {latestAudit ? Math.round(latestAudit.geoScore) : '—'}
              </span>
              {latestAudit && (
                <span className="text-xs font-semibold text-zinc-500 ">
                  / 100 ({latestAudit.grade})
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center space-x-1.5">
              {scoreDiff !== null ? (
                <span
                  className={`inline-flex items-center space-x-0.5 text-[10px] font-mono font-bold px-1.5 py-0.2 rounded ${
                    scoreDiff > 0
                      ? 'bg-emerald-500/10 text-emerald-600 '
                      : scoreDiff < 0
                      ? 'bg-rose-500/10 text-rose-600 '
                      : 'bg-zinc-500/10 text-zinc-500 '
                  }`}
                >
                  {scoreDiff > 0 ? (
                    <TrendingUp className="w-2.5 h-2.5" />
                  ) : scoreDiff < 0 ? (
                    <TrendingDown className="w-2.5 h-2.5" />
                  ) : (
                    <Minus className="w-2.5 h-2.5" />
                  )}
                  <span>{scoreDiff > 0 ? `+${scoreDiff}` : scoreDiff} točk</span>
                </span>
              ) : (
                <span className="text-[10px] text-zinc-400 font-mono">
                  {latestAudit ? 'Začetno merjenje' : 'Brez meritev'}
                </span>
              )}
            </div>
          </div>

          {/* KPI 2: Share of Model */}
          <div className="p-3.5 rounded-xl border border-zinc-200/70  bg-zinc-50/60 ">
            <span className="text-[11px] font-medium text-zinc-500  block uppercase tracking-wider">
              Delež priporočil kupcem
            </span>
            <div className="text-2xl font-bold font-mono text-zinc-900  mt-1">
              {latestAudit ? `${Math.round(latestAudit.shareOfModel ?? latestAudit.citationRate)}%` : '—'}
            </div>
            <span className="text-[10px] text-zinc-400 font-mono mt-1 block">
              {avgSom !== null ? `Povprečje: ${avgSom}%` : 'Delež priporočil'}
            </span>
          </div>

          {/* KPI 3: Total Scans */}
          <div className="p-3.5 rounded-xl border border-zinc-200/70  bg-zinc-50/60 ">
            <span className="text-[11px] font-medium text-zinc-500  block uppercase tracking-wider">
              Zgodovina revizij
            </span>
            <div className="text-2xl font-bold font-mono text-zinc-900  mt-1">
              {companyAudits.length}
            </div>
            <span className="text-[10px] text-zinc-400 font-mono mt-1 block truncate">
              {latestAudit
                ? `Zadnja: ${new Date(latestAudit.timestamp).toLocaleDateString('sl-SI')}`
                : 'Pripravljen na prvi sken'}
            </span>
          </div>

          {/* KPI 4: Active Plan / Status */}
          <div className="p-3.5 rounded-xl border border-zinc-200/70  bg-zinc-50/60 ">
            <span className="text-[11px] font-medium text-zinc-500  block uppercase tracking-wider">
              Status naročnine
            </span>
            <div className="text-2xl font-bold font-mono text-emerald-600  mt-1">
              Aktivna
            </div>
            <span className="text-[10px] text-zinc-500 font-medium mt-1 block">
              Vključeno v paket
            </span>
          </div>
        </div>

        {/* 3. Competitors & Notes Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {/* Competitors focus */}
          <div className="p-3.5 rounded-xl border border-zinc-200/70  bg-white/50  space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-800  flex items-center space-x-1.5">
                <Swords className="w-3.5 h-3.5 text-zinc-500" />
                <span>Spremljani tekmeci ({company.competitors?.length || 0})</span>
              </span>
              {latestAudit && (
                <button
                  type="button"
                  onClick={() => onSelectAudit(latestAudit, 'competitors')}
                  className="text-[11px] font-medium text-blue-600  hover:underline"
                >
                  Odpri Battlecard →
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {company.competitors && company.competitors.length > 0 ? (
                company.competitors.map((rival) => (
                  <span
                    key={rival}
                    className="px-2 py-0.5 rounded-md text-xs font-medium bg-zinc-100  border border-zinc-200/60  text-zinc-700 "
                  >
                    {rival}
                  </span>
                ))
              ) : (
                <span className="text-xs text-zinc-400 italic">Ni določenih tekmecev.</span>
              )}
            </div>
          </div>

          {/* Internal Notes */}
          <div className="p-3.5 rounded-xl border border-zinc-200/70  bg-white/50  space-y-1.5">
            <span className="text-xs font-bold text-zinc-800  flex items-center space-x-1.5">
              <FileText className="w-3.5 h-3.5 text-zinc-500" />
              <span>Interne agencijske opombe</span>
            </span>
            <p className="text-xs text-zinc-600  leading-relaxed line-clamp-3">
              {company.notes || 'Vnesite strateške cilje naročnika, ključne prodajne kategorije ali sezonske fokusne točke.'}
            </p>
          </div>
        </div>
      </div>

      {/* 4. Collapsible Inline Audit Form */}
      {isFormExpanded && (
        <div className="surface-card rounded-2xl border border-zinc-200/80  p-5 space-y-3 animate-in fade-in zoom-in-95">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-100 ">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-blue-500" />
              <h3 className="font-semibold text-sm text-zinc-900 ">
                Nova GEO analiza za naročnika: {company.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setIsFormExpanded(false)}
              className="text-xs text-zinc-400 hover:text-zinc-600  cursor-pointer"
            >
              Skrij obrazec ✕
            </button>
          </div>

          <AuditForm
            onStartAudit={onStartAudit}
            isLoading={isAuditLoading}
            activeCompany={company}
            onOpenQueryBundles={onOpenQueryBundles}
            externalPrompts={externalPrompts}
            externalArchetype={externalArchetype}
            onUpdateCompany={onUpdateCompany}
            currentUser={currentUser}
          />
        </div>
      )}

      {/* 5. Historical Scans Timeline Table for this Client */}
      <div className="surface-card rounded-2xl border border-zinc-200/80  p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100 ">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900  flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-zinc-500" />
              <span>Časovna premica & Zgodovina skenov ({companyAudits.length})</span>
            </h2>
            <p className="text-xs text-zinc-500  mt-0.5">
              Vse pretekle meritve naročnika {company.name} za analizo premika uvrstitve (Rank Drift).
            </p>
          </div>

          {selectedForCompare.length === 2 && onCompareAudits && (
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={handleTriggerCompare}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-white    rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Primerjaj izbrani 2 meritvi (Diff)</span>
              </button>
            </div>
          )}
        </div>

        {companyAudits.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-zinc-100  border border-zinc-200/80  flex items-center justify-center text-zinc-400">
              <Building2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-zinc-800 ">
                Za naročnika {company.name} še ni zabeleženih meritev
              </h4>
              <p className="text-xs text-zinc-500  max-w-sm mx-auto">
                Zaženite prvo GEO revizijo za ugotovitev trenutne prisotnosti v modelih ChatGPT, Perplexity in Gemini.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsFormExpanded(true)}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white    shadow-sm transition-all cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-400" />
              <span>Zaženi prvo analizo zdaj</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-zinc-100  text-zinc-400 font-mono text-[11px] whitespace-nowrap">
                  <th className="py-2.5 px-2 text-center w-8 font-medium whitespace-nowrap">
                    <span title={lang === 'en' ? 'Select 2 to compare diff' : 'Izberi 2 za primerjavo'}>
                      <Layers className="w-3.5 h-3.5 mx-auto text-zinc-400" />
                    </span>
                  </th>
                  <th className="py-2.5 px-2.5 font-medium whitespace-nowrap">{t('common.date')}</th>
                  <th className="py-2.5 px-2 font-medium whitespace-nowrap">{t('scoreHero.geoScore')}</th>
                  <th className="py-2.5 px-2 font-medium whitespace-nowrap">
                    <span title={lang === 'en' ? 'Rank drift compared to previous' : 'Premik uvrstitve glede na prejšnjo meritev'}>
                      {lang === 'en' ? 'Drift' : 'Premik'}
                    </span>
                  </th>
                  <th className="py-2.5 px-2 font-medium whitespace-nowrap">
                    <span title={lang === 'en' ? 'Recommendation share (% of mentions in AI answers)' : 'Delež priporočil (% priporočil v odgovorih AI)'}>{lang === 'en' ? 'Recs' : 'Priporočila'}</span>
                  </th>
                  <th className="py-2.5 px-2 font-medium whitespace-nowrap hidden sm:table-cell">{lang === 'en' ? 'Engines' : 'Iskalniki'}</th>
                  <th className="py-2.5 px-2 font-medium whitespace-nowrap hidden md:table-cell">{lang === 'en' ? 'Package' : 'Paket'}</th>
                  <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 ">
                {companyAudits.map((audit, idx) => {
                  const score = Math.round(audit.geoScore);
                  const isSelected = selectedForCompare.includes(audit.id);
                  const older = companyAudits[idx + 1] || null;
                  const diff = older ? Math.round(audit.geoScore - older.geoScore) : null;

                  const scoreBadgeClass =
                    score >= 80
                      ? 'bg-emerald-500/10 text-emerald-600  border-emerald-500/20'
                      : score >= 60
                      ? 'bg-sky-500/10 text-sky-600  border-sky-500/20'
                      : 'bg-amber-500/10 text-amber-600  border-amber-500/20';

                  const dateObj = new Date(audit.timestamp);
                  const dateStr = dateObj.toLocaleDateString(lang === 'en' ? 'en-US' : 'sl-SI', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  });
                  const timeStr = dateObj.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <tr
                      key={audit.id}
                      className="hover:bg-zinc-50/70  transition-colors group"
                    >
                      {/* Checkbox for compare */}
                      <td className="py-2.5 px-2 text-center w-8 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleCompareSelect(audit.id)}
                          className="rounded border-zinc-300  text-zinc-900 focus:ring-0 cursor-pointer"
                          aria-label={lang === 'en' ? 'Select for comparison' : 'Izberi za primerjavo'}
                        />
                      </td>

                      {/* Date */}
                      <td className="py-2.5 px-2.5 font-mono text-zinc-700  whitespace-nowrap">
                        <div className="text-xs leading-tight font-medium">{dateStr}</div>
                        <div className="text-[10px] text-zinc-400 leading-tight mt-0.5">{timeStr}</div>
                      </td>

                      {/* Score */}
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span className={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md font-mono font-bold text-xs border whitespace-nowrap shrink-0 shadow-2xs ${scoreBadgeClass}`}>
                          <span>{score}</span>
                          <span className="text-[10px] opacity-80 font-semibold">({audit.grade})</span>
                        </span>
                      </td>

                      {/* Rank Drift */}
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        {diff !== null ? (
                          <span
                            className={`inline-flex items-center space-x-0.5 text-[10px] font-mono font-bold px-1.5 py-0.2 rounded whitespace-nowrap ${
                              diff > 0
                                ? 'bg-emerald-500/10 text-emerald-600 '
                                : diff < 0
                                ? 'bg-rose-500/10 text-rose-600 '
                                : 'bg-zinc-500/10 text-zinc-500 '
                            }`}
                          >
                            {diff > 0 ? (
                              <TrendingUp className="w-2.5 h-2.5" />
                            ) : diff < 0 ? (
                              <TrendingDown className="w-2.5 h-2.5" />
                            ) : (
                              <Minus className="w-2.5 h-2.5" />
                            )}
                            <span>{diff > 0 ? `+${diff}` : diff}</span>
                          </span>
                        ) : (
                          <span className="text-[10px] text-zinc-400 font-mono whitespace-nowrap">Baza</span>
                        )}
                      </td>

                      {/* Share of Model */}
                      <td className="py-2.5 px-2 font-mono font-semibold text-zinc-900  whitespace-nowrap">
                        {Math.round(audit.shareOfModel ?? audit.citationRate)}%
                      </td>

                      {/* Engines */}
                      <td className="py-2.5 px-2 text-[11px] text-zinc-500 font-mono whitespace-nowrap hidden sm:table-cell">
                        {audit.observations?.length ? `${Math.round(audit.observations.length / (audit.engineCoverage ? 4 : 5))} poizv.` : '5 poizv.'}
                      </td>

                      {/* Mode / Package */}
                      <td className="py-2.5 px-2 font-mono text-[11px] whitespace-nowrap hidden md:table-cell">
                        <span className="px-1.5 py-0.5 rounded font-medium text-[10px] whitespace-nowrap bg-emerald-50 text-emerald-700 border border-emerald-200/50">
                          {lang === 'en' ? 'Included' : 'Vključeno'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end space-x-1 sm:space-x-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenExecutiveReport(audit)}
                            className="p-1 sm:p-1.5 rounded-md text-zinc-400 hover:text-zinc-900  hover:bg-zinc-100  transition-colors cursor-pointer"
                            title={lang === 'en' ? 'Print or export executive report' : 'Natisni ali izvozi poročilo za vodstvo'}
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onSelectAudit(audit)}
                            className="inline-flex items-center space-x-1 px-2 sm:px-2.5 py-1 rounded-md text-[11px] font-semibold bg-zinc-900 hover:bg-zinc-800 text-white    shadow-2xs transition-colors cursor-pointer"
                            title={lang === 'en' ? 'Open audit analysis' : 'Odpri celotno analizo'}
                          >
                            <span>{t('companyWorkspace.openAudit')}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>

                          {onDeleteAudit && (
                            <button
                              type="button"
                              onClick={() => onDeleteAudit(audit.id)}
                              className="p-1 sm:p-1.5 rounded-md text-zinc-400 hover:text-rose-600 hover:bg-zinc-100  transition-colors cursor-pointer"
                              title={lang === 'en' ? 'Delete this audit' : 'Izbriši to analizo'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
