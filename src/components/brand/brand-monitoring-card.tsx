'use client';

import * as React from 'react';
import { Activity, Sparkles, CheckCircle2, XCircle, AlertCircle, RefreshCw, Clock, ShieldCheck, ChevronRight } from 'lucide-react';
import type { CompanyProfile, UserSession } from '@/lib/types';
import { ClayCard, ClayButton, ClayChip } from '@/components/clay';
import { formatDate, formatRelative, formatScore, gradeTone } from '@/lib/analytics/format';

interface MonitoringRun {
  id: string;
  ts: string;
  score: number | null;
  costUsd?: number;
  engines?: string[];
  responses?: number;
  recommended?: number;
  mentioned?: number;
}

export function BrandMonitoringCard({
  company,
  currentUser,
  onOpenUpgradeModal,
  onCompanyUpdated,
}: {
  company: CompanyProfile;
  currentUser?: {
    id?: string;
    userId?: string;
    role?: 'admin' | 'member' | string;
    plan?: string;
    subscriptionStatus?: string;
    [key: string]: any;
  } | null;
  onOpenUpgradeModal?: () => void;
  onCompanyUpdated?: (company: CompanyProfile) => void;
}) {
  const [history, setHistory] = React.useState<MonitoringRun[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [toggling, setToggling] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const isMonitoringEnabled = company.isMonitoringEnabled === true;
  const isPaying =
    currentUser?.role === 'admin' ||
    ['active', 'trialing'].includes((currentUser as any)?.subscriptionStatus || '');

  const fetchHistory = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/monitoring?companyId=${encodeURIComponent(company.id)}&limit=14`);
      if (!res.ok) {
        throw new Error('Ni bilo mogoče pridobiti zgodovine monitoringa');
      }
      const data = await res.json();
      setHistory(data.history || []);
    } catch (err: any) {
      setError(err.message || 'Napaka');
    } finally {
      setLoading(false);
    }
  }, [company.id]);

  React.useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleToggle = async () => {
    if (!isPaying) {
      if (onOpenUpgradeModal) onOpenUpgradeModal();
      return;
    }

    try {
      setToggling(true);
      setError(null);
      const newStatus = !isMonitoringEnabled;
      const res = await fetch('/api/monitoring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: company.id,
          enabled: newStatus,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.requiresSubscription && onOpenUpgradeModal) {
          onOpenUpgradeModal();
          return;
        }
        throw new Error(data.error || 'Napaka pri spreminjanju stanja monitoringa');
      }

      if (onCompanyUpdated) {
        onCompanyUpdated({
          ...company,
          isMonitoringEnabled: newStatus,
        });
      }
    } catch (err: any) {
      setError(err.message || 'Napaka');
    } finally {
      setToggling(false);
    }
  };

  const latestRun = history[0];
  const displayScore =
    company.lastMonitoringScore ?? (latestRun?.score != null ? latestRun.score : null);

  if (!isMonitoringEnabled) {
    return (
      <div className="rounded-xl border border-zinc-200/90 bg-white px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-500">
            <Activity className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-semibold text-zinc-900">Avtomatski monitoring (na 3 dni)</span>
              <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                Izklopljen
              </span>
            </div>
            <p className="text-[12px] text-zinc-500 truncate mt-0.5">
              Preverjanje vsake 3 dni (5 vprašanj × izbrani AI iskalniki) · ~41 kr/cikel (~410 kr/m) · privzeto izklopljen
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {error && <span className="text-[11px] text-rose-600">{error}</span>}
          {!isPaying ? (
            <button
              type="button"
              onClick={onOpenUpgradeModal}
              className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Vključi z naročnino
            </button>
          ) : (
            <button
              type="button"
              disabled={toggling}
              onClick={handleToggle}
              className="px-3.5 py-1.5 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-900 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              Vklopi monitoring
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-zinc-200/90 bg-white overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 border-b border-zinc-200/80">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/70">
            <Activity className="w-4 h-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-zinc-950">Avtomatski monitoring</h3>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[11px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                Aktiven (vsake 3 dni)
              </span>
            </div>
            <p className="text-[11.5px] text-zinc-500 mt-0.5">
              Samodejni 3-dnevni pregled vidnosti — poraba se odšteva iz vaših kreditov in se pri 0 kreditih varno ustavi.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={toggling}
          onClick={handleToggle}
          className="px-3 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 shrink-0"
        >
          Izklopi monitoring
        </button>
      </div>

      {error && (
        <div className="px-5 py-2.5 bg-rose-50 border-b border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80">
        <div className="px-5 py-3.5">
          <div className="text-[11px] font-medium text-zinc-500">Zadnja ocena</div>
          <div className="mt-1 flex items-baseline gap-2">
            {displayScore !== null ? (
              <span className="text-xl font-bold text-zinc-950 font-mono tabular-nums">{formatScore(displayScore)}%</span>
            ) : (
              <span className="text-xs text-zinc-400">Čaka na prvi cikel</span>
            )}
          </div>
          <div className="text-[11px] text-zinc-400 mt-0.5">
            {company.lastMonitoringAt ? formatRelative(company.lastMonitoringAt) : latestRun ? formatRelative(latestRun.ts) : 'v naslednjem urniku'}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-[11px] font-medium text-zinc-500">Preverjeni AI iskalniki</div>
          <div className="text-[13px] font-semibold text-zinc-900 mt-1">ChatGPT · Gemini · Perplexity · Copilot</div>
          <div className="text-[11px] text-zinc-400 mt-0.5">
            {latestRun?.responses ? `${latestRun.recommended ?? 0} od ${latestRun.responses} priporočil` : '5 vprašanj × 4 motorji'}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-[11px] font-medium text-zinc-500">Urnik izvajanja</div>
          <div className="text-[13px] font-semibold text-zinc-900 mt-1 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-zinc-400" />
            <span>Vsake 3 dni (72h)</span>
          </div>
          <div className="text-[11px] text-zinc-400 mt-0.5">~10 ciklov / mesec</div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-[11px] font-medium text-zinc-500">Poraba kreditov</div>
          <div className="text-[13px] font-semibold text-zinc-900 mt-1">~41 kreditov / cikel</div>
          <div className="text-[11px] text-zinc-400 mt-0.5">~410 kr/mesec (črpa iz paketa)</div>
        </div>
      </div>

      {history.length > 0 && (
        <div className="px-5 py-3 border-t border-zinc-100 bg-zinc-50/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {history.map((run) => {
              const s = run.score ?? 0;
              return (
                <span
                  key={run.id}
                  className="px-2 py-1 rounded-md bg-white border border-zinc-200 text-[11px] font-mono inline-flex items-center gap-1.5"
                  title={`${formatDate(run.ts)}: ${run.recommended ?? 0} priporočil`}
                >
                  <span className="text-zinc-500">
                    {new Date(run.ts).toLocaleDateString('sl-SI', { day: 'numeric', month: 'short' })}
                  </span>
                  <span className="font-bold text-zinc-900">{s}%</span>
                </span>
              );
            })}
          </div>
          <button
            type="button"
            onClick={fetchHistory}
            disabled={loading}
            className="text-xs text-zinc-500 hover:text-zinc-900 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span>Osveži</span>
          </button>
        </div>
      )}
    </div>
  );
}
