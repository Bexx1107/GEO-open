'use client';

import * as React from 'react';
import {
  Building2,
  Upload,
  Globe,
  Trash2,
  Check,
  AlertCircle,
  Loader2,
  Lock,
  ArrowUpRight,
  RotateCcw,
} from 'lucide-react';
import { ClayCard } from '@/components/clay';
import { GeoLogo } from '@/components/ui/geo-logo';
import type { UserBranding } from '@/lib/types';

interface WhiteLabelCardProps {
  currentUser?: {
    role?: 'admin' | 'member';
    plan?: 'individual' | 'pro' | 'agency' | string;
  } | null;
  initialBranding?: Partial<UserBranding>;
  onBrandingSaved?: (branding: UserBranding) => void;
}

function getMonogram(name: string): string {
  const words = name.trim().split(/[\s.\-_]+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'AG';
}

const EMPTY: UserBranding = {
  agencyName: '',
  agencyTagline: '',
  agencyWebsite: '',
  agencyEmail: '',
  agencyLogoUrl: '',
};

export function WhiteLabelCard({
  currentUser,
  initialBranding,
  onBrandingSaved,
}: WhiteLabelCardProps) {
  const canEdit = Boolean(
    currentUser && (currentUser.role === 'admin' || currentUser.plan === 'agency')
  );

  const [branding, setBranding] = React.useState<UserBranding>({
    agencyName: initialBranding?.agencyName || '',
    agencyTagline: initialBranding?.agencyTagline || '',
    agencyWebsite: initialBranding?.agencyWebsite || '',
    agencyEmail: initialBranding?.agencyEmail || '',
    agencyLogoUrl: initialBranding?.agencyLogoUrl || '',
  });
  const [loadingLogo, setLoadingLogo] = React.useState(false);
  const [fetchingFavicon, setFetchingFavicon] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [statusMsg, setStatusMsg] = React.useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    let active = true;
    fetch('/api/branding', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.branding) return;
        setBranding({
          agencyName: data.branding.agencyName || '',
          agencyTagline: data.branding.agencyTagline || '',
          agencyWebsite: data.branding.agencyWebsite || '',
          agencyEmail: data.branding.agencyEmail || '',
          agencyLogoUrl: data.branding.agencyLogoUrl || '',
        });
      })
      .catch(() => {
        // ignore background fetch errors
      });
    return () => {
      active = false;
    };
  }, [currentUser?.role, currentUser?.plan]);

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file) return;

    setLoadingLogo(true);
    setStatusMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/branding/logo', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.logoDataUrl) {
        throw new Error(data?.error || 'Nalaganje logotipa ni uspelo.');
      }
      setBranding((prev) => ({ ...prev, agencyLogoUrl: data.logoDataUrl }));
      setStatusMsg({
        type: 'ok',
        text: `Logotip sanitiziran in pripravljen (${data.width}×${data.height} px). Kliknite Shrani.`,
      });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Napaka pri obdelavi slike.' });
    } finally {
      setLoadingLogo(false);
    }
  };

  const handleFetchFavicon = async () => {
    const site = branding.agencyWebsite.trim();
    if (!site) {
      setStatusMsg({ type: 'err', text: 'Najprej vnesite spletno stran agencije (npr. https://agencija.si).' });
      return;
    }
    setFetchingFavicon(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/branding/logo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'favicon', website: site }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.logoDataUrl) {
        throw new Error(data?.error || 'Logotipa s te strani ni bilo mogoče pridobiti.');
      }
      setBranding((prev) => ({ ...prev, agencyLogoUrl: data.logoDataUrl }));
      setStatusMsg({
        type: 'ok',
        text: `Logotip varno uvožen z ${data.sourceDomain}. Kliknite Shrani.`,
      });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Uvoz s strani ni uspel.' });
    } finally {
      setFetchingFavicon(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/branding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(branding),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.branding) {
        throw new Error(data?.error || 'Shranjevanje ni uspelo.');
      }
      setBranding(data.branding);
      onBrandingSaved?.(data.branding);
      setStatusMsg({ type: 'ok', text: 'Blagovna znamka shranjena samo za vaš račun.' });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Napaka pri shranjevanju.' });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/branding', { method: 'DELETE' });
      if (!res.ok) throw new Error('Ponastavitev ni uspela.');
      setBranding({ ...EMPTY });
      onBrandingSaved?.({ ...EMPTY });
      setStatusMsg({ type: 'ok', text: 'Blagovna znamka ponastavljena na default GEO-open.' });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Napaka pri ponastavitvi.' });
    } finally {
      setSaving(false);
    }
  };

  const previewTitle = branding.agencyName.trim() || 'GEO-open';
  const hasCustomAgencyName = Boolean(
    branding.agencyName.trim() && !/^geoo(\.si)?$/i.test(branding.agencyName.trim())
  );
  const previewInitials = getMonogram(previewTitle);
  const previewTag = branding.agencyTagline.trim() || 'Analiza prepoznavnosti v AI iskalnikih';
  const previewFooterContact = [branding.agencyWebsite.trim(), branding.agencyEmail.trim()]
    .filter(Boolean)
    .join(' · ');

  return (
    <ClayCard pad="md" className="flex flex-col gap-4 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="clay-title text-sm font-semibold truncate">
                Blagovna znamka &amp; White-Label PDF
              </h3>
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 border border-indigo-200/80 shrink-0">
                {canEdit ? 'Agencija · Izolirano na račun' : 'Paket Agencija'}
              </span>
            </div>
            <p className="clay-muted text-[11px] truncate">
              Vaš logotip, naziv in podpis na izvoženih PDF in HTML poročilih za stranke
            </p>
          </div>
        </div>
      </div>

      {!canEdit ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-zinc-50 border border-zinc-200/80">
          <div className="flex items-start gap-2.5 min-w-0">
            <Lock className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
            <div className="text-xs text-zinc-600 leading-relaxed">
              <strong className="text-zinc-900 block">Trenutno se na poročilih izpisuje default GEO-open.</strong>
              Custom white-label logotip in agencijski podpis v PDF/HTML poročilih sta na voljo v paketu{' '}
              <strong>Agencija (159 €/mesec)</strong>.
            </div>
          </div>
          <a
            href="#"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 transition-colors shrink-0"
          >
            <span>Nadgradi na Agencijo</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      ) : (
        <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Form Inputs & Logo Upload */}
          <div className="lg:col-span-7 space-y-3.5">
            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 flex flex-wrap items-center gap-3.5">
              <div className="w-16 h-16 rounded-xl bg-white border border-zinc-200 flex items-center justify-center overflow-hidden shrink-0 p-1.5">
                {branding.agencyLogoUrl ? (
                  <img
                    src={branding.agencyLogoUrl}
                    alt={previewTitle}
                    className="max-w-full max-h-full object-contain"
                  />
                ) : !hasCustomAgencyName ? (
                  <GeoLogo size={36} className="shrink-0" />
                ) : (
                  <Building2 className="w-6 h-6 text-zinc-300" />
                )}
              </div>

              <div className="flex-1 min-w-[200px] space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleUploadFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={loadingLogo}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 disabled:opacity-50 cursor-pointer"
                  >
                    {loadingLogo ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5 text-indigo-600" />
                    )}
                    <span>{loadingLogo ? 'Sanitiziram…' : 'Naloži logotip'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={fetchingFavicon || !branding.agencyWebsite.trim()}
                    onClick={handleFetchFavicon}
                    title="Uvozi favicon/logotip z vnesene spletne strani"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 disabled:opacity-50 cursor-pointer"
                  >
                    {fetchingFavicon ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Globe className="w-3.5 h-3.5 text-blue-600" />
                    )}
                    <span>{fetchingFavicon ? 'Uvažam…' : 'Potegni s strani'}</span>
                  </button>

                  {branding.agencyLogoUrl && (
                    <button
                      type="button"
                      onClick={() => setBranding((prev) => ({ ...prev, agencyLogoUrl: '' }))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Odstrani</span>
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-zinc-500">
                  PNG, JPG ali WebP (max 2 MB). Vsaka slika se na strežniku prekodira v čist PNG (brez SVG/EXIF ali skrite kode).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Naziv agencije / podjetja
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={branding.agencyName}
                  onChange={(e) => setBranding((p) => ({ ...p, agencyName: e.target.value }))}
                  placeholder="npr. Studio Vidnost d.o.o."
                  className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-zinc-900"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Slogan / podpis v glavi
                </label>
                <input
                  type="text"
                  maxLength={150}
                  value={branding.agencyTagline}
                  onChange={(e) => setBranding((p) => ({ ...p, agencyTagline: e.target.value }))}
                  placeholder="npr. AI Search & GEO Svetovanje"
                  className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-zinc-900"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Uradna spletna stran (za podpis &amp; uvoz ikone)
                </label>
                <input
                  type="text"
                  maxLength={150}
                  value={branding.agencyWebsite}
                  onChange={(e) => setBranding((p) => ({ ...p, agencyWebsite: e.target.value }))}
                  placeholder="https://agencija.si"
                  className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-zinc-900"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Kontaktni e-poštni naslov (v nogi PDF-ja)
                </label>
                <input
                  type="email"
                  maxLength={120}
                  value={branding.agencyEmail}
                  onChange={(e) => setBranding((p) => ({ ...p, agencyEmail: e.target.value }))}
                  placeholder="info@agencija.si"
                  className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-zinc-900"
                />
              </div>
            </div>

            {statusMsg && (
              <div
                className={`p-2.5 rounded-xl text-xs flex items-center gap-2 border ${
                  statusMsg.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
              >
                {statusMsg.type === 'ok' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                )}
                <span>{statusMsg.text}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>{saving ? 'Shranjujem…' : 'Shrani blagovno znamko'}</span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-medium disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-zinc-500" />
                <span>Reset (GEO-open)</span>
              </button>
            </div>
          </div>

          {/* Right: Live Report Preview */}
          <div className="lg:col-span-5 flex flex-col justify-between p-4 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-3">
            <div className="space-y-2.5">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500 block">
                Predogled white-label PDF poročila:
              </span>

              <div className="p-3.5 rounded-xl bg-white border border-zinc-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-200 pb-2.5 gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {branding.agencyLogoUrl ? (
                      <img
                        src={branding.agencyLogoUrl}
                        alt={previewTitle}
                        className="h-5 w-auto max-w-[90px] object-contain shrink-0"
                      />
                    ) : hasCustomAgencyName ? (
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-zinc-900 text-white text-[10px] font-bold shrink-0">
                        {previewInitials}
                      </span>
                    ) : (
                      <GeoLogo size={24} className="shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-900 truncate">{previewTitle}</div>
                      <div className="text-[10px] text-zinc-500 truncate">{previewTag}</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-400 shrink-0">01 / 04</span>
                </div>

                <div className="py-3 px-2 rounded-lg bg-zinc-50/70 border border-dashed border-zinc-200 text-center text-[11px] text-zinc-500">
                  Direktorski povzetek &amp; AI vidnost stranke
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-2 text-[10px] text-zinc-500">
                  <span className="truncate">Primer Stranka d.o.o.</span>
                  <span className="font-medium text-zinc-700 truncate">
                    Pripravil: {previewTitle}
                    {previewFooterContact ? ` · ${previewFooterContact}` : ''}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-zinc-500 leading-relaxed">
              Podatki so vezani izključno na vaš uporabniški račun (<code className="text-[10px]">user_branding</code>). Drugi uporabniki in agencije do vašega logotipa nimajo dostopa.
            </p>
          </div>
        </form>
      )}
    </ClayCard>
  );
}
