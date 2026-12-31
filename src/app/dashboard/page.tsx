'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AuditForm, isGenericFallbackPromptList } from '@/components/audit-form';
import { LiveWarRoom, WarRoomLog } from '@/components/live-war-room';
import { AuditProgressWidget } from '@/components/audit-progress-widget';
import { ScoreHero } from '@/components/score-hero';
import { OverviewDashboard } from '@/components/overview-dashboard';
import { CategoryBarsPanel, CompetitionPanel, SourcesSpendPanel, DataQualityPanel } from '@/components/overview-detail-panels';
import { AgencyDashboard } from '@/components/agency/agency-dashboard';
import { BrandDashboard } from '@/components/brand/brand-dashboard';
import { BrandProfilingTab } from '@/components/brand/brand-profiling-tab';
import { RadarCategoryChart } from '@/components/radar-category-chart';
import { ResponseInspector } from '@/components/response-inspector';
import { ActionPlanStudio } from '@/components/action-plan-studio';
import { CompetitorIntelligence } from '@/components/competitor-intelligence';
import { HistoryDrawer } from '@/components/history-drawer';
import { SettingsModal } from '@/components/settings-modal';
import { CodeExportModal } from '@/components/code-export-modal';
import { ExecutiveReportModal } from '@/components/executive-report-modal';
import { ExecutivePortfolioReportModal } from '@/components/executive-portfolio-report-modal';
import { AuditCompareModal } from '@/components/audit-compare-modal';
import { TechnicalDashboard } from '@/components/technical-dashboard';
import { CompanyManagerModal } from '@/components/company-manager-modal';
import { QueryBundlesModal } from '@/components/query-bundles-modal';
import { CompanyWorkspace } from '@/components/company-workspace';
import { PromptStagingStep, PreparedAuditContext, StagedPrompt } from '@/components/prompt-staging-step';
import { FactCheckCard } from '@/components/fact-check-card';
import { FactChecker } from '@/lib/engine/fact-checker';
import { ContentOptimizerModal } from '@/components/content-optimizer-modal';
import { GA4AiTrackingModal } from '@/components/ga4-ai-tracking-modal';
import { CopilotDrawer } from '@/components/geo-copilot/copilot-drawer';
import { ElementInspector } from '@/components/geo-copilot/element-inspector';
import { TextSelectionToolbar } from '@/components/geo-copilot/text-selection-toolbar';
import { CopilotElementContext, ClientActionToolName } from '@/lib/copilot/types';
import { matchAuditToCompany } from '@/lib/copilot/context';
import { isTechnicalOnlyScan } from '@/lib/analytics/aggregate';
import { GEOScoreResult, SupportedEngine, CompanyProfile, AgencySettings } from '@/lib/types';
import { getPlanLimits } from '@/lib/constants/plans';
import {
  LayoutDashboard,
  Users,
  Table,
  MessageSquare,
  CheckSquare,
  Loader2,
  CheckCircle2,
  Sparkles,
  Fingerprint,
  Globe,
  ShieldCheck,
  Activity,
  Gauge,
  Building2,
  Settings,
  LogOut,
  ArrowLeft,
  Wallet,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { SidebarNav, NavItem, SidebarFooter, GeoLogo } from '@/components/ui';
import { getUserCredits, formatCredits } from '@/lib/constants/credits';

type AuditPhase = 'idle' | 'preparing' | 'review_prompts' | 'auditing' | 'complete';
type TabKey = 'overview' | 'technical' | 'competitors' | 'profiling' | 'table' | 'responses' | 'actions';
type AgencyTabKey = 'agency_overview' | 'agency_clients' | 'agency_scans' | 'agency_logs' | 'agency_settings' | 'back_to_brand';

export default function HomePage() {
  const { lang, locale, setLocale, t } = useTranslation();
  const [phase, setPhase] = useState<AuditPhase>('idle');
  const phaseRef = useRef<AuditPhase>(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [agencyTab, setAgencyTab] = useState<AgencyTabKey>('agency_overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [currentAudit, setCurrentAudit] = useState<GEOScoreResult | null>(null);
  const [pastAudits, setPastAudits] = useState<GEOScoreResult[]>([]);
  const [hasApiKeys, setHasApiKeys] = useState(false);

  // Multi-Company & Agency OS State
  const [companies, setCompanies] = useState<CompanyProfile[]>([]);
  const [companiesLoaded, setCompaniesLoaded] = useState(false);
  const [activeCompany, setActiveCompany] = useState<CompanyProfile | null>(null);
  const [isNewScanForCompany, setIsNewScanForCompany] = useState(false);

  // Fresh refs for popstate event listener without re-binding
  const companiesRef = useRef<CompanyProfile[]>([]);
  useEffect(() => {
    companiesRef.current = companies;
  }, [companies]);

  const pastAuditsRef = useRef<GEOScoreResult[]>([]);
  useEffect(() => {
    pastAuditsRef.current = pastAudits;
  }, [pastAudits]);

  const activeCompanyRef = useRef<CompanyProfile | null>(null);
  useEffect(() => {
    activeCompanyRef.current = activeCompany;
  }, [activeCompany]);

  // URL & Browser History synchronization
  const updateDashboardUrl = useCallback(
    (companyId?: string | null, view?: string | null, auditId?: string | null, replace = false) => {
      if (typeof window === 'undefined') return;
      const url = new URL(window.location.href);

      if (companyId && companyId !== 'none') {
        url.searchParams.set('company', companyId);
      } else {
        url.searchParams.delete('company');
      }

      if (view) {
        url.searchParams.set('view', view);
      } else {
        url.searchParams.delete('view');
      }

      if (auditId) {
        url.searchParams.set('auditId', auditId);
      } else {
        url.searchParams.delete('auditId');
      }

      const state = {
        companyId: companyId || null,
        view: view || null,
        auditId: auditId || null,
      };

      if (replace) {
        window.history.replaceState(state, '', url.pathname + url.search);
      } else {
        if (window.location.search !== url.search) {
          window.history.pushState(state, '', url.pathname + url.search);
        }
      }
    },
    []
  );

  const handleSelectCompany = useCallback(
    (comp: CompanyProfile | null) => {
      setActiveCompany(comp);
      setIsNewScanForCompany(false);
      if (typeof window !== 'undefined') {
        if (comp) {
          localStorage.setItem('geoo_active_company_id', comp.id);
          updateDashboardUrl(comp.id, null, null);
        } else {
          localStorage.setItem('geoo_active_company_id', 'none');
          updateDashboardUrl(null, null, null, true);
        }
      }
    },
    [updateDashboardUrl]
  );

  const handleStartNewScanForCompany = useCallback(() => {
    setIsNewScanForCompany(true);
    updateDashboardUrl(activeCompanyRef.current?.id || null, 'new-scan', null);
  }, [updateDashboardUrl]);

  const handleCancelNewScan = useCallback(() => {
    setIsNewScanForCompany(false);
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('view') === 'new-scan') {
      window.history.back();
    } else {
      updateDashboardUrl(activeCompanyRef.current?.id || null, null, null, true);
    }
  }, [updateDashboardUrl]);

  const handleBackToAgency = useCallback(() => {
    if (typeof window !== 'undefined') {
      setActiveCompany(null);
      setIsNewScanForCompany(false);
      localStorage.setItem('geoo_active_company_id', 'none');
      updateDashboardUrl(null, null, null, true);
    } else {
      handleSelectCompany(null);
    }
  }, [handleSelectCompany, updateDashboardUrl]);

  const handleViewAudit = useCallback(
    (audit: GEOScoreResult) => {
      setCurrentAudit(audit);
      setPhase('complete');
      setActiveTab('overview');
      updateDashboardUrl(activeCompanyRef.current?.id || audit.companyId || null, null, audit.id);
    },
    [updateDashboardUrl]
  );

  const handleBackFromAudit = useCallback(() => {
    setIsNewScanForCompany(false);
    setPhase('idle');
    setCurrentAudit(null);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('auditId')) {
        // If this audit was pushed into history during this session, pop it cleanly via history.back()
        if (window.history.state && window.history.state.auditId) {
          window.history.back();
          return;
        }
      }
      // If directly navigated, refreshed, or no prior history state, replace in-place with company URL
      updateDashboardUrl(activeCompanyRef.current?.id || null, null, null, true);
    }
  }, [updateDashboardUrl]);

  // Listen for browser Back / Forward buttons and sync UI state seamlessly
  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const compId = params.get('company');
      const view = params.get('view');
      const auditId = params.get('auditId');

      // 1. Sync review-prompts, new-scan, and idle views seamlessly on Back / Forward
      if (view === 'review-prompts') {
        if (preparedContextRef.current) {
          setPhase('review_prompts');
        } else {
          setIsNewScanForCompany(true);
          setPhase('idle');
        }
      } else if (view === 'new-scan') {
        setIsNewScanForCompany(true);
        setPhase('idle');
      } else {
        setIsNewScanForCompany(false);
        if (phaseRef.current === 'review_prompts' || phaseRef.current === 'preparing') {
          setPhase('idle');
        }
      }

      // 2. Sync active company (e.g. user pressed Back from company to agency)
      if (compId && compId !== 'none') {
        const matched = companiesRef.current.find((c) => c.id === compId || c.domain === compId);
        if (matched) {
          setActiveCompany(matched);
          localStorage.setItem('geoo_active_company_id', matched.id);
        }
      } else {
        setActiveCompany(null);
        localStorage.setItem('geoo_active_company_id', 'none');
      }

      // 3. Sync audit detail view
      if (auditId && pastAuditsRef.current.length > 0) {
        const matchedAudit = pastAuditsRef.current.find((a) => a.id === auditId);
        if (matchedAudit) {
          setCurrentAudit(matchedAudit);
          setPhase('complete');
          setActiveTab('overview');
        }
      } else if (!auditId) {
        if (phaseRef.current !== 'auditing') {
          setPhase('idle');
          setCurrentAudit(null);
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState(false);
  const [isQueryBundlesModalOpen, setIsQueryBundlesModalOpen] = useState(false);
  const [agencySettings, setAgencySettings] = useState<AgencySettings | undefined>(undefined);
  const [externalPrompts, setExternalPrompts] = useState<{ promptText: string; intent: string }[] | undefined>(undefined);
  const [externalArchetype, setExternalArchetype] = useState<'raw_discovery' | 'trust_reputation' | 'custom' | undefined>(undefined);
  const [spendingAnalytics, setSpendingAnalytics] = useState<any>(null);
  const [targetResponseEngine, setTargetResponseEngine] = useState<SupportedEngine | undefined>(undefined);

  // Staged Audit Context & Prompts
  const [preparedContext, setPreparedContext] = useState<PreparedAuditContext | null>(null);
  const preparedContextRef = useRef<PreparedAuditContext | null>(null);
  useEffect(() => {
    preparedContextRef.current = preparedContext;
  }, [preparedContext]);
  const [stagedPrompts, setStagedPrompts] = useState<StagedPrompt[]>([]);
  const [isRegenerating, setIsRegenerating] = useState(false);

  // Modals & Drawers
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isPortfolioReportOpen, setIsPortfolioReportOpen] = useState(false);
  const [portfolioReportAudits, setPortfolioReportAudits] = useState<GEOScoreResult[]>([]);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [isGa4Open, setIsGa4Open] = useState(false);
  const [isOptimizerOpen, setIsOptimizerOpen] = useState(false);
  const [optimizerInitialContent, setOptimizerInitialContent] = useState('');
  const [optimizerInitialKeyword, setOptimizerInitialKeyword] = useState('');
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  useEffect(() => {
    if (!isLogoutModalOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLogoutModalOpen(false);
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isLogoutModalOpen]);

  // Beta User Authentication & Spend Cap State
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    name: string;
    email?: string;
    role: 'admin' | 'member';
    plan?: 'individual' | 'pro' | 'agency';
    maxSites?: number;
    inviteCode?: string;
    currentSpendUsd: number;
    spendLimitUsd: number;
    remainingUsd: number;
    bonusBalanceUsd?: number;
    monthlyCredits?: number;
    usedCredits?: number;
    bonusCredits?: number;
    remainingCredits?: number;
    hasCompletedTour: boolean;
    subscriptionStatus?: string;
    hasActiveSubscription?: boolean;
    isTrial?: boolean;
    stripeCustomerId?: string | null;
    currentPeriodEnd?: string | null;
    createdAt?: string | null;
  } | null>(null);
  const [isQuotaModalOpen, setIsQuotaModalOpen] = useState(false);

  const userCredits = getUserCredits(currentUser as any);
  const isAdm = currentUser?.role === 'admin';

  const [comparePair, setComparePair] = useState<{
    baseAudit: GEOScoreResult | null;
    compareAudit: GEOScoreResult | null;
  }>({ baseAudit: null, compareAudit: null });

  const handleOpenOptimizer = (content?: string, keyword?: string) => {
    setOptimizerInitialContent(content || '');
    setOptimizerInitialKeyword(keyword || '');
    setIsOptimizerOpen(true);
  };

  // Copilot Agent State & Handlers
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [isCopilotInspecting, setIsCopilotInspecting] = useState(false);
  const [inspectedElement, setInspectedElement] = useState<CopilotElementContext | null>(null);
  const [copilotSelectedText, setCopilotSelectedText] = useState<string | null>(null);

  const handleCopilotAction = (action: ClientActionToolName, args: Record<string, any>) => {
    switch (action) {
      case 'switch_tab':
        if (args.tab) {
          setActiveTab(args.tab as TabKey);
        }
        break;
      case 'open_optimizer':
        handleOpenOptimizer(args.content, args.keyword);
        break;
      case 'open_ga4_modal':
        setIsGa4Open(true);
        break;
      case 'export_tasks':
        setIsExportOpen(true);
        break;
      case 'filter_responses':
        setActiveTab('responses');
        break;
      case 'highlight_element':
        // Highlight logic handled within CopilotDrawer DOM scroll
        break;
      default:
        console.log('Unhandled copilot action:', action, args);
    }
  };

  // Live Progress State
  const [currentStep, setCurrentStep] = useState(1);
  const [statusMessage, setStatusMessage] = useState('');
  const [logs, setLogs] = useState<WarRoomLog[]>([]);
  const [activeEngines, setActiveEngines] = useState<SupportedEngine[]>([
    'chatgpt',
    'perplexity',
    'gemini',
    'google_aio',
    'google_aimode',
    'copilot',
    'claude',
  ]);
  const [engineStatuses, setEngineStatuses] = useState<
    Record<string, 'pending' | 'running' | 'completed' | 'failed'>
  >({});

  // Background Auditing & Notification State
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditingBrand, setAuditingBrand] = useState('');
  const [auditingCompanyId, setAuditingCompanyId] = useState<string | null>(null);
  const [completedAuditResult, setCompletedAuditResult] = useState<GEOScoreResult | null>(null);
  const [notifiedCompanyIds, setNotifiedCompanyIds] = useState<string[]>([]);
  const [isMobileWidgetDismissed, setIsMobileWidgetDismissed] = useState(false);

  // Polling ref for background persisted scans
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);


  const fetchCurrentUser = async () => {
    try {
      const res = await fetch('/api/auth/me', {
        cache: 'no-store',
        headers: { Pragma: 'no-cache', 'Cache-Control': 'no-cache' },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          try {
            const lastUid = localStorage.getItem('geoo_last_user_id');
            if (lastUid && lastUid !== data.user.id) {
              localStorage.removeItem('geoo_active_company_id');
              localStorage.removeItem('geoo_active_scan');
              Object.keys(localStorage)
                .filter((k) => k.startsWith('geoo_locked_prompts_'))
                .forEach((k) => localStorage.removeItem(k));
            }
            localStorage.setItem('geoo_last_user_id', data.user.id);
          } catch {}
          setCurrentUser(data.user);
          if (data.user.role !== 'admin') {
            setActiveEngines(['chatgpt', 'perplexity', 'gemini', 'copilot']);
          }
          return;
        }
      }
      if (res.status === 401) {
        return;
      }
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    setIsLogoutModalOpen(false);
  };

  const [billingToast, setBillingToast] = useState<string | null>(null);

  // Initial load
  useEffect(() => {
    fetchCurrentUser();
    loadHistory();
    checkSettings();
    loadCompanies();
    loadSpending();
    checkForPersistedScan();

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, []);

  const loadSpending = async () => {
    try {
      const res = await fetch('/api/spending', {
        cache: 'no-store',
        headers: { Pragma: 'no-cache', 'Cache-Control': 'no-cache' },
      });
      const data = await res.json();
      setSpendingAnalytics(data);
    } catch {
      // ignore
    }
  };

  const loadCompanies = async () => {
    try {
      const res = await fetch('/api/companies');
      const data = await res.json();
      if (data.companies && typeof window !== 'undefined') {
        let hidden: string[] = [];
        try { hidden = JSON.parse(localStorage.getItem('geoo_hidden_samples') || '[]'); } catch {}
        data.companies = data.companies.filter((c: CompanyProfile) => !(c.isDefault && hidden.includes(c.id)));
      }
      if (data.companies && data.companies.length > 0) {
        setCompanies(data.companies);
        companiesRef.current = data.companies;

        let activeId: string | null = null;
        let viewParam: string | null = null;
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const compFromUrl = params.get('company');
          viewParam = params.get('view');
          if (compFromUrl && compFromUrl !== 'none') {
            activeId = compFromUrl;
          }
        }

        if (activeId) {
          const matched = data.companies.find((c: CompanyProfile) => c.id === activeId || c.domain === activeId);
          setActiveCompany(matched || null);
          if (matched && typeof window !== 'undefined') {
            localStorage.setItem('geoo_active_company_id', matched.id);
            const url = new URL(window.location.href);
            url.searchParams.set('company', matched.id);
            if (viewParam === 'new-scan') {
              url.searchParams.set('view', 'new-scan');
              setIsNewScanForCompany(true);
            } else if (viewParam === 'review-prompts') {
              url.searchParams.set('view', 'new-scan');
              setIsNewScanForCompany(true);
            }
            window.history.replaceState({ companyId: matched.id, view: viewParam === 'review-prompts' ? 'new-scan' : (viewParam || null) }, '', url.pathname + url.search);
          }
        } else {
          setActiveCompany(null);
          if (typeof window !== 'undefined') {
            localStorage.setItem('geoo_active_company_id', 'none');
          }
        }
      } else {
        setCompanies([]);
        companiesRef.current = [];
        setActiveCompany(null);
      }
    } catch {
      // ignore
    } finally {
      setCompaniesLoaded(true);
    }
  };

  const handleUpdateCompany = async (comp: CompanyProfile) => {
    await loadCompanies();
    if (activeCompany?.id === comp.id) {
      setActiveCompany(comp);
    }
  };

  const loadHistory = async () => {
    try {
      const res = await fetch('/api/history', {
        cache: 'no-store',
        headers: { Pragma: 'no-cache', 'Cache-Control': 'no-cache' },
      });
      const data = await res.json();
      if (data.audits && Array.isArray(data.audits)) {
        setPastAudits((prev) => {
          const serverIds = new Set(data.audits.map((a: GEOScoreResult) => a.id));
          const localOnly = prev.filter((a) => !serverIds.has(a.id));
          const merged = [...localOnly, ...data.audits].sort(
            (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
          );
          pastAuditsRef.current = merged;
          return merged;
        });
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const reqId = params.get('auditId');
          if (reqId) {
            const matched = data.audits.find((a: GEOScoreResult) => a.id === reqId);
            if (matched) {
              setCurrentAudit(matched);
              setPhase('complete');
              const tab = params.get('tab') as TabKey;
              if (tab) setActiveTab(tab);
            }
          }
        }
      }
    } catch {
      // ignore
    }
  };

  const checkSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      if (data.settings) {
        const s = data.settings;
        setAgencySettings({
          agencyName: s.agencyName,
          agencyLogoUrl: s.agencyLogoUrl,
          agencyWebsite: s.agencyWebsite,
          agencyTagline: s.agencyTagline,
          agencyEmail: s.agencyEmail,
        });
        const hasKey = !!(
          s.openaiApiKey ||
          s.anthropicApiKey ||
          s.geminiApiKey ||
          s.perplexityApiKey ||
          s.serpApiKey ||
          s.dataForSeoApiKey ||
          s.hasDataForSeoApiKey ||
          s.useDataForSeoActive
        );
        setHasApiKeys(hasKey);
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteAudit = async (id: string) => {
    try {
      await fetch(`/api/history?id=${id}`, { method: 'DELETE' });
      setPastAudits((prev) => prev.filter((a) => a.id !== id));
      if (currentAudit?.id === id) {
        setCurrentAudit(null);
        setPhase('idle');
      }
    } catch {
      // ignore
    }
  };

  const persistScanMinimized = (minimized: boolean) => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem('geoo_active_scan');
      if (!raw) return;
      const parsed = JSON.parse(raw);
      localStorage.setItem('geoo_active_scan', JSON.stringify({ ...parsed, minimized }));
    } catch {}
  };

  const cancelPersistedScan = () => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    localStorage.removeItem('geoo_active_scan');
    setIsAuditing(false);
    setPhase('idle');
  };

  const checkForPersistedScan = async () => {
    if (typeof window === 'undefined') return;
    const rawScan = localStorage.getItem('geoo_active_scan');
    if (!rawScan) return;

    try {
      const scanData = JSON.parse(rawScan);
      const elapsed = Date.now() - (scanData.startedAt || 0);

      // Expire scans older than 15 minutes
      if (elapsed > 15 * 60 * 1000) {
        localStorage.removeItem('geoo_active_scan');
        return;
      }

      // Resume UI to auditing state (stay minimized if the user already sent it to background)
      setIsAuditing(true);
      setAuditingBrand(scanData.brandName || 'Spletna stran');
      setAuditingCompanyId(scanData.companyId || null);
      if (scanData.engines && Array.isArray(scanData.engines)) {
        setActiveEngines(scanData.engines);
        const runningMap: Record<string, 'running'> = {};
        scanData.engines.forEach((e: string) => {
          runningMap[e] = 'running';
        });
        setEngineStatuses(runningMap);
      }
      setIsMobileWidgetDismissed(false);
      if (!scanData.minimized) {
        setPhase('auditing');
      }
      setCurrentStep(3);
      setStatusMessage('AI poizvedbe potekajo v ozadju na strežniku...');
      setLogs([
        {
          timestamp: new Date().toLocaleTimeString('sl-SI'),
          message: `Zaznana seja v ozadju za "${scanData.brandName || scanData.targetUrl}". Povezovanje z rezultati na strežniku...`,
          level: 'info',
          step: 3,
        },
      ]);

      const checkServerHistory = async (): Promise<boolean> => {
        try {
          const res = await fetch('/api/history', {
            cache: 'no-store',
            headers: { Pragma: 'no-cache', 'Cache-Control': 'no-cache' },
          });
          const data = await res.json();
          if (data.audits && Array.isArray(data.audits)) {
            const matched = data.audits.find((a: GEOScoreResult) => {
              const auditTime = new Date(a.timestamp).getTime();
              // Generous 2-minute margin for clock drift or fast audits
              const isRecent = auditTime >= (scanData.startedAt - 120000);
              const normUrl = (url?: string) => (url || '').toLowerCase().trim().replace(/^https?:\/\//, '').replace(/\/$/, '');
              const urlMatch = normUrl(a.targetUrl) === normUrl(scanData.targetUrl);
              const brandMatch = a.brandName && scanData.brandName && a.brandName.toLowerCase().trim() === scanData.brandName.toLowerCase().trim();
              const companyMatch = a.companyId && scanData.companyId && a.companyId === scanData.companyId;
              return isRecent && (urlMatch || brandMatch || companyMatch);
            });

            if (matched) {
              setIsAuditing(false);
              setIsMobileWidgetDismissed(false);
              setIsNewScanForCompany(false);
              setPastAudits((prev) => {
                const updated = [matched, ...prev.filter((a) => a.id !== matched.id)].sort(
                  (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
                );
                pastAuditsRef.current = updated;
                return updated;
              });
              fetchCurrentUser();
              loadSpending();
              localStorage.removeItem('geoo_active_scan');
              if (pollIntervalRef.current) {
                clearInterval(pollIntervalRef.current);
                pollIntervalRef.current = null;
              }
              if (phaseRef.current === 'auditing' || phaseRef.current === 'review_prompts' || phaseRef.current === 'preparing') {
                setCurrentAudit(matched);
                setPhase('complete');
                setActiveTab('overview');
                setCompletedAuditResult(null);
                updateDashboardUrl(activeCompanyRef.current?.id || matched.companyId || null, null, matched.id);
              } else {
                setCompletedAuditResult(matched);
                if (matched.companyId) {
                  setNotifiedCompanyIds((prev) => Array.from(new Set([...prev, matched.companyId!])));
                }
              }
              return true;
            }
          }
        } catch (err) {
          console.error('Napaka pri preverjanju perzistirane analize:', err);
        }
        return false;
      };

      const found = await checkServerHistory();
      if (found) return;

      let pollAttempts = 0;
      const maxPollAttempts = 240; // ~600s (10 min)

      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }

      pollIntervalRef.current = setInterval(async () => {
        pollAttempts++;
        const finished = await checkServerHistory();
        if (finished) return;

        const elapsedSec = Math.round(pollAttempts * 2.5);

        // Dynamically simulate progress in logs and stepper so user knows server is actively processing
        if (pollAttempts === 2) {
          setLogs((prev) => [
            ...prev,
            {
              timestamp: new Date().toLocaleTimeString('sl-SI'),
              message: 'Strežnik izvaja primerjalne poizvedbe v modelih (ChatGPT, Perplexity, Gemini, Copilot)...',
              level: 'info',
              step: 3,
            },
          ]);
        } else if (pollAttempts === 6) {
          setLogs((prev) => [
            ...prev,
            {
              timestamp: new Date().toLocaleTimeString('sl-SI'),
              message: 'Zbiranje citiranih spletnih virov in preverjanje prepoznavnosti znamke...',
              level: 'info',
              step: 3,
            },
          ]);
        } else if (pollAttempts === 12) {
          setLogs((prev) => [
            ...prev,
            {
              timestamp: new Date().toLocaleTimeString('sl-SI'),
              message: 'Sinteza Share of Model in izračun GEO ocene...',
              level: 'info',
              step: 4,
            },
          ]);
          setCurrentStep(4);
        } else if (pollAttempts === 18) {
          setLogs((prev) => [
            ...prev,
            {
              timestamp: new Date().toLocaleTimeString('sl-SI'),
              message: 'Končna obdelava in shranjevanje poročila na strežniku...',
              level: 'info',
              step: 5,
            },
          ]);
          setCurrentStep(5);
        }

        if (pollAttempts >= maxPollAttempts) {
          if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = null;
          }
          setIsAuditing(false);
          setPhase('idle');
          localStorage.removeItem('geoo_active_scan');
          setStatusMessage('Časovna omejitev za sinhronizacijo analize.');
        } else {
          setStatusMessage(`AI poizvedbe v teku na strežniku (~60s) — zaključevanje (${elapsedSec}s)...`);
        }
      }, 2500);
    } catch {
      localStorage.removeItem('geoo_active_scan');
    }
  };

  const handlePrepareAudit = async (params: {
    targetUrl: string;
    brandName: string;
    engines: SupportedEngine[];
    locale: string;
    responseLanguage?: 'sl' | 'en';
    marketCountry?: string;
    competitors?: string[];
    seoKeywords?: string[];
    isMock: boolean;
    customPrompts?: { promptText: string; intent: string }[];
    systemPrompt?: string;
    companyId?: string;
    auditArchetype?: 'raw_discovery' | 'trust_reputation' | 'custom';
    skipStaging?: boolean;
    hasReviewedPrompts?: boolean;
    hasCustomPrompts?: boolean;
    crawlSummary?: any;
    modelUsed?: string;
    configuredModels?: Partial<Record<SupportedEngine, string>>;
  }) => {
    const effectiveEngines = currentUser?.role === 'admin'
      ? params.engines
      : params.engines.filter((e) => e !== 'claude' && e !== 'ollama');

    // If technical mode (isMock), skip directly to audit execution
    if (params.isMock) {
      handleStartAudit({
        targetUrl: params.targetUrl,
        brandName: params.brandName,
        engines: effectiveEngines,
        locale: params.locale,
        responseLanguage: params.responseLanguage,
        marketCountry: params.marketCountry,
        competitors: params.competitors,
        seoKeywords: params.seoKeywords,
        isMock: true,
        systemPrompt: params.systemPrompt,
        customPrompts: [],
        companyId: params.companyId,
        auditArchetype: params.auditArchetype,
      });
      return;
    }

    const effectiveLang = params.responseLanguage || (params.locale === 'en' ? 'en' : 'sl');

    // 2. If user already reviewed/prepared prompts in Step 1, but wants staging review:
    // DO NOT re-fetch from API! Use their exact customPrompts!
    const hasGenuineCustomPrompts = Boolean(
      (params.hasReviewedPrompts || params.hasCustomPrompts) &&
      params.customPrompts &&
      params.customPrompts.length > 0 &&
      !isGenericFallbackPromptList(params.customPrompts)
    );

    if (hasGenuineCustomPrompts && params.skipStaging) {
      handleStartAudit({
        targetUrl: params.targetUrl,
        brandName: params.brandName,
        engines: effectiveEngines,
        locale: effectiveLang,
        responseLanguage: effectiveLang,
        marketCountry: params.marketCountry || 'Slovenija',
        competitors: params.competitors,
        seoKeywords: params.seoKeywords,
        isMock: params.isMock,
        customPrompts: params.customPrompts,
        systemPrompt: params.systemPrompt,
        companyId: params.companyId,
        auditArchetype: params.auditArchetype,
      });
      return;
    }

    if (hasGenuineCustomPrompts) {
      const prompts: StagedPrompt[] = params.customPrompts!.map((p, idx) => ({
        id: `p_staged_${idx}_${Date.now()}`,
        promptText: p.promptText,
        intent: p.intent || 'commercial',
      }));

      const context: PreparedAuditContext = {
        targetUrl: params.targetUrl,
        brandName: params.brandName,
        engines: effectiveEngines,
        locale: effectiveLang,
        responseLanguage: effectiveLang,
        marketCountry: params.marketCountry || 'Slovenija',
        competitors: (Array.isArray(params.competitors) && params.competitors.length > 0)
          ? params.competitors.map((c: any) => typeof c === 'string' ? c : c?.name).filter(Boolean)
          : [],
        suggestedCompetitors: [],
        seoKeywords: params.seoKeywords,
        isMock: params.isMock,
        systemPrompt: params.systemPrompt,
        auditArchetype: params.auditArchetype || 'raw_discovery',
        method: 'ai',
        modelUsed: params.modelUsed || 'Pripravljeno v obrazcu',
        industryDetected: 'Prilagojeno',
        crawlSummary: params.crawlSummary,
        configuredModels: params.configuredModels,
      };

      setPreparedContext(context);
      setStagedPrompts(prompts);
      setPhase('review_prompts');
      updateDashboardUrl(params.companyId || activeCompany?.id || null, 'review-prompts', null);
      return;
    }

    // 3. User wants fresh AI-generated prompts from the live site:
    setPhase('preparing');
    try {
      const res = await fetch('/api/prompts/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUrl: params.targetUrl,
          brandName: params.brandName,
          locale: effectiveLang,
          responseLanguage: effectiveLang,
          seoKeywords: params.seoKeywords,
          archetypeType: params.auditArchetype === 'trust_reputation' ? 'trust_reputation' : 'raw_discovery',
          promptCount: (params.customPrompts && params.customPrompts.length > 15) ? params.customPrompts.length : 15,
        }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.message || errBody?.error || 'Napaka pri AI pripravi vprašanj s spletne strani.');
      }

      const data = await res.json();
      if (data.method === 'semantic' || isGenericFallbackPromptList(data.prompts)) {
        throw new Error('AI modelu ni uspelo pripraviti specifičnih vprašanj za to spletno stran. Poskusite znova.');
      }
      const prompts: StagedPrompt[] = (data.prompts || []).map((p: any, idx: number) => ({
        id: `p_staged_${idx}_${Date.now()}`,
        promptText: p.promptText,
        intent: p.intent || 'commercial',
      }));

      // Automatically persist to activeCompany so they remain saved for future audits
      if (activeCompany && (!activeCompany.customPrompts || activeCompany.customPrompts.length === 0 || isGenericFallbackPromptList(activeCompany.customPrompts))) {
        const updatedComp: CompanyProfile = {
          ...activeCompany,
          customPrompts: prompts.map((p) => ({ promptText: p.promptText, intent: p.intent })),
          isPromptsLocked: true,
          responseLanguage: effectiveLang,
        };
        fetch('/api/companies', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedComp),
        }).then(() => {
          setActiveCompany(updatedComp);
        }).catch((err) => {
          console.error('Failed to auto-save staged prompts to company profile:', err);
        });
      }

      const context: PreparedAuditContext = {
        targetUrl: params.targetUrl,
        brandName: params.brandName,
        engines: effectiveEngines,
        locale: effectiveLang,
        responseLanguage: effectiveLang,
        marketCountry: params.marketCountry || 'Slovenija',
        competitors: (Array.isArray(params.competitors) && params.competitors.length > 0)
          ? params.competitors.map((c: any) => typeof c === 'string' ? c : c?.name).filter(Boolean)
          : (Array.isArray(data.suggestedCompetitors)
              ? data.suggestedCompetitors.map((c: any) => typeof c === 'string' ? c : c?.name).filter(Boolean)
              : []),
        suggestedCompetitors: Array.isArray(data.suggestedCompetitors)
          ? data.suggestedCompetitors.map((c: any) => typeof c === 'string' ? c : c?.name).filter(Boolean)
          : [],
        seoKeywords: params.seoKeywords,
        isMock: params.isMock,
        systemPrompt: params.systemPrompt,
        auditArchetype: params.auditArchetype || 'raw_discovery',
        method: data.method,
        modelUsed: data.modelUsed,
        industryDetected: data.industryDetected,
        categoriesDetected: data.categoriesDetected,
        crawlSummary: data.crawlSummary,
        configuredModels: params.configuredModels,
      };

      setPreparedContext(context);
      setStagedPrompts(prompts);
      setPhase('review_prompts');
      updateDashboardUrl(params.companyId || activeCompany?.id || null, 'review-prompts', null);
    } catch (err: any) {
      console.error('Failed to prepare audit:', err);
      setPhase('idle');
      setIsNewScanForCompany(true);
      setBillingToast(
        err?.message || 'AI ni uspel prebrati spletne strani in sestaviti vprašanj. Začasnih vprašanj ne uporabljamo — poskusite znova.'
      );
    }
  };

  const handleRegeneratePrompts = async (lang?: 'sl' | 'en', count?: number) => {
    if (!preparedContext) return;
    setIsRegenerating(true);
    const targetLang = lang || preparedContext.responseLanguage || 'sl';
    const targetCount = count || (stagedPrompts.length > 15 ? 30 : 15);
    try {
      const res = await fetch('/api/prompts/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUrl: preparedContext.targetUrl,
          brandName: preparedContext.brandName,
          locale: targetLang,
          responseLanguage: targetLang,
          seoKeywords: preparedContext.seoKeywords,
          archetypeType: preparedContext.auditArchetype || 'raw_discovery',
          customCategories: preparedContext.categoriesDetected,
          promptCount: targetCount,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.prompts && data.prompts.length > 0) {
          const regenerated: StagedPrompt[] = data.prompts.map((p: any, idx: number) => ({
            id: `p_regen_${idx}_${Date.now()}`,
            promptText: p.promptText,
            intent: p.intent || 'commercial',
          }));
          setStagedPrompts(regenerated);
          if (activeCompany) {
            const updatedComp: CompanyProfile = {
              ...activeCompany,
              customPrompts: regenerated.map((p) => ({ promptText: p.promptText, intent: p.intent })),
              isPromptsLocked: true,
              responseLanguage: targetLang,
            };
            fetch('/api/companies', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(updatedComp),
            }).then(() => {
              setActiveCompany(updatedComp);
            }).catch(() => {});
          }
          setPreparedContext((prev) =>
            prev
              ? {
                  ...prev,
                  locale: targetLang,
                  responseLanguage: targetLang,
                  method: data.method,
                  modelUsed: data.modelUsed,
                  industryDetected: data.industryDetected,
                  categoriesDetected: data.categoriesDetected,
                  crawlSummary: data.crawlSummary,
                  suggestedCompetitors: Array.isArray(data.suggestedCompetitors)
                    ? data.suggestedCompetitors.map((c: any) => typeof c === 'string' ? c : c?.name).filter(Boolean)
                    : (prev.suggestedCompetitors || []),
                }
              : null
          );
        }
      }
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleStartAudit = async (params: {
    targetUrl: string;
    brandName: string;
    engines: SupportedEngine[];
    locale: string;
    responseLanguage?: 'sl' | 'en';
    marketCountry?: string;
    competitors?: string[];
    seoKeywords?: string[];
    isMock: boolean;
    customPrompts?: { promptText: string; intent: string }[];
    systemPrompt?: string;
    companyId?: string;
    auditArchetype?: 'raw_discovery' | 'trust_reputation' | 'custom';
  }) => {
    const effectiveEngines = currentUser?.role === 'admin'
      ? params.engines
      : params.engines.filter((e) => e !== 'claude' && e !== 'ollama');

    // Quota Guardrail Check ($2.50 Limit)
    if (currentUser && currentUser.role !== 'admin' && currentUser.remainingUsd <= 0) {
      setIsQuotaModalOpen(true);
      return;
    }

    const targetBrand = params.brandName || activeCompany?.name || 'Spletna stran';
    if (isAuditing && auditingBrand && auditingBrand !== targetBrand) {
      if (typeof window !== 'undefined') {
        const confirmQueue = window.confirm(
          `Trenutno že poteka analiza za podjetje "${auditingBrand}".\n\nAli želite analizo za "${targetBrand}" oddati v čakalno vrsto na strežniku?`
        );
        if (!confirmQueue) {
          return;
        }
      }
    }

    setIsAuditing(true);
    setIsMobileWidgetDismissed(false);
    setAuditingBrand(targetBrand);
    setAuditingCompanyId(params.companyId || activeCompany?.id || null);
    setCompletedAuditResult(null);

    // Persist active scan session to localStorage so page refresh can resume tracking
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          'geoo_active_scan',
          JSON.stringify({
            targetUrl: params.targetUrl,
            brandName: params.brandName || activeCompany?.name || 'Spletna stran',
            companyId: params.companyId || activeCompany?.id || null,
            engines: effectiveEngines,
            startedAt: Date.now(),
            minimized: false,
          })
        );
      } catch {}
    }

    setLogs([
      {
        timestamp: new Date().toLocaleTimeString('sl-SI'),
        message: `Pričetek GEO diagnostike za ${params.brandName || 'spletno stran'}...`,
        level: 'info',
        step: 1,
      },
    ]);
    setPhase('auditing');
    setCurrentStep(1);
    setStatusMessage('Povezovanje s strežnikom in zajem podatkov...');
    setActiveEngines(effectiveEngines);

    const initialStatuses: Record<string, 'pending' | 'running' | 'completed' | 'failed'> = {};
    effectiveEngines.forEach((e) => (initialStatuses[e] = 'pending'));
    setEngineStatuses(initialStatuses);

    try {
      const response = await fetch('/api/audit/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUrl: params.targetUrl,
          brandName: params.brandName,
          locale: params.responseLanguage || params.locale || 'sl',
          responseLanguage: params.responseLanguage || params.locale || 'sl',
          marketCountry: params.marketCountry || 'Slovenija',
          competitors: (params.competitors || []).map((c: any) => typeof c === 'string' ? c : c?.name).filter(Boolean),
          seoKeywords: params.seoKeywords || [],
          engines: effectiveEngines,
          useMock: params.isMock,
          customPrompts: params.customPrompts,
          systemPrompt: params.systemPrompt,
          companyId: params.companyId || activeCompany?.id,
          auditArchetype: params.auditArchetype || preparedContext?.auditArchetype || 'raw_discovery',
        }),
      });

      if (response.status === 402) {
        setIsAuditing(false);
        setPhase('idle');
        setIsQuotaModalOpen(true);
        fetchCurrentUser();
        return;
      }

      if (!response.ok || !response.body) {
        throw new Error('Povezava ni uspela');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const event = JSON.parse(line.slice(6));
              handleSSEEvent(event, params.engines);
            } catch (err) {
              console.error('Napaka pri branju dogodka:', err);
            }
          }
        }
      }
    } catch (error: any) {
      console.error('Napaka pretoka:', error);
      // If client disconnected or aborted (reload, backgrounding, network hiccup),
      // the server continues the audit asynchronously. Do NOT wipe scan or run duplicate fallback!
      if (error?.name === 'AbortError' || error?.message?.includes('aborted') || error?.message?.includes('Failed to fetch')) {
        console.log('Pretok prekinjen s strani odjemalca, preklapljam na sinhronizacijo s strežnikom...');
        checkForPersistedScan();
        return;
      }
      setIsAuditing(false);
      fallbackAudit(params);
    }
  };

  const handleSSEEvent = (event: { type: string; data: any }, engines: SupportedEngine[]) => {
    const now = new Date().toLocaleTimeString('sl-SI');

    if (event.type === 'log') {
      const msg: string = event.data.message || '';
      const progress: number = event.data.progress || 0;

      let step = 1;
      if (progress > 85) step = 5;
      else if (progress > 70) step = 4;
      else if (progress > 45) step = 3;
      else if (progress > 20) step = 2;

      setCurrentStep(step);
      setStatusMessage(msg);

      setLogs((prev) => [
        ...prev.slice(-150),
        {
          timestamp: now,
          message: msg,
          step,
          level: msg.toLowerCase().includes('napaka')
            ? 'error'
            : msg.toLowerCase().includes('zaključ') || msg.toLowerCase().includes('uspešno')
            ? 'success'
            : 'info',
        },
      ]);

      engines.forEach((eng) => {
        if (msg.toLowerCase().includes(`[${eng.toLowerCase()}]`)) {
          setEngineStatuses((prev) => ({ ...prev, [eng]: 'running' }));
        }
      });
    } else if (event.type === 'observation') {
      const obs = event.data;
      if (obs.engine) {
        setEngineStatuses((prev) => ({ ...prev, [obs.engine]: 'completed' }));
        const engineTag = `[${obs.engine.toUpperCase()}]`;
        const promptSnippet = obs.promptText ? `"${obs.promptText.slice(0, 42)}..."` : '';
        const citedTag = obs.cited ? '✓ CITIRANO' : '✗ Ni citirano';
        setLogs((prev) => [
          ...prev.slice(-150),
          {
            timestamp: now,
            message: `${engineTag} ${promptSnippet} -> ${citedTag}`,
            level: obs.cited ? 'success' : 'info',
          },
        ]);
      }
    } else if (event.type === 'complete') {
      const result: GEOScoreResult = event.data;
      setIsAuditing(false);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('geoo_active_scan');
      }
      setCompletedAuditResult(result);

      // 1. Optimistically inject completed audit into pastAudits and ref immediately
      setPastAudits((prev) => {
        const updated = [result, ...prev.filter((a) => a.id !== result.id)].sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
        pastAuditsRef.current = updated;
        return updated;
      });

      // 2. Optimistically deduct credits from currentUser immediately
      const scanCostUsd = Number(result.spendTracking?.totalCostUsd) || 0;
      if (scanCostUsd > 0) {
        setCurrentUser((prev) => {
          if (!prev) return prev;
          const updatedSpend = Math.round(((prev.currentSpendUsd || 0) + scanCostUsd) * 10000) / 10000;
          const updatedRemaining = Math.max(0, (prev.remainingUsd || 0) - scanCostUsd);
          const creditsCharged = Math.ceil(scanCostUsd * 200);
          return {
            ...prev,
            currentSpendUsd: updatedSpend,
            remainingUsd: updatedRemaining,
            usedCredits: (prev.usedCredits || 0) + creditsCharged,
            remainingCredits: Math.max(0, (prev.remainingCredits || 0) - creditsCharged),
          };
        });
      }

      // 3. Clear new scan form flag
      setIsNewScanForCompany(false);

      // 4. Background re-fetch with fresh server data
      loadHistory();
      fetchCurrentUser();
      loadSpending();

      setLogs((prev) => [
        ...prev.slice(-150),
        {
          timestamp: now,
          message: `✓ GEO analiza uspešno zaključena! Končna ocena: ${result.geoScore}/100 točk.`,
          level: 'success',
          step: 5,
        },
      ]);

      if (result.companyId) {
        setNotifiedCompanyIds((prev) => Array.from(new Set([...prev, result.companyId!])));
      }

      // 5. If user was actively watching the live war room, go directly to complete and sync URL
      const targetCompanyId = activeCompanyRef.current?.id || result.companyId || null;
      if (phaseRef.current === 'auditing' || phaseRef.current === 'review_prompts' || phaseRef.current === 'preparing') {
        setCurrentAudit(result);
        setPhase('complete');
        setActiveTab('overview');
        setCompletedAuditResult(null);
        updateDashboardUrl(targetCompanyId, null, result.id);
      } else {
        if (targetCompanyId) {
          updateDashboardUrl(targetCompanyId, null, null);
        }
      }
    } else if (event.type === 'error') {
      const errMsg: string = event.data?.message || 'Neznana napaka pri analizi';
      // If error indicates a queue limit or scan in progress, do NOT wipe the running scan!
      if (errMsg.includes('Že izvajate') || errMsg.includes('čakalni vrsti')) {
        setStatusMessage(errMsg);
        if (typeof window !== 'undefined') {
          alert(errMsg);
        }
        checkForPersistedScan();
        return;
      }
      setIsAuditing(false);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('geoo_active_scan');
      }
      setStatusMessage(`Napaka: ${errMsg}`);
      setLogs((prev) => [
        ...prev.slice(-150),
        {
          timestamp: now,
          message: `Napaka: ${errMsg}`,
          level: 'error',
        },
      ]);
    }
  };

  const fallbackAudit = async (params: {
    targetUrl: string;
    brandName: string;
    engines: SupportedEngine[];
    locale: string;
    isMock: boolean;
  }) => {
    try {
      const res = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUrl: params.targetUrl,
          brandName: params.brandName,
          locale: 'sl',
          engines: params.engines,
          useMock: params.isMock,
        }),
      });

      if (res.status === 402) {
        setIsAuditing(false);
        setPhase('idle');
        setIsQuotaModalOpen(true);
        fetchCurrentUser();
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        if (data.error && (data.error.includes('Že izvajate') || data.error.includes('že izvajate'))) {
          // Audit already running on server! Do NOT wipe active scan. Switch to polling.
          checkForPersistedScan();
          return;
        }
        throw new Error(data.error || 'Napaka pri analizi');
      }
      setIsAuditing(false);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('geoo_active_scan');
      }
      if (data.result) {
        const result: GEOScoreResult = data.result;
        setCompletedAuditResult(result);

        setPastAudits((prev) => {
          const updated = [result, ...prev.filter((a) => a.id !== result.id)].sort(
            (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
          );
          pastAuditsRef.current = updated;
          return updated;
        });

        const scanCostUsd = Number(result.spendTracking?.totalCostUsd) || 0;
        if (scanCostUsd > 0) {
          setCurrentUser((prev) => {
            if (!prev) return prev;
            const updatedSpend = Math.round(((prev.currentSpendUsd || 0) + scanCostUsd) * 10000) / 10000;
            const updatedRemaining = Math.max(0, (prev.remainingUsd || 0) - scanCostUsd);
            const creditsCharged = Math.ceil(scanCostUsd * 200);
            return {
              ...prev,
              currentSpendUsd: updatedSpend,
              remainingUsd: updatedRemaining,
              usedCredits: (prev.usedCredits || 0) + creditsCharged,
              remainingCredits: Math.max(0, (prev.remainingCredits || 0) - creditsCharged),
            };
          });
        }

        setIsNewScanForCompany(false);
        setCurrentAudit(result);
        setPhase('complete');
        setActiveTab('overview');
        updateDashboardUrl(activeCompanyRef.current?.id || result.companyId || null, null, result.id);
        loadHistory();
        fetchCurrentUser();
        loadSpending();
      }
    } catch (err: any) {
      setIsAuditing(false);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('geoo_active_scan');
      }
      alert(`Analiza ni uspela: ${err.message}`);
      setPhase('idle');
    }
  };

  const isAgencyUser = currentUser?.role === 'admin' || currentUser?.plan === 'agency';
  const userMaxSites = currentUser?.maxSites ?? (isAgencyUser ? 999 : getPlanLimits(currentUser?.plan).maxSites);

  // Agency or Sites nav: shown when no brand is selected.
  const isSl = locale === 'sl';
  const agencyNavItems: NavItem<AgencyTabKey>[] = [
    {
      key: 'agency_overview',
      label: isAgencyUser
        ? isSl
          ? 'Pregled'
          : 'Overview'
        : isSl
          ? `Moja spletna mesta (${companies.length}/${userMaxSites >= 999 ? '∞' : userMaxSites})`
          : `My sites (${companies.length}/${userMaxSites >= 999 ? '∞' : userMaxSites})`,
      icon: isAgencyUser ? <LayoutDashboard /> : <Globe />,
    },
    ...(isAgencyUser ? [
      {
        key: 'agency_clients' as AgencyTabKey,
        label: isSl ? 'Stranke' : 'Clients',
        icon: <Building2 />,
        badge: companies.length,
      },
      {
        key: 'agency_scans' as AgencyTabKey,
        label: isSl ? 'Skeniranja' : 'Scans',
        icon: <Activity />,
        badge: pastAudits.length,
      },
    ] : []),
    { key: 'agency_logs', label: isSl ? 'Analitika in dnevniki' : 'Analytics & Logs', icon: <Gauge /> },
    { key: 'agency_settings', label: isSl ? 'Nastavitve' : 'Settings', icon: <Settings /> },
  ];

  // The dashboard shell sidebar is always visible once the agency has clients,
  // or whenever an audit is being prepared, reviewed, scanned, or viewed.
  const showSidebar =
    companies.length > 0 ||
    phase === 'complete' ||
    phase === 'auditing' ||
    phase === 'preparing' ||
    phase === 'review_prompts';

  // Agency rail navigation: switch tab and, if a client is in focus, clear it
  // so the agency-level destination actually renders.
  // If an audit is running or preparing, navigate back to idle so the user can browse
  // while the audit continues in the background.
  const handleAgencyNav = (key: AgencyTabKey) => {
    if (key === 'back_to_brand') {
      handleBackFromAudit();
      return;
    }
    setAgencyTab(key);
    if (activeCompany) {
      handleSelectCompany(null);
    }
    if (phase !== 'idle') {
      if (phase === 'auditing') {
        persistScanMinimized(true);
      }
      setPhase('idle');
      setCurrentAudit(null);
      updateDashboardUrl(null, null, null, true);
    }
  };

  const secondarySidebarItems: NavItem<AgencyTabKey>[] =
    phase === 'complete'
      ? [
          {
            key: 'back_to_brand',
            label: isSl
              ? activeCompany
                ? `Nazaj na ${activeCompany.name}`
                : 'Nazaj na pregled'
              : activeCompany
                ? `Back to ${activeCompany.name}`
                : 'Back to overview',
            icon: <ArrowLeft className="h-4 w-4 text-blue-600" />,
          },
        ]
      : [];

  // Minimized or background audit widget docked inside sidebar
  const isAuditWidgetVisible =
    (isAuditing && phase !== 'auditing') ||
    (!!completedAuditResult && phase !== 'complete');

  const dockedAuditWidget = isAuditWidgetVisible ? (
    <AuditProgressWidget
      isRunning={isAuditing && phase !== 'auditing'}
      isCompleted={!!completedAuditResult && phase !== 'complete'}
      brandName={auditingBrand}
      currentStep={currentStep}
      statusMessage={statusMessage}
      activeEngines={activeEngines}
      engineStatuses={engineStatuses}
      logs={logs}
      completedResult={completedAuditResult}
      onOpenLiveWarRoom={() => {
        persistScanMinimized(false);
        setPhase('auditing');
      }}
      onViewResults={() => {
        if (completedAuditResult) {
          setCurrentAudit(completedAuditResult);
          setPhase('complete');
          setActiveTab('overview');
          if (completedAuditResult.companyId) {
            setNotifiedCompanyIds((prev) =>
              prev.filter((id) => id !== completedAuditResult.companyId)
            );
          }
          setCompletedAuditResult(null);
        }
      }}
      onDismiss={() => {
        setCompletedAuditResult(null);
      }}
      isCopilotOpen={isCopilotOpen}
      docked={true}
      collapsed={sidebarCollapsed}
    />
  ) : null;

  return (
    <div
      className={`clay-app min-h-screen flex bg-[var(--clay-bg)] text-[var(--clay-ink)] selection:bg-[rgba(10,132,255,0.2)] transition-[margin] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isCopilotOpen ? '2xl:mr-[490px]' : 'mr-0'
      }`}
    >
      {/* Persistent Sidebar — global app navigation */}
      {showSidebar && (
        <div className="print:hidden sticky top-0 h-screen hidden md:flex z-30">
          <SidebarNav<AgencyTabKey>
            items={agencyNavItems}
            value={phase === 'complete' ? 'back_to_brand' : activeCompany ? 'agency_clients' : agencyTab}
            onChange={handleAgencyNav}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
            groupLabel={isAgencyUser ? (isSl ? 'Agencija' : 'Agency') : (isSl ? 'Delovni prostor' : 'Workspace')}
            secondaryLabel={phase === 'complete' ? (isSl ? 'Poročilo' : 'Report') : undefined}
            secondaryItems={secondarySidebarItems}
            dockedWidget={dockedAuditWidget}
            header={
              <button
                type="button"
                onClick={() => handleAgencyNav('agency_overview')}
                className="clay-focus flex items-center min-w-0 h-11 rounded-[var(--clay-radius-xs)] hover:opacity-85 transition-opacity text-left cursor-pointer select-none overflow-hidden"
                title={isAgencyUser ? (isSl ? 'Pregled' : 'Overview') : (isSl ? 'Moja spletna mesta' : 'My sites')}
              >
                <div className="w-[64px] flex items-center justify-center shrink-0">
                  <GeoLogo size={28} className="select-none" />
                </div>
                <span
                  className={`clay-title -ml-1.5 whitespace-nowrap text-sm font-bold tracking-tight select-none transition-opacity duration-150 ${
                    sidebarCollapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                  }`}
                >
                  GEO-open
                </span>
              </button>
            }
            footer={
              <SidebarFooter
                collapsed={sidebarCollapsed}
                onOpenHistory={() => setIsHistoryOpen(true)}
                onOpenSettings={() => setIsSettingsOpen(true)}
                onOpenGa4Modal={() => setIsGa4Open(true)}
                onLogout={() => setIsLogoutModalOpen(true)}
                currentUser={currentUser}
                auditCount={pastAudits.length}
                hasApiKeys={hasApiKeys}
                locale={locale}
                onSetLocale={setLocale}
              />
            }
          />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Sticky Header — visible on mobile screens (< md) */}
        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-2.5 bg-white/95 backdrop-blur-xl border-b border-zinc-200/80 shadow-2xs">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => handleAgencyNav('agency_overview')}
              className="flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg cursor-pointer"
            >
              <GeoLogo size={24} className="shrink-0" />
              <span className="font-bold text-sm tracking-tight text-zinc-900">Geoo</span>
            </button>
            {activeCompany && (
              <span className="text-xs text-zinc-500 truncate max-w-[120px] font-medium">
                · {activeCompany.name}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Active scan indicator in mobile header when bottom widget is dismissed / closed */}
            {isMobileWidgetDismissed && (isAuditing || !!completedAuditResult) && (
              <button
                type="button"
                onClick={() => {
                  setIsMobileWidgetDismissed(false);
                  if (completedAuditResult) {
                    setCurrentAudit(completedAuditResult);
                    setPhase('complete');
                    setActiveTab('overview');
                    if (completedAuditResult.companyId) {
                      setNotifiedCompanyIds((prev) => prev.filter((id) => id !== completedAuditResult.companyId));
                    }
                    setCompletedAuditResult(null);
                  } else {
                    persistScanMinimized(false);
                    setPhase('auditing');
                  }
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer shadow-xs animate-in fade-in slide-in-from-top-1 ${
                  isAuditing
                    ? 'bg-blue-50 border-blue-300 text-blue-700 animate-pulse'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-700'
                }`}
                title={
                  isAuditing
                    ? `${auditingBrand || 'Analiza'}: ${Math.min(100, Math.max(10, Math.round((currentStep / 5) * 100)))}% (${statusMessage}) — kliknite za ogled`
                    : 'Analiza je zaključena — kliknite za ogled rezultatov'
                }
              >
                {isAuditing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                )}
                <span className="font-mono text-[11px] font-bold">
                  {isAuditing ? `${Math.min(100, Math.max(10, Math.round((currentStep / 5) * 100)))}%` : 'Rezultati ✓'}
                </span>
              </button>
            )}

            <div className="flex items-center gap-2">
            </div>

            {/* Settings button */}
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="p-1.5 rounded-lg border border-zinc-200/80 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 transition-colors cursor-pointer"
              title="Nastavitve računa"
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Logout button */}
            <button
              type="button"
              onClick={() => setIsLogoutModalOpen(true)}
              className="p-1.5 rounded-lg border border-rose-200/80 bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer"
              title="Odjava iz računa"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main App Body */}
        <main id="main-content" tabIndex={-1} className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-32 sm:pb-12 w-full space-y-6 print:hidden outline-none">
        {billingToast && (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs flex items-center justify-between gap-3 shadow-md animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span className="font-medium">{billingToast}</span>
            </div>
            <button
              onClick={() => setBillingToast(null)}
              className="text-emerald-400/60 hover:text-emerald-300 p-1 rounded-md"
              title="Zapri obvestilo"
            >
              ✕
            </button>
          </div>
        )}
        {/* Phase 1: Idle Search */}
        {/* Phase 1: Idle - Dedicated Client Workspace Dashboard OR Generic Homepage */}
        {phase === 'idle' && !companiesLoaded ? (
          <div className="flex min-h-[60vh] items-center justify-center">
            <div className="clay-muted text-[13px]">Nalaganje…</div>
          </div>
        ) : phase === 'idle' && (
          activeCompany && isNewScanForCompany ? (
            <AuditForm
              onStartAudit={handlePrepareAudit}
              isLoading={false}
              activeCompany={activeCompany}
              onOpenQueryBundles={() => setIsQueryBundlesModalOpen(true)}
              externalPrompts={externalPrompts}
              externalArchetype={externalArchetype}
              onUpdateCompany={handleUpdateCompany}
              currentUser={currentUser}
              onCancel={handleCancelNewScan}
            />
          ) : activeCompany ? (
            <BrandDashboard
              company={activeCompany}
              audits={pastAudits}
              agencySettings={agencySettings}
              onBack={handleBackToAgency}
              onStartAudit={handleStartNewScanForCompany}
              onDeleteAudit={handleDeleteAudit}
              onViewAudit={handleViewAudit}
              currentUser={currentUser}
              onOpenUpgradeModal={() => setIsQuotaModalOpen(true)}
              onCompanyUpdated={(updated) => handleUpdateCompany(updated)}
            />
          ) : (
            <AgencyDashboard
              audits={pastAudits}
              companies={companies}
              tab={agencyTab === 'back_to_brand' ? 'agency_overview' : agencyTab}
              currentUser={currentUser}
              isCopilotOpen={isCopilotOpen}
              agencySettings={agencySettings}
              onBrandingSaved={(b) => setAgencySettings(b)}
              onSettingsSaved={checkSettings}
              onAddNewSite={() => setIsCompanyModalOpen(true)}
              onOpenGa4Modal={() => setIsGa4Open(true)}
              onOpenHistory={() => setIsHistoryOpen(true)}
              onSelectAudit={handleViewAudit}
              onSelectCompany={(id) => {
                const c = companies.find((x) => x.id === id);
                if (!c) return;
                handleSelectCompany(c);
              }}
              onDeleteCompany={async (id) => {
                const c = companies.find((x) => x.id === id);
                if (c?.isDefault && currentUser?.role !== 'admin') {
                  // shared sample profile: cannot be deleted server-side, just hide it for this user
                  try {
                    const hidden = JSON.parse(localStorage.getItem('geoo_hidden_samples') || '[]');
                    localStorage.setItem('geoo_hidden_samples', JSON.stringify([...hidden, id]));
                  } catch {}
                } else {
                  await fetch(`/api/companies?id=${id}`, { method: 'DELETE' });
                }
                if (localStorage.getItem('geoo_active_company_id') === id) {
                  localStorage.setItem('geoo_active_company_id', 'none');
                }
                await loadCompanies();
                await loadHistory();
              }}
            />
          )
        )}

        {/* Phase: Scraping & AI Preparation */}
        {phase === 'preparing' && (
          <div className="w-full max-w-2xl mx-auto py-12 text-center space-y-4">
            <div className="surface-card rounded-2xl border border-zinc-200/80  p-8 sm:p-10 space-y-6">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-zinc-100  border border-zinc-200/80  flex items-center justify-center text-zinc-900 ">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <div className="space-y-1.5">
                <div className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded font-mono text-[10px] font-medium bg-zinc-900 text-white  ">
                  <span>KORAK 1/3</span>
                </div>
                <h3 className="text-lg font-semibold text-zinc-900  tracking-tight">
                  AI zajem in analiza spletne strani
                </h3>
                <p className="text-xs text-zinc-500  max-w-md mx-auto leading-relaxed">
                  Bralnik pregleduje vsebino, meta opise in navigacijske kategorije ter z AI pripravlja prilagojene iskalne poizvedbe...
                </p>
              </div>

              <div className="max-w-md mx-auto p-4 rounded-xl bg-zinc-50/80  border border-zinc-200/70  text-left text-xs space-y-2.5 font-mono">
                <div className="flex items-center space-x-2.5 text-emerald-600 ">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                  <span>Zajem HTML strukture, meta opisa in povezav</span>
                </div>
                <div className="flex items-center space-x-2.5 text-zinc-800 ">
                  <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
                  <span>AI ekstrakcija panoge in produktnih skupin</span>
                </div>
                <div className="flex items-center space-x-2.5 text-zinc-400">
                  <span className="w-4 h-4 inline-flex items-center justify-center text-xs">•</span>
                  <span>Priprava 15 GEO poizvedb za vaš pregled</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Phase: Review & Edit Prompts (Prompt Staging) */}
        {phase === 'review_prompts' && preparedContext && (
          <PromptStagingStep
            context={preparedContext}
            initialPrompts={stagedPrompts}
            onConfirmAndRun={(confirmedPrompts) => {
              handleStartAudit({
                targetUrl: preparedContext.targetUrl,
                brandName: preparedContext.brandName,
                engines: preparedContext.engines,
                locale: preparedContext.locale,
                responseLanguage: preparedContext.responseLanguage,
                marketCountry: preparedContext.marketCountry,
                competitors: preparedContext.competitors,
                seoKeywords: preparedContext.seoKeywords,
                isMock: preparedContext.isMock,
                systemPrompt: preparedContext.systemPrompt,
                customPrompts: confirmedPrompts,
                companyId: activeCompany?.id,
                auditArchetype: preparedContext.auditArchetype,
              });
            }}
            onBack={(currentPrompts) => {
              if (currentPrompts && currentPrompts.length > 0) {
                setExternalPrompts(currentPrompts);
              }
              setIsNewScanForCompany(true);
              setPhase('idle');
              if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('view') === 'review-prompts') {
                window.history.back();
              } else {
                updateDashboardUrl(activeCompany?.id || null, 'new-scan', null);
              }
            }}
            onRegenerate={handleRegeneratePrompts}
            isRegenerating={isRegenerating}
            onOpenQueryBundles={() => setIsQueryBundlesModalOpen(true)}
          />
        )}

        {/* Phase 2: Progress */}
        {phase === 'auditing' && (
          <LiveWarRoom
            currentStep={currentStep}
            statusMessage={statusMessage}
            logs={logs}
            activeEngines={activeEngines}
            engineStatuses={engineStatuses}
            brandName={auditingBrand}
            onMinimize={() => {
              persistScanMinimized(true);
              if (currentAudit) {
                setPhase('complete');
              } else {
                setPhase('idle');
              }
            }}
            onCancel={cancelPersistedScan}
          />
        )}

        {/* Phase 3: Results with clean Segmented Tabs */}
        {phase === 'complete' && currentAudit && (
          <div className="space-y-4">
            {/* Top Score Strip */}
            <div data-copilot-id="score-hero" data-copilot-title="GEO Ocena in KPI Metrike" data-copilot-section="Pregled">
              <ScoreHero
                audit={currentAudit}
                onOpenExport={() => setIsExportOpen(true)}
                onOpenReport={() => setIsReportOpen(true)}
                onRerun={() => {
                  if (currentAudit) {
                    const respLang = currentAudit.metadata?.responseLanguage || (currentAudit.locale === 'en' ? 'en' : 'sl');
                    handlePrepareAudit({
                      targetUrl: currentAudit.targetUrl,
                      brandName: currentAudit.brandName,
                      engines: (currentAudit.enginesUsed as SupportedEngine[]) || ['chatgpt', 'perplexity'],
                      locale: currentAudit.locale || 'sl',
                      responseLanguage: respLang,
                      marketCountry: currentAudit.metadata?.marketCountry || 'Slovenija',
                      competitors: currentAudit.metadata?.competitors || [],
                      seoKeywords: currentAudit.metadata?.seoKeywords || [],
                      isMock: currentAudit.isSimulation || false,
                      companyId: currentAudit.companyId || activeCompany?.id,
                      auditArchetype: currentAudit.auditArchetype || 'raw_discovery',
                    });
                  } else {
                    setPhase('idle');
                  }
                }}
                onBack={handleBackFromAudit}
                backLabel={activeCompany ? t('common.backToCompany', { name: activeCompany.name }) : t('common.backToStart')}
                onSelectEngine={(engine) => {
                  setTargetResponseEngine(engine);
                  setActiveTab('responses');
                  setTimeout(() => {
                    const el = document.querySelector('[data-copilot-id="ai-responses"]');
                    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 50);
                }}
              />
            </div>

            {/* In-Page Sticky Navigation Bar (Desktop & Mobile) */}
            {(() => {
              const isTechnicalOnly = isTechnicalOnlyScan(currentAudit);
              return (
                <>
                  <div className="sticky top-0 z-20 bg-[var(--clay-bg)]/95 backdrop-blur-md border-b border-zinc-200/90">
                    <nav
                      role="tablist"
                      aria-label="Podrobna navigacija poročila"
                      className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar w-full -mb-px"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'overview'}
                        onClick={() => setActiveTab('overview')}
                        title={t('tabs.overview')}
                        className={`clay-focus px-3 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer shrink-0 ${
                          activeTab === 'overview'
                            ? 'border-zinc-950 text-zinc-950 font-semibold'
                            : 'border-transparent text-zinc-500 font-medium hover:text-zinc-900'
                        }`}
                      >
                        <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('tabs.overview')}</span>
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'technical'}
                        onClick={() => setActiveTab('technical')}
                        title="Lighthouse & Tehnični podatki za GEO"
                        className={`clay-focus px-3 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer shrink-0 ${
                          activeTab === 'technical'
                            ? 'border-zinc-950 text-zinc-950 font-semibold'
                            : 'border-transparent text-zinc-500 font-medium hover:text-zinc-900'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('tabs.technical')}</span>
                        <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                          {Math.round(currentAudit.technicalGeoScore ?? currentAudit.technicalAudit?.overallScore ?? 80)}%
                        </span>
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'competitors'}
                        onClick={() => setActiveTab('competitors')}
                        title="Konkurenca & Viri"
                        className={`clay-focus px-3 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer shrink-0 ${
                          activeTab === 'competitors'
                            ? 'border-zinc-950 text-zinc-950 font-semibold'
                            : 'border-transparent text-zinc-500 font-medium hover:text-zinc-900'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('tabs.competitors')}</span>
                        <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                          {isTechnicalOnly ? '—' : currentAudit.competitorLeaderboard?.length || 0}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'profiling'}
                        onClick={() => setActiveTab('profiling')}
                        title="Profil znamke & Reputacijski narativ"
                        className={`clay-focus px-3 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer shrink-0 ${
                          activeTab === 'profiling'
                            ? 'border-zinc-950 text-zinc-950 font-semibold'
                            : 'border-transparent text-zinc-500 font-medium hover:text-zinc-900'
                        }`}
                      >
                        <Fingerprint className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('tabs.profiling') || 'Profil znamke'}</span>
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'table'}
                        onClick={() => setActiveTab('table')}
                        title={isTechnicalOnly ? 'Diagnostična matrika (14 kategorij)' : 'Diagnostična matrika (16 kategorij)'}
                        className={`clay-focus px-3 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer shrink-0 ${
                          activeTab === 'table'
                            ? 'border-zinc-950 text-zinc-950 font-semibold'
                            : 'border-transparent text-zinc-500 font-medium hover:text-zinc-900'
                        }`}
                      >
                        <Table className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('tabs.matrix')}</span>
                        <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                          {isTechnicalOnly ? '14' : '16'}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'responses'}
                        onClick={() => setActiveTab('responses')}
                        title="Odgovori AI modelov"
                        className={`clay-focus px-3 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer shrink-0 ${
                          activeTab === 'responses'
                            ? 'border-zinc-950 text-zinc-950 font-semibold'
                            : 'border-transparent text-zinc-500 font-medium hover:text-zinc-900'
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('tabs.responses')}</span>
                        <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                          {isTechnicalOnly ? '—' : currentAudit.observations.length}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'actions'}
                        onClick={() => setActiveTab('actions')}
                        title="Priporočeni ukrepi za dvig uvrstitve"
                        className={`clay-focus px-3 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer shrink-0 ${
                          activeTab === 'actions'
                            ? 'border-zinc-950 text-zinc-950 font-semibold'
                            : 'border-transparent text-zinc-500 font-medium hover:text-zinc-900'
                        }`}
                      >
                        <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('tabs.actions')}</span>
                        <span className="text-[11px] font-mono font-semibold text-emerald-700 tabular-nums">
                          +{currentAudit.actionPlan.reduce((acc, curr) => acc + (curr.impactPoints || 0), 0)}
                          <span className="hidden xl:inline"> {t('tabs.points')}</span>
                        </span>
                      </button>
                    </nav>
                  </div>

                  {/* Tab Contents */}
                  <div className="pt-2">
                    {activeTab === 'overview' && (
                      <div className="space-y-4">
                        {isTechnicalOnly && (
                          <div className="p-4 rounded-2xl bg-purple-50/80 border border-purple-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                                <ShieldCheck className="w-5 h-5" />
                              </div>
                              <div>
                                <h4 className="text-xs font-bold text-zinc-950">
                                  Tehnični GEO pregled ($0 poraba žetonov)
                                </h4>
                                <p className="text-[11px] text-zinc-600 leading-snug">
                                  Ocenjena sta koda in struktura strani (Lighthouse, roboti, Sitemap, Schema). Za dejanska priporočila modelov ChatGPT, Perplexity, Gemini in primerjavo s konkurenco zaženite celovito analizo.
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const respLang = currentAudit.metadata?.responseLanguage || (currentAudit.locale === 'en' ? 'en' : 'sl');
                                handlePrepareAudit({
                                  targetUrl: currentAudit.targetUrl,
                                  brandName: currentAudit.brandName,
                                  engines: (currentAudit.enginesUsed as SupportedEngine[]) || ['chatgpt', 'perplexity'],
                                  locale: currentAudit.locale || 'sl',
                                  responseLanguage: respLang,
                                  marketCountry: currentAudit.metadata?.marketCountry || 'Slovenija',
                                  competitors: currentAudit.metadata?.competitors || [],
                                  seoKeywords: currentAudit.metadata?.seoKeywords || [],
                                  isMock: false,
                                  companyId: currentAudit.companyId || activeCompany?.id,
                                  auditArchetype: currentAudit.auditArchetype || 'raw_discovery',
                                });
                              }}
                              className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shrink-0 shadow-xs transition-all cursor-pointer inline-flex items-center gap-1.5"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Zaženi celovito AI analizo</span>
                            </button>
                          </div>
                        )}
                        <div data-copilot-id="radar-chart" data-copilot-title="Povzetek Analize" data-copilot-section="Pregled">
                          <OverviewDashboard audit={currentAudit} history={pastAudits} />
                        </div>
                        <div data-copilot-id="action-plan" data-copilot-title="Akcijski Načrt Nalog" data-copilot-section="Ukrepi">
                          <ActionPlanStudio
                            actionPlan={currentAudit.actionPlan.slice(0, 3)}
                            onOpenExport={() => setIsExportOpen(true)}
                            onOpenOptimizer={handleOpenOptimizer}
                            brandName={currentAudit.brandName}
                            locale={currentAudit.locale}
                          />
                        </div>
                      </div>
                    )}

                    {activeTab === 'technical' && (
                      <div data-copilot-id="technical-audit" data-copilot-title="Tehnični GEO Stebri in WAF" data-copilot-section="Tehnika">
                        <TechnicalDashboard
                          technicalAudit={currentAudit.technicalAudit}
                          crawlResult={currentAudit.crawlResult}
                          brandName={currentAudit.brandName}
                        />
                      </div>
                    )}

                    {activeTab === 'competitors' && (
                      <div data-copilot-id="competitors" data-copilot-title="Konkurenca in Citirani Viri" data-copilot-section="Konkurenca">
                        {isTechnicalOnly ? (
                          <div className="surface-card rounded-2xl border border-zinc-200/80 p-8 sm:p-12 text-center max-w-xl mx-auto space-y-4 my-6">
                            <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-600 flex items-center justify-center mx-auto">
                              <Users className="w-6 h-6" />
                            </div>
                            <div className="space-y-1">
                              <h3 className="text-lg font-bold text-zinc-900">
                                Analiza konkurence zahteva zagon poizvedb v AI modele
                              </h3>
                              <p className="text-xs text-zinc-600 leading-relaxed max-w-md mx-auto">
                                Tehnični pregled ($0) je analiziral kodo, strukturo in robots.txt vaše strani. Če želite ugotoviti tržni delež priporočil in koga ChatGPT, Perplexity, Gemini in Copilot priporočajo namesto vas, zaženite polno analizo.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const respLang = currentAudit.metadata?.responseLanguage || (currentAudit.locale === 'en' ? 'en' : 'sl');
                                handlePrepareAudit({
                                  targetUrl: currentAudit.targetUrl,
                                  brandName: currentAudit.brandName,
                                  engines: (currentAudit.enginesUsed as SupportedEngine[]) || ['chatgpt', 'perplexity'],
                                  locale: currentAudit.locale || 'sl',
                                  responseLanguage: respLang,
                                  marketCountry: currentAudit.metadata?.marketCountry || 'Slovenija',
                                  competitors: currentAudit.metadata?.competitors || [],
                                  seoKeywords: currentAudit.metadata?.seoKeywords || [],
                                  isMock: false,
                                  companyId: currentAudit.companyId || activeCompany?.id,
                                  auditArchetype: currentAudit.auditArchetype || 'raw_discovery',
                                });
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Zaženi celovito AI analizo s konkurenco</span>
                            </button>
                          </div>
                        ) : (
                          <CompetitorIntelligence audit={currentAudit} company={activeCompany} />
                        )}
                      </div>
                    )}

                    {activeTab === 'profiling' && (
                      <div className="space-y-4" data-copilot-id="brand-profiling" data-copilot-title="Profil Znamke" data-copilot-section="Profil">
                        <BrandProfilingTab
                          audit={currentAudit}
                          onProfileUpdated={(updatedProfile) => {
                            setCurrentAudit((prev) => (prev ? { ...prev, brandProfile: updatedProfile } : prev));
                          }}
                          onNavigateTab={(tab) => setActiveTab(tab as TabKey)}
                        />
                      </div>
                    )}

                    {activeTab === 'table' && (
                      <div className="space-y-4" data-copilot-id="radar-chart" data-copilot-title="Diagnostična Matrika" data-copilot-section="Kategorije">
                        <RadarCategoryChart categoryScores={currentAudit.categoryScores} isTechnicalOnly={isTechnicalOnly} />
                        <CategoryBarsPanel audit={currentAudit} />
                        <CompetitionPanel audit={currentAudit} />
                        <SourcesSpendPanel audit={currentAudit} />
                      </div>
                    )}

                    {activeTab === 'responses' && (
                      <div className="space-y-4">
                        {isTechnicalOnly ? (
                          <div className="surface-card rounded-2xl border border-zinc-200/80 p-8 sm:p-12 text-center max-w-xl mx-auto space-y-4 my-6">
                            <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto">
                              <MessageSquare className="w-6 h-6" />
                            </div>
                            <div className="space-y-1">
                              <h3 className="text-lg font-bold text-zinc-900">
                                Odgovori AI iskalnikov niso bili zajeti v tehničnem načinu
                              </h3>
                              <p className="text-xs text-zinc-600 leading-relaxed max-w-md mx-auto">
                                V načinu »Samo tehnični pregled« ($0 strošek) poizvedbe niso bile poslane v zunanje AI modele. Za neposredni vpogled v dejanske odgovore in citate vseh vodilnih AI iskalnikov zaženite polno analizo.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const respLang = currentAudit.metadata?.responseLanguage || (currentAudit.locale === 'en' ? 'en' : 'sl');
                                handlePrepareAudit({
                                  targetUrl: currentAudit.targetUrl,
                                  brandName: currentAudit.brandName,
                                  engines: (currentAudit.enginesUsed as SupportedEngine[]) || ['chatgpt', 'perplexity'],
                                  locale: currentAudit.locale || 'sl',
                                  responseLanguage: respLang,
                                  marketCountry: currentAudit.metadata?.marketCountry || 'Slovenija',
                                  competitors: currentAudit.metadata?.competitors || [],
                                  seoKeywords: currentAudit.metadata?.seoKeywords || [],
                                  isMock: false,
                                  companyId: currentAudit.companyId || activeCompany?.id,
                                  auditArchetype: currentAudit.auditArchetype || 'raw_discovery',
                                });
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Zaženi celovito analizo z odgovori AI</span>
                            </button>
                          </div>
                        ) : (
                          <>
                            <DataQualityPanel audit={currentAudit} />
                            <div data-copilot-id="ai-responses" data-copilot-title="Odgovori AI Iskalnikov" data-copilot-section="Odgovori">
                              <ResponseInspector
                                observations={currentAudit.observations}
                                brandName={currentAudit.brandName}
                                auditId={currentAudit.id}
                                targetUrl={currentAudit.targetUrl}
                                targetEngine={targetResponseEngine}
                                onAuditUpdated={(updatedAudit) => setCurrentAudit(updatedAudit)}
                                locale={currentAudit.locale}
                              />
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {activeTab === 'actions' && (
                      <div data-copilot-id="action-plan" data-copilot-title="Akcijski Načrt Nalog" data-copilot-section="Ukrepi">
                        <ActionPlanStudio
                          actionPlan={currentAudit.actionPlan}
                          onOpenExport={() => setIsExportOpen(true)}
                          onOpenOptimizer={handleOpenOptimizer}
                          brandName={currentAudit.brandName}
                          locale={currentAudit.locale}
                        />
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        )}
      </main>

      {/* Drawers & Modals */}
      <div className="print:hidden">
        <HistoryDrawer
          isOpen={isHistoryOpen}
          onClose={() => setIsHistoryOpen(false)}
          audits={pastAudits}
          currentAuditId={currentAudit?.id}
          companies={companies}
          activeCompany={activeCompany}
          isCopilotOpen={isCopilotOpen}
          onOpenPortfolioReport={(auditsToReport) => {
            setPortfolioReportAudits(auditsToReport);
            setIsPortfolioReportOpen(true);
          }}
          onSelectAudit={(audit) => {
            setCurrentAudit(audit);
            setPhase('complete');
            setActiveTab('overview');
          }}
          onDeleteAudit={handleDeleteAudit}
          onCompareAudits={(a, b) => {
            setComparePair({ baseAudit: a, compareAudit: b });
            setIsCompareOpen(true);
          }}
        />

        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          onSaved={checkSettings}
          isCopilotOpen={isCopilotOpen}
          currentUser={currentUser}
          totalAuditsCount={pastAudits.length}
          onOpenUpgradeModal={() => setIsQuotaModalOpen(true)}
        />

        {currentAudit && (
          <CodeExportModal
            isOpen={isExportOpen}
            onClose={() => setIsExportOpen(false)}
            audit={currentAudit}
            isCopilotOpen={isCopilotOpen}
          />
        )}
      </div>

      {currentAudit && (
        <ExecutiveReportModal
          isOpen={isReportOpen}
          onClose={() => setIsReportOpen(false)}
          audit={currentAudit}
          agencySettings={agencySettings}
          company={activeCompany}
          isCopilotOpen={isCopilotOpen}
        />
      )}

      <ExecutivePortfolioReportModal
        isOpen={isPortfolioReportOpen}
        onClose={() => setIsPortfolioReportOpen(false)}
        audits={
          portfolioReportAudits.length > 0
            ? portfolioReportAudits
            : activeCompany
            ? pastAudits.filter(
                (a) =>
                  a.companyId === activeCompany.id ||
                  (a.brandName && a.brandName.toLowerCase() === activeCompany.name.toLowerCase()),
              )
            : pastAudits
        }
        brandName={activeCompany?.name}
        company={activeCompany}
        agencySettings={agencySettings}
        isCopilotOpen={isCopilotOpen}
      />

      <div className="print:hidden">
      <AuditCompareModal
        isOpen={isCompareOpen}
        onClose={() => setIsCompareOpen(false)}
        baseAudit={comparePair.baseAudit}
        compareAudit={comparePair.compareAudit}
        isCopilotOpen={isCopilotOpen}
      />

      <CompanyManagerModal
        isOpen={isCompanyModalOpen}
        onClose={() => setIsCompanyModalOpen(false)}
        companies={companies}
        activeCompanyId={activeCompany?.id || null}
        currentUser={currentUser}
        isCopilotOpen={isCopilotOpen}
        onOpenUpgradeModal={() => setIsQuotaModalOpen(true)}
        onSelectCompany={(c) => {
          handleSelectCompany(c);
        }}
        onSaveCompany={async (company) => {
          const res = await fetch('/api/companies', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(company),
          });
          const data = await res.json().catch(() => null);
          const savedCompany = data?.company || company;
          if (savedCompany?.id && typeof window !== 'undefined') {
            localStorage.setItem('geoo_active_company_id', savedCompany.id);
          }
          await loadCompanies();
          if (savedCompany) {
            handleSelectCompany(savedCompany);
          }
        }}
        onDeleteCompany={async (id) => {
          await fetch(`/api/companies?id=${id}`, {
            method: 'DELETE',
          });
          if (activeCompany?.id === id) {
            handleSelectCompany(null);
          }
          await loadCompanies();
        }}
      />

      <QueryBundlesModal
        isOpen={isQueryBundlesModalOpen}
        onClose={() => setIsQueryBundlesModalOpen(false)}
        brandName={activeCompany?.name || currentAudit?.brandName || 'Znamka'}
        domain={activeCompany?.domain || ''}
        targetUrl={activeCompany?.targetUrl || (activeCompany?.domain ? `https://${activeCompany.domain}` : currentAudit?.targetUrl || '')}
        responseLanguage={activeCompany?.responseLanguage || 'sl'}
        location={activeCompany?.location || 'Slovenija'}
        isCopilotOpen={isCopilotOpen}
        onApplyBundle={(newPrompts, mode, archetypeType) => {
          if (archetypeType) {
            setExternalArchetype(archetypeType);
          }
          if (phase === 'review_prompts' && preparedContext) {
            if (archetypeType) {
              setPreparedContext((prev) => (prev ? { ...prev, auditArchetype: archetypeType } : null));
            }
            if (mode === 'replace') {
              setStagedPrompts(
                newPrompts.map((p, idx) => ({
                  id: `bundle_${idx}_${Date.now()}`,
                  promptText: p.promptText,
                  intent: p.intent,
                }))
              );
            } else {
              setStagedPrompts((prev) => [
                ...prev,
                ...newPrompts.map((p, idx) => ({
                  id: `bundle_${idx}_${Date.now()}`,
                  promptText: p.promptText,
                  intent: p.intent,
                })),
              ]);
            }
          } else {
            if (mode === 'replace') {
              setExternalPrompts(newPrompts);
            } else {
              setExternalPrompts((prev) => [...(prev || []), ...newPrompts]);
            }
          }
        }}
      />

      <GA4AiTrackingModal
        isOpen={isGa4Open}
        onClose={() => setIsGa4Open(false)}
        brandName={currentAudit?.brandName || activeCompany?.name}
        targetUrl={currentAudit?.targetUrl || activeCompany?.domain || 'https://primer.si'}
        isCopilotOpen={isCopilotOpen}
      />

      <ContentOptimizerModal
        isOpen={isOptimizerOpen}
        onClose={() => setIsOptimizerOpen(false)}
        initialContent={optimizerInitialContent}
        initialKeyword={optimizerInitialKeyword}
        brandName={currentAudit?.brandName || activeCompany?.name || 'Podjetje'}
        category={currentAudit?.brandName || 'Splošno'}
        isCopilotOpen={isCopilotOpen}
      />

      {/* Logout Confirmation Dialog */}
      {isLogoutModalOpen && (
        <div
          className={`fixed top-0 left-0 bottom-0 ${
            isCopilotOpen ? 'right-0 2xl:right-[490px]' : 'right-0'
          } z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overscroll-y-contain transition-[right] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] animate-in fade-in duration-150`}
          role="dialog"
          aria-modal="true"
          onClick={() => setIsLogoutModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-zinc-200/80 animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
                <LogOut className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-[16px] font-bold text-zinc-900">
                  Odjava iz računa
                </h3>
                <p className="text-[11px] text-zinc-400">
                  GEO-open
                </p>
              </div>
            </div>
            <p className="text-[13px] leading-relaxed text-zinc-600 mb-5">
              Local mode has no user accounts.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="rounded-xl px-4 py-2 text-[13px] font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 transition-colors cursor-pointer"
              >
                Prekliči
              </button>
              <button
                type="button"
                onClick={async () => {
                  setIsLogoutModalOpen(false);
                  await handleLogout();
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-rose-700 shadow-xs transition-colors cursor-pointer"
              >
                Odjavi me
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Autonomous GEO Copilot Integration */}
      <ElementInspector
        isInspecting={isCopilotInspecting}
        onStopInspecting={() => setIsCopilotInspecting(false)}
        onSelectElement={(ctx) => setInspectedElement(ctx)}
      />

      <TextSelectionToolbar
        onAskSelection={(text) => setCopilotSelectedText(text)}
      />

      <CopilotDrawer
        isOpen={isCopilotOpen}
        onOpenChange={setIsCopilotOpen}
        currentUser={currentUser}
        currentAudit={
          currentAudit ||
          (activeCompany
            ? [...pastAudits]
                .filter((a) => matchAuditToCompany(a, activeCompany))
                .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0] ?? null
            : [...pastAudits].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0] ?? null)
        }
        activeCompany={activeCompany}
        activeTab={activeTab}
        isInspecting={isCopilotInspecting}
        setIsInspecting={setIsCopilotInspecting}
        inspectedElement={inspectedElement}
        onClearInspectedElement={() => setInspectedElement(null)}
        selectedText={copilotSelectedText}
        onClearSelectedText={() => setCopilotSelectedText(null)}
        onAction={handleCopilotAction}
        onSpendingUpdated={() => {
          loadSpending();
          fetchCurrentUser();
        }}
      />

      {/* Floating Background Audit Progress & Notification Widget */}
      <AuditProgressWidget
        isRunning={isAuditing && phase !== 'auditing'}
        isCompleted={!!completedAuditResult && phase !== 'complete'}
        brandName={auditingBrand}
        currentStep={currentStep}
        statusMessage={statusMessage}
        activeEngines={activeEngines}
        engineStatuses={engineStatuses}
        logs={logs}
        completedResult={completedAuditResult}
        onOpenLiveWarRoom={() => {
          persistScanMinimized(false);
          setPhase('auditing');
        }}
        onViewResults={() => {
          if (completedAuditResult) {
            setCurrentAudit(completedAuditResult);
            setPhase('complete');
            setActiveTab('overview');
            updateDashboardUrl(activeCompanyRef.current?.id || completedAuditResult.companyId || null, null, completedAuditResult.id);
            if (completedAuditResult.companyId) {
              setNotifiedCompanyIds((prev) => prev.filter((id) => id !== completedAuditResult.companyId));
            }
            setCompletedAuditResult(null);
          }
        }}
        onDismiss={() => {
          setIsMobileWidgetDismissed(true);
          setCompletedAuditResult(null);
        }}
        isCopilotOpen={isCopilotOpen}
        docked={false}
        isDismissed={isMobileWidgetDismissed}
      />

      </div>
      </div>
    </div>
  );
}