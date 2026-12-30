'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Search,
  Filter,
  Sparkles,
  ChevronRight,
  Info,
  Lightbulb,
} from 'lucide-react';
import { CategoryScores, CategoryKey } from '@/lib/types';

interface RadarCategoryChartProps {
  categoryScores?: CategoryScores;
  isTechnicalOnly?: boolean;
}

interface TableRow {
  key: CategoryKey;
  label: string;
  group: 'Vsebina' | 'Podatki' | 'Avtoriteta' | 'Tehnika' | 'Konkurenca';
  benchmark: number;
  description: string;
  actionTip: string;
}

const CRITERIA_LIST: TableRow[] = [
  {
    key: 'direct_answer',
    label: 'Direktni odgovor v prvih odstavkih',
    group: 'Vsebina',
    benchmark: 60,
    description: 'Ali je vaša ključna dejavnost jasno in nedvoumno opredeljena v uvodnih stavkih na vstopni strani.',
    actionTip: 'V prvih dveh odstavkih strani jasno opišite: kdo ste, kaj točno ponujate in kje poslujete. AI iskalniki uvodne vrstice uporabijo kot primarno definicijo vaše dejavnosti.',
  },
  {
    key: 'statistical_evidence',
    label: 'Številčni podatki in merljiva dejstva',
    group: 'Podatki',
    benchmark: 55,
    description: 'Konkretne številke, cene, leta izkušenj, garancije in odstotki, ki AI prepričajo v strokovnost.',
    actionTip: 'Vključite merljive podatke: število zaključenih projektov, leta delovanja, cene paketov, garancijske pogoje ali roke izvedbe. Številke zvišujejo zanesljivost pri AI priporočilih.',
  },
  {
    key: 'source_attribution',
    label: 'Povezave na uradne registre in zbornice',
    group: 'Avtoriteta',
    benchmark: 50,
    description: 'Povezave na zanesljive slovenske vire (AJPES, OZS, GZS, uradne registre), ki potrjujejo vašo verodostojnost.',
    actionTip: 'Dodajte neposredne povezave ali omembe registrov (AJPES, Bizi.si, Obrtna zbornica, certifikati). Za AI je to dokaz, da gre za pravno in operativno verodostojno podjetje.',
  },
  {
    key: 'llms_txt_readiness',
    label: 'AI vizitka podjetja (llms.txt)',
    group: 'Tehnika',
    benchmark: 40,
    description: 'Pregleden povzetek vaše ponudbe v posebnem formatu, ki ga AI iskalniki preberejo v nekaj sekundah.',
    actionTip: 'Na vaši domeni vzpostavite standardno datoteko /llms.txt z zgoščenim opisom storitev, cenika in kontaktnih podatkov, prilagojeno neposrednemu strojnemu branju.',
  },
  {
    key: 'geo_content_opt',
    label: 'Strukturna razčlenjenost vsebine',
    group: 'Vsebina',
    benchmark: 58,
    description: 'Pregledni mednaslovi, alineje in tabele, ki olajšajo branje tako ljudem kot strojnim bralnikom.',
    actionTip: 'Vsebino strukturirajte z logično hierarhijo (H2, H3), kratkimi seznami in primerjalnimi tabelami. Strokovno urejena struktura omogoča modelom lažji izsek podatkov.',
  },
  {
    key: 'ai_native_features',
    label: 'Pogosta vprašanja in odgovori (FAQ)',
    group: 'Vsebina',
    benchmark: 45,
    description: 'Konkretna vprašanja strank z jasnimi odgovori, ki jih AI neposredno uporabi pri odgovorih kupcem.',
    actionTip: 'Uvedite FAQ razdelek z vsaj 5 do 8 najbolj pogostimi vprašanji strank ter jih označite s Schema FAQPage kodo za hitro indeksiranje v AI povzetkih.',
  },
  {
    key: 'citability',
    label: 'Citabilnost odstavkov (kratki sklopi)',
    group: 'Vsebina',
    benchmark: 52,
    description: 'Kratke in jasne miselne celote, ki jih umetna inteligenca zlahka povzame in priporoči strankam.',
    actionTip: 'Oblikujte jedrnate odstavke (3 do 4 stavki), kjer vsak obravnava eno jasno idejo. Izogibajte se dolgim nepreglednim blokom besedila.',
  },
  {
    key: 'answer_readiness',
    label: 'Pripravljenost odgovorov na vprašanja',
    group: 'Vsebina',
    benchmark: 62,
    description: 'Stavki z jasnim pomenom brez dvoumnih izrazov, kar preprečuje napačne interpretacije AI.',
    actionTip: 'Uporabljajte neposredne trditve in jasne odgovore na vprašanja (npr. »Koliko stane? Cena znaša...«). S tem preprečite napačno sklepanje ali halucinacije modelov.',
  },
  {
    key: 'content_depth',
    label: 'Vsebinska globina in natančnost ponudbe',
    group: 'Vsebina',
    benchmark: 68,
    description: 'Izčrpen opis vaših storitev, materialov in postopkov, ki dokazuje specializacijo v vaši panogi.',
    actionTip: 'Poglobite opise posameznih storitev z navedbo postopka dela, uporabljenih orodij/materialov in specifičnih primerov, da AI potrdi vašo globoko strokovnost.',
  },
  {
    key: 'crawlability',
    label: 'Dostopnost za AI robote (robots.txt)',
    group: 'Tehnika',
    benchmark: 75,
    description: 'Zagotovilo, da spletna stran ne blokira AI robotov (ChatGPT, Claude, Perplexity), ampak jim dovoli branje.',
    actionTip: 'V datoteki robots.txt zagotovite, da niso blokirani boti GPTBot, ClaudeBot, PerplexityBot in Google-Extended, saj v nasprotnem primeru modeli ne morejo prebrati vaše vsebine.',
  },
  {
    key: 'understandability',
    label: 'Pregledna koda in opisi slik',
    group: 'Tehnika',
    benchmark: 64,
    description: 'Urejena tehnična zgradba strani in opisna besedila slik, ki robotom pomagajo razumeti vsebino.',
    actionTip: 'Vsem slikam dodajte smiselne ALT opise ter uporabljajte semantične značke HTML5 (article, section, nav, header), da roboti razumejo kontekst vseh elementov.',
  },
  {
    key: 'trust_authority',
    label: 'Podatkovne oznake podjetja (Schema.org)',
    group: 'Avtoriteta',
    benchmark: 48,
    description: 'Standardne oznake za podjetje, delovni čas, lokacijo in ocene, ki jih AI razume brez ugibanja.',
    actionTip: 'V glavo strani implementirajte strukturirane podatke Schema.org (LocalBusiness ali Organization) z davčno številko, točnim naslovom, telefonom in ocenami.',
  },
  {
    key: 'performance',
    label: 'Hitrost odziva spletne strani',
    group: 'Tehnika',
    benchmark: 70,
    description: 'Hitro nalaganje spletne strani, ki preprečuje napake in prekinitve pri obisku robotov.',
    actionTip: 'Zmanjšajte velikost slik (WebP/AVIF), odpravite odvečne skripte in zagotovite, da se vsebina naloži v manj kot 2 sekundah za brezhiben obhod robotov.',
  },
  {
    key: 'freshness',
    label: 'Ažurnost in svežina podatkov',
    group: 'Vsebina',
    benchmark: 56,
    description: 'Jasno vidni datumi posodobitev in nove objave, ki AI zagotavljajo, da podjetje aktivno posluje.',
    actionTip: 'Redno posodabljajte datum v nogi spletne strani ter pri novicah, blogih ali projektih ohranite vidne datume objav, da AI ve, da podatki niso zastareli.',
  },
  {
    key: 'competitive_geo',
    label: 'Konkurenčni položaj v panogi',
    group: 'Konkurenca',
    benchmark: 45,
    description: 'Pogostost navedbe vašega podjetja v primerjavi s slovenskimi konkurenti v isti dejavnosti.',
    actionTip: 'Povečajte število zunanjih omemb na slovenskih medijskih portalih, strokovnih forumih in panožnih imenikih, kjer AI iskalniki že citirajo vašo konkurenco.',
  },
  {
    key: 'intl_ai_ecosystem',
    label: 'Prisotnost v vseh AI iskalnikih',
    group: 'Konkurenca',
    benchmark: 50,
    description: 'Konsistentnost priporočil v vseh vodilnih sistemih: ChatGPT, Perplexity, Gemini in Copilot.',
    actionTip: 'Zagotovite konsistentne podatke o blagovni znamki na globalnih platformah (Google Business, Trustpilot, LinkedIn, Reddit), ki jih vsi večji LLM modeli redno indeksirajo.',
  },
];

export function RadarCategoryChart({ categoryScores = {} as CategoryScores, isTechnicalOnly = false }: RadarCategoryChartProps) {
  const [filterGroup, setFilterGroup] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const toggleAll = () => {
    if (expandedKeys.size === filtered.length) {
      setExpandedKeys(new Set());
    } else {
      setExpandedKeys(new Set(filtered.map((i) => i.key)));
    }
  };

  const groups = [
    { id: 'all', label: isTechnicalOnly ? 'Vsi kriteriji (14)' : 'Vsi kriteriji' },
    { id: 'Vsebina', label: 'Vsebina', dot: 'bg-blue-500' },
    { id: 'Podatki', label: 'Podatki', dot: 'bg-indigo-500' },
    { id: 'Avtoriteta', label: 'Avtoriteta', dot: 'bg-teal-500' },
    { id: 'Tehnika', label: 'Tehnika', dot: 'bg-slate-500' },
    { id: 'Konkurenca', label: isTechnicalOnly ? 'Konkurenca (AI)' : 'Konkurenca', dot: 'bg-purple-500' },
  ];

  const getGroupBadge = (group: string) => {
    switch (group) {
      case 'Vsebina':
        return 'text-blue-700 bg-blue-500/10 border-blue-500/20';
      case 'Podatki':
        return 'text-indigo-700 bg-indigo-500/10 border-indigo-500/20';
      case 'Avtoriteta':
        return 'text-teal-700 bg-teal-500/10 border-teal-500/20';
      case 'Konkurenca':
        return 'text-purple-700 bg-purple-500/10 border-purple-500/20';
      default:
        return 'text-zinc-700 bg-zinc-500/10 border-zinc-500/20';
    }
  };

  const filtered = CRITERIA_LIST.filter((item) => {
    if (filterGroup !== 'all' && item.group !== filterGroup) return false;
    if (searchQuery.trim() && !item.label.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const getStatus = (score: number, benchmark: number) => {
    if (score >= benchmark) {
      return {
        label: 'Optimalno',
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />,
        badge: 'text-emerald-700 bg-emerald-500/10 border-emerald-500/20',
        bar: 'bg-emerald-500',
      };
    }
    if (score >= benchmark - 15) {
      return {
        label: 'Izboljšava',
        icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />,
        badge: 'text-amber-700 bg-amber-500/10 border-amber-500/20',
        bar: 'bg-amber-500',
      };
    }
    return {
      label: 'Kritično',
      icon: <XCircle className="w-3.5 h-3.5 text-rose-600" />,
      badge: 'text-rose-700 bg-rose-500/10 border-rose-500/20',
      bar: 'bg-rose-500',
    };
  };

  return (
    <div className="w-full space-y-4">
      <div className="surface-card p-5 sm:p-6 space-y-5 rounded-2xl border border-zinc-200/80 shadow-xs">
        {/* Header toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-200/80">
          <div>
            <h3 className="text-base font-bold text-zinc-900 tracking-tight">
              {isTechnicalOnly
                ? 'Diagnostična matrika (14 tehničnih kriterijev)'
                : 'Diagnostična matrika (16 GEO kriterijev)'}
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              {isTechnicalOnly
                ? 'Tehnični in vsebinski dejavniki, ocenjeni neposredno iz kode in strukture vaše spletne strani.'
                : 'Objektivni dejavniki, ki določajo, kako pogosto in prepričljivo vas AI iskalniki priporočijo kupcem.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleAll}
              className="px-2.5 py-1.5 text-[11px] font-medium text-zinc-600 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200/60 rounded-lg transition-colors cursor-pointer border border-zinc-200/60 whitespace-nowrap"
            >
              {expandedKeys.size === filtered.length && filtered.length > 0
                ? 'Strni vse'
                : 'Razširi vse opise'}
            </button>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                maxLength={100}
                placeholder="Išči kriterij..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-zinc-200/80 bg-zinc-50 text-zinc-900 focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium w-36 sm:w-48"
              />
            </div>
          </div>
        </div>

        {isTechnicalOnly && (
          <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-start gap-2.5 text-xs text-purple-900">
            <Sparkles className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Tehnični pregled ($0):</span>{' '}
              Ocenjenih je 14 tehničnih in vsebinskih dejavnikov vaše spletne strani. Merili v skupini »Konkurenca« zahtevata poizvedbe v AI iskalnike in se ocenita pri polni analizi.
            </div>
          </div>
        )}

        {/* Group tabs with color dots */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="p-1 rounded-xl bg-zinc-100 border border-zinc-200/80 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] flex items-center space-x-1 overflow-x-auto text-xs max-w-full">
            {groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setFilterGroup(g.id)}
                className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                  filterGroup === g.id
                    ? 'bg-white text-zinc-900 shadow-xs border border-zinc-200/80 font-bold'
                    : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/40'
                }`}
              >
                {g.dot && <span className={`w-1.5 h-1.5 rounded-full ${g.dot}`} />}
                <span>{g.label}</span>
              </button>
            ))}
          </div>
          <div className="text-[11px] text-zinc-400 flex items-center gap-1.5 px-1">
            <Info className="w-3.5 h-3.5 text-blue-500 shrink-0" />
            <span>Kliknite na kriterij za celoten opis in praktičen nasvet</span>
          </div>
        </div>

        {/* Dense Table with Accordion Expansion */}
        <div className="overflow-x-auto border border-zinc-200/80 rounded-xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200/80 text-zinc-500 font-semibold font-mono text-[11px] uppercase tracking-wider">
                <th className="py-2.5 px-3.5">Kriterij</th>
                <th className="py-2.5 px-3.5">Skupina</th>
                <th className="py-2.5 px-3.5">Vaša ocena</th>
                <th className="py-2.5 px-3.5">Priporočen prag</th>
                <th className="py-2.5 px-3.5">Razlika</th>
                <th className="py-2.5 px-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/60 bg-white">
              {filtered.map((item) => {
                const isAiDependent = isTechnicalOnly && item.group === 'Konkurenca';
                const score = Math.round(categoryScores[item.key] || 0);
                const delta = score - item.benchmark;
                const isExpanded = expandedKeys.has(item.key);
                const status = isAiDependent
                  ? {
                      label: 'Zahteva AI',
                      icon: <Sparkles className="w-3.5 h-3.5 text-purple-600" />,
                      badge: 'text-purple-700 bg-purple-500/10 border-purple-500/20',
                      bar: 'bg-purple-300',
                    }
                  : getStatus(score, item.benchmark);

                return (
                  <React.Fragment key={item.key}>
                    <tr
                      onClick={() => toggleExpand(item.key)}
                      className={`hover:bg-zinc-50/80 transition-colors cursor-pointer select-none ${
                        isExpanded ? 'bg-blue-50/30' : ''
                      }`}
                    >
                      <td className="py-2.5 px-3.5">
                        <div className="flex items-center gap-1.5 font-semibold text-zinc-900 group">
                          <ChevronRight
                            className={`w-3.5 h-3.5 text-zinc-400 transition-transform duration-200 shrink-0 ${
                              isExpanded ? 'rotate-90 text-blue-600' : 'group-hover:text-zinc-600'
                            }`}
                          />
                          <span className="group-hover:text-blue-600 transition-colors">{item.label}</span>
                        </div>
                        <div
                          className={`text-[11px] text-zinc-500 mt-0.5 font-sans pl-5 transition-all ${
                            isExpanded ? 'text-zinc-700 font-medium' : 'line-clamp-1 max-w-sm sm:max-w-md'
                          }`}
                          title={item.description}
                        >
                          {item.description}
                        </div>
                      </td>

                      <td className="py-2.5 px-3.5">
                        <span className={`inline-block text-[10px] font-medium px-2 py-0.5 rounded-md border font-mono ${getGroupBadge(item.group)}`}>
                          {item.group}
                        </span>
                      </td>

                      <td className="py-2.5 px-3.5">
                        {isAiDependent ? (
                          <span className="font-mono text-zinc-400 font-medium text-[11px]">—</span>
                        ) : (
                          <div className="flex items-center space-x-2">
                            <span className="font-mono font-bold text-zinc-900">
                              {score}
                            </span>
                            <div className="w-12 bg-zinc-100 h-1.5 rounded-full overflow-hidden" style={{ borderRadius: 9999 }}>
                              <div
                                className={`h-full ${status.bar}`}
                                style={{
                                 width: `${score}%`,
                                  borderRadius: score >= 99 ? 9999 : '0 9999px 9999px 0',
                                }}
                              />
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-3.5 font-mono text-zinc-500">
                        {item.benchmark}
                      </td>

                      <td className={`py-2.5 px-3.5 font-mono font-bold ${
                        isAiDependent
                          ? 'text-zinc-400'
                          : delta > 0
                          ? 'text-emerald-600'
                          : delta < 0
                          ? 'text-rose-600'
                          : 'text-zinc-500'
                      }`}>
                        {isAiDependent ? '—' : delta > 0 ? `+${delta}` : delta}
                      </td>

                      <td className="py-2.5 px-3.5">
                        <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md border text-[11px] font-medium font-mono ${status.badge}`}>
                          {status.icon}
                          <span>{status.label}</span>
                        </span>
                      </td>
                    </tr>

                    {/* Expandable Details Drawer */}
                    {isExpanded && (
                      <tr className="bg-zinc-50/60 border-b border-zinc-200/80">
                        <td colSpan={6} className="py-3 px-4 sm:px-6">
                          <div className="rounded-lg border border-zinc-200/90 bg-white p-4 space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                              <div className="space-y-1 max-w-2xl">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-bold text-zinc-900">{item.label}</span>
                                  <span className={`text-[10px] font-medium px-2 py-0.5 rounded-md border font-mono ${getGroupBadge(item.group)}`}>
                                    {item.group}
                                  </span>
                                </div>
                                <p className="text-xs text-zinc-700 leading-relaxed font-sans font-medium">
                                  {item.description}
                                </p>
                              </div>
                              <div className="shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-1.5">
                                <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-md border text-xs font-medium font-mono ${status.badge}`}>
                                  {status.icon}
                                  <span>{status.label}</span>
                                </span>
                                <span className="text-[11px] text-zinc-400 font-mono">
                                  Priporočen prag: {item.benchmark}/100
                                </span>
                              </div>
                            </div>

                            {item.actionTip && (
                              <div
                                className={`rounded-lg p-3 flex items-start gap-2.5 text-xs ${
                                  delta >= 0
                                    ? 'bg-emerald-50/60 border border-emerald-200/70 text-emerald-950'
                                    : 'bg-amber-50/60 border border-amber-200/70 text-amber-950'
                                }`}
                              >
                                {delta >= 0 ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                ) : (
                                  <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                )}
                                <div className="space-y-0.5">
                                  <span className={`font-bold ${delta >= 0 ? 'text-emerald-900' : 'text-amber-900'}`}>
                                    {delta >= 0
                                      ? 'Kriterij uspešno izpolnjen (priporočilo za vzdrževanje):'
                                      : 'Praktični napotek za izboljšavo:'}
                                  </span>
                                  <p className={`${delta >= 0 ? 'text-emerald-900/90' : 'text-amber-900/90'} leading-relaxed`}>
                                    {item.actionTip}
                                  </p>
                                </div>
                              </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-zinc-100 text-xs">
                              <div className="bg-zinc-50 rounded-lg p-2.5 border border-zinc-200/60">
                                <div className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider">Vaša trenutna ocena</div>
                                <div className="font-mono font-bold text-zinc-900 text-base mt-0.5">
                                  {isAiDependent ? 'Zahteva polno AI analizo' : `${score} / 100`}
                                </div>
                              </div>
                              <div className="bg-zinc-50 rounded-lg p-2.5 border border-zinc-200/60">
                                <div className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider">Priporočen prag</div>
                                <div className="font-mono font-bold text-zinc-900 text-base mt-0.5">
                                  {item.benchmark} / 100
                                </div>
                              </div>
                              <div className="bg-zinc-50 rounded-lg p-2.5 border border-zinc-200/60">
                                <div className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider">
                                  {isAiDependent
                                    ? 'Razlika do praga'
                                    : delta > 0
                                    ? 'Presežek nad pragom'
                                    : delta < 0
                                    ? 'Manjka do praga'
                                    : 'Stanje praga'}
                                </div>
                                <div className={`font-mono font-bold text-base mt-0.5 ${
                                  isAiDependent
                                    ? 'text-zinc-400'
                                    : delta >= 0
                                    ? 'text-emerald-600'
                                    : 'text-rose-600'
                                }`}>
                                  {isAiDependent
                                    ? '—'
                                    : delta > 0
                                    ? `+${delta} točk`
                                    : delta < 0
                                    ? `${delta} točk`
                                    : 'Dosežen prag (0 točk)'}
                                </div>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}