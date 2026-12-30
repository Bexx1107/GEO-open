'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  CopilotMessage,
  CopilotToolCall,
  CopilotElementContext,
  CopilotModel,
  ClientActionToolName,
  CopilotThread,
} from '@/lib/copilot/types';
import { GEOScoreResult, CompanyProfile } from '@/lib/types';
import { chargeCredits, getUserCredits, formatCredits } from '@/lib/constants/credits';
import { CopilotMarkdown } from './copilot-markdown';
import {
  Sparkles,
  Loader2,
  X,
  Send,
  Target,
  Plus,
  Trash2,
  CheckCircle2,
  Wrench,
  Bot,
  User,
  Coins,
  Cpu,
  MessageSquare,
  ChevronDown,
  ChevronRight,
  BrainCircuit,
  Maximize2,
  Minimize2,
  Copy,
  History,
  RotateCcw,
  Info,
} from 'lucide-react';

interface CopilotDrawerProps {
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  currentUser?: any;
  currentAudit: GEOScoreResult | null;
  activeCompany: CompanyProfile | null;
  activeTab: string;
  isInspecting: boolean;
  setIsInspecting: (val: boolean) => void;
  inspectedElement: CopilotElementContext | null;
  onClearInspectedElement: () => void;
  selectedText: string | null;
  onClearSelectedText: () => void;
  onAction: (action: ClientActionToolName, args: Record<string, any>) => void;
  onSpendingUpdated?: () => void;
}

const DEFAULT_MODEL: CopilotModel = 'gpt-6-luna';

const CREATE_INITIAL_GREETING = (brandName?: string): CopilotMessage => {
  const brandMention =
    brandName && brandName.trim() && brandName !== 'Znamka'
      ? `**${brandName.trim()}**`
      : 'vaše podjetje';

  return {
    id: `greeting_${Date.now()}`,
    role: 'assistant',
    modelUsed: DEFAULT_MODEL,
    content: `Pozdravljeni! Sem vaš **osebni svetovalec za vidnost v AI iskalnikih**. Pomagam vam razumeti, kako ${brandMention} prepoznajo in priporočajo sodobni sistemi (ChatGPT, Perplexity, Gemini in Copilot).

**Kako vam lahko pomagam:**
- 🎯 **Preverjanje priporočil:** Razložim vam, zakaj vas AI priporoči ali zakaj v določenih primerih predlaga konkurenco.
- 💡 **Enostavni nasveti:** Pripravim vam točna navodila v preprostem jeziku, kaj dodati na spletno stran (cene, odgovore na vprašanja strank, kontaktne podatke).
- 🔍 **Pregled podatkov:** Kliknete lahko na katerokoli kartico ali podatek na zaslonu in mi zastavite vprašanje.

Zastavite mi poljubno vprašanje spodaj ali izberite enega od predlaganih hitrih gumbov!`,
    timestamp: new Date().toISOString(),
  };
};

export function CopilotDrawer({
  isOpen: propsIsOpen,
  onOpenChange,
  currentUser,
  currentAudit,
  activeCompany,
  activeTab,
  isInspecting,
  setIsInspecting,
  inspectedElement,
  onClearInspectedElement,
  selectedText,
  onClearSelectedText,
  onAction,
  onSpendingUpdated,
}: CopilotDrawerProps) {
  const brandName = activeCompany?.name || currentAudit?.brandName || '';
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = propsIsOpen !== undefined ? propsIsOpen : internalIsOpen;

  const userCredits = getUserCredits(currentUser);
  const [localRemainingCredits, setLocalRemainingCredits] = useState<number | null>(null);

  useEffect(() => {
    if (userCredits && !userCredits.unlimited) {
      setLocalRemainingCredits(userCredits.remaining);
    }
  }, [userCredits.remaining, userCredits.unlimited]);

  const setIsOpen = useCallback(
    (val: boolean | ((prev: boolean) => boolean)) => {
      const nextVal = typeof val === 'function' ? val(isOpen) : val;
      if (propsIsOpen === undefined) {
        setInternalIsOpen(nextVal);
      }
      if (onOpenChange) {
        onOpenChange(nextVal);
      }
    },
    [isOpen, propsIsOpen, onOpenChange]
  );
  const [threads, setThreads] = useState<CopilotThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>('');
  const [selectedModel, setSelectedModel] = useState<CopilotModel>(DEFAULT_MODEL);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sessionSpendUsd, setSessionSpendUsd] = useState<number>(0);
  const [activeToolName, setActiveToolName] = useState<string | null>(null);
  const [isThreadsMenuOpen, setIsThreadsMenuOpen] = useState(false);
  const [expandedThinking, setExpandedThinking] = useState<Record<string, boolean>>({});

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const computeThreadsSpend = (threadList: CopilotThread[]): number => {
    return threadList.reduce((acc, t) => {
      const threadSum = (t.messages || []).reduce((mAcc, m) => mAcc + (typeof m.costUsd === 'number' ? m.costUsd : 0), 0);
      return acc + threadSum;
    }, 0);
  };

  // Load threads from localStorage or create initial, and restore session spend
  useEffect(() => {
    try {
      const saved = localStorage.getItem('geoo_copilot_threads_v3');
      if (saved) {
        const parsed: CopilotThread[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Sanitize any legacy greeting that had "podjetje **Znamka**" or "podjetje Znamka"
          const sanitized = parsed.map((t) => ({
            ...t,
            messages: (t.messages || []).map((m) => {
              if (
                m.id.startsWith('greeting_') ||
                m.content.includes('podjetje **Znamka**') ||
                m.content.includes('podjetje Znamka')
              ) {
                return {
                  ...m,
                  content: m.content
                    .replace(/podjetje \*\*Znamka\*\*/g, 'vaše podjetje')
                    .replace(/podjetje Znamka/g, 'vaše podjetje'),
                };
              }
              return m;
            }),
          }));
          setThreads(sanitized);
          setActiveThreadId(sanitized[0].id);
          setSelectedModel(sanitized[0].model || DEFAULT_MODEL);

          const fromThreads = computeThreadsSpend(sanitized);
          const savedSpend = parseFloat(localStorage.getItem('geoo_copilot_spend') || '0');
          const effectiveSpend = Math.max(fromThreads, isNaN(savedSpend) ? 0 : savedSpend);
          setSessionSpendUsd(Math.round(effectiveSpend * 100000) / 100000);
          return;
        }
      }
    } catch {}

    const savedSpend = parseFloat(localStorage.getItem('geoo_copilot_spend') || '0');
    if (!isNaN(savedSpend) && savedSpend > 0) {
      setSessionSpendUsd(Math.round(savedSpend * 100000) / 100000);
    }

    const newThreadId = `th_${Date.now()}`;
    const initialThread: CopilotThread = {
      id: newThreadId,
      title: 'Uvodni posvet',
      messages: [CREATE_INITIAL_GREETING(brandName)],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      model: DEFAULT_MODEL,
    };
    setThreads([initialThread]);
    setActiveThreadId(newThreadId);
  }, []);

  // Persist threads to localStorage
  useEffect(() => {
    if (threads.length > 0) {
      try {
        localStorage.setItem('geoo_copilot_threads_v3', JSON.stringify(threads));
      } catch {}
    }
  }, [threads]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || threads[0];
  const currentMessages = activeThread?.messages || [];

  // Auto-scroll on new messages
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [currentMessages, isOpen, activeToolName, isLoading]);

  // Open drawer automatically when element is inspected or text selected
  useEffect(() => {
    if (inspectedElement || selectedText) {
      setIsOpen(true);
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [inspectedElement, selectedText]);

  // Keyboard shortcut Ctrl+K / Cmd+K and Escape to close drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === 'Escape' && isOpen && !isInspecting) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isInspecting, setIsOpen]);

  const handleCreateNewThread = () => {
    const newId = `th_${Date.now()}`;
    const newThread: CopilotThread = {
      id: newId,
      title: `Pogovor #${threads.length + 1}`,
      messages: [CREATE_INITIAL_GREETING(brandName)],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      model: selectedModel,
    };
    setThreads((prev) => [newThread, ...prev]);
    setActiveThreadId(newId);
    setIsThreadsMenuOpen(false);
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const handleDeleteThread = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (threads.length <= 1) {
      handleClearMessages();
      return;
    }
    const remaining = threads.filter((t) => t.id !== id);
    setThreads(remaining);
    const newSpend = computeThreadsSpend(remaining);
    setSessionSpendUsd(Math.round(newSpend * 100000) / 100000);
    try {
      localStorage.setItem('geoo_copilot_spend', String(newSpend));
    } catch {}
    if (activeThreadId === id) {
      setActiveThreadId(remaining[0].id);
      setSelectedModel(remaining[0].model || DEFAULT_MODEL);
    }
  };

  const handleClearMessages = () => {
    if (!activeThread) return;
    updateActiveThreadMessages([CREATE_INITIAL_GREETING(brandName)]);
  };

  const updateActiveThreadMessages = (newMessages: CopilotMessage[], customTitle?: string) => {
    setThreads((prev) =>
      prev.map((t) => {
        if (t.id === activeThreadId) {
          return {
            ...t,
            title: customTitle || t.title,
            messages: newMessages,
            updatedAt: Date.now(),
            model: selectedModel,
          };
        }
        return t;
      })
    );
  };

  const handleSendMessage = async (customPrompt?: string) => {
    const promptToSend = customPrompt || input;
    if (!promptToSend.trim() || isLoading || !activeThread) return;

    const userMessage: CopilotMessage = {
      id: `msg_user_${Date.now()}`,
      role: 'user',
      content: promptToSend.trim(),
      elementContext: inspectedElement || undefined,
      timestamp: new Date().toISOString(),
    };

    const newMessages = [...currentMessages, userMessage];

    // If first user prompt in thread, update thread title
    let newTitle: string | undefined = undefined;
    if (currentMessages.length <= 1) {
      newTitle = promptToSend.trim().slice(0, 30) + (promptToSend.length > 30 ? '...' : '');
    }

    updateActiveThreadMessages(newMessages, newTitle);
    setInput('');
    setIsLoading(true);

    try {
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024;
      const obsList = Array.isArray(currentAudit?.observations) ? currentAudit.observations : [];
      const sampleObservations = obsList.slice(0, 20).map((o) => ({
        engine: String(o.engine),
        prompt: String(o.promptText || ''),
        cited: !!o.cited,
        textSnippet: o.text ? o.text.slice(0, 300) : undefined,
        competitors: (o.competitorsFound || []).map((c: any) => String(c.name || '')),
      }));

      const payload = {
        messages: newMessages,
        model: selectedModel,
        auditSnapshot: {
          id: currentAudit?.id,
          companyId: currentAudit?.companyId || activeCompany?.id,
          brandName,
          targetUrl: currentAudit?.targetUrl || activeCompany?.domain || '',
          industry: activeCompany?.industry || (currentAudit as any)?.companyIndustry || '',
          location: activeCompany?.location || '',
          seoKeywords: activeCompany?.seoKeywords || [],
          geoScore: currentAudit?.geoScore,
          grade: currentAudit?.grade,
          activeTab,
          technicalScore: currentAudit?.technicalGeoScore,
          shareOfModel: currentAudit?.shareOfModel,
          factCheckAccuracy: currentAudit?.factCheckReport?.accuracyScore,
          topCompetitors: currentAudit?.competitorLeaderboard?.map((c) => c.name),
          competitorLeaderboard: currentAudit?.competitorLeaderboard?.slice(0, 5).map((c) => ({
            name: c.name,
            shareOfModel: c.shareOfModel,
            bestPosition: c.bestPosition,
            winRate: c.winRate,
            podiumRate: c.podiumRate,
            domain: c.domain,
          })),
          topCitedSources: currentAudit?.topCitedSources?.slice(0, 15).map((s) => ({
            domain: s.domain,
            count: s.count,
            category: s.category,
            url: s.url,
          })),
          categoryScores: currentAudit?.categoryScores,
          topGaps: currentAudit?.gaps?.slice(0, 5).map((g) => ({
            category: g.category,
            currentScore: g.currentScore,
            benchmarkScore: g.benchmarkScore,
            potentialImpact: g.potentialImpact,
          })),
          topActionPlan: currentAudit?.actionPlan?.slice(0, 5).map((a) => ({
            title: a.title,
            priority: a.effort || 'medium',
            action: a.action,
          })),
          observationsSummary: currentAudit?.citationGapSummary,
          sampleObservations,
          brandProfile: currentAudit?.brandProfile,
          isMobile,
        },
        activeCompany: activeCompany || undefined,
        attachedElement: inspectedElement || (selectedText ? {
          elementId: 'text-selection',
          section: 'Izbrano besedilo',
          title: 'Izbrano besedilo',
          snippet: selectedText,
        } : null),
      };

      const res = await fetch('/api/copilot/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.status === 402) {
        updateActiveThreadMessages([
          ...newMessages,
          {
            id: `quota_${Date.now()}`,
            role: 'assistant',
            content: '⚠️ Porabili ste vse kredite. Dokupite kredite (Nastavitve → Poraba) ali počakajte na obnovo paketa, nato nadaljujva pogovor.',
            timestamp: new Date().toISOString(),
          } as CopilotMessage,
        ]);
        if (onSpendingUpdated) onSpendingUpdated();
        return;
      }

      if (!res.ok) {
        throw new Error(`HTTP error ${res.status}`);
      }

      const data = await res.json();
      const assistantMessage: CopilotMessage = data.message;

      // Update session spend and remaining credits
      if (typeof data.spend?.remainingCredits === 'number') {
        setLocalRemainingCredits(data.spend.remainingCredits);
      }
      if (data.spend?.costUsd) {
        setSessionSpendUsd((prev) => {
          const next = Math.round((prev + data.spend.costUsd) * 100000) / 100000;
          try {
            localStorage.setItem('geoo_copilot_spend', String(next));
          } catch {}
          return next;
        });
        if (onSpendingUpdated) {
          onSpendingUpdated();
        }
      }

      // Execute tools if requested
      if (data.toolCalls && data.toolCalls.length > 0) {
        for (const toolCall of data.toolCalls as CopilotToolCall[]) {
          const name = toolCall.function.name;
          setActiveToolName(name);
          executeClientAction(toolCall);
          await new Promise((resolve) => setTimeout(resolve, 300));
        }
        setTimeout(() => setActiveToolName(null), 1200);
      }

      updateActiveThreadMessages([...newMessages, assistantMessage]);

      if (inspectedElement) onClearInspectedElement();
      if (selectedText) onClearSelectedText();
    } catch (err: any) {
      console.error('Copilot chat error:', err);
      const errMsg: CopilotMessage = {
        id: `err_${Date.now()}`,
        role: 'assistant',
        content: `⚠️ Prišlo je do napake pri povezavi: ${err.message || 'Neznana napaka'}. Poskusite znova čez nekaj trenutkov.`,
        timestamp: new Date().toISOString(),
      };
      updateActiveThreadMessages([...newMessages, errMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const executeClientAction = (toolCall: CopilotToolCall) => {
    const name = toolCall.function.name as ClientActionToolName;
    let args: Record<string, any> = {};
    try {
      args = JSON.parse(toolCall.function.arguments || '{}');
    } catch {
      args = {};
    }

    switch (name) {
      case 'switch_tab':
        if (args.tab) onAction('switch_tab', { tab: args.tab });
        break;

      case 'open_optimizer':
        onAction('open_optimizer', {
          content: args.content || args.seedContent || '',
          keyword: args.targetKeyword || args.keyword || '',
          category: args.category || '',
        });
        break;

      case 'open_ga4_modal':
        onAction('open_ga4_modal', {});
        break;

      case 'highlight_element':
        if (args.elementId || args.selector) {
          const targetSelector = args.selector || `[data-copilot-id="${args.elementId}"]` || `#${args.elementId}`;
          onAction('highlight_element', { selector: targetSelector });
          try {
            const el = document.querySelector(targetSelector);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              el.classList.add('ring-2', 'ring-emerald-500', 'ring-offset-2', 'transition-all', 'duration-500');
              setTimeout(() => {
                el.classList.remove('ring-2', 'ring-emerald-500', 'ring-offset-2');
              }, 4000);
            }
          } catch {}
        }
        break;

      case 'export_tasks':
        onAction('export_tasks', { format: args.format || 'markdown' });
        break;

      case 'filter_responses':
        onAction('filter_responses', args);
        break;

      default:
        console.warn('Unknown tool call:', name, args);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      handleSendMessage();
    }
  };

  const formatToolLabel = (name: string, argsStr: string) => {
    try {
      const args = JSON.parse(argsStr);
      if (name === 'switch_tab') {
        const tabLabels: Record<string, string> = {
          overview: 'Pregled',
          technical: 'Lighthouse za GEO',
          competitors: 'Konkurenca & Viri',
          table: 'Diagnostična matrika',
          responses: 'Odgovori AI modelov',
          actions: 'Priporočeni ukrepi',
        };
        return `Preklop na zavihek: ${tabLabels[args.tab] || args.tab}`;
      }
      if (name === 'open_optimizer') return 'Odpiram GEO Content Optimizer';
      if (name === 'open_ga4_modal') return 'Odpiram GA4 AI sledenje';
      if (name === 'export_tasks') return `Pripravljam izvoz nalog (${args.format || 'markdown'})`;
      if (name === 'highlight_element') return 'Označen element na strani';
    } catch {}
    return `Izvedba orodja: ${name}`;
  };

  return (
    <>
      {/* Clean Monochrome Floating Copilot Trigger */}
      <div className="fixed bottom-5 right-4 sm:bottom-7 sm:right-6 z-40" data-copilot-ui="true" data-tour="copilot-button">
        {!isOpen && (
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="clay-focus group flex items-center gap-2.5 px-3.5 py-2.5 rounded-full bg-zinc-950 text-white border border-zinc-800 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.28)] hover:bg-zinc-900 active:scale-[0.98] transition-all duration-150 cursor-pointer"
            title="Odpri GEO Copilot (⌘K)"
          >
            <Sparkles className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
            <span className="hidden sm:inline text-[12px] font-semibold tracking-tight text-white">
              GEO Copilot
            </span>
            <kbd className="hidden sm:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
              ⌘K
            </kbd>
          </button>
        )}
      </div>

      {/* Slide-over Drawer Panel */}
      {isOpen && (
        <>
          {/* Mobile backdrop */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs z-50 sm:hidden animate-in fade-in duration-200"
            onClick={() => setIsOpen(false)}
          />

          <div
            data-copilot-ui="true"
            role="dialog"
            aria-label="GEO Copilot"
            className="fixed inset-y-0 right-0 sm:inset-y-3 sm:right-3 z-[55] w-full sm:w-[480px] bg-white/95  backdrop-blur-2xl text-zinc-900  sm:rounded-3xl border border-zinc-200/90  shadow-[0_24px_64px_-12px_rgba(0,0,0,0.22)]  flex flex-col overflow-hidden overscroll-y-contain animate-in fade-in zoom-in-95 slide-in-from-right-10 duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
          >
          {/* Unified Clean Header Row */}
          <div className="px-4 py-3 border-b border-zinc-200  bg-zinc-50/80  flex items-center justify-between gap-2">
            {/* Left: Brand / Copilot Title + Unified Model & Spend Pill */}
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span className="text-xs font-bold text-zinc-900 ">
                  GEO Copilot
                </span>
              </div>

              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 font-mono text-[10px] text-zinc-600 bg-zinc-100 border border-zinc-200/80 rounded-md font-medium shrink-0">
                Pripravljen
              </span>
            </div>

            {/* Right: Inspect, Threads, Close */}
            <div className="flex items-center gap-1.5 shrink-0">

              {/* Inspect Button */}
              <button
                onClick={() => setIsInspecting(!isInspecting)}
                className={`p-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                  isInspecting
                    ? 'bg-emerald-500/10 text-emerald-600  border-emerald-500/40 shadow-xs'
                    : 'bg-zinc-100  text-zinc-600  border-zinc-200  hover:bg-zinc-200 '
                }`}
                title={isInspecting ? 'Prekliči označevanje' : 'Označi element na strani'}
              >
                <Target className="w-3.5 h-3.5 text-emerald-600 " />
                <span className="hidden sm:inline text-[11px]">
                  {isInspecting ? 'Označi...' : 'Označi'}
                </span>
              </button>

              {/* Thread Switcher Button */}
              <div className="relative">
                <button
                  onClick={() => setIsThreadsMenuOpen(!isThreadsMenuOpen)}
                  className="p-1.5 rounded-lg bg-zinc-100  hover:bg-zinc-200  text-zinc-600  border border-zinc-200  transition-colors cursor-pointer"
                  title="Zgodovina pogovorov"
                >
                  <History className="w-3.5 h-3.5" />
                </button>

                {/* Threads Dropdown Popover */}
                {isThreadsMenuOpen && (
                  <div className="absolute top-9 right-0 z-50 w-64 rounded-xl bg-white  border border-zinc-200  shadow-2xl p-2 space-y-1">
                    <div className="flex items-center justify-between px-2 py-1 text-[11px] font-semibold text-zinc-500  uppercase tracking-wider">
                      <span>Pogovori</span>
                      <button
                        onClick={handleCreateNewThread}
                        className="p-1 rounded bg-zinc-100  hover:bg-zinc-200  text-zinc-800  flex items-center gap-1 text-[10px]"
                      >
                        <Plus className="w-3 h-3" /> Nov
                      </button>
                    </div>
                    <div className="max-h-56 overflow-y-auto space-y-0.5">
                      {threads.map((t) => (
                        <div
                          key={t.id}
                          onClick={() => {
                            setActiveThreadId(t.id);
                            setSelectedModel(t.model || DEFAULT_MODEL);
                            setIsThreadsMenuOpen(false);
                          }}
                          className={`group flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                            t.id === activeThreadId
                              ? 'bg-zinc-100  text-emerald-600  font-semibold'
                              : 'text-zinc-700  hover:bg-zinc-50 '
                          }`}
                        >
                          <div className="flex flex-col truncate pr-2">
                            <span className="truncate">{t.title}</span>
                            <span className="text-[10px] text-zinc-400 font-mono">
                              {t.messages.length} sporočil
                            </span>
                          </div>
                          <button
                            onClick={(e) => handleDeleteThread(t.id, e)}
                            className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-500 transition-opacity"
                            title="Izbriši pogovor"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* New Thread Button */}
              <button
                onClick={handleCreateNewThread}
                className="p-1.5 rounded-lg bg-zinc-100  hover:bg-zinc-200  text-zinc-600  border border-zinc-200  transition-colors cursor-pointer"
                title="Nov pogovor"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>

              {/* Close Drawer */}
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-zinc-100  text-zinc-400 hover:text-zinc-600  transition-colors cursor-pointer"
                title="Zapri (Esc)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Context Badges (Inspected Element / Selected Text) */}
          {(inspectedElement || selectedText) && (
            <div className="px-4 py-2 bg-emerald-50  border-b border-emerald-200  flex flex-col gap-1">
              {inspectedElement && (
                <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded bg-white  border border-emerald-300  text-xs text-emerald-800 ">
                  <div className="flex items-center gap-2 truncate">
                    <Target className="w-3.5 h-3.5 text-emerald-600  shrink-0" />
                    <span className="font-semibold shrink-0">Označen element:</span>
                    <span className="truncate font-mono text-[11px]">
                      {inspectedElement.title || inspectedElement.elementId}
                    </span>
                  </div>
                  <button
                    onClick={onClearInspectedElement}
                    className="p-0.5 hover:text-zinc-950  shrink-0 cursor-pointer"
                    title="Odstrani označeni element"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {selectedText && (
                <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded bg-white  border border-zinc-300  text-xs text-zinc-700 ">
                  <div className="flex items-center gap-2 truncate">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span className="font-semibold shrink-0">Izbrano besedilo:</span>
                    <span className="truncate italic text-[11px]">"{selectedText.slice(0, 50)}..."</span>
                  </div>
                  <button
                    onClick={onClearSelectedText}
                    className="p-0.5 hover:text-zinc-950  shrink-0 cursor-pointer"
                    title="Odstrani označeno besedilo"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Active Tool Execution Indicator */}
          {activeToolName && (
            <div className="px-4 py-2 bg-zinc-50 border-b border-zinc-200 flex items-center gap-2 text-xs text-zinc-700 font-mono">
              <Wrench className="w-3.5 h-3.5 text-zinc-600 animate-spin" />
              <span>Izvajam orodje: {activeToolName}...</span>
            </div>
          )}

          {/* Chat Messages Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs sm:text-[13px] scrollbar-thin scrollbar-thumb-zinc-300 ">
            {currentMessages.map((msg) => {
              const isUser = msg.role === 'user';
              const hasThinking = !!msg.thinking;
              const isThinkingOpen = expandedThinking[msg.id];

              return (
                <div
                  key={msg.id}
                  className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] leading-relaxed ${
                      isUser
                        ? 'bg-zinc-900 text-white   rounded-2xl rounded-tr-xs px-4 py-2.5 shadow-xs'
                        : 'bg-zinc-50/90  border border-zinc-200/80  text-zinc-900  rounded-2xl rounded-tl-xs p-4 shadow-xs'
                    }`}
                  >
                    {/* Tool Call Badges */}
                    {msg.toolCalls && msg.toolCalls.length > 0 && (
                      <div className="mb-2.5 pb-2 border-b border-zinc-200  space-y-1.5">
                        {msg.toolCalls.map((tc, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-white  border border-emerald-500/30 text-[11px] font-mono text-emerald-700 "
                          >
                            <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                            <span className="truncate">{formatToolLabel(tc.function.name, tc.function.arguments)}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Thinking Accordion */}
                    {hasThinking && (
                      <div className="mb-2.5 rounded-lg bg-white  border border-zinc-200  overflow-hidden text-xs">
                        <button
                          onClick={() =>
                            setExpandedThinking((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
                          }
                          className="w-full px-2.5 py-1.5 flex items-center justify-between text-zinc-500  hover:text-zinc-800  font-mono text-[11px] transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-1.5">
                            <BrainCircuit className="w-3 h-3 text-emerald-500" />
                            Razmišljanje modela
                          </span>
                          {isThinkingOpen ? (
                            <ChevronDown className="w-3 h-3" />
                          ) : (
                            <ChevronRight className="w-3 h-3" />
                          )}
                        </button>
                        {isThinkingOpen && (
                          <div className="px-2.5 py-2 border-t border-zinc-200  text-zinc-600  font-mono text-[11px] whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                            {msg.thinking}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Content rendered with CopilotMarkdown */}
                    <div>
                      {isUser ? (
                        <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                      ) : (
                        <CopilotMarkdown content={msg.content} />
                      )}
                    </div>

                    {/* Model & Status Footer (only for assistant messages) */}
                    {!isUser && (
                      <div className="mt-2 pt-1.5 border-t border-zinc-200/60 flex items-center justify-end text-[10px] font-mono">
                        <span className="text-zinc-600 font-medium flex items-center gap-1">
                          <Coins className="w-3 h-3 text-amber-500" />
                          <span>
                            {msg.id.startsWith('greeting_')
                              ? '0 kreditov'
                              : (() => {
                                  const c = chargeCredits(msg.costUsd || 0.005);
                                  if (c === 1) return '1 kredit';
                                  if (c === 2) return '2 kredita';
                                  if (c === 3 || c === 4) return `${c} krediti`;
                                  return `${c} kreditov`;
                                })()}
                          </span>
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex gap-2.5 justify-start">
                <div className="bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-zinc-600 text-xs flex items-center gap-2 font-mono">
                  <Loader2 className="w-3.5 h-3.5 text-zinc-500 animate-spin" />
                  <span>Pripravljam odgovor…</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Action Suggestion Chips */}
          {currentMessages.length <= 2 && (
            <div className="p-3 border-t border-zinc-200  bg-zinc-50/50 ">
              <div className="text-[11px] text-zinc-500  font-medium mb-1.5 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-emerald-500" />
                <span>Priporočena vprašanja:</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => handleSendMessage('Kaj deluje v GEO 2.0 v septembru 2026 v primerjavi z osnovno študijo KDD 2024?')}
                  className="px-2.5 py-1 rounded-full bg-white  hover:bg-zinc-100  border border-zinc-200  text-xs text-zinc-700  hover:text-zinc-950  transition-colors truncate cursor-pointer shadow-2xs"
                >
                  ⚡ GEO 2.0 (2026 vs 2024)
                </button>
                <button
                  onClick={() => handleSendMessage('Kako SearchGPT in Perplexity dekomponirata poizvedbe za mojo panogo (Agentic Query Decomposition)?')}
                  className="px-2.5 py-1 rounded-full bg-white  hover:bg-zinc-100  border border-zinc-200  text-xs text-zinc-700  hover:text-zinc-950  transition-colors truncate cursor-pointer shadow-2xs"
                >
                  🧩 Agentic pod-poizvedbe
                </button>
                <button
                  onClick={() => handleSendMessage('Pokaži mi tehnične stebre, Cloudflare WAF analizo in llms.txt za mojo stran')}
                  className="px-2.5 py-1 rounded-full bg-white  hover:bg-zinc-100  border border-zinc-200  text-xs text-zinc-700  hover:text-zinc-950  transition-colors truncate cursor-pointer shadow-2xs"
                >
                  🛡️ Preglej WAF & stebre
                </button>
                <button
                  onClick={() => handleSendMessage('Primerjaj mojo uvrstitev z vodilnimi konkurenti v panogi in kje izgubljam priporočila')}
                  className="px-2.5 py-1 rounded-full bg-white  hover:bg-zinc-100  border border-zinc-200  text-xs text-zinc-700  hover:text-zinc-950  transition-colors truncate cursor-pointer shadow-2xs"
                >
                  🎯 Analiziraj tekmece
                </button>
              </div>
            </div>
          )}

          {/* Generous, Clean Input Box (No Cutoffs!) */}
          <div className="p-3 border-t border-zinc-200  bg-white ">
            <div className="relative flex items-center gap-2 bg-zinc-100  border border-zinc-300/80  rounded-2xl p-2 focus-within:border-zinc-500 focus-within:ring-2 focus-within:ring-zinc-400/20 transition-all shadow-2xs">
              <textarea
                ref={inputRef}
                maxLength={2000}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  inspectedElement
                    ? `Vprašaj o [${inspectedElement.title || 'elementu'}]...`
                    : selectedText
                    ? 'Vprašaj o izbranem besedilu...'
                    : 'Vprašaj GEO Copilot (npr. "kako izboljšam GEO rezultat?", "preveri WAF zaščito")...'
                }
                rows={1}
                aria-label="Sporočilo za GEO Copilot"
                className="w-full bg-transparent text-zinc-900  text-xs sm:text-sm placeholder-zinc-400  focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg resize-none min-h-[44px] max-h-32 py-2 px-2"
              />

              <button
                onClick={() => handleSendMessage()}
                disabled={!input.trim() || isLoading}
                className="w-8 h-8 rounded-xl bg-zinc-900 hover:bg-zinc-800   text-white  disabled:opacity-20 flex items-center justify-center transition-all shrink-0 cursor-pointer font-bold shadow-xs"
                title="Pošlji sporočilo (Enter)"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between mt-2 px-1 text-[10px] text-zinc-400 font-mono">
              <span>Enter pošlje • Shift+Enter nova vrstica</span>
              <span className="text-zinc-600 font-medium flex items-center gap-1">
                <Coins className="w-3 h-3 text-amber-500" />
                <span>
                  {userCredits.unlimited
                    ? '∞ / ∞ kreditov'
                    : `${formatCredits(localRemainingCredits ?? userCredits.remaining)} / ${formatCredits(userCredits.total || userCredits.monthly)} kreditov`}
                </span>
              </span>
            </div>
          </div>
        </div>
        </>
      )}
    </>
  );
}
