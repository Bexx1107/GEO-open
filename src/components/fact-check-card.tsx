'use client';

import React, { useState } from 'react';
import { FactCheckReport, FactCheckClaim } from '@/lib/types';
import { ShieldCheck, CheckCircle2, AlertTriangle, XCircle, Info, Filter, ChevronDown } from 'lucide-react';

interface FactCheckCardProps {
  report?: FactCheckReport;
  brandName: string;
}

export function FactCheckCard({ report, brandName }: FactCheckCardProps) {
  const [filter, setFilter] = useState<'all' | 'verified' | 'unverified' | 'hallucination'>('all');
  const [expanded, setExpanded] = useState(false);

  if (!report || report.claims.length === 0) {
    return null;
  }

  const filteredClaims = filter === 'all'
    ? report.claims
    : report.claims.filter((c) => c.status === filter);

  const getStatusBadge = (status: FactCheckClaim['status']) => {
    switch (status) {
      case 'verified':
        return {
          label: '100% potrjeno na vaši strani',
          icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />,
          classes: 'bg-emerald-500/10 text-emerald-700  border-emerald-500/20',
        };
      case 'hallucination':
        return {
          label: 'Napačna navedba AI (halucinacija)',
          icon: <XCircle className="w-3.5 h-3.5 text-rose-500" />,
          classes: 'bg-rose-500/10 text-rose-700  border-rose-500/20',
        };
      default:
        return {
          label: 'Priporočeno dodati na stran',
          icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />,
          classes: 'bg-amber-500/10 text-amber-700  border-amber-500/20',
        };
    }
  };

  return (
    <div className="surface-card rounded-2xl border border-zinc-200/80  shadow-xs">
      {/* Header (clickable toggle) */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 sm:p-6 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        aria-expanded={expanded}
      >
        <div className="flex items-center space-x-2.5">
          <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600  border border-emerald-500/20">
            <ShieldCheck className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-zinc-900  tracking-tight">
              Preverjanje resničnosti podatkov (Točnost trditev AI)
            </h3>
            <p className="text-[11px] text-zinc-500 ">
              Primerjava trditev AI iskalnikov o podjetju <strong>{brandName}</strong> s podatki z vaše uradne spletne strani.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          <span className="text-[11px] text-zinc-500 font-medium">Ocena točnosti:</span>
          <span className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border ${
            report.accuracyScore >= 80
              ? 'bg-emerald-500/10 text-emerald-700  border-emerald-500/20'
              : report.accuracyScore >= 50
              ? 'bg-amber-500/10 text-amber-700  border-amber-500/20'
              : 'bg-rose-500/10 text-rose-700  border-rose-500/20'
          }`}>
            {report.accuracyScore} %
          </span>
          <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {/* Collapsible body */}
      {expanded && (
      <div className="px-5 sm:px-6 pb-5 sm:pb-6 space-y-4">
        {/* Educational Explainer Banner */}
        <div className="p-3.5 rounded-xl bg-zinc-50/80 border border-zinc-200 flex items-start space-x-2.5 text-xs text-zinc-800">
          <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-blue-900">Kaj pomeni ta razdelek?</p>
            <p className="text-[11px] leading-relaxed text-blue-800">
              Ko stranke sprašujejo AI iskalnike (ChatGPT, Perplexity, Gemini) o podjetju <strong>{brandName}</strong>, AI odgovarja s podatki o dostavi, obrokih in lokacijah. Spodaj preverjamo, ali so te navedbe povsem točne in skladne z vašo spletno stranjo ali pa jih je smiselno na strani še jasneje poudariti.
            </p>
          </div>
        </div>

        {/* Summary Banner */}
        <div className="p-3 rounded-xl bg-zinc-50  border border-zinc-200/80  flex items-start space-x-2.5 text-xs text-zinc-700 ">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">{report.summary}</p>
        </div>

        {/* 3 Metric Pills */}
        <div className="grid grid-cols-3 gap-2 text-xs">
          <button
            type="button"
            onClick={() => setFilter(filter === 'verified' ? 'all' : 'verified')}
            className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
              filter === 'verified'
                ? 'border-emerald-500 bg-emerald-50/50 '
                : 'border-zinc-200/80  bg-zinc-50/50 '
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-zinc-500  font-medium">Potrjena dejstva</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-lg font-black text-zinc-900  num-mono mt-0.5">
              {report.verifiedCount}
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5 hidden sm:block">
              Skladno z vašo stranjo
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFilter(filter === 'unverified' ? 'all' : 'unverified')}
            className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
              filter === 'unverified'
                ? 'border-amber-500 bg-amber-50/50 '
                : 'border-zinc-200/80  bg-zinc-50/50 '
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-zinc-500  font-medium">Priporočeno dodati</span>
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <div className="text-lg font-black text-zinc-900  num-mono mt-0.5">
              {report.unverifiedCount}
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5 hidden sm:block">
              Za večjo natančnost AI
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFilter(filter === 'hallucination' ? 'all' : 'hallucination')}
            className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
              filter === 'hallucination'
                ? 'border-rose-500 bg-rose-50/50 '
                : 'border-zinc-200/80  bg-zinc-50/50 '
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-zinc-500  font-medium">Izmišljeni podatki</span>
              <XCircle className="w-3.5 h-3.5 text-rose-500" />
            </div>
            <div className="text-lg font-black text-zinc-900  num-mono mt-0.5">
              {report.hallucinationCount}
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5 hidden sm:block">
              {report.hallucinationCount === 0 ? '0 = povsem varno' : 'Potrebno popravka'}
            </div>
          </button>
        </div>

        {/* Claims List */}
        <div className="space-y-2.5 pt-1">
          {filteredClaims.map((claim) => {
            const badge = getStatusBadge(claim.status);

            return (
              <div
                key={claim.id}
                className="p-3.5 rounded-xl border border-zinc-200/80  bg-white  space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-zinc-100  text-zinc-700  font-semibold">
                      {claim.engine}
                    </span>
                    <span className="font-semibold text-zinc-800 ">
                      {claim.topic}
                    </span>
                  </div>

                  <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${badge.classes}`}>
                    {badge.icon}
                    <span>{badge.label}</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] pt-1">
                  <div className="p-2 rounded-lg bg-zinc-50  border border-zinc-100  space-y-0.5">
                    <span className="text-zinc-400 font-mono text-[10px]">Kaj trdi AI model:</span>
                    <p className="italic text-zinc-700 ">{claim.aiClaim}</p>
                  </div>

                  <div className="p-2 rounded-lg bg-zinc-50  border border-zinc-100  space-y-0.5">
                    <span className="text-zinc-400 font-mono text-[10px]">Kaj piše na vaši spletni strani:</span>
                    <p className="text-zinc-700 ">{claim.siteFact || 'Brez neposredne navedbe na spletni strani.'}</p>
                  </div>
                </div>

                <div className="text-[11px] text-zinc-500  pt-0.5 flex items-center space-x-1.5">
                  <span className="font-medium text-zinc-600 ">Razlaga in priporočilo:</span>
                  <span>{claim.explanation}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      )}
    </div>
  );
}
