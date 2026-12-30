'use client';

import React from 'react';
import {
  X,
  TrendingUp,
  TrendingDown,
  Minus,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { GEOScoreResult } from '@/lib/types';

interface AuditCompareModalProps {
  isOpen: boolean;
  onClose: () => void;
  baseAudit: GEOScoreResult | null;
  compareAudit: GEOScoreResult | null;
  isCopilotOpen?: boolean;
}

export function AuditCompareModal({
  isOpen,
  onClose,
  baseAudit,
  compareAudit,
  isCopilotOpen,
}: AuditCompareModalProps) {
  React.useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen || !baseAudit || !compareAudit) return null;

  const scoreA = Math.round(baseAudit.geoScore);
  const scoreB = Math.round(compareAudit.geoScore);
  const scoreDelta = scoreB - scoreA;

  const somA = Math.round(baseAudit.shareOfModel ?? baseAudit.citationRate);
  const somB = Math.round(compareAudit.shareOfModel ?? compareAudit.citationRate);
  const somDelta = somB - somA;

  const covA = Math.round(baseAudit.winRate ?? 0);
  const covB = Math.round(compareAudit.winRate ?? 0);
  const covDelta = covB - covA;

  const qualA = Math.round(baseAudit.citationQuality);
  const qualB = Math.round(compareAudit.citationQuality);
  const qualDelta = qualB - qualA;

  const renderDeltaBadge = (delta: number, suffix = '') => {
    if (delta > 0) {
      return (
        <span className="inline-flex items-center space-x-0.5 px-2 py-0.5 rounded-full text-xs font-semibold font-mono bg-emerald-500/10 text-emerald-600  border border-emerald-500/20">
          <TrendingUp className="w-3 h-3 mr-0.5" />
          +{delta}{suffix}
        </span>
      );
    }
    if (delta < 0) {
      return (
        <span className="inline-flex items-center space-x-0.5 px-2 py-0.5 rounded-full text-xs font-semibold font-mono bg-rose-500/10 text-rose-600  border border-rose-500/20">
          <TrendingDown className="w-3 h-3 mr-0.5" />
          {delta}{suffix}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center space-x-0.5 px-2 py-0.5 rounded-full text-xs font-semibold font-mono bg-zinc-100  text-zinc-500  border border-zinc-200/60 ">
        <Minus className="w-3 h-3 mr-0.5" />
        0{suffix}
      </span>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className={`fixed top-0 left-0 bottom-0 ${
        isCopilotOpen ? 'right-0 lg:right-[500px]' : 'right-0'
      } z-50 overflow-y-auto overscroll-y-contain bg-black/60  backdrop-blur-md flex justify-center p-3 sm:p-6 transition-[right] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] animate-in fade-in duration-200`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="surface-card text-zinc-900  w-full max-w-4xl rounded-2xl shadow-2xl border border-zinc-200/80  flex flex-col my-auto max-h-[90vh] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100  bg-zinc-50/50 ">
          <div className="flex items-center space-x-2.5">
            <Layers className="w-4 h-4 text-zinc-600 " />
            <span className="font-semibold text-sm tracking-tight text-zinc-900 ">
              Primerjava meritev & ROI optimizacije
            </span>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-700  rounded-lg hover:bg-zinc-100  transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Comparison Cards Header */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Audit A (Baseline) */}
            <div className="p-4 rounded-xl border border-zinc-200/70  bg-zinc-50/60  space-y-1">
              <div className="flex items-center justify-between text-xs text-zinc-500 ">
                <span className="font-semibold uppercase tracking-wider text-[10px] text-zinc-500  font-mono">
                  Meritev A (Izhodišče)
                </span>
                <span className="flex items-center space-x-1 font-mono text-[11px]">
                  <Calendar className="w-3 h-3" />
                  <span>{new Date(baseAudit.timestamp).toLocaleDateString('sl-SI')}</span>
                </span>
              </div>
              <div className="text-base font-semibold text-zinc-900 ">
                {baseAudit.brandName}
              </div>
              <div className="text-2xl font-bold font-mono text-zinc-900 ">
                {scoreA} <span className="text-xs text-zinc-400 font-normal">/ 100</span>
              </div>
            </div>

            {/* Audit B (Target) */}
            <div className="p-4 rounded-xl border border-zinc-300  bg-zinc-100/50  space-y-1">
              <div className="flex items-center justify-between text-xs text-zinc-500 ">
                <span className="font-semibold uppercase tracking-wider text-[10px] text-zinc-900  font-mono">
                  Meritev B (Novejša / Primerjalna)
                </span>
                <span className="flex items-center space-x-1 font-mono text-[11px]">
                  <Calendar className="w-3 h-3" />
                  <span>{new Date(compareAudit.timestamp).toLocaleDateString('sl-SI')}</span>
                </span>
              </div>
              <div className="text-base font-semibold text-zinc-900 ">
                {compareAudit.brandName}
              </div>
              <div className="flex items-baseline space-x-3">
                <span className="text-2xl font-bold font-mono text-zinc-900 ">
                  {scoreB} <span className="text-xs text-zinc-400 font-normal">/ 100</span>
                </span>
                {renderDeltaBadge(scoreDelta, ' točk')}
              </div>
            </div>
          </div>

          {/* 4 Pillars Delta Matrix */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl border border-zinc-200/70  bg-white/70  space-y-1">
              <div className="text-[11px] text-zinc-500  font-medium">
                Prisotnost v AI
              </div>
              <div className="text-lg font-bold font-mono text-zinc-900 ">
                {somA}% → {somB}%
              </div>
              <div>{renderDeltaBadge(somDelta, '%')}</div>
            </div>

            <div className="p-3.5 rounded-xl border border-zinc-200/70  bg-white/70  space-y-1">
              <div className="text-[11px] text-zinc-500  font-medium">
                Prva izbira (#1)
              </div>
              <div className="text-lg font-bold font-mono text-zinc-900 ">
                {covA}% → {covB}%
              </div>
              <div>{renderDeltaBadge(covDelta, '%')}</div>
            </div>

            <div className="p-3.5 rounded-xl border border-zinc-200/70  bg-white/70  space-y-1">
              <div className="text-[11px] text-zinc-500  font-medium">
                Zanesljivost & Ugled
              </div>
              <div className="text-lg font-bold font-mono text-zinc-900 ">
                {qualA}% → {qualB}%
              </div>
              <div>{renderDeltaBadge(qualDelta, '%')}</div>
            </div>

            <div className="p-3.5 rounded-xl border border-zinc-200/70  bg-white/70  space-y-1">
              <div className="text-[11px] text-zinc-500  font-medium">
                Razred uvrstitve
              </div>
              <div className="text-lg font-bold font-mono text-zinc-900 ">
                {baseAudit.grade} → {compareAudit.grade}
              </div>
              <div className="text-[11px] text-zinc-400 font-mono">
                {baseAudit.grade === compareAudit.grade ? 'Brez spremembe' : 'Sprememba razreda'}
              </div>
            </div>
          </div>

          {/* Category Breakdown Table */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-zinc-700  uppercase tracking-wider font-mono">
              Primerjava po 16 GEO kriterijih
            </h3>
            <div className="overflow-x-auto no-scrollbar border border-zinc-200/70  rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-zinc-50/80  border-b border-zinc-200/70  text-zinc-500  font-mono text-[11px]">
                    <th className="p-2.5 font-medium">Kriterij</th>
                    <th className="p-2.5 font-medium text-center">Meritev A</th>
                    <th className="p-2.5 font-medium text-center">Meritev B</th>
                    <th className="p-2.5 font-medium text-center">Razlika</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 ">
                  {Object.keys(baseAudit.categoryScores).map((k) => {
                    const key = k as keyof typeof baseAudit.categoryScores;
                    const valA = Math.round(baseAudit.categoryScores[key] || 0);
                    const valB = Math.round(compareAudit.categoryScores[key] || 0);
                    const delta = valB - valA;
                    const catInfo = baseAudit.categories.find((c) => c.key === key);
                    const label = catInfo ? catInfo.label : key;

                    return (
                      <tr key={key} className="hover:bg-zinc-500/[0.02]">
                        <td className="p-2.5 font-medium text-zinc-800 ">
                          {label}
                        </td>
                        <td className="p-2.5 text-center font-mono text-zinc-500 ">
                          {valA}
                        </td>
                        <td className="p-2.5 text-center font-mono text-zinc-900  font-semibold">
                          {valB}
                        </td>
                        <td className="p-2.5 text-center">{renderDeltaBadge(delta)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
