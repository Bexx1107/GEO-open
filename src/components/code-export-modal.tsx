'use client';

import React, { useState } from 'react';
import { X, Copy, Check, Download, FileText, Code2 } from 'lucide-react';
import { GEOScoreResult } from '@/lib/types';

interface CodeExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  audit: GEOScoreResult;
  isCopilotOpen?: boolean;
}

export function CodeExportModal({ isOpen, onClose, audit, isCopilotOpen }: CodeExportModalProps) {
  const [activeTab, setActiveTab] = useState<'schema' | 'robots' | 'json'>('schema');
  const [copied, setCopied] = useState(false);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const cleanHost = audit.targetUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const robotsSeoContent = `# robots.txt za ${audit.brandName}\nUser-agent: GPTBot\nAllow: /\n\nUser-agent: OAI-SearchBot\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /\n\nUser-agent: Google-Extended\nAllow: /\n\nUser-agent: *\nAllow: /\n\nSitemap: https://${cleanHost}/sitemap.xml\n`;

  const schemaContent =
    audit.generatedSchema ||
    JSON.stringify(
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: audit.brandName,
        url: audit.targetUrl,
      },
      null,
      2
    );

  const fullAuditJson = JSON.stringify(audit, null, 2);

  const getCurrentContent = () => {
    switch (activeTab) {
      case 'robots':
        return robotsSeoContent;
      case 'schema':
        return schemaContent;
      case 'json':
        return fullAuditJson;
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getCurrentContent());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const text = getCurrentContent();
    let filename = 'robots.txt';
    let mime = 'text/plain';

    if (activeTab === 'schema') {
      filename = `${audit.brandName.toLowerCase().replace(/\s+/g, '-')}-schema.json`;
      mime = 'application/json';
    } else if (activeTab === 'json') {
      filename = `geoo-${audit.brandName.toLowerCase().replace(/\s+/g, '-')}.json`;
      mime = 'application/json';
    }

    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className={`fixed top-0 left-0 bottom-0 ${
        isCopilotOpen ? 'right-0 lg:right-[500px]' : 'right-0'
      } z-50 flex items-center justify-center p-4 bg-black/60  backdrop-blur-md overscroll-y-contain transition-[right] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] animate-in fade-in duration-200`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="surface-card border border-zinc-200/80  rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100  bg-zinc-50/50 ">
          <div>
            <h3 className="font-semibold text-zinc-900  text-sm tracking-tight">Izvoz orodij za AI iskalnike</h3>
            <p className="text-xs text-zinc-500  mt-0.5">Pripravljene datoteke za namestitev na vašo spletno stran</p>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-600  p-1.5 rounded-lg hover:bg-zinc-100  transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center justify-between px-5 pt-3 border-b border-zinc-100  bg-transparent">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setActiveTab('robots')}
              className={`pb-2.5 text-xs font-medium border-b-2 flex items-center space-x-1.5 transition-all cursor-pointer ${
                activeTab === 'robots'
                  ? 'border-zinc-900 text-zinc-900   font-semibold'
                  : 'border-transparent text-zinc-500 hover:text-zinc-800 '
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>robots.txt &amp; Sitemap</span>
            </button>

            <button
              onClick={() => setActiveTab('schema')}
              className={`pb-2.5 text-xs font-medium border-b-2 flex items-center space-x-1.5 transition-all cursor-pointer ${
                activeTab === 'schema'
                  ? 'border-zinc-900 text-zinc-900   font-semibold'
                  : 'border-transparent text-zinc-500 hover:text-zinc-800 '
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Schema.org JSON-LD</span>
            </button>

            <button
              onClick={() => setActiveTab('json')}
              className={`pb-2.5 text-xs font-medium border-b-2 transition-all cursor-pointer ${
                activeTab === 'json'
                  ? 'border-zinc-900 text-zinc-900   font-semibold'
                  : 'border-transparent text-zinc-500 hover:text-zinc-800 '
              }`}
            >
              <span>Poročilo analize (JSON)</span>
            </button>
          </div>

          <div className="flex items-center space-x-2 pb-2.5">
            <button
              onClick={handleCopy}
              className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg border border-zinc-200  hover:bg-zinc-100  text-zinc-700  text-xs font-medium transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-500 font-semibold">Kopirano</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Kopiraj</span>
                </>
              )}
            </button>

            <button
              onClick={handleDownload}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white    text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Prenesi</span>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 p-4 overflow-y-auto bg-zinc-50 text-zinc-900 font-mono text-xs leading-relaxed border-b border-zinc-200">
          <pre className="whitespace-pre-wrap text-zinc-800 font-mono">
            <code>{getCurrentContent()}</code>
          </pre>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-transparent flex items-center justify-between text-xs text-zinc-500  font-mono">
          <span>
            {activeTab === 'robots'
              ? 'Datoteko naložite na https://vasadomena.si/robots.txt.'
              : activeTab === 'schema'
              ? 'Kodo prilepite v kodo strani znotraj oznake <head>.'
              : 'Celoten izvoz vseh podatkov analize.'}
          </span>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-zinc-100  hover:bg-zinc-200  text-zinc-700  text-xs font-medium transition-colors cursor-pointer font-sans"
          >
            Zapri
          </button>
        </div>
      </div>
    </div>
  );
}