'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Trash2,
  ArrowRight,
  Layers,
  CheckSquare,
  Square,
  Coins,
  Building2,
  TrendingUp,
  TrendingDown,
  Minus,
  ChevronDown,
  Check,
  Search,
  FileSpreadsheet,
  Printer,
} from 'lucide-react';
import { GEOScoreResult, CompanyProfile } from '@/lib/types';
import { useTranslation } from '@/lib/i18n';
import { exportScanHistoryToCsv, downloadCsvFile } from '@/lib/analytics/export';

interface HistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  audits: GEOScoreResult[];
  onSelectAudit: (audit: GEOScoreResult) => void;
  onDeleteAudit: (id: string) => void;
  onCompareAudits?: (auditA: GEOScoreResult, auditB: GEOScoreResult) => void;
  onOpenPortfolioReport?: (audits: GEOScoreResult[]) => void;
  currentAuditId?: string;
  companies?: CompanyProfile[];
  activeCompany?: CompanyProfile | null;
  isCopilotOpen?: boolean;
}

export function HistoryDrawer({
  isOpen,
  onClose,
  audits,
  onSelectAudit,
  onDeleteAudit,
  onCompareAudits,
  onOpenPortfolioReport,
  currentAuditId,
  companies = [],
  activeCompany,
  isCopilotOpen,
}: HistoryDrawerProps) {
  const { lang } = useTranslation();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(activeCompany?.id || 'all');
  const [isCompanyDropdownOpen, setIsCompanyDropdownOpen] = useState(false);
  const [companySearchQuery, setCompanySearchQuery] = useState('');
  const companyDropdownRef = useRef<HTMLDivElement>(null);

  const handleExportCsv = () => {
    const currentSelectedCompany = companies.find((c) => c.id === selectedCompanyId);
    const targetAudits = selectedCompanyId === 'all'
      ? audits
      : audits.filter(
          (a) =>
            a.companyId === selectedCompanyId ||
            (currentSelectedCompany &&
              a.brandName &&
              a.brandName.toLowerCase() === currentSelectedCompany.name.toLowerCase()),
        );
    const brandName = selectedCompanyId === 'all'
      ? 'Vse analize'
      : (currentSelectedCompany?.name || 'Naročnik');
    const csv = exportScanHistoryToCsv(targetAudits, brandName);
    downloadCsvFile(`geo-zgodovina-${brandName.toLowerCase().replace(/\s+/g, '-')}`, csv);
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (companyDropdownRef.current && !companyDropdownRef.current.contains(event.target as Node)) {
        setIsCompanyDropdownOpen(false);
      }
    }
    if (isCompanyDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isCompanyDropdownOpen]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (isCompanyDropdownOpen) {
          setIsCompanyDropdownOpen(false);
        } else {
          onClose();
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isCompanyDropdownOpen, onClose]);

  if (!isOpen) return null;

  const totalSpend = audits.reduce((sum, a) => sum + (a.spendTracking?.totalCostUsd || 0), 0);
  const liveCount = audits.filter((a) => !a.spendTracking?.isSimulation && (a.spendTracking?.totalCostUsd || 0) > 0).length;

  const toggleSelect = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((i) => i !== id);
      }
      if (prev.length >= 2) {
        return [prev[1], id];
      }
      return [...prev, id];
    });
  };

  const handleTriggerCompare = () => {
    if (selectedIds.length === 2 && onCompareAudits) {
      const a = audits.find((x) => x.id === selectedIds[0]);
      const b = audits.find((x) => x.id === selectedIds[1]);
      if (a && b) {
        onCompareAudits(a, b);
        onClose();
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className={`fixed top-0 left-0 bottom-0 ${
        isCopilotOpen ? 'right-0 lg:right-[500px]' : 'right-0'
      } z-50 flex justify-end bg-black/60  backdrop-blur-md overscroll-y-contain transition-[right] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] animate-in fade-in duration-200`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white  border-l border-zinc-200/80  w-full max-w-sm h-full flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100  bg-zinc-50/50 ">
          <div>
            <h3 className="font-semibold text-zinc-900  text-sm tracking-tight">{lang === 'en' ? 'Audit History' : 'Zgodovina analiz'}</h3>
            <p className="text-xs text-zinc-500  font-mono">
              {audits.length} {lang === 'en' ? 'saved audits' : 'shranjenih meritev'} {selectedIds.length > 0 && `• ${selectedIds.length}/2 ${lang === 'en' ? 'selected' : 'izbrani'}`}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-600  p-1.5 rounded-lg hover:bg-zinc-100  transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* History Summary Strip */}
        <div className="px-5 py-2.5 bg-zinc-50/80  border-b border-zinc-100  flex items-center justify-between text-xs">
          <div className="flex items-center space-x-1.5 text-zinc-600 ">
            <Layers className="w-3.5 h-3.5 text-zinc-400" />
            <span>{lang === 'en' ? 'Audit Archive:' : 'Arhiv analiz:'}</span>
          </div>
          <div className="flex items-center space-x-2 font-mono">
            <span className="font-semibold text-zinc-900 ">
              {audits.length} {lang === 'en' ? 'reports' : 'analiz'}
            </span>
            <span className="text-[10px] text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded font-medium">
              {lang === 'en' ? 'SaaS Archive' : 'SaaS Arhiv'}
            </span>
          </div>
        </div>

        {/* Export & Executive Dossier Action Strip */}
        <div className="px-4 py-2 bg-zinc-50/90 border-b border-zinc-200/80 flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 transition-colors shadow-2xs cursor-pointer"
            title="Izvozi analize v CSV za Excel ali PowerBI"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Izvozi CSV</span>
          </button>
          {onOpenPortfolioReport && audits.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const currentSelectedCompany = companies.find((c) => c.id === selectedCompanyId);
                const targetAudits = selectedCompanyId === 'all'
                  ? audits
                  : audits.filter(
                      (a) =>
                        a.companyId === selectedCompanyId ||
                        (currentSelectedCompany &&
                          a.brandName &&
                          a.brandName.toLowerCase() === currentSelectedCompany.name.toLowerCase()),
                    );
                onOpenPortfolioReport(targetAudits);
                onClose();
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-zinc-950 border border-zinc-950 text-white hover:bg-zinc-800 transition-colors shadow-2xs cursor-pointer"
              title="Pripravi direktorsko PDF poročilo"
            >
              <Printer className="w-3.5 h-3.5 text-white shrink-0" />
              <span>Direktorski PDF</span>
            </button>
          )}
        </div>

        {/* Compare Bar if 2 selected */}
        {selectedIds.length === 2 && onCompareAudits && (
          <div className="p-3 bg-zinc-100  border-b border-zinc-200  flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-900 ">
              {lang === 'en' ? '2 audits selected for comparison' : 'Izbrani 2 meritvi za primerjavo'}
            </span>
            <button
              onClick={handleTriggerCompare}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-white    rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'Compare (Diff)' : 'Primerjaj (Diff)'}</span>
            </button>
          </div>
        )}

        {/* Company Filter Strip */}
        {companies.length > 0 && (() => {
          const currentSelectedCompany = companies.find((c) => c.id === selectedCompanyId);
          const selectedCount = selectedCompanyId === 'all'
            ? audits.length
            : audits.filter(
                (a) =>
                  a.companyId === selectedCompanyId ||
                  (currentSelectedCompany &&
                    a.brandName &&
                    a.brandName.toLowerCase() === currentSelectedCompany.name.toLowerCase())
              ).length;

          const selectedTitle = selectedCompanyId === 'all'
            ? (lang === 'en' ? 'All clients' : 'Vsi naročniki')
            : (currentSelectedCompany?.name || (lang === 'en' ? 'Client' : 'Naročnik'));

          const filteredCompanies = companies.filter(
            (c) =>
              c.name.toLowerCase().includes(companySearchQuery.toLowerCase()) ||
              c.domain.toLowerCase().includes(companySearchQuery.toLowerCase())
          );

          return (
            <div className="px-4 py-2 border-b border-zinc-100  bg-zinc-50/40 ">
              <div className="relative" ref={companyDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsCompanyDropdownOpen(!isCompanyDropdownOpen)}
                  className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-100/80  hover:bg-zinc-200/60  text-zinc-800  border border-zinc-200/80  transition-all cursor-pointer shadow-2xs"
                >
                  <div className="flex items-center space-x-2 truncate">
                    <Building2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span className="truncate font-semibold">{selectedTitle}</span>
                    <span className="text-[10px] font-mono text-zinc-400">({selectedCount})</span>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-zinc-400 transition-transform duration-200 shrink-0 ml-1.5 ${
                      isCompanyDropdownOpen ? 'rotate-180 text-zinc-700 ' : ''
                    }`}
                  />
                </button>

                {isCompanyDropdownOpen && (
                  <div className="absolute top-full left-0 right-0 mt-1.5 bg-white  border border-zinc-200  rounded-xl shadow-2xl z-50 p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                    {companies.length >= 4 && (
                      <div className="relative px-1 pt-0.5 pb-1">
                        <Search className="w-3 h-3 text-zinc-400 absolute left-3.5 top-2.5" />
                        <input
                          type="text"
                          maxLength={100}
                          placeholder={lang === 'en' ? 'Search client...' : 'Išči naročnika...'}
                          value={companySearchQuery}
                          onChange={(e) => setCompanySearchQuery(e.target.value)}
                          className="w-full bg-zinc-100  border border-zinc-200/70  rounded-lg pl-7 pr-2.5 py-1 text-xs text-zinc-900  placeholder-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-400 font-sans"
                          autoFocus
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                    )}

                    {/* All Clients option */}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCompanyId('all');
                        setIsCompanyDropdownOpen(false);
                        setCompanySearchQuery('');
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer text-xs ${
                        selectedCompanyId === 'all'
                          ? 'bg-zinc-100  text-zinc-900  font-semibold'
                          : 'text-zinc-600  hover:bg-zinc-50 '
                      }`}
                    >
                      <div className="flex items-center space-x-2 truncate">
                        <span className="text-xs">🌐</span>
                        <span className="truncate">{lang === 'en' ? 'All clients' : 'Vsi naročniki'}</span>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <span className="font-mono text-[10px] text-zinc-400">({audits.length})</span>
                        {selectedCompanyId === 'all' && <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                      </div>
                    </button>

                    <div className="border-t border-zinc-100  my-1" />

                    {/* Filtered company list */}
                    <div className="max-h-56 overflow-y-auto space-y-0.5 no-scrollbar">
                      {filteredCompanies.map((c) => {
                        const isSelected = selectedCompanyId === c.id;
                        const count = audits.filter(
                          (a) =>
                            a.companyId === c.id ||
                            (a.brandName && a.brandName.toLowerCase() === c.name.toLowerCase())
                        ).length;

                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setSelectedCompanyId(c.id);
                              setIsCompanyDropdownOpen(false);
                              setCompanySearchQuery('');
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer text-xs ${
                              isSelected
                                ? 'bg-zinc-100  text-zinc-900  font-semibold'
                                : 'text-zinc-700  hover:bg-zinc-50 '
                            }`}
                          >
                            <div className="truncate pr-2">
                              <div className="flex items-center space-x-1.5 truncate">
                                <span className="truncate font-medium">{c.name}</span>
                                {c.isDefault && (
                                  <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-zinc-200/70  text-zinc-500 shrink-0">
                                    {lang === 'en' ? 'example' : 'primer'}
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-zinc-400 font-mono truncate">{c.domain}</p>
                            </div>
                            <div className="flex items-center space-x-1.5 shrink-0">
                              <span className="font-mono text-[10px] text-zinc-400">({count})</span>
                              {isSelected && <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                            </div>
                          </button>
                        );
                      })}

                      {filteredCompanies.length === 0 && (
                        <div className="py-4 text-center text-xs text-zinc-400">
                          {lang === 'en' ? 'No clients found' : 'Ni najdenih naročnikov'}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {(() => {
            const displayedAudits = selectedCompanyId === 'all'
              ? audits
              : audits.filter((a) => {
                  const matchingCompany = companies.find((c) => c.id === selectedCompanyId);
                  return a.companyId === selectedCompanyId || (matchingCompany && a.brandName && a.brandName.toLowerCase() === matchingCompany.name.toLowerCase());
                });

            if (displayedAudits.length === 0) {
              return (
                <div className="h-48 flex flex-col items-center justify-center text-center p-6 text-zinc-400 text-xs">
                  {lang === 'en' ? 'No recorded audits for the selected client.' : 'Ni zabeleženih meritev za izbranega naročnika.'}
                </div>
              );
            }

            return displayedAudits.map((audit, idx) => {
              const score = Math.round(audit.geoScore);
              const isSelected = selectedIds.includes(audit.id);
              const isCurrent = audit.id === currentAuditId;

              // Find previous (older) audit for the same brand to display Rank Drift
              const olderAudit = displayedAudits.slice(idx + 1).find(
                (a) => a.brandName.toLowerCase() === audit.brandName.toLowerCase()
              );
              const scoreDiff = olderAudit ? Math.round(audit.geoScore - olderAudit.geoScore) : null;

              const scoreBadgeClass =
                score >= 80
                  ? 'bg-emerald-500/10 text-emerald-600  border-emerald-500/20'
                  : score >= 60
                  ? 'bg-sky-500/10 text-sky-600  border-sky-500/20'
                  : 'bg-amber-500/10 text-amber-600  border-amber-500/20';

              return (
                <div
                  key={audit.id}
                  className={`p-3 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-zinc-400  bg-zinc-100/70 '
                      : isCurrent
                      ? 'border-zinc-300  bg-zinc-50/60 '
                      : 'border-zinc-200/70  hover:border-zinc-300  bg-white/70 '
                  }`}
                  onClick={() => {
                    onSelectAudit(audit);
                    onClose();
                  }}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-2.5 flex-1 min-w-0">
                      {onCompareAudits && (
                        <button
                          type="button"
                          onClick={(e) => toggleSelect(audit.id, e)}
                          className="mt-0.5 text-zinc-400 hover:text-zinc-700  cursor-pointer"
                          title={lang === 'en' ? 'Select for comparison' : 'Izberi za primerjavo'}
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-zinc-900 " />
                          ) : (
                            <Square className="w-4 h-4 text-zinc-300 " />
                          )}
                        </button>
                      )}

                      <div className="space-y-1 pr-2 flex-1 min-w-0">
                        <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                          <span className="font-semibold text-xs text-zinc-900 ">
                            {audit.brandName}
                          </span>
                          <span className={`px-2 py-0.2 text-[10px] font-semibold rounded-md border font-mono ${scoreBadgeClass}`}>
                            {score} / 100
                          </span>
                          {audit.isMonitoring && (
                            <span className="px-1.5 py-0.2 text-[10px] font-semibold rounded-md bg-sky-500/10 text-sky-600 border border-sky-500/20 font-mono">
                              {lang === 'en' ? 'Auto' : 'Avt.'}
                            </span>
                          )}
                          {scoreDiff !== null && (
                            <span
                              className={`inline-flex items-center space-x-0.5 text-[10px] font-mono font-bold px-1.5 py-0.2 rounded ${
                                scoreDiff > 0
                                  ? 'bg-emerald-500/10 text-emerald-600 '
                                  : scoreDiff < 0
                                  ? 'bg-rose-500/10 text-rose-600 '
                                  : 'bg-zinc-500/10 text-zinc-500 '
                              }`}
                              title={lang === 'en' ? `Change relative to previous audit (${scoreDiff > 0 ? '+' : ''}${scoreDiff} pts)` : `Premik glede na prejšnjo revizijo (${scoreDiff > 0 ? '+' : ''}${scoreDiff} točk)`}
                            >
                              {scoreDiff > 0 ? (
                                <TrendingUp className="w-2.5 h-2.5" />
                              ) : scoreDiff < 0 ? (
                                <TrendingDown className="w-2.5 h-2.5" />
                              ) : (
                                <Minus className="w-2.5 h-2.5" />
                              )}
                              <span>{scoreDiff > 0 ? `+${scoreDiff}` : scoreDiff}</span>
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-500  font-mono truncate max-w-[170px]">
                          {audit.targetUrl}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono pt-0.5">
                          <span>{new Date(audit.timestamp).toLocaleDateString(lang === 'en' ? 'en-US' : 'sl-SI')} • {lang === 'en' ? 'Visibility' : 'Vidnost'}: {Math.round(audit.shareOfModel ?? audit.citationRate)}%</span>
                          <span className="px-1.5 py-0.2 rounded font-mono text-[10px] bg-zinc-100 text-zinc-600">
                            {audit.enginesUsed?.length || 4} AI
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => onDeleteAudit(audit.id)}
                        className="p-1.5 text-zinc-400 hover:text-rose-600 rounded-lg hover:bg-zinc-100  transition-colors cursor-pointer"
                        title={lang === 'en' ? 'Delete' : 'Izbriši'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          onSelectAudit(audit);
                          onClose();
                        }}
                        className="p-1.5 text-zinc-400 hover:text-zinc-900  rounded-lg hover:bg-zinc-100  transition-colors cursor-pointer"
                        title={lang === 'en' ? 'Load' : 'Naloži'}
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            });
          })()}
        </div>
      </div>
    </div>
  );
}