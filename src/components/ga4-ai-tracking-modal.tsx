import React, { useState } from 'react';
import { X, Copy, Check, BarChart3, ExternalLink, Sparkles, ShieldCheck, ArrowRight, Compass, HelpCircle } from 'lucide-react';

interface GA4AiTrackingModalProps {
  isOpen: boolean;
  onClose: () => void;
  brandName?: string;
  targetUrl?: string;
  isCopilotOpen?: boolean;
}

const GA4_AI_REGEX = '^(.*(chatgpt\\.com|openai\\.com|perplexity\\.ai|claude\\.ai|copilot\\.microsoft\\.com|gemini\\.google\\.com|search\\.brave\\.com|you\\.com).*)$';

const AI_ENGINES = [
  { id: 'chatgpt', name: 'ChatGPT Search / OpenAI', utmSource: 'chatgpt.com', defaultQuery: 'priporocilo-ai' },
  { id: 'perplexity', name: 'Perplexity AI', utmSource: 'perplexity.ai', defaultQuery: 'perplexity-citation' },
  { id: 'claude', name: 'Claude AI', utmSource: 'claude.ai', defaultQuery: 'claude-reference' },
  { id: 'gemini', name: 'Google Gemini', utmSource: 'gemini.google.com', defaultQuery: 'gemini-overview' },
  { id: 'all', name: 'Univerzalno (Vsi AI motorji)', utmSource: 'ai-referral', defaultQuery: 'geo-citation' },
];

export function GA4AiTrackingModal({
  isOpen,
  onClose,
  brandName,
  targetUrl = 'https://primer.si',
  isCopilotOpen,
}: GA4AiTrackingModalProps) {
  const [copiedRegex, setCopiedRegex] = useState(false);
  const [copiedUtm, setCopiedUtm] = useState(false);
  const [selectedEngine, setSelectedEngine] = useState('all');
  const [baseUrl, setBaseUrl] = useState(targetUrl);
  const [campaignName, setCampaignName] = useState('geo-kdd-2025');

  React.useEffect(() => {
    if (targetUrl) {
      setBaseUrl(targetUrl);
    }
  }, [targetUrl, isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const hasSpecificBrand = Boolean(brandName && brandName.trim() && brandName !== 'Podjetje');

  const handleCopyRegex = () => {
    navigator.clipboard.writeText(GA4_AI_REGEX);
    setCopiedRegex(true);
    setTimeout(() => setCopiedRegex(false), 2000);
  };

  const selectedEngineConfig = AI_ENGINES.find((e) => e.id === selectedEngine) || AI_ENGINES[4];
  const cleanBase = baseUrl.trim().replace(/\/$/, '') || 'https://primer.si';
  const generatedUtmUrl = `${cleanBase}?utm_source=${selectedEngineConfig.utmSource}&utm_medium=ai-search&utm_campaign=${encodeURIComponent(campaignName)}`;

  const handleCopyUtm = () => {
    navigator.clipboard.writeText(generatedUtmUrl);
    setCopiedUtm(true);
    setTimeout(() => setCopiedUtm(false), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className={`fixed top-0 left-0 bottom-0 ${
        isCopilotOpen ? 'right-0 lg:right-[500px]' : 'right-0'
      } z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overscroll-y-contain transition-[right] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] animate-in fade-in duration-200`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl bg-white  border border-zinc-200  shadow-2xl overflow-hidden"
      >
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100  bg-zinc-50/50 ">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-orange-500/10  text-orange-600  flex items-center justify-center border border-orange-500/20">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-zinc-900  flex items-center space-x-2">
                <span>GA4 Sledenje Prometa iz AI Iskalnikov</span>
                <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-600  border border-orange-500/20">
                  Agencijski Vodič
                </span>
              </h2>
              <p className="text-xs text-zinc-500 ">
                Merjenje obiskov in konverzij iz ChatGPT, Perplexity, Gemini in Claude v Google Analytics 4.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700  hover:bg-zinc-100  transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs text-zinc-700 ">
          
          {/* Context Alert */}
          <div className="p-3.5 rounded-xl bg-orange-500/[0.05] border border-orange-500/20 text-orange-950  space-y-1">
            <div className="flex items-center space-x-1.5 font-semibold text-orange-600 ">
              <Sparkles className="w-4 h-4" />
              <span>
                {hasSpecificBrand
                  ? `Zakaj je to nujno za naročnika ${brandName}?`
                  : 'Zakaj je to nujno za vaše naročnike?'}
              </span>
            </div>
            <p className="text-xs opacity-90 leading-relaxed">
              Standardni GA4 obiske iz AI klepetalnikov pogosto označi kot <strong className="font-semibold">Direct / (none)</strong> ali navaden referral. Z vzpostavitvijo spodnjega filtra boste {hasSpecificBrand ? 'naročniku' : 'naročnikom'} v poročilih dokazali natančen donos (ROI) in nakupe, ustvarjene iz AI omemb.
            </p>
          </div>

          {/* Section 1: GA4 Regex Filter */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-zinc-900  text-xs uppercase tracking-wider flex items-center space-x-1.5">
                <span className="w-4 h-4 rounded-full bg-zinc-900 text-white   inline-flex items-center justify-center text-[10px] font-mono">1</span>
                <span>Preverjen GA4 Regex za AI Referrale</span>
              </span>
              <span className="text-[10px] text-zinc-400 font-mono">Source / Medium filter</span>
            </div>

            <div className="relative rounded-xl bg-zinc-50 border border-zinc-200 p-3 pt-3.5 text-zinc-900 font-mono text-xs">
              <p className="text-zinc-600 text-[10px] mb-1.5 font-sans">
                Kopirajte spodnji izraz v GA4 kanal <code className="text-orange-700 bg-orange-100 px-1 py-0.5 rounded font-mono">AI Search</code>:
              </p>
              <div className="overflow-x-auto whitespace-pre-wrap break-all text-zinc-800 font-medium pr-16 text-[11px] leading-relaxed">
                {GA4_AI_REGEX}
              </div>
              <button
                type="button"
                onClick={handleCopyRegex}
                className="absolute top-2.5 right-2.5 inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-zinc-100 text-zinc-800 text-[11px] font-sans border border-zinc-200 transition-all cursor-pointer shadow-xs active:scale-95"
              >
                {copiedRegex ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span className="text-emerald-700 font-semibold">Kopirano!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Kopiraj Regex</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Section 2: Step-by-Step Instructions */}
          <div className="space-y-2.5">
            <div className="font-bold text-zinc-900  text-xs uppercase tracking-wider flex items-center space-x-1.5">
              <span className="w-4 h-4 rounded-full bg-zinc-900 text-white   inline-flex items-center justify-center text-[10px] font-mono">2</span>
              <span>4-minutna nastavitev v Google Analytics 4</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl border border-zinc-200/80  bg-zinc-50/50  space-y-1">
                <div className="font-semibold text-zinc-900  text-xs flex items-center space-x-1">
                  <span className="text-orange-500 font-mono">A.</span>
                  <span>Odpri Skrbnika (Admin)</span>
                </div>
                <p className="text-[11px] text-zinc-500  leading-relaxed">
                  Pojdite v <strong>Admin</strong> ➔ v stolpcu Property kliknite <strong>Data display</strong> ➔ <strong>Channel groups</strong>.
                </p>
              </div>

              <div className="p-3 rounded-xl border border-zinc-200/80  bg-zinc-50/50  space-y-1">
                <div className="font-semibold text-zinc-900  text-xs flex items-center space-x-1">
                  <span className="text-orange-500 font-mono">B.</span>
                  <span>Ustvari nov AI kanal</span>
                </div>
                <p className="text-[11px] text-zinc-500  leading-relaxed">
                  Izberite <strong>Default Channel Group</strong> ➔ kliknite <strong>Add new channel</strong> ➔ poimenujte ga <code className="text-orange-600  font-semibold">AI Search</code>.
                </p>
              </div>

              <div className="p-3 rounded-xl border border-zinc-200/80  bg-zinc-50/50  space-y-1">
                <div className="font-semibold text-zinc-900  text-xs flex items-center space-x-1">
                  <span className="text-orange-500 font-mono">C.</span>
                  <span>Vnesi Regex pravilo</span>
                </div>
                <p className="text-[11px] text-zinc-500  leading-relaxed">
                  Pogoj: <strong>Source</strong> ➔ operator <strong>matches regex</strong> ➔ prilepite zgornji regex niz.
                </p>
              </div>

              <div className="p-3 rounded-xl border border-zinc-200/80  bg-zinc-50/50  space-y-1">
                <div className="font-semibold text-zinc-900  text-xs flex items-center space-x-1">
                  <span className="text-orange-500 font-mono">D.</span>
                  <span>Pregled konverzij</span>
                </div>
                <p className="text-[11px] text-zinc-500  leading-relaxed">
                  V <strong>Acquisition ➔ Traffic acquisition</strong> boste videli ločeno vrstico <code className="text-emerald-600  font-semibold">AI Search</code> s prihodki in naročili!
                </p>
              </div>
            </div>
          </div>

          {/* Section 3: Interactive GEO UTM Builder */}
          <div className="space-y-3 pt-2 border-t border-zinc-100 ">
            <div className="flex items-center justify-between">
              <span className="font-bold text-zinc-900  text-xs uppercase tracking-wider flex items-center space-x-1.5">
                <span className="w-4 h-4 rounded-full bg-zinc-900 text-white   inline-flex items-center justify-center text-[10px] font-mono">3</span>
                <span>GEO UTM Generator povezav</span>
              </span>
              <span className="text-[10px] text-zinc-400 font-mono">Za citation profile in PR objave</span>
            </div>

            <div className="p-3.5 rounded-xl border border-zinc-200/80  bg-zinc-50/60  space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600  mb-1">
                    Ciljni URL strani:
                  </label>
                  <input
                    type="text"
                    maxLength={250}
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200  bg-white  text-xs font-mono focus:outline-none focus:ring-1 focus:ring-orange-500"
                    placeholder="https://primer.si/storitve"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-600  mb-1">
                    Predvideni AI vir:
                  </label>
                  <select
                    value={selectedEngine}
                    onChange={(e) => setSelectedEngine(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200  bg-white  text-xs font-medium focus:outline-none focus:ring-1 focus:ring-orange-500"
                  >
                    {AI_ENGINES.map((eng) => (
                      <option key={eng.id} value={eng.id}>
                        {eng.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Generated URL Box */}
              <div className="pt-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-700  mb-1">
                  <span>Generiran UTM URL (za distribucijo po forumih, registrih in PR):</span>
                </div>
                <div className="relative rounded-lg bg-zinc-900 border border-white/[0.08] p-2.5 pr-20 text-zinc-200 font-mono text-[11px] break-all">
                  <span className="text-zinc-300">{generatedUtmUrl}</span>
                  <button
                    type="button"
                    onClick={handleCopyUtm}
                    className="absolute top-2 right-2 inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-white/[0.1] hover:bg-white/[0.16] text-white text-[10px] font-sans transition-colors cursor-pointer"
                  >
                    {copiedUtm ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span className="text-emerald-400 font-semibold">Kopirano!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Kopiraj</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-zinc-100  bg-zinc-50/50  flex items-center justify-between text-xs">
          <div className="text-zinc-500  text-[11px] flex items-center space-x-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Združljivo z vsemi standardnimi GA4 & GTM ureditvami</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800   text-white  font-semibold text-xs transition-colors cursor-pointer shadow-sm"
          >
            Zapri
          </button>
        </div>
      </div>
    </div>
  );
}
