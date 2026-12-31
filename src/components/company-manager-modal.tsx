'use client';

import React, { useState } from 'react';
import {
  Building2,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  Globe,
  MapPin,
  Tag,
  Search,
  Users,
  Briefcase,
  ExternalLink,
  ChevronRight,
  Wand2,
  Lock,
  ArrowUpRight,
  Loader2,
} from 'lucide-react';
import { CompanyProfile } from '@/lib/types';
import { inferCompanyName, inferIndustry, getTopCompetitorSuggestions, isKnownBrand } from '@/lib/engine/brand-inference';
import { getPlanLimits } from '@/lib/constants/plans';
import { useTranslation } from '@/lib/i18n';

interface CompanyManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  companies: CompanyProfile[];
  activeCompanyId: string | null;
  currentUser?: {
    id?: string;
    role?: 'admin' | 'member';
    plan?: 'individual' | 'pro' | 'agency';
    maxSites?: number;
    subscriptionStatus?: string;
    hasActiveSubscription?: boolean;
    isTrial?: boolean;
  } | null;
  onSelectCompany: (company: CompanyProfile) => void;
  onSaveCompany: (company: CompanyProfile) => Promise<void>;
  onDeleteCompany: (id: string) => Promise<void>;
  isCopilotOpen?: boolean;
  onOpenUpgradeModal?: () => void;
}

export function CompanyManagerModal({
  isOpen,
  onClose,
  companies,
  activeCompanyId,
  currentUser,
  onSelectCompany,
  onSaveCompany,
  onDeleteCompany,
  isCopilotOpen,
  onOpenUpgradeModal,
}: CompanyManagerModalProps) {
  const { lang: uiLang, t } = useTranslation();
  const isAdm = currentUser?.role === 'admin';
  const hasActiveSub = isAdm || currentUser?.hasActiveSubscription || currentUser?.subscriptionStatus === 'active';
  const isTrial = !isAdm && !hasActiveSub;
  const isAgency = isAdm || currentUser?.plan === 'agency';
  const maxSites = currentUser?.maxSites ?? (isAdm ? 999 : getPlanLimits(currentUser?.plan).maxSites);
  const currentCount = companies.length;
  const remainingSlots = Math.max(0, maxSites - currentCount);
  const isLimitReached = maxSites < 900 && currentCount >= maxSites;

  const [search, setSearch] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Partial<CompanyProfile>>({
    name: '',
    domain: '',
    industry: '',
    location: 'Slovenija',
    locale: 'sl',
    competitors: [],
    notes: '',
  });
  const [competitorsText, setCompetitorsText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [hasManuallyEditedName, setHasManuallyEditedName] = useState(false);
  const [hasManuallyEditedIndustry, setHasManuallyEditedIndustry] = useState(false);
  const [hasManuallyEditedCompetitors, setHasManuallyEditedCompetitors] = useState(false);
  const [lastAutoName, setLastAutoName] = useState('');
  const [lastAutoCompetitors, setLastAutoCompetitors] = useState('');
  const [isSuggestingCompetitors, setIsSuggestingCompetitors] = useState(false);
  const [hasAutoDetected, setHasAutoDetected] = useState(false);
  const [liveSuggestions, setLiveSuggestions] = useState<string[]>([]);

  const lastAutoCompetitorsRef = React.useRef(lastAutoCompetitors);
  React.useEffect(() => {
    lastAutoCompetitorsRef.current = lastAutoCompetitors;
  }, [lastAutoCompetitors]);

  const lastSuggestedDomainRef = React.useRef('');

  const handleStartCreate = () => {
    if (isLimitReached) {
      if (typeof window !== 'undefined') {
        
      }
      return;
    }
    setEditingCompany({
      id: '',
      name: '',
      domain: '',
      targetUrl: '',
      industry: '',
      location: 'Slovenija',
      locale: 'sl',
      responseLanguage: 'sl',
      marketCountry: 'Slovenija',
      competitors: [],
      notes: '',
    });
    setCompetitorsText('');
    setHasManuallyEditedName(false);
    setHasManuallyEditedIndustry(false);
    setHasManuallyEditedCompetitors(false);
    setLastAutoName('');
    setLastAutoCompetitors('');
    lastAutoCompetitorsRef.current = '';
    lastSuggestedDomainRef.current = '';
    setLiveSuggestions([]);
    setHasAutoDetected(false);
    setIsEditing(true);
  };

  React.useEffect(() => {
    if (isOpen) {
      if (!isLimitReached && !editingCompany.id) {
        handleStartCreate();
        setIsEditing(true);
      }
    }
  }, [isOpen]);

  const filtered = companies.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.domain.toLowerCase().includes(search.toLowerCase()) ||
    c.industry.toLowerCase().includes(search.toLowerCase())
  );

  const handleStartEdit = (company: CompanyProfile) => {
    setEditingCompany(company);
    const existingComps = company.competitors?.join(', ') || '';
    setCompetitorsText(existingComps);
    setHasManuallyEditedName(true);
    setHasManuallyEditedIndustry(true);
    setHasManuallyEditedCompetitors(Boolean(existingComps.trim()));
    setLastAutoName(company.name);
    setLastAutoCompetitors(existingComps);
    lastAutoCompetitorsRef.current = existingComps;
    lastSuggestedDomainRef.current = company.domain ? company.domain.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').trim() : '';
    setLiveSuggestions(company.competitors || []);
    setHasAutoDetected(false);
    setIsEditing(true);
  };

  const handleDomainChange = (val: string) => {
    setHasAutoDetected(false);
    const inferredName = inferCompanyName(val);
    const known = isKnownBrand(val);

    setEditingCompany((prev) => {
      const next = { ...prev, domain: val };
      if ((!hasManuallyEditedName || !prev.name || prev.name === lastAutoName) && inferredName) {
        next.name = inferredName;
        setLastAutoName(inferredName);
      }
      if (known) {
        const inferredInd = inferIndustry(val, inferredName);
        if ((!hasManuallyEditedIndustry || !prev.industry || prev.industry === 'Splošno') && inferredInd) {
          next.industry = inferredInd;
        }
      }
      return next;
    });

    if (known) {
      const inferredInd = inferIndustry(val, inferredName);
      const suggestedComps = getTopCompetitorSuggestions(val, inferredInd, inferredName);
      if ((!hasManuallyEditedCompetitors || !competitorsText.trim() || competitorsText === lastAutoCompetitors) && suggestedComps.length > 0) {
        const topCompsStr = suggestedComps.slice(0, 5).join(', ');
        setCompetitorsText(topCompsStr);
        setLastAutoCompetitors(topCompsStr);
        lastAutoCompetitorsRef.current = topCompsStr;
        setLiveSuggestions(suggestedComps);
      }
    }
  };

  const handleNameChange = (val: string) => {
    setHasManuallyEditedName(true);
    setEditingCompany((prev) => ({ ...prev, name: val }));

    const currentDomain = editingCompany.domain || '';
    if (isKnownBrand(currentDomain) || isKnownBrand(val)) {
      if (!hasManuallyEditedCompetitors || !competitorsText.trim() || competitorsText === lastAutoCompetitors) {
        const inferredInd = editingCompany.industry || inferIndustry(currentDomain, val);
        const suggestedComps = getTopCompetitorSuggestions(currentDomain, inferredInd, val);
        if (suggestedComps.length > 0) {
          const topCompsStr = suggestedComps.slice(0, 5).join(', ');
          setCompetitorsText(topCompsStr);
          setLastAutoCompetitors(topCompsStr);
          lastAutoCompetitorsRef.current = topCompsStr;
          setLiveSuggestions(suggestedComps);
        }
      }
    }
  };

  const handleAutoPopulateCompetitors = async (
    force = false,
    overrideDomain?: string,
    overrideBrand?: string,
    overrideIndustry?: string
  ) => {
    const rawDomain = (overrideDomain !== undefined ? overrideDomain : (editingCompany.domain || '')).trim();
    if (!rawDomain) return;

    const cleanDomain = rawDomain.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').trim();
    if (!cleanDomain || cleanDomain.length < 3 || !cleanDomain.includes('.')) return;

    if (!force && lastSuggestedDomainRef.current === cleanDomain) {
      return;
    }

    const brandToUse = (overrideBrand !== undefined ? overrideBrand : (editingCompany.name || '')).trim() || inferCompanyName(cleanDomain);
    const industryToUse = (overrideIndustry !== undefined ? overrideIndustry : (editingCompany.industry || '')).trim() || (isKnownBrand(cleanDomain) ? inferIndustry(cleanDomain, brandToUse) : '');
    const locationToUse = editingCompany.marketCountry || editingCompany.location || 'Slovenija';

    lastSuggestedDomainRef.current = cleanDomain;
    setIsSuggestingCompetitors(true);

    try {
      const res = await fetch('/api/competitors/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: cleanDomain,
          brandName: brandToUse,
          industry: industryToUse,
          location: locationToUse,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.competitors) && data.competitors.length > 0) {
          setLiveSuggestions(data.competitors);

          setCompetitorsText((currentText) => {
            const isEmptyOrAuto = !currentText.trim() || currentText === lastAutoCompetitorsRef.current;
            if (force || isEmptyOrAuto) {
              const topCompsStr = data.competitors.slice(0, 5).join(', ');
              lastAutoCompetitorsRef.current = topCompsStr;
              setLastAutoCompetitors(topCompsStr);
              return topCompsStr;
            }
            return currentText;
          });

          if (data.detectedIndustry && (!hasManuallyEditedIndustry || !editingCompany.industry || editingCompany.industry === 'Splošno' || editingCompany.industry === 'Splošne Storitve & Prodaja')) {
            setEditingCompany((prev) => ({ ...prev, industry: data.detectedIndustry }));
          }
          if (data.brand && (!hasManuallyEditedName || !editingCompany.name || editingCompany.name === lastAutoName)) {
            setEditingCompany((prev) => ({ ...prev, name: data.brand }));
            setLastAutoName(data.brand);
          }
          setHasAutoDetected(true);
          return;
        }
      }
    } catch (err) {
      console.warn('Competitor suggestion API failed, using local heuristics:', err);
    } finally {
      setIsSuggestingCompetitors(false);
    }

    if (isKnownBrand(cleanDomain)) {
      const suggestions = getTopCompetitorSuggestions(
        cleanDomain,
        industryToUse,
        brandToUse
      );
      if (suggestions.length > 0) {
        setLiveSuggestions(suggestions);
        setCompetitorsText((currentText) => {
          const isEmptyOrAuto = !currentText.trim() || currentText === lastAutoCompetitorsRef.current;
          if (force || isEmptyOrAuto) {
            const topCompsStr = suggestions.slice(0, 5).join(', ');
            lastAutoCompetitorsRef.current = topCompsStr;
            setLastAutoCompetitors(topCompsStr);
            return topCompsStr;
          }
          return currentText;
        });
      }
    }
  };

  // Debounced auto-population effect when domain is entered
  React.useEffect(() => {
    if (!isOpen || !isEditing || !editingCompany.domain) return;
    const clean = editingCompany.domain.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').trim();
    if (!clean || clean.length < 4 || !clean.includes('.')) return;

    if (hasManuallyEditedCompetitors && competitorsText.trim() && competitorsText !== lastAutoCompetitorsRef.current) {
      return;
    }

    if (lastSuggestedDomainRef.current === clean) {
      return;
    }

    const timer = setTimeout(() => {
      handleAutoPopulateCompetitors(false, clean, editingCompany.name, editingCompany.industry);
    }, 800);

    return () => clearTimeout(timer);
  }, [
    isOpen,
    isEditing,
    editingCompany.domain,
    editingCompany.name,
    editingCompany.industry,
    hasManuallyEditedCompetitors,
    competitorsText
  ]);

  const handleToggleCompetitorChip = (compName: string) => {
    setHasManuallyEditedCompetitors(true);
    const current = competitorsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = current.some((c) => c.toLowerCase() === compName.toLowerCase());
    let updated: string[];
    if (exists) {
      updated = current.filter((c) => c.toLowerCase() !== compName.toLowerCase());
    } else {
      updated = [...current, compName];
    }
    const updatedStr = updated.join(', ');
    setCompetitorsText(updatedStr);
    lastAutoCompetitorsRef.current = updatedStr;
    setLastAutoCompetitors(updatedStr);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCompany.name || !editingCompany.domain) return;

    if (!editingCompany.id && isLimitReached) {
      alert(`Dosegli ste maksimalno število spletnih mest v vašem paketu (največ ${maxSites}). `);
      return;
    }

    setIsSaving(true);
    try {
      const comps = competitorsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const effectiveLang: 'sl' | 'en' = (editingCompany.responseLanguage === 'en' || editingCompany.locale === 'en') ? 'en' : 'sl';

      const toSave: CompanyProfile = {
        id: editingCompany.id || `cmp_${Date.now()}`,
        name: editingCompany.name.trim(),
        domain: editingCompany.domain.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').trim(),
        targetUrl: editingCompany.targetUrl || `https://${editingCompany.domain.replace(/^https?:\/\//i, '').trim()}`,
        industry: editingCompany.industry || 'Splošno',
        location: editingCompany.location || 'Slovenija',
        locale: effectiveLang,
        responseLanguage: effectiveLang,
        marketCountry: editingCompany.marketCountry || 'Slovenija',
        competitors: comps,
        lockedDepartments: editingCompany.lockedDepartments,
        customPrompts: editingCompany.customPrompts,
        isPromptsLocked: editingCompany.isPromptsLocked,
        isDepartmentsLocked: editingCompany.isDepartmentsLocked,
        selectedEngines: editingCompany.selectedEngines,
        savedDepartments: editingCompany.savedDepartments,
        auditArchetype: editingCompany.auditArchetype,
        isMock: editingCompany.isMock,
        notes: editingCompany.notes || '',
        createdAt: editingCompany.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await onSaveCompany(toSave);
      setIsEditing(false);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  React.useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className={`fixed top-0 left-0 bottom-0 ${
        isCopilotOpen ? 'right-0 lg:right-[500px]' : 'right-0'
      } z-50 flex items-center justify-center p-3 sm:p-6 bg-black/40 backdrop-blur-xs overscroll-y-contain transition-[right] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] animate-in fade-in duration-200`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-zinc-200 rounded-xl w-full max-w-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100  bg-zinc-50/50 ">
          <div className="flex items-center space-x-2.5">
            <span className="p-1.5 rounded-lg bg-zinc-900 text-white   shadow-2xs">
              {isAgency ? <Building2 className="w-4 h-4" /> : <Globe className="w-4 h-4" />}
            </span>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="font-semibold text-zinc-900  text-sm tracking-tight">
                  {isAgency ? t('companyManager.title') : 'My Sites'}
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-zinc-100 text-zinc-600 border border-zinc-200">
                  {isAgency
                    ? uiLang === 'sl'
                      ? 'Delovni prostor'
                      : 'Workspace'
                    : `${currentCount} / ${maxSites >= 999 ? '∞' : maxSites} ${uiLang === 'sl' ? 'mest' : 'sites'}`}
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 ">
                {isAgency
                  ? t('companyManager.subtitle')
                  : uiLang === 'sl'
                    ? maxSites <= 1
                      ? 'Upravljajte vaše spletno mesto in njegove privzete nastavitve.'
                      : `Upravljajte vaša spletna mesta (do ${maxSites}) in njihove privzete nastavitve.`
                    : `Manage your websites and their default audit settings.`}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {!isEditing && (
              !isLimitReached ? (
                <button
                  type="button"
                  onClick={handleStartCreate}
                  className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-zinc-950 text-white text-xs font-medium hover:bg-zinc-800  transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAgency ? t('companyManager.newClient') : uiLang === 'sl' ? 'Novo spletno mesto' : 'New site'}</span>
                </button>
              ) : onOpenUpgradeModal ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenUpgradeModal();
                  }}
                  className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-900 border border-amber-300 text-xs font-semibold hover:bg-amber-100 transition-colors cursor-pointer"
                  title="Dosežena kvota v paketu"
                >
                  <Lock className="w-3.5 h-3.5 text-amber-700" />
                  <span>Nadgradi paket</span>
                  <ArrowUpRight className="w-3 h-3 text-amber-600" />
                </button>
              ) : (
                <a
                  href="#"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-900 border border-amber-300 text-xs font-semibold hover:bg-amber-100 transition-colors cursor-pointer"
                  title="Dosežena kvota v paketu"
                >
                  <Lock className="w-3.5 h-3.5 text-amber-700" />
                  <span>Nadgradi paket</span>
                  <ArrowUpRight className="w-3 h-3 text-amber-600" />
                </a>
              )
            )}
            <button
              onClick={onClose}
              className="p-1.5 text-zinc-400 hover:text-zinc-700  rounded-lg hover:bg-zinc-100  transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {isEditing ? (
            /* Edit / Create Form */
            <form onSubmit={handleSave} className="space-y-3.5">
              <div className="flex items-center justify-between pb-2 border-b border-zinc-100 ">
                <h4 className="text-xs font-bold text-zinc-900 ">
                  {editingCompany.id ? t('companyManager.editProfile') : t('companyManager.createProfile')}
                </h4>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="text-xs text-zinc-500 hover:text-zinc-900  cursor-pointer"
                >
                  {t('companyManager.cancel')}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-zinc-700 ">
                      {t('companyManager.companyNameLabel')}
                    </label>
                    {(() => {
                      const domainName = editingCompany.domain ? inferCompanyName(editingCompany.domain) : '';
                      if (domainName && domainName !== editingCompany.name) {
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCompany((prev) => ({ ...prev, name: domainName }));
                              setHasManuallyEditedName(true);
                              setLastAutoName(domainName);
                            }}
                            className="text-[10px] font-medium text-zinc-950  hover:underline inline-flex items-center space-x-1 cursor-pointer"
                            title="Uporabi predlagano ime znamke"
                          >
                            <Wand2 className="w-2.5 h-2.5" />
                            <span>{t('companyManager.suggestionPrefix')} <strong>{domainName}</strong></span>
                          </button>
                        );
                      }
                      return null;
                    })()}
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    placeholder={uiLang === 'sl' ? 'npr. Moja blagovna znamka' : 'e.g. Acme Corp'}
                    value={editingCompany.name || ''}
                    onChange={(e) => handleNameChange(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200  bg-zinc-50/60  text-zinc-900  focus:outline-none focus:border-zinc-400 "
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-zinc-700">
                      {t('companyManager.domainLabel')}
                    </label>
                    {isSuggestingCompetitors ? (
                      <span className="text-[10px] font-medium text-zinc-950 flex items-center gap-1">
                        <Loader2 className="w-2.5 h-2.5 animate-spin text-zinc-950" />
                        <span>{t('companyManager.inspectingPage')}</span>
                      </span>
                    ) : hasAutoDetected ? (
                      <span className="text-[10px] font-medium text-emerald-600 flex items-center gap-1">
                        <Check className="w-2.5 h-2.5 text-emerald-600" />
                        <span>{t('companyManager.detectedFromPage')}</span>
                      </span>
                    ) : editingCompany.domain?.trim() ? (
                      <button
                        type="button"
                        onClick={() => handleAutoPopulateCompetitors(true)}
                        className="text-[10px] font-medium text-zinc-500 hover:text-zinc-950 flex items-center gap-1 transition-colors cursor-pointer"
                        title={uiLang === 'sl' ? 'Preberi vsebino strani in zaznaj panogo ter tekmece z AI' : 'Inspect website content and detect industry & competitors with AI'}
                      >
                        <Wand2 className="w-2.5 h-2.5 text-zinc-700" />
                        <span>{t('companyManager.inspectPageBtn')}</span>
                      </button>
                    ) : (
                      <span className="text-[10px] text-zinc-400">Auto-detect</span>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    placeholder={uiLang === 'sl' ? 'npr. example.si' : 'e.g. example.com'}
                    value={editingCompany.domain || ''}
                    onChange={(e) => handleDomainChange(e.target.value)}
                    onBlur={() => {
                      if (editingCompany.domain && (!competitorsText.trim() || competitorsText === lastAutoCompetitors)) {
                        handleAutoPopulateCompetitors(false, editingCompany.domain, editingCompany.name, editingCompany.industry);
                      }
                    }}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200  bg-zinc-50/60  text-zinc-900  font-mono focus:outline-none focus:border-zinc-400 "
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-zinc-700 ">
                      {t('companyManager.industryLabel')}
                    </label>
                    {(() => {
                      const indSuggestion = inferIndustry(editingCompany.domain || '', editingCompany.name);
                      if (indSuggestion && indSuggestion !== editingCompany.industry && indSuggestion !== 'Splošne Storitve & Prodaja') {
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCompany((prev) => ({ ...prev, industry: indSuggestion }));
                              setHasManuallyEditedIndustry(true);
                            }}
                            className="text-[10px] font-medium text-zinc-950  hover:underline inline-flex items-center space-x-1 cursor-pointer"
                            title="Uporabi predlagano panogo"
                          >
                            <Wand2 className="w-2.5 h-2.5" />
                            <span>{t('companyManager.suggestionPrefix')} <strong>{indSuggestion}</strong></span>
                          </button>
                        );
                      }
                      return null;
                    })()}
                  </div>
                  <input
                    type="text"
                    maxLength={80}
                    placeholder={uiLang === 'sl' ? 'npr. Marketing in digitalna agencija' : 'e.g. Marketing & Digital Agency'}
                    value={editingCompany.industry || ''}
                    onChange={(e) => {
                      setHasManuallyEditedIndustry(true);
                      setEditingCompany({ ...editingCompany, industry: e.target.value });
                    }}
                    onBlur={() => {
                      if (editingCompany.domain && (!competitorsText.trim() || competitorsText === lastAutoCompetitors)) {
                        handleAutoPopulateCompetitors(false, editingCompany.domain, editingCompany.name, editingCompany.industry);
                      }
                    }}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200  bg-zinc-50/60  text-zinc-900  focus:outline-none focus:border-zinc-400 "
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700  mb-1">
                    {t('companyManager.targetCountryLabel')}
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    placeholder={uiLang === 'sl' ? 'npr. Slovenija ali Global' : 'e.g. United States or Global'}
                    value={editingCompany.marketCountry || editingCompany.location || 'Slovenija'}
                    onChange={(e) => setEditingCompany({ ...editingCompany, marketCountry: e.target.value, location: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200  bg-zinc-50/60  text-zinc-900  focus:outline-none focus:border-zinc-400 "
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700  mb-1">
                  {t('companyManager.responseLanguageLabel')}
                </label>
                <div className="inline-flex p-0.5 rounded-lg bg-zinc-100  border border-zinc-200  text-xs w-full max-w-sm">
                  <button
                    type="button"
                    onClick={() => setEditingCompany({ ...editingCompany, responseLanguage: 'sl', locale: 'sl' })}
                    className={`flex-1 py-1.5 rounded-md font-semibold text-center transition-all cursor-pointer ${
                      (editingCompany.responseLanguage || editingCompany.locale || 'sl') === 'sl'
                        ? 'bg-white  text-zinc-900  shadow-2xs'
                        : 'text-zinc-500  hover:text-zinc-800'
                    }`}
                  >
                    Slovenščina
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCompany({ ...editingCompany, responseLanguage: 'en', locale: 'en' })}
                    className={`flex-1 py-1.5 rounded-md font-semibold text-center transition-all cursor-pointer ${
                      (editingCompany.responseLanguage || editingCompany.locale) === 'en'
                        ? 'bg-white  text-zinc-900  shadow-2xs'
                        : 'text-zinc-500  hover:text-zinc-800'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-zinc-700">
                    {t('companyManager.competitorsLabel')}
                  </label>
                  <button
                    type="button"
                    onClick={() => handleAutoPopulateCompetitors(true)}
                    disabled={isSuggestingCompetitors || !editingCompany.domain?.trim()}
                    className="inline-flex items-center space-x-1 text-[11px] font-medium text-emerald-600 hover:text-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    title={t('companyManager.suggestCompetitorsBtn')}
                  >
                    {isSuggestingCompetitors ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin text-emerald-600" />
                        <span>{t('companyManager.suggesting')}</span>
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-3 h-3 text-zinc-700" />
                        <span>{t('companyManager.suggestCompetitorsBtn')}</span>
                      </>
                    )}
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={250}
                  placeholder={uiLang === 'sl' ? 'npr. Tekmec A, Tekmec B, Tekmec C' : 'e.g. Competitor A, Competitor B, Competitor C'}
                  value={competitorsText}
                  onChange={(e) => {
                    setHasManuallyEditedCompetitors(true);
                    setCompetitorsText(e.target.value);
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 bg-zinc-50/60 text-zinc-900 focus:outline-none focus:border-zinc-400"
                />

                <span className="text-[10px] text-zinc-400 mt-1 block">
                  {t('companyManager.competitorsFootnote')}
                </span>

                {liveSuggestions.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-zinc-100">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider flex items-center gap-1">
                        <Wand2 className="w-2.5 h-2.5 text-zinc-700" />
                        {t('companyManager.moreCompetitorsSuggested')}
                      </span>
                      {competitorsText.trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            const topFive = liveSuggestions.slice(0, 5).join(', ');
                            setCompetitorsText(topFive);
                            lastAutoCompetitorsRef.current = topFive;
                            setLastAutoCompetitors(topFive);
                            setHasManuallyEditedCompetitors(true);
                          }}
                          className="text-[10px] text-zinc-400 hover:text-zinc-700 underline cursor-pointer"
                        >
                          Uporabi predlagane
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {liveSuggestions.map((comp) => {
                        const currentList = competitorsText
                          .split(',')
                          .map((s) => s.trim().toLowerCase())
                          .filter(Boolean);
                        const isSelected = currentList.includes(comp.toLowerCase());
                        return (
                          <button
                            key={comp}
                            type="button"
                            onClick={() => handleToggleCompetitorChip(comp)}
                            className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[11px] transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs font-semibold'
                                : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600 border border-transparent'
                            }`}
                          >
                            {isSelected ? (
                              <Check className="w-2.5 h-2.5 text-emerald-600" />
                            ) : (
                              <Plus className="w-2.5 h-2.5 text-zinc-400" />
                            )}
                            <span>{comp}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700  mb-1">
                  {t('companyManager.notesLabel')}
                </label>
                <textarea
                  rows={2}
                  maxLength={1000}
                  placeholder={uiLang === 'sl' ? 'npr. Cilj Q4 2026: povečati AI vidnost in delež priporočil.' : 'e.g. Q4 2026 goal: increase AI visibility and recommendation share.'}
                  value={editingCompany.notes || ''}
                  onChange={(e) => setEditingCompany({ ...editingCompany, notes: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200  bg-zinc-50/60  text-zinc-900  focus:outline-none focus:border-zinc-400 "
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 text-xs text-zinc-600  hover:text-zinc-900  rounded-lg hover:bg-zinc-100  transition-colors cursor-pointer"
                >
                  {uiLang === 'sl' ? 'Prekliči' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center space-x-1.5 px-4 py-1.5 rounded-lg bg-zinc-950 text-white text-xs font-medium hover:bg-zinc-800  disabled:opacity-50 transition-all cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isSaving ? t('companyManager.saving') : t('companyManager.save')}</span>
                </button>
              </div>
            </form>
          ) : (
            /* Companies List View */
            <div className="space-y-3">
              {isLimitReached && (
                <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-amber-50/80 border border-amber-200/90 text-amber-900 text-xs">
                  <div className="flex items-center gap-2.5">
                    <div className="p-1 rounded-md bg-amber-100 text-amber-700 shrink-0">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="font-semibold">
                        {isAgency
                          ? `All site slots used (${currentCount} / ${maxSites})`
                          : `Limit reached (${currentCount} / ${maxSites})`}
                      </span>
                      <p className="text-[11px] text-amber-800/90 mt-0.5">
                        {`You have reached the configured site limit (${maxSites}) for this workspace.`}
                      </p>
                    </div>
                  </div>
                  {onOpenUpgradeModal ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenUpgradeModal();
                      }}
                      className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 text-white font-semibold text-[11px] hover:bg-zinc-800 transition-colors cursor-pointer"
                    >
                      <span>Nadgradi</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  ) : (
                    <a
                      href="#"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 text-white font-semibold text-[11px] hover:bg-zinc-800 transition-colors cursor-pointer"
                    >
                      <span>Nadgradi</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}

              {/* Search filter */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  maxLength={100}
                  placeholder={isAgency ? t('companyManager.searchPlaceholder') : uiLang === 'sl' ? 'Išči po imenu ali domeni spletnega mesta...' : 'Search by site name or domain...'}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-zinc-200  bg-zinc-50/60  text-zinc-900  placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400  font-mono"
                />
              </div>

              {filtered.length === 0 ? (
                <div className="p-8 text-center text-zinc-400  text-xs space-y-2">
                  <Building2 className="w-8 h-8 mx-auto opacity-40" />
                  <p>{t('companyManager.noClientsFound')}</p>
                  <button
                    type="button"
                    onClick={handleStartCreate}
                    className="text-xs font-semibold text-zinc-900  underline hover:opacity-80 cursor-pointer"
                  >
                    {t('companyManager.addFirstClient')}
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-zinc-100  border border-zinc-200/80  rounded-xl overflow-hidden">
                  {filtered.map((company) => {
                    const isActive = company.id === activeCompanyId;

                    return (
                      <div
                        key={company.id}
                        className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors ${
                          isActive
                            ? 'bg-zinc-50 '
                            : 'bg-white  hover:bg-zinc-50/60 '
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center space-x-2">
                            <span className="font-semibold text-xs text-zinc-900 ">
                              {company.name}
                            </span>
                            {isActive && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded font-mono font-medium bg-emerald-500/10 text-emerald-600  border border-emerald-500/20">
                                {t('companyManager.activeWorkspace')}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500 ">
                            <span className="font-mono flex items-center space-x-1">
                              <Globe className="w-3 h-3" />
                              <span>{company.domain}</span>
                            </span>
                            {company.industry && (
                              <span className="flex items-center space-x-1">
                                <Briefcase className="w-3 h-3" />
                                <span>{company.industry}</span>
                              </span>
                            )}
                            {company.location && (
                              <span className="flex items-center space-x-1">
                                <MapPin className="w-3 h-3" />
                                <span>{company.location}</span>
                              </span>
                            )}
                          </div>

                          {company.competitors && company.competitors.length > 0 && (
                            <div className="flex items-center space-x-1.5 pt-0.5">
                              <span className="text-[10px] text-zinc-400 font-medium">{uiLang === 'en' ? 'Competitors:' : 'Tekmeci:'}</span>
                              <div className="flex flex-wrap gap-1">
                                {company.competitors.map((comp, idx) => (
                                  <span
                                    key={idx}
                                    className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-100  text-zinc-700  font-mono"
                                  >
                                    {comp}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center space-x-1.5 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectCompany(company);
                              onClose();
                            }}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-zinc-200  text-zinc-900 '
                                : 'bg-zinc-900 hover:bg-zinc-800 text-white   '
                            }`}
                          >
                            {isActive ? t('companyManager.selected') : t('companyManager.selectForAudit')}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleStartEdit(company)}
                            className="p-1.5 text-zinc-400 hover:text-zinc-700  rounded-md hover:bg-zinc-100  transition-colors cursor-pointer"
                            title={t('companyManager.editProfile')}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onDeleteCompany(company.id)}
                            className="p-1.5 text-zinc-400 hover:text-rose-600  rounded-md hover:bg-rose-50  transition-colors cursor-pointer"
                            title={t('companyManager.delete')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
