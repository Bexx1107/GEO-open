'use client';

import React from 'react';
import { Loader2, Check, Minimize2, Terminal, ChevronDown, ChevronUp } from 'lucide-react';
import { SupportedEngine } from '@/lib/types';

export interface WarRoomLog {
  timestamp: string;
  message: string;
  level?: 'info' | 'success' | 'warn' | 'error';
  step?: number;
}

interface LiveWarRoomProps {
  currentStep: number;
  totalSteps?: number;
  statusMessage: string;
  logs: WarRoomLog[];
  activeEngines: SupportedEngine[];
  engineStatuses: Record<string, 'pending' | 'running' | 'completed' | 'failed'>;
  brandName?: string;
  onMinimize?: () => void;
  onCancel?: () => void;
}

const STEPS = [
  'Zajem vsebine strani',
  'Priprava iskalnih poizvedb',
  'Poizvedbe v AI modelih',
  'Prepoznava omemb in negotovosti',
  'Točkovanje in priprava rešitev',
];

export function LiveWarRoom({
  currentStep,
  statusMessage,
  logs = [],
  activeEngines,
  engineStatuses,
  brandName,
  onMinimize,
  onCancel,
}: LiveWarRoomProps) {
  const [showLogs, setShowLogs] = React.useState(true);
  const logsEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (showLogs && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs.length, showLogs]);

  const percent = Math.min(100, Math.max(10, Math.round((currentStep / 5) * 100)));

  const getEngineColor = (eng: string) => {
    switch (eng) {
      case 'chatgpt':
        return { dot: 'bg-emerald-500', active: 'border-emerald-500/40 text-emerald-700  bg-emerald-50 ' };
      case 'perplexity':
        return { dot: 'bg-teal-500', active: 'border-teal-500/40 text-teal-700  bg-teal-50 ' };
      case 'gemini':
        return { dot: 'bg-blue-500', active: 'border-blue-500/40 text-blue-700  bg-blue-50 ' };
      case 'claude':
        return { dot: 'bg-amber-500', active: 'border-amber-500/40 text-amber-700  bg-amber-50 ' };
      default:
        return { dot: 'bg-indigo-500', active: 'border-indigo-500/40 text-indigo-700  bg-indigo-50 ' };
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto py-8">
      <div className="surface-card rounded-xl border border-zinc-200  p-6 sm:p-8 text-center space-y-6">
        {onMinimize && (
          <div className="flex items-center justify-between pb-3 border-b border-zinc-100  -mt-1">
            <div className="flex items-center space-x-2 text-xs font-semibold text-zinc-700 ">
              <span className="w-2 h-2 rounded-full bg-zinc-950" />
              <span>Diagnostika v živo: {brandName || 'Spletna stran'}</span>
            </div>
            <button
              type="button"
              onClick={onMinimize}
              className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-lg text-xs font-medium text-zinc-600  hover:text-zinc-950  bg-zinc-100  hover:bg-zinc-200  transition-colors cursor-pointer border border-zinc-200/80 "
              title="Pomanjšaj v stransko vrstico in nadaljuj z delom"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Nadaljuj v ozadju (Pomanjšaj)</span>
            </button>
          </div>
        )}

        <div className="w-12 h-12 mx-auto rounded-2xl bg-zinc-100  border border-zinc-200/80  flex items-center justify-center text-zinc-900  shadow-xs">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>

        <div>
          <h2 className="text-xl font-semibold text-zinc-900  tracking-tight">
            Analiza spletne strani v teku
          </h2>
          <p className="text-xs text-zinc-500  mt-1.5 max-w-sm mx-auto leading-relaxed">
            {statusMessage || 'Povezava z modeli in izvajanje primerjalnih poizvedb...'}
          </p>
          {onCancel && (
            <div className="pt-1.5">
              <button
                type="button"
                onClick={onCancel}
                className="text-[11px] text-zinc-400 hover:text-rose-600 transition-colors cursor-pointer"
              >
                Prekliči čakanje na sejo
              </button>
            </div>
          )}
        </div>

        {/* Clean Progress bar */}
        <div className="w-full bg-zinc-100 h-1.5 rounded-full overflow-hidden max-w-md mx-auto" style={{ borderRadius: 9999 }}>
          <div
            className="bg-zinc-900 h-full transition-all duration-500 ease-out"
            style={{
              width: `${percent}%`,
              borderRadius: percent >= 99 ? 9999 : '0 9999px 9999px 0',
            }}
          />
        </div>

        {/* Stepper items */}
        <div className="grid grid-cols-5 gap-2 text-left pt-1 max-w-md mx-auto">
          {STEPS.map((step, idx) => {
            const stepNum = idx + 1;
            const isDone = currentStep > stepNum;
            const isCurrent = currentStep === stepNum;
            return (
              <div key={idx} className="space-y-1.5">
                <div
                  className={`h-1 rounded-full transition-colors ${
                    isDone
                      ? 'bg-zinc-900 '
                      : isCurrent
                      ? 'bg-emerald-600'
                      : 'bg-zinc-200 '
                  }`}
                />
                <div
                  className={`text-[10px] truncate ${
                    isCurrent
                      ? 'font-semibold text-zinc-900 '
                      : isDone
                      ? 'font-medium text-zinc-600 '
                      : 'text-zinc-400 '
                  }`}
                >
                  {step}
                </div>
              </div>
            );
          })}
        </div>

        {/* Engine status pills */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2 border-t border-zinc-100 ">
          {activeEngines.map((engine) => {
            const status = engineStatuses[engine] || 'pending';
            const colors = getEngineColor(engine);
            const isRunning = status === 'running';
            const isDone = status === 'completed';

            return (
              <div
                key={engine}
                className={`inline-flex items-center space-x-1.5 px-3 py-1 rounded-lg text-xs font-medium border transition-all ${
                  isDone
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 '
                    : isRunning
                    ? 'bg-zinc-100  border-zinc-300  text-zinc-900  shadow-xs'
                    : 'border-zinc-200/70  bg-zinc-50/50  text-zinc-400'
                }`}
              >
                {isDone ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : isRunning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-600 " />
                ) : (
                  <span className={`w-1.5 h-1.5 rounded-full ${colors.dot} opacity-40`} />
                )}
                <span className="capitalize font-mono text-[11px] font-semibold">{engine}</span>
              </div>
            );
          })}
        </div>

        {/* Live Execution Log Terminal */}
        <div className="pt-3 border-t border-zinc-100  text-left space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-xs font-semibold text-zinc-700 ">
              <Terminal className="w-3.5 h-3.5 text-zinc-500" />
              <span>Dnevnik izvajanja v živo</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-100  text-zinc-500  border border-zinc-200 ">
                {logs.length} dogodkov
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowLogs(!showLogs)}
              className="inline-flex items-center space-x-1 text-[11px] text-zinc-500 hover:text-zinc-700  cursor-pointer"
            >
              <span>{showLogs ? 'Skrij' : 'Pokaži'}</span>
              {showLogs ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>

          {showLogs && (
            <div className="w-full rounded-xl bg-zinc-50 border border-zinc-200 p-3 max-h-52 overflow-y-auto font-mono text-[11px] space-y-1 shadow-inner text-zinc-800">
              {logs.length === 0 ? (
                <div className="text-zinc-500 text-xs py-2 text-center">
                  Čakam na prve dogodke izvajanja...
                </div>
              ) : (
                logs.map((log, idx) => {
                  const isSuccess = log.level === 'success' || log.message.includes('✓') || log.message.toLowerCase().includes('zaključen');
                  const isError = log.level === 'error' || log.message.toLowerCase().includes('napaka');

                  return (
                    <div key={idx} className="flex items-start space-x-2 leading-relaxed hover:bg-zinc-100 py-0.5 px-1 rounded transition-colors">
                      <span className="text-zinc-400 text-[10px] shrink-0 select-none">
                        [{log.timestamp}]
                      </span>
                      <span
                        className={`break-all ${
                          isSuccess
                            ? 'text-emerald-700 font-semibold'
                            : isError
                            ? 'text-rose-700 font-semibold'
                            : log.message.includes('[CHATGPT]')
                            ? 'text-emerald-600 font-medium'
                            : log.message.includes('[GEMINI]')
                            ? 'text-blue-600 font-medium'
                            : log.message.includes('[PERPLEXITY]')
                            ? 'text-teal-600 font-medium'
                            : log.message.includes('[CLAUDE]')
                            ? 'text-purple-600 font-medium'
                            : 'text-zinc-800'
                        }`}
                      >
                        {log.message}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={logsEndRef} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}