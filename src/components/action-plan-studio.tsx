import React, { useState, useMemo } from 'react';
import { Copy, Check, ChevronDown, ChevronUp, CheckCircle2, XCircle, Zap, Download, FileText, CheckSquare, Clock, Circle, Sparkles } from 'lucide-react';
import { ActionFix } from '@/lib/types';
import { useTranslation } from '@/lib/i18n';

interface ActionPlanStudioProps {
  actionPlan: ActionFix[];
  onOpenExport: () => void;
  onOpenOptimizer?: (content?: string, keyword?: string) => void;
  brandName?: string;
  locale?: string;
}

type TaskStatus = 'todo' | 'in_progress' | 'done';

function localizeActionFix(item: ActionFix, brandName: string): ActionFix {
  const title = item.title || '';
  const action = item.action || '';
  const proof = item.proof || '';

  const isEnglishItem =
    /^(Add |Create |Formulate |Optimize |Include |Accelerate |Incorporate |Establish |Deepen |Deploy |Link |Structure |Format |Use |Showcase |Articulate |Gain |Publish )/i.test(title) ||
    /^(Display |Feature |Ensure |Convert |Wrap |Highlight |Verify |Place |Embed |Pages with under )/i.test(action) ||
    /^(Freshness signals |KDD 2024 research |Schema\.org allows |Different AI models |Fast page loads |Detailed, authoritative |Distinct differentiators )/i.test(proof);

  if (!isEnglishItem) {
    return item;
  }

  let localizedTitle = title;
  let localizedAction = action;
  let localizedProof = proof;
  let localizedBeforeAfter = item.beforeAfter;

  switch (item.category) {
    case 'intl_ai_ecosystem':
      localizedTitle = 'Optimizirajte indeksiranje za vse vodilne AI iskalnike';
      localizedAction = 'Prijavite spletno stran v Google Search Console ter Bing Webmaster Tools (ki napaja Copilot in ChatGPT) ter vključite protokol IndexNow.';
      localizedProof = 'Modeli ne uporabljajo istega spletnega indeksa: Gemini črpa iz Googla, medtem ko Copilot in OpenAI Search uporabljata Bingov indeks. Prisotnost v obeh indeksih zagotavlja priporočila v vseh modelih.';
      break;

    case 'freshness':
      localizedTitle = 'Dodajte meta oznake za datum posodobitve in sveže vsebine';
      localizedAction = 'Prikažite jasen datum zadnje posodobitve vsebine ("Zadnja posodobitev: [datum]") ter redno osvežujte sezonske vsebine in študije primerov.';
      localizedProof = 'Signali svežine preprečujejo, da bi AI iskalniki vaše podatke označili kot zastarele ali neaktivne.';
      break;

    case 'competitive_geo': {
      const matchComp = title.match(/Sources Where ["']?([^"']+)["']? Wins/i);
      const compName = matchComp ? matchComp[1] : null;
      localizedTitle = compName
        ? `Pridobite prisotnost na virih, kjer zmaguje "${compName}"`
        : 'Okrepite prisotnost na neodvisnih tretjih virih';
      localizedAction = 'AI modeli podatke o vaši panogi črpajo predvsem iz zunanjih platform. Za višji delež priporočil zgradite omembe in ocene na vodilnih portalih, forumih ter strokovnih imenikih.';
      localizedProof = 'AI modeli ne zaupajo zgolj lastni spletni strani podjetja; močna neodvisna zunanja potrditev neposredno določa, koga umetna inteligenca izpostavi kot zmagovalca.';
      break;
    }

    case 'geo_content_opt':
      localizedTitle = 'Vključite izjave preverjenih strokovnjakov';
      localizedAction = 'Vključite vsaj 2 strokovni izjavi ali citata priznanih strokovnjakov, zbornic ali objavljenih raziskav.';
      localizedProof = 'Raziskava KDD 2024 potrjuje, da avtoritativni strokovni citati dvignejo vidnost v AI iskalnikih za do +41%.';
      break;

    case 'performance':
      localizedTitle = 'Pospešite odzivnost strežnika in nalaganje strani';
      localizedAction = 'Optimizirajte slike v format WebP, vključite predpomnjenje (caching) ter zmanjšajte blokirajoče JavaScript skripte za nemoteno indeksiranje.';
      localizedProof = 'Hitrejše spletne strani preprečujejo prekinitve povezav pri avtomatskih AI pajkih ter zagotavljajo popoln zajem vsebine.';
      break;

    case 'statistical_evidence':
      localizedTitle = 'Vključite točne številčne metrike in dokazila';
      localizedAction = 'V opise storitev dodajte konkretne številke: leta izkušenj, število zaključenih primerov, povprečne roke izvedbe ali garancijske dobe.';
      localizedProof = 'Številčni podatki in merljiva dejstva povišajo verjetnost citiranja v primerjalnih poizvedbah za do +37%.';
      break;

    case 'trust_authority':
      localizedTitle = `Vzpostavite preverljive E-E-A-T signale za ${brandName}`;
      localizedAction = 'AI modeli preverjajo avtoriteto prek neodvisnih virov. Vključite reference na strokovne licence, certifikate ter povezave do profilov na Google Business in uradnih poslovnih registrih.';
      localizedProof = 'Uradni podatki o podjetju signalizirajo zaupanje in preprečujejo zavrnitev citiranja v AI modelih.';
      break;

    case 'content_depth': {
      const matchWords = title.match(/~(\d+)\s*Words/i);
      const words = matchWords ? matchWords[1] : null;
      localizedTitle = words
        ? `Poglobite vsebino ključnih strani (trenutno ~${words} besed)`
        : 'Poglobite vsebino ključnih strani s konkretnimi postopki';
      localizedAction = 'Stran z manj kot 600 besedami AI modelom ne ponuja dovolj semantičnega konteksta. Dodajte podrobnejši opis faz dela, uporabljenih materialov, garancij in pogojev sodelovanja.';
      localizedProof = 'Stran z več kot 600 besedami vsebinske globine dosega 40% večjo verjetnost citiranja v AI odgovorih.';
      break;
    }

    case 'ai_native_features':
      localizedTitle = `Vgradite Schema.org JSON-LD za ${brandName}`;
      localizedAction = 'V glavo (<head>) spletne strani vključite strukturirane podatke tipa LocalBusiness ali Organization. Tako modeli ChatGPT, Claude in Perplexity neposredno razberejo uradno ime, lokacijo in storitve.';
      localizedProof = 'Strukturirani podatki AI modelom omogočajo neposredno razumevanje ponudbe, odpiralnega časa in lokacije brez ugibanja.';
      break;

    case 'llms_txt_readiness':
      localizedTitle = 'Vzpostavite /llms.txt datoteko na koren domene';
      localizedAction = 'Ustvarite javno datoteko /llms.txt, ki AI pajkom (GPTBot, ClaudeBot, PerplexityBot) v nekaj milisekundah ponudi zgoščen pregled ponudbe brez odvečne kode.';
      localizedProof = 'llms.txt AI modelom omogoča natančno branje strukture spletne strani brez napačnih povezav ali halucinacij.';
      break;

    case 'crawlability':
      localizedTitle = 'Optimizirajte robots.txt za AI agente in sitemap.xml';
      localizedAction = 'Zagotovite, da robots.txt ne blokira AI iskalnih pajkov (GPTBot, ClaudeBot, PerplexityBot, Google-Extended) ter da vsebuje točno lokacijo sitemap.xml.';
      localizedProof = 'AI iskalniki ne morejo citirati vsebin, če jim robots.txt prepoveduje indeksiranje.';
      break;

    case 'direct_answer':
      localizedTitle = `Formulirajte neposreden odgovor (BLUF) za ${brandName}`;
      localizedAction = 'Na vrh vstopne strani umestite jasen, 45–60 besed dolg odgovor, ki točno pove: kaj ponujate, komu je namenjeno in kje se nahajate.';
      localizedProof = 'AI iskalniki črpajo odgovore neposredno iz strani z jasnimi vprašanji in takojšnjimi odgovori.';
      break;

    case 'answer_readiness':
      localizedTitle = 'Vzpostavite sekcijo Pogosta vprašanja (FAQ) z označbami';
      localizedAction = 'Dodajte vprašanja strank kot semantične H3 naslove z neposrednimi odgovori (50–70 besed). Vključite FAQPage Schema.org markup.';
      localizedProof = 'AI iskalniki črpajo odgovore neposredno iz strani z jasnimi vprašanji in takojšnjimi odgovori.';
      break;

    case 'source_attribution':
      localizedTitle = 'Povežite se z uradnimi slovenskimi viri (AJPES, OZS, .gov.si)';
      localizedAction = 'V nogo ali na stran O nas dodajte reference na uradne slovenske registre (AJPES, Obrtno-podjetniška zbornica ali pristojno ministrstvo).';
      localizedProof = 'Povezave na avtoritativne domene povečajo verjetnost citiranja za več kot +115% pri manjših spletnih straneh.';
      break;

    case 'citability':
      localizedTitle = 'Objavite strukturirano primerjalno tabelo ali cenovni okvir';
      localizedAction = 'Pretvorite dolge odstavke v pregledno HTML tabelo s specifikacijami in časovnimi okviri storitev. AI modeli tabelarične podatke citirajo do 3-krat pogosteje.';
      localizedProof = 'LLM modeli bistveno pogosteje navedejo podatke, ki so predstavljeni v tabelah.';
      break;

    case 'understandability':
      localizedTitle = 'Uredite semantično hierarhijo spletne strani (H1 -> H2 -> H3)';
      localizedAction = 'Poskrbite za natanko en primarni H1 naslov, ki vključuje dejavnost in lokacijo, ter logično strukturirane H2 podnaslove.';
      localizedProof = 'AI modeli bolje razumejo in natančneje citirajo vsebino z urejeno semantično zgradbo.';
      break;
  }

  if (localizedBeforeAfter) {
    let before = localizedBeforeAfter.before;
    let after = localizedBeforeAfter.after;
    if (/No Schema\.org structured data detected/i.test(before)) {
      before = before.replace(/No Schema\.org structured data detected/i, 'Ni zaznanih Schema.org strukturiranih podatkov');
    }
    if (/No certifications, licenses, or links/i.test(before)) {
      before = 'Ni navedenih certifikatov, licenc ali povezav do uradnih registrov zaupanja.';
    }
    if (/Brief introductory content with only a few generic paragraphs/i.test(before)) {
      before = 'Kratka predstavitvena vsebina z zgolj nekaj splošnimi odstavki brez zadostne globine.';
    }
    if (/Site relied solely on passive search crawler discovery/i.test(before)) {
      before = 'Spletna stran se zanaša le na pasivno indeksiranje, kar povzroča zamude v AI iskalnikih.';
    }
    if (/Prominently displayed accreditations/i.test(after)) {
      after = 'Jasno izpostavljeni certifikati, registrska številka, bonitetna ocena in preverjeni kontaktni podatki.';
    }
    if (/Comprehensive service overview/i.test(after)) {
      after = 'Izčrpna predstavitev storitev (> 650 besed) s tehničnimi podrobnostmi, fazami sodelovanja in odgovori za naročnike.';
    }
    if (/Active multi-engine indexing verified/i.test(after)) {
      after = 'Aktivno večmotorno indeksiranje z vpisom v Google Search Console, Bing Webmaster Tools in protokolom IndexNow.';
    }
    localizedBeforeAfter = { before, after };
  }

  return {
    ...item,
    title: localizedTitle,
    action: localizedAction,
    proof: localizedProof,
    beforeAfter: localizedBeforeAfter,
  };
}

export function ActionPlanStudio({ actionPlan: rawActionPlan, onOpenExport, onOpenOptimizer, brandName = 'Znamka', locale }: ActionPlanStudioProps) {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(0);
  const [taskStatuses, setTaskStatuses] = useState<Record<number, TaskStatus>>({});
  const [copiedDevMd, setCopiedDevMd] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const { lang } = useTranslation();
  const isEn = lang === 'en' && locale === 'en';

  const actionPlan = useMemo(() => {
    if (isEn) return rawActionPlan;
    return rawActionPlan.map((item) => localizeActionFix(item, brandName));
  }, [rawActionPlan, isEn, brandName]);

  const totalGain = actionPlan.reduce((acc, curr) => acc + (curr.impactPoints || 0), 0);

  const handleCopyCode = (idx: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2000);
  };

  const handleCopyEmailDraft = () => {
    const lines = isEn
      ? [
          `Hi,`,
          ``,
          `Following a GEO audit of our brand (${brandName}) across generative AI engines (ChatGPT, Gemini, Perplexity), here is our prioritized implementation roadmap:`,
          ``,
          ...actionPlan.map((item, idx) => {
            return `${idx + 1}. ${item.title} (Effort: ${getEffortLabel(item.effort).text})\nAction: ${item.action}\nWhy it matters: ${item.proof}\n${item.codeSnippet ? `Implementation Code:\n${item.codeSnippet}\n` : ''}`;
          }),
          ``,
          `Please confirm when these updates can be deployed.`,
          `Best regards,`,
          `${brandName}`,
        ]
      : [
          `Pozdravljeni,`,
          ``,
          `Po pregledu vidnosti našega podjetja (${brandName}) v umetni inteligenci (ChatGPT, Gemini, Perplexity) smo pripravili seznam priporočenih izboljšav za našo spletno stran:`,
          ``,
          ...actionPlan.map((item, idx) => {
            return `${idx + 1}. ${item.title} (Zahtevnost: ${getEffortLabel(item.effort).text})\nNavodilo: ${item.action}\nZakaj je to pomembno: ${item.proof}\n${item.codeSnippet ? `Koda za vnos:\n${item.codeSnippet}\n` : ''}`;
          }),
          ``,
          `Prosim za potrditev, kdaj bi lahko te spremembe vnesli na spletno stran.`,
          `Lep pozdrav,`,
          `${brandName}`,
        ];

    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2500);
  };

  const toggleTaskStatus = (idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const current = taskStatuses[idx] || 'todo';
    const next: TaskStatus = current === 'todo' ? 'in_progress' : current === 'in_progress' ? 'done' : 'todo';
    setTaskStatuses((prev) => ({ ...prev, [idx]: next }));
  };

  const getStatusBadge = (status: TaskStatus) => {
    switch (status) {
      case 'in_progress':
        return {
          label: isEn ? 'In Progress' : 'V teku',
          color: 'bg-amber-500/10 text-amber-700  border-amber-500/20',
          icon: <Clock className="w-3 h-3" />,
        };
      case 'done':
        return {
          label: isEn ? 'Done' : 'Opravljeno',
          color: 'bg-emerald-500/10 text-emerald-700  border-emerald-500/20',
          icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />,
        };
      default:
        return {
          label: isEn ? 'New' : 'Novo',
          color: 'bg-zinc-100  text-zinc-600  border-zinc-200 ',
          icon: <Circle className="w-3 h-3" />,
        };
    }
  };

  const handleExportJiraCsv = () => {
    const headers = ['Issue Type', 'Summary', 'Description', 'Priority', 'Effort', 'Category', 'Code Snippet'];
    const rows = actionPlan.map((item, idx) => {
      const escape = (str: string) => `"${(str || '').replace(/"/g, '""')}"`;
      return [
        'Task',
        escape(`[GEO] ${item.title}`),
        escape(`${item.action}\n\nRationale: ${item.proof}`),
        item.effort === 'low' ? 'High' : item.effort === 'medium' ? 'Medium' : 'Low',
        item.effort,
        item.category,
        escape(item.codeSnippet || ''),
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `geo-tasks-${brandName.toLowerCase().replace(/\s+/g, '-')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyDevMarkdown = () => {
    const mdLines = [
      `# ${isEn ? `Technical GEO Roadmap for Engineers • ${brandName}` : `Tehnične GEO Naloge za Razvijalce • ${brandName}`}`,
      `${isEn ? 'Estimated visibility gain:' : 'Predvideni skupni dvig vidnosti:'} +${Math.round(totalGain)} ${isEn ? 'pts' : 'točk'}\n`,
      ...actionPlan.map((item, idx) => {
        const status = taskStatuses[idx] || 'todo';
        const checkbox = status === 'done' ? '[x]' : '[ ]';
        return `## ${checkbox} ${idx + 1}. ${item.title} (+${item.impactPoints} ${isEn ? 'pts' : 'točk'})
- **${isEn ? 'Effort' : 'Zahtevnost'}**: ${item.effort}
- **${isEn ? 'Category' : 'Kategorija'}**: \`${item.category}\`
- **${isEn ? 'Action Item' : 'Navodilo za izvedbo'}**: ${item.action}
- **${isEn ? 'Rationale' : 'Zakaj je to pomembno'}**: ${item.proof}
${item.codeSnippet ? `\n\`\`\`html\n${item.codeSnippet}\n\`\`\`\n` : ''}
---`;
      }),
    ];

    navigator.clipboard.writeText(mdLines.join('\n'));
    setCopiedDevMd(true);
    setTimeout(() => setCopiedDevMd(false), 2500);
  };

  const getEffortLabel = (effort: string) => {
    switch (effort) {
      case 'low':
        return { text: isEn ? 'Easy' : 'Enostavno', color: 'text-emerald-600  bg-emerald-500/10 border-emerald-500/20' };
      case 'medium':
        return { text: isEn ? 'Medium' : 'Srednje', color: 'text-amber-600  bg-amber-500/10 border-amber-500/20' };
      default:
        return { text: isEn ? 'Hard' : 'Zahtevno', color: 'text-purple-600  bg-purple-500/10 border-purple-500/20' };
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="surface-card rounded-2xl border border-zinc-200/80  p-5 sm:p-6 space-y-4">
        {/* Header with Developer Handoff Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-zinc-100">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-base font-semibold text-zinc-900 flex items-center space-x-2 tracking-tight">
                <span>{isEn ? 'Recommended Actions for Higher LLM Citation' : 'Priporočeni ukrepi za boljšo uvrstitev'}</span>
              </h3>
              <div className="inline-flex items-center space-x-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 flex-shrink-0 shadow-2xs">
                <Zap className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isEn ? 'Predicted gain:' : 'Predvideni dvig:'}</span>
                <span className="font-bold font-mono">+{Math.round(totalGain)} {isEn ? 'pts' : 'točk'}</span>
              </div>
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              {isEn ? 'Prioritized content and technical optimizations with developer export.' : 'Prioritetne vsebinske in tehnične spremembe s statusi in izvozom za razvijalce ali skrbnika strani.'}
            </p>
          </div>

          {/* Dev Handoff Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
            <button
              type="button"
              onClick={handleCopyEmailDraft}
              aria-label={isEn ? 'Copy prepared email instructions for webmaster' : 'Kopiraj pripravljeno e-pošto z navodili za skrbnika strani'}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-zinc-950 bg-zinc-950 hover:bg-zinc-800 text-xs font-medium text-white shadow-2xs transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
              title={isEn ? 'Copy email with instructions for your webmaster' : 'Kopiraj pripravljeno e-pošto z vsemi navodili za vašega skrbnika spletne strani'}
            >
              {copiedEmail ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">{isEn ? 'Email copied!' : 'Email kopiran!'}</span>
                </>
              ) : (
                <>
                  <FileText className="w-3.5 h-3.5 text-white" />
                  <span>{isEn ? 'Email to Webmaster' : 'Pošlji skrbniku (Email)'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyDevMarkdown}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-zinc-200/90 bg-white hover:bg-zinc-100 text-xs font-semibold text-zinc-700 shadow-2xs transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
              title={isEn ? 'Copy formatted Markdown for developer (GitHub/Linear)' : 'Kopiraj formatiran Markdown za programerja (GitHub/Linear)'}
            >
              {copiedDevMd ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600">{isEn ? 'Copied!' : 'Kopirano!'}</span>
                </>
              ) : (
                <>
                  <FileText className="w-3.5 h-3.5 text-zinc-500" />
                  <span>{isEn ? 'Copy for Dev (MD)' : 'Kopiraj za programerja (MD)'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportJiraCsv}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-zinc-200/90 bg-white hover:bg-zinc-100 text-xs font-semibold text-zinc-700 shadow-2xs transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
              title={isEn ? 'Export tasks to CSV format for Jira or ClickUp' : 'Izvozi naloge v CSV format za Jira ali ClickUp'}
            >
              <Download className="w-3.5 h-3.5 text-zinc-500" />
              <span>{isEn ? 'Export CSV' : 'Izvozi CSV'}</span>
            </button>
          </div>
        </div>

        {/* List */}
        <div className="space-y-2.5">
          {actionPlan.map((item, idx) => {
            const isExpanded = expandedIdx === idx;
            const effort = getEffortLabel(item.effort);
            const status = taskStatuses[idx] || 'todo';
            const statusBadge = getStatusBadge(status);

            return (
              <div
                key={idx}
                className="border border-zinc-200/70  rounded-xl bg-white/70  overflow-hidden transition-all duration-200 hover:border-zinc-300 "
              >
                <div
                  onClick={() => setExpandedIdx(isExpanded ? null : idx)}
                  className="p-4 flex items-center justify-between cursor-pointer hover:bg-zinc-500/[0.03] transition-colors"
                >
                  <div className="flex items-center space-x-2.5 pr-2">
                    <button
                      type="button"
                      onClick={(e) => toggleTaskStatus(idx, e)}
                      className={`inline-flex items-center space-x-1 text-[10px] font-medium px-2 py-0.5 rounded-full border transition-colors cursor-pointer ${statusBadge.color}`}
                      title={isEn ? 'Click to change status (New ➔ In Progress ➔ Done)' : 'Klikni za spremembo statusa (Novo ➔ V teku ➔ Opravljeno)'}
                    >
                      {statusBadge.icon}
                      <span>{statusBadge.label}</span>
                    </button>

                    <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${effort.color}`}>
                      {effort.text}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-zinc-900 ">
                      {item.title}
                    </span>
                  </div>

                  <div className="flex items-center space-x-3 text-xs">
                    <span className="font-mono font-bold text-xs px-2.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600  border border-emerald-500/20">
                      +{item.impactPoints} {isEn ? 'pts' : 'točk'}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-zinc-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-zinc-400" />
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="p-4 pt-2 border-t border-zinc-100  bg-zinc-50/40  space-y-3.5 text-xs">
                    <p className="text-zinc-700  leading-relaxed text-xs sm:text-sm">
                      {item.action}
                    </p>

                    {item.proof && (
                      <div className="text-xs text-zinc-600  bg-zinc-100/70  p-3 rounded-lg border border-zinc-200/60 ">
                        <span className="font-bold text-zinc-900 ">{isEn ? 'Algorithmic rationale: ' : 'Strokovna utemeljitev: '}</span>
                        {item.proof}
                      </div>
                    )}

                    {/* Before / After */}
                    {item.beforeAfter && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                        <div className="p-3.5 rounded-xl bg-rose-500/[0.04] border border-rose-500/20 text-xs space-y-1.5">
                          <div className="flex items-center space-x-1.5 font-semibold text-rose-600  text-xs">
                            <XCircle className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>{isEn ? 'Current state (suboptimal):' : 'Trenutno stanje (manj učinkovito):'}</span>
                          </div>
                          <div className="text-zinc-600  leading-relaxed">
                            {item.beforeAfter.before}
                          </div>
                        </div>

                        <div className="p-3.5 rounded-xl bg-emerald-500/[0.04] border border-emerald-500/20 text-xs space-y-1.5">
                          <div className="flex items-center space-x-1.5 font-semibold text-emerald-600  text-xs">
                            <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>{isEn ? 'Recommended implementation:' : 'Priporočeno besedilo (visoka absorpcija):'}</span>
                          </div>
                          <div className="text-zinc-900  font-medium leading-relaxed">
                            {item.beforeAfter.after}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Code */}
                    {item.codeSnippet && (
                      <div className="relative rounded-xl bg-[#090a0d] text-zinc-200 p-3.5 pt-8 border border-white/[0.08] mt-2 font-mono">
                        <button
                          type="button"
                          onClick={() => handleCopyCode(idx, item.codeSnippet || '')}
                          className="absolute top-2 right-2 inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 text-[11px] font-sans border border-white/[0.08] transition-colors"
                        >
                          {copiedIdx === idx ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-400">{isEn ? 'Copied' : 'Kopirano'}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>{isEn ? 'Copy' : 'Kopiraj'}</span>
                            </>
                          )}
                        </button>
                        <pre className="font-mono text-xs overflow-x-auto whitespace-pre-wrap text-emerald-400/90">
                          <code>{item.codeSnippet}</code>
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}