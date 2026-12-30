'use client';

import React, { useState } from 'react';
import {
  Loader2,
  CheckCircle2,
  Maximize2,
  X,
  ArrowRight,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import { SupportedEngine, GEOScoreResult } from '@/lib/types';
import { WarRoomLog } from './live-war-room';

export interface AuditProgressWidgetProps {
  isRunning: boolean;
  isCompleted: boolean;
  brandName: string;
  currentStep: number;
  statusMessage: string;
  activeEngines: SupportedEngine[];
  engineStatuses: Record<string, 'pending' | 'running' | 'completed' | 'failed'>;
  logs: WarRoomLog[];
  completedResult?: GEOScoreResult | null;
  onOpenLiveWarRoom: () => void;
  onViewResults: () => void;
  onDismiss: () => void;
  isCopilotOpen?: boolean;
  docked?: boolean;
  collapsed?: boolean;
  isDismissed?: boolean;
}

export function AuditProgressWidget({
  isRunning,
  isCompleted,
  brandName,
  currentStep,
  statusMessage,
  activeEngines,
  engineStatuses,
  logs,
  completedResult,
  onOpenLiveWarRoom,
  onViewResults,
  onDismiss,
  isCopilotOpen = false,
  docked = false,
  collapsed = false,
  isDismissed = false,
}: AuditProgressWidgetProps) {
  const [isMinimized, setIsMinimized] = useState(false);

  if (!isRunning && !isCompleted) return null;
  if (isDismissed && !docked) return null;

  const percent = Math.min(100, Math.max(10, Math.round((currentStep / 5) * 100)));

  // Mode 1: Docked inside the left sidebar navigation rail
  if (docked) {
    // When sidebar is collapsed (64px width rail)
    if (collapsed) {
      return (
        <div className="flex justify-center py-1">
          <button
            type="button"
            onClick={isCompleted ? onViewResults : onOpenLiveWarRoom}
            className={`clay-focus relative flex h-10 w-10 items-center justify-center rounded-[var(--clay-radius-sm)] transition-all cursor-pointer shadow-xs ${
              isRunning
                ? 'bg-blue-50 border border-blue-200 text-blue-600 hover:bg-blue-100 hover:scale-105'
                : 'bg-emerald-50 border border-emerald-200 text-emerald-600 hover:bg-emerald-100 hover:scale-105'
            }`}
            title={`${brandName || 'Skeniranje'}: ${
              isRunning ? `${percent}% (${statusMessage || 'V teku...'})` : `Končano (${completedResult?.geoScore ?? 0}/100)`
            } — Kliknite za ${isRunning ? 'ogled' : 'rezultate'}`}
          >
            {isRunning ? (
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            )}
            <span
              className={`absolute -bottom-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold font-mono text-white ${
                isRunning ? 'bg-blue-600' : 'bg-emerald-600'
              }`}
            >
              {isRunning ? `${percent}%` : '✓'}
            </span>
          </button>
        </div>
      );
    }

    // When sidebar is expanded (~224px width rail)
    return (
      <div className="surface-card bg-white/95 rounded-[var(--clay-radius-sm)] border border-zinc-200/80 p-2.5 space-y-2 shadow-xs ring-1 ring-black/5 animate-in fade-in duration-200">
        {/* Header row */}
        <div className="flex items-center justify-between gap-1.5 min-w-0">
          <div className="flex items-center space-x-2 min-w-0">
            {isRunning ? (
              <div className="w-6 h-6 rounded-md bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0 border border-blue-500/20">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              </div>
            ) : (
              <div className="w-6 h-6 rounded-md bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-500/30">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
            )}
            <div className="min-w-0">
              <span className="text-[11px] font-bold text-zinc-900 truncate block leading-tight">
                {brandName || 'Spletna stran'}
              </span>
              <p className="text-[10px] text-zinc-500 truncate leading-tight mt-0.5">
                {isRunning ? (statusMessage || 'Izvajanje analize...') : `GEO ocena: ${completedResult?.geoScore ?? 0}/100`}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1 shrink-0">
            {isRunning ? (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-100 text-blue-700 border border-blue-200">
                {percent}%
              </span>
            ) : (
              <button
                type="button"
                onClick={onDismiss}
                className="p-1 rounded-md text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 transition-colors cursor-pointer"
                title="Zapri obvestilo"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        {isRunning && (
          <div className="w-full bg-zinc-100 h-1.5 rounded-full overflow-hidden" style={{ borderRadius: 9999 }}>
            <div
              className="bg-zinc-950 h-full transition-all duration-500 ease-out"
              style={{
                width: `${percent}%`,
                borderRadius: 9999,
              }}
            />
          </div>
        )}

        {/* Active Engines mini chips */}
        {isRunning && activeEngines.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap pt-0.5">
            {activeEngines.map((eng) => {
              const status = engineStatuses[eng] || 'pending';
              const isDone = status === 'completed';
              const isEngRunning = status === 'running';
              return (
                <span
                  key={eng}
                  title={`${eng}: ${isDone ? 'Končano' : isEngRunning ? 'V teku' : 'Čaka'}`}
                  className={`inline-flex items-center space-x-1 text-[9px] font-mono px-1.5 py-0.5 rounded border ${
                    isDone
                      ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 font-semibold'
                      : isEngRunning
                      ? 'bg-blue-500/10 text-blue-700 border-blue-500/30'
                      : 'bg-zinc-100/70 text-zinc-500 border-zinc-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isDone ? 'bg-emerald-500' : isEngRunning ? 'bg-blue-500' : 'bg-zinc-400'
                    }`}
                  />
                  <span>{({ chatgpt: 'ChatGPT', gemini: 'Gemini', perplexity: 'Perplexity', google_aio: 'Google AIO', google_aimode: 'Google AI Mode', copilot: 'Copilot', claude: 'Claude' } as Record<string, string>)[eng] || eng}</span>
                </span>
              );
            })}
          </div>
        )}

        {/* Action button */}
        <div className="pt-0.5">
          {isRunning ? (
            <button
              type="button"
              onClick={onOpenLiveWarRoom}
              className="w-full inline-flex items-center justify-center space-x-1.5 px-2 py-1.5 rounded-[var(--clay-radius-xs)] text-[11px] font-semibold bg-zinc-900 text-white hover:bg-zinc-800 transition-colors cursor-pointer shadow-xs"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Povečaj pogled</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onViewResults}
              className="w-full inline-flex items-center justify-center space-x-1.5 px-2 py-1.5 rounded-[var(--clay-radius-xs)] text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer shadow-xs"
            >
              <span>Prikaži rezultate</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // Mode 2: Mobile floating widget fallback (hidden on md+ screens where sidebar is present)
  return (
    <div
      className="md:hidden fixed bottom-4 right-4 sm:right-6 z-50 max-w-sm w-full px-1 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
    >
      <div className="surface-card bg-white/95 backdrop-blur-xl border border-zinc-200/90 rounded-2xl shadow-2xl p-4 space-y-3 ring-1 ring-black/5 animate-in slide-in-from-bottom-5">
        {/* Header row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2.5 min-w-0">
            {isRunning ? (
              <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0 border border-blue-500/20">
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
            ) : (
              <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-500/30">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-zinc-900 truncate">
                  {brandName || 'Spletna stran'}
                </span>
                {isRunning ? (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-blue-100 text-blue-700 border border-blue-200">
                    {percent}%
                  </span>
                ) : (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-100 text-emerald-700 border border-emerald-200">
                    Končano ✓
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-500 truncate">
                {isRunning ? (statusMessage || 'Izvajanje poizvedb v modelih...') : 'Rezultati analize so pripravljeni!'}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1 shrink-0">
            <button
              type="button"
              onClick={() => setIsMinimized(!isMinimized)}
              className="p-1 rounded-md text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 transition-colors cursor-pointer"
              title={isMinimized ? 'Razširi' : 'Pomanjšaj'}
            >
              {isMinimized ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="p-1 rounded-md text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 transition-colors cursor-pointer"
              title="Zapri obvestilo"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {!isMinimized && (
          <>
            {/* Progress Bar */}
            {isRunning && (
              <div className="w-full bg-zinc-100 h-1.5 rounded-full overflow-hidden" style={{ borderRadius: 9999 }}>
                <div
                  className="bg-zinc-950 h-full transition-all duration-500 ease-out"
                  style={{
                    width: `${percent}%`,
                    borderRadius: 9999,
                  }}
                />
              </div>
            )}

            {/* Active Engines mini chips */}
            {isRunning && activeEngines.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                {activeEngines.map((eng) => {
                  const status = engineStatuses[eng] || 'pending';
                  const isDone = status === 'completed';
                  const isEngRunning = status === 'running';
                  return (
                    <span
                      key={eng}
                      className={`inline-flex items-center space-x-1 text-[10px] font-mono px-2 py-0.5 rounded-md border ${
                        isDone
                          ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 font-semibold'
                          : isEngRunning
                          ? 'bg-blue-500/10 text-blue-700 border-blue-500/30'
                          : 'bg-zinc-100/70 text-zinc-500 border-zinc-200'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isDone ? 'bg-emerald-500' : isEngRunning ? 'bg-blue-500' : 'bg-zinc-400'
                        }`}
                      />
                      <span>{({ chatgpt: 'ChatGPT', gemini: 'Gemini', perplexity: 'Perplexity', google_aio: 'Google AIO', google_aimode: 'Google AI Mode', copilot: 'Copilot', claude: 'Claude' } as Record<string, string>)[eng] || eng}</span>
                    </span>
                  );
                })}
              </div>
            )}

            {/* Action buttons */}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-100">
              {isRunning ? (
                <button
                  type="button"
                  onClick={onOpenLiveWarRoom}
                  className="w-full inline-flex items-center justify-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 text-white hover:opacity-90 transition-opacity cursor-pointer shadow-xs"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>Povečaj pogled</span>
                </button>
              ) : (
                <>
                  <div className="text-[11px] text-emerald-600 font-medium truncate">
                    Rezultat: {completedResult?.geoScore ?? 0}/100 točk
                  </div>
                  <button
                    type="button"
                    onClick={onViewResults}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer shadow-xs shrink-0"
                  >
                    <span>Prikaži</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
