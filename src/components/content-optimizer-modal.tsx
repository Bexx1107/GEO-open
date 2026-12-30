'use client';

import React, { useState } from 'react';
import {
  X,
  Zap,
  Copy,
  Check,
  Code2,
  FileText,
  TrendingUp,
  Loader2,
  CheckCircle2,
  ArrowRight,
  BookOpen,
} from 'lucide-react';

interface ContentOptimizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  brandName?: string;
  initialContent?: string;
  initialKeyword?: string;
  category?: string;
  isCopilotOpen?: boolean;
}

export function ContentOptimizerModal({
  isOpen,
  onClose,
  brandName = 'Znamka',
  initialContent = '',
  initialKeyword = '',
  category: initialCategory = 'splošno',
  isCopilotOpen = false,
}: ContentOptimizerModalProps) {
  const [content, setContent] = useState(initialContent);
  const [targetKeyword, setTargetKeyword] = useState(initialKeyword || 'storitve');
  const [category, setCategory] = useState(initialCategory);

  React.useEffect(() => {
    if (isOpen) {
      if (initialContent) setContent(initialContent);
      if (initialKeyword) setTargetKeyword(initialKeyword);
      if (initialCategory) setCategory(initialCategory);
    }
  }, [initialContent, initialKeyword, initialCategory, isOpen]);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<{
    originalText: string;
    optimizedText: string;
    appliedRules: { rule: string; impact: string; description: string }[];
    faqJsonLd: string;
    estimatedCitationBoost: string;
  } | null>(null);

  const [activeTab, setActiveTab] = useState<'optimized' | 'schema' | 'diff'>('optimized');
  const [copiedText, setCopiedText] = useState(false);
  const [copiedSchema, setCopiedSchema] = useState(false);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleOptimize = async () => {
    if (!content.trim()) return;
    setIsLoading(true);
    try {
      const res = await fetch('/api/optimize/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          brandName,
          targetKeyword,
          category,
        }),
      });

      if (res.status === 402) {
        alert('Porabili ste vse kredite. Dokupite kredite v Nastavitve → Poraba.');
      } else if (res.ok) {
        const data = await res.json();
        setResult(data);
        setActiveTab('optimized');
      }
    } catch (err) {
      console.error('Failed to optimize content:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyText = () => {
    if (!result?.optimizedText) return;
    navigator.clipboard.writeText(result.optimizedText);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  const handleCopySchema = () => {
    if (!result?.faqJsonLd) return;
    const code = `<script type="application/ld+json">\n${result.faqJsonLd}\n</script>`;
    navigator.clipboard.writeText(code);
    setCopiedSchema(true);
    setTimeout(() => setCopiedSchema(false), 2000);
  };

  const handleLoadSample = () => {
    setTargetKeyword('sedežne garniture');
    setContent(`V našem salonu nudimo pestro izbiro sedežnih garnitur različnih dimenzij in barv. Naše garniture so udobne in primerne za vsak dom. Nudimo možnost ogleda v salonu in pomoč pri izbiri. Obiščite nas in preizkusite različne modele.`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className={`fixed top-0 left-0 bottom-0 ${
        isCopilotOpen ? 'right-0 lg:right-[500px]' : 'right-0'
      } z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs overscroll-y-contain p-4 transition-[right] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] animate-in fade-in duration-200`}
    >
      <div
        className="bg-white  border border-zinc-200  rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-zinc-200/80  flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <span className="p-2 rounded-xl bg-zinc-100 text-zinc-900 border border-zinc-200">
              <Zap className="w-4 h-4" />
            </span>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-sm sm:text-base font-bold text-zinc-900  tracking-tight">
                  1-Klik Optimizator vsebine za AI
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-800 border border-zinc-200 font-semibold">
                  Pametna prilagoditev za AI
                </span>
              </div>
              <p className="text-xs text-zinc-500 ">
                Samodejno preuredi vaše besedilo tako, da ga umetna inteligenca zlahka razume, citira in ponudi kupcem kot odgovor.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-400 hover:text-zinc-700  hover:bg-zinc-100  transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs">
          {/* Controls row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-[11px] font-semibold text-zinc-700 ">
                Ciljna poizvedba / ključna tema:
              </label>
              <input
                type="text"
                maxLength={100}
                placeholder="npr. sedežne garniture, vzmetnice, toplotne črpalke..."
                value={targetKeyword}
                onChange={(e) => setTargetKeyword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-200  bg-zinc-50/50  text-zinc-900  placeholder:text-zinc-400 focus:outline-none focus:border-zinc-950"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-700 ">
                Hitri primer:
              </label>
              <button
                type="button"
                onClick={handleLoadSample}
                className="w-full px-3 py-2 rounded-lg border border-zinc-200  bg-zinc-100  hover:bg-zinc-200/70 text-zinc-700  text-left font-medium transition-colors cursor-pointer flex items-center justify-between"
              >
                <span>Naloži testni vzorec</span>
                
              </button>
            </div>
          </div>

          {/* Textarea for original content */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-zinc-700 ">
                Obstoječe besedilo s spletne strani (za predelavo):
              </label>
              <span className="text-[10px] text-zinc-400 font-mono">
                {content.length} znakov
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={15000}
              placeholder="Vlepite besedilo s svoje podstrani, ki ga želite preoblikovati za AI iskalnike..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full p-3 rounded-xl border border-zinc-200  bg-zinc-50/50  text-zinc-900  placeholder:text-zinc-400 focus:outline-none focus:border-zinc-950 resize-none font-sans"
            />
          </div>

          {/* Action button */}
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={handleOptimize}
              disabled={isLoading || !content.trim()}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-medium shadow-xs disabled:opacity-40 transition-all cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Pripravljam optimizirano besedilo...</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" />
                  <span>Samodejno izboljšaj besedilo</span>
                </>
              )}
            </button>
          </div>

          {/* Results section */}
          {result && (
            <div className="space-y-4 pt-4 border-t border-zinc-200/80  animate-in fade-in">
              {/* Boost Callout */}
              <div className="p-3.5 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.05]  flex items-center justify-between gap-3">
                <div className="flex items-center space-x-2.5">
                  <span className="p-1 rounded-md bg-emerald-500/10 text-emerald-600 ">
                    <TrendingUp className="w-4 h-4" />
                  </span>
                  <div>
                    <span className="font-bold text-zinc-900 ">Predvideni učinek optimizacije: </span>
                    <span className="text-zinc-700 ">{result.estimatedCitationBoost}</span>
                  </div>
                </div>

                <div className="hidden sm:flex items-center space-x-1 font-mono text-[10px] text-emerald-700 ">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Jasni odgovori + Številke + Zaupanje</span>
                </div>
              </div>

              {/* Applied Rules Badges */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {result.appliedRules.map((r, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-lg border border-zinc-200/80  bg-zinc-50/50  space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-zinc-800  truncate">
                        {r.rule}
                      </span>
                      <span className="text-[9px] font-mono font-bold text-indigo-600 ">
                        {r.impact}
                      </span>
                    </div>
                    <p className="text-[10px] text-zinc-500  line-clamp-2">
                      {r.description}
                    </p>
                  </div>
                ))}
              </div>

              {/* Subtabs & Content */}
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-1 border-b border-zinc-200/80 ">
                  <div className="flex items-center space-x-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('optimized')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        activeTab === 'optimized'
                          ? 'bg-zinc-100  text-zinc-900 '
                          : 'text-zinc-500 hover:text-zinc-800 '
                      }`}
                    >
                      Optimizirano besedilo
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('schema')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        activeTab === 'schema'
                          ? 'bg-zinc-100  text-zinc-900 '
                          : 'text-zinc-500 hover:text-zinc-800 '
                      }`}
                    >
                      FAQ Schema JSON-LD
                    </button>
                  </div>

                  {activeTab === 'optimized' && (
                    <button
                      type="button"
                      onClick={handleCopyText}
                      className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-md bg-zinc-950  text-white  font-semibold text-[11px] shadow-2xs hover:opacity-90 transition-all cursor-pointer"
                    >
                      {copiedText ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400 " />
                          <span>Kopirano!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Kopiraj besedilo</span>
                        </>
                      )}
                    </button>
                  )}

                  {activeTab === 'schema' && (
                    <button
                      type="button"
                      onClick={handleCopySchema}
                      className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-md bg-zinc-950  text-white  font-semibold text-[11px] shadow-2xs hover:opacity-90 transition-all cursor-pointer"
                    >
                      {copiedSchema ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400 " />
                          <span>Kopirano!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Kopiraj JSON-LD</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {activeTab === 'optimized' && (
                  <div className="p-4 rounded-xl border border-zinc-200/80  bg-zinc-50/50  font-sans text-xs text-zinc-800  leading-relaxed whitespace-pre-line select-text">
                    {result.optimizedText}
                  </div>
                )}

                {activeTab === 'schema' && (
                  <div className="p-4 rounded-xl border border-zinc-200/80  bg-zinc-900 text-zinc-100 font-mono text-[11px] leading-relaxed overflow-x-auto select-text">
                    <pre>{`<script type="application/ld+json">\n${result.faqJsonLd}\n</script>`}</pre>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
