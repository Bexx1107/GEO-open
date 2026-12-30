import { CrawlResult, CitationObservation, FactCheckClaim, FactCheckReport, SupportedEngine } from '../types';

export class FactChecker {
  static audit(
    paramsOrObs:
      | { crawlResult?: CrawlResult | null; observations?: CitationObservation[]; brandName: string }
      | CitationObservation[],
    maybeCrawl?: CrawlResult | null,
    maybeBrand?: string
  ): FactCheckReport {
    let crawlResult: CrawlResult | null | undefined;
    let observations: CitationObservation[] = [];
    let brandName = 'Podjetje';

    if (Array.isArray(paramsOrObs)) {
      observations = paramsOrObs;
      crawlResult = maybeCrawl;
      brandName = maybeBrand || 'Podjetje';
    } else if (paramsOrObs && typeof paramsOrObs === 'object') {
      crawlResult = paramsOrObs.crawlResult;
      observations = paramsOrObs.observations || [];
      brandName = paramsOrObs.brandName || 'Podjetje';
    }

    if (!crawlResult || !observations || observations.length === 0) {
      return {
        totalAudited: 0,
        verifiedCount: 0,
        unverifiedCount: 0,
        hallucinationCount: 0,
        accuracyScore: 100,
        claims: [],
        summary: 'Ni podatkov za revizijo dejstev.',
      };
    }

    const claims: FactCheckClaim[] = [];
    const title = crawlResult.pageTitle || (crawlResult as any).title || '';
    const metaDesc = crawlResult.metaDescription || '';
    const headingsText = Array.isArray(crawlResult.headings)
      ? crawlResult.headings.map((h: any) => (typeof h === 'string' ? h : h.text || '')).join(' ')
      : '';
    const paragraphsText = Array.isArray((crawlResult as any).paragraphs)
      ? (crawlResult as any).paragraphs.join(' ')
      : '';
    const deepText = crawlResult.deepContentText || '';
    const siteText = `${title} ${metaDesc} ${headingsText} ${paragraphsText} ${deepText}`.toLowerCase();

    // ─── 1. EXTRACT SITE GROUND TRUTHS ───
    const siteDelivery = this.extractSiteDelivery(siteText, crawlResult);
    const sitePayments = this.extractSitePayments(siteText);
    const siteWarranty = this.extractSiteWarranty(siteText);
    const siteLocations = this.extractSiteLocations(siteText, brandName);

    // ─── 2. AUDIT OBSERVATIONS ───
    const brandTokens = brandName.toLowerCase().split(/\s+/).filter((t) => t.length > 2);

    for (const obs of observations) {
      const text = obs.text || (obs as any).response || '';
      if (!text || text.trim().length === 0 || obs.status === 'empty') continue;
      const textLower = text.toLowerCase();

      // If neither prompt nor response mentions the brand, skip extracting brand-specific claims
      const promptLower = (obs.promptText || '').toLowerCase();
      const mentionsBrand =
        brandTokens.length === 0 ||
        brandTokens.some((bt) => textLower.includes(bt) || promptLower.includes(bt));
      if (!mentionsBrand) continue;

      const competitors = obs.competitorsFound || [];
      const hasCompetitorMention = competitors.some((c: any) => {
        const cName = typeof c === 'string' ? c : c?.name;
        return typeof cName === 'string' && cName.length > 0 && textLower.includes(cName.toLowerCase());
      });
      const isMultiEntity =
        hasCompetitorMention ||
        (brandTokens.some((bt) => textLower.includes(bt)) && /(?:###\s*\d|\d\.\s+[A-Z])/i.test(text));
      const requiredTokensForContext = isMultiEntity ? brandTokens : [];

      // Check Delivery claims (Slovenian + English) — require explicit shipping/delivery context, NOT bare "brezplačna platforma"
      const hasDeliveryKeyword =
        textLower.includes('dostav') ||
        textLower.includes('poštnin') ||
        textLower.includes('free shipping') ||
        textLower.includes('free delivery') ||
        /\bshipping\b/.test(textLower) ||
        /\bdelivery\b/.test(textLower);
      if (hasDeliveryKeyword) {
        const claimMatch = this.extractSnippetAround(
          text,
          ['dostav', 'poštnin', 'free shipping', 'free delivery', 'shipping', 'delivery'],
          requiredTokensForContext
        );
        if (claimMatch) {
          const isFreeClaim =
            /brezplačn(?:a|o|i)?\s+dostav/i.test(claimMatch) ||
            /brez\s+stroškov\s+dostave/i.test(claimMatch) ||
            /free\s+(?:shipping|delivery)/i.test(claimMatch);
          let status: 'verified' | 'unverified' | 'hallucination' = 'unverified';
          let explanation = '';

          if (isFreeClaim) {
            if (siteDelivery.hasFreeShipping) {
              status = 'verified';
              explanation = siteDelivery.threshold
                ? `Potrjeno na spletni strani: Brezplačna dostava ${siteDelivery.threshold}.`
                : 'Potrjeno na spletni strani: Trgovec ponuja brezplačno dostavo.';
            } else if (siteDelivery.explicitPaid) {
              status = 'hallucination';
              explanation = 'Zaznana halucinacija: Model trdi, da je dostava brezplačna, vendar spletna stran navaja plačljivo dostavo.';
            } else {
              status = 'unverified';
              explanation = 'Trditev modela o dostavi ni neposredno potrjena na vstopnih ali pregledanih podstraneh spletnega mesta.';
            }
          } else {
            status = siteDelivery.mentioned ? 'verified' : 'unverified';
            explanation = siteDelivery.mentioned
              ? 'Potrjeno: Spletna stran potrjuje pogoje dostave.'
              : 'Informacija o dostavi ni zabeležena v osnovni vsebini strani.';
          }

          claims.push({
            id: `fc_${obs.engine}_del_${claims.length}`,
            category: 'delivery',
            topic: 'Dostavni pogoji in stroški',
            engine: obs.engine,
            aiClaim: claimMatch,
            siteFact: siteDelivery.summary,
            status,
            confidence: 0.88,
            explanation,
          });
        }
      }

      // Check Payment / Installment claims (Slovenian + English) — word-boundary safe ("neobrokerjih" must NOT match "obrok")
      if (
        /(?:^|[^\p{L}])obrok(?:ov|ih|e|a|u)?(?=$|[^\p{L}])/iu.test(textLower) ||
        /(?:^|[^\p{L}])obročn/iu.test(textLower) ||
        textLower.includes('leanpay') ||
        /\binstallments?\b/i.test(textLower) ||
        /\bklarna\b/i.test(textLower) ||
        /\bpaypal\b/i.test(textLower)
      ) {
        const claimMatch = this.extractSnippetAround(
          text,
          ['obrok', 'obročn', 'leanpay', 'installment', 'klarna', 'paypal'],
          requiredTokensForContext
        );
        if (claimMatch) {
          const status = sitePayments.hasInstallments ? 'verified' : 'unverified';
          claims.push({
            id: `fc_${obs.engine}_pay_${claims.length}`,
            category: 'payments',
            topic: 'Obročno odplačevanje in financiranje',
            engine: obs.engine,
            aiClaim: claimMatch,
            siteFact: sitePayments.summary,
            status,
            confidence: 0.85,
            explanation: sitePayments.hasInstallments
              ? `Potrjeno: Spletna stran oglašuje možnost financiranja ali obrokov (${sitePayments.methods.join(', ') || 'financiranje'}).`
              : 'Na spletni strani nismo zaznali izrecnih pogojev za obroke.',
          });
        }
      }

      // Check Warranty & Returns (Slovenian + English)
      if (
        textLower.includes('garancij') ||
        textLower.includes('vračil') ||
        textLower.includes('reklamacij') ||
        textLower.includes('warranty') ||
        textLower.includes('guarantee') ||
        textLower.includes('return')
      ) {
        const claimMatch = this.extractSnippetAround(
          text,
          ['garancij', 'vračil', 'reklamacij', 'warranty', 'guarantee', 'return policy', 'returns'],
          requiredTokensForContext
        );
        if (claimMatch) {
          const status = siteWarranty.mentioned ? 'verified' : 'unverified';
          claims.push({
            id: `fc_${obs.engine}_war_${claims.length}`,
            category: 'warranty',
            topic: 'Garancija in pravica do vračila',
            engine: obs.engine,
            aiClaim: claimMatch,
            siteFact: siteWarranty.summary,
            status,
            confidence: 0.86,
            explanation: siteWarranty.mentioned
              ? 'Potrjeno: Spletna stran navaja garancijske pogoje ali politiko vračil.'
              : 'Podatek o garanciji ni izrecno specificiran na pregledanih straneh.',
          });
        }
      }

      // Check Physical Stores / Locations (Slovenian + English)
      if (
        textLower.includes('poslovalnic') ||
        textLower.includes('salon') ||
        textLower.includes('trgovin') ||
        textLower.includes('btc') ||
        textLower.includes('store') ||
        textLower.includes('showroom') ||
        textLower.includes('headquarters') ||
        textLower.includes('location')
      ) {
        const claimMatch = this.extractSnippetAround(
          text,
          ['poslovalnic', 'salon', 'btc', 'lokacij', 'store', 'showroom', 'headquarters', 'location'],
          requiredTokensForContext
        );
        if (claimMatch) {
          const status = siteLocations.hasPhysical ? 'verified' : 'unverified';
          claims.push({
            id: `fc_${obs.engine}_loc_${claims.length}`,
            category: 'locations',
            topic: 'Poslovalnice in uradne lokacije',
            engine: obs.engine,
            aiClaim: claimMatch,
            siteFact: siteLocations.summary,
            status,
            confidence: 0.9,
            explanation: siteLocations.hasPhysical
              ? 'Potrjeno: Spletno mesto potrjuje obstoj fizičnih poslovalnic ali uradnega naslova.'
              : 'Na pregledanih straneh ni izrecno izpostavljenih fizičnih lokacij ali naslovov.',
          });
        }
      }
    }

    // Deduplicate claims by category, engine, and status (e.g., 1 Delivery insight per engine)
    const uniqueClaims: FactCheckClaim[] = [];
    const seen = new Set<string>();
    for (const c of claims) {
      const key = `${c.category}_${c.engine}_${c.status}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueClaims.push(c);
      }
    }

    const verifiedCount = uniqueClaims.filter((c) => c.status === 'verified').length;
    const hallucinationCount = uniqueClaims.filter((c) => c.status === 'hallucination').length;
    const unverifiedCount = uniqueClaims.filter((c) => c.status === 'unverified').length;

    const totalEvaluated = verifiedCount + hallucinationCount + unverifiedCount;
    const accuracyScore = totalEvaluated > 0
      ? Math.round(((verifiedCount + unverifiedCount * 0.7) / (verifiedCount + hallucinationCount * 3 + unverifiedCount * 0.7)) * 100)
      : 100;

    let summary = `Detektor dejstev: AI modeli si niso izmislili nobenih neresničnih podatkov o podjetju ${brandName}.`;
    if (hallucinationCount > 0) {
      summary = `Pozor: Zaznana so ${hallucinationCount} odstopanja (izmišljeni podatki), kjer AI modeli navajajo neresnične pogoje glede na vašo spletno stran. Priporočamo dodajanje jasnih podatkov na stran.`;
    } else if (unverifiedCount > 0 && verifiedCount > 0) {
      summary = `Odlično: AI nima nobenih izmišljenih podatkov (0 halucinacij). ${verifiedCount} ključnih dejstev je potrjenih, za ${unverifiedCount} možnosti pa priporočamo bolj izpostavljene podatke na spletni strani za še večjo natančnost AI odgovorov.`;
    } else if (verifiedCount > 0) {
      summary = `Odlično: Vse ključne navedbe AI modelov (pogoji, lokacije, ponudba) so 100% potrjene z vsebino vaše spletne strani (0 halucinacij).`;
    } else if (unverifiedCount > 0) {
      summary = `AI modeli si niso izmislili podatkov (0 halucinacij). Za ${unverifiedCount} informacij priporočamo, da jih podrobneje opišete na strani, da bodo AI iskalniki natančneje seznanjeni z vašo ponudbo.`;
    }

    return {
      totalAudited: totalEvaluated,
      verifiedCount,
      unverifiedCount,
      hallucinationCount,
      accuracyScore: Math.min(100, Math.max(0, accuracyScore)),
      claims: uniqueClaims.slice(0, 10),
      summary,
    };
  }

  private static extractSnippetAround(text: string, keywords: string[], brandTokens: string[] = []): string | null {
    const lower = text.toLowerCase();
    for (const kw of keywords) {
      let searchFrom = 0;
      while (searchFrom < lower.length) {
        const idx = lower.indexOf(kw, searchFrom);
        if (idx === -1) break;
        searchFrom = idx + kw.length;

        // Avoid substring false positives like "obrok" inside "neobrokerjih"
        if (kw === 'obrok' && idx > 0 && /\p{L}/u.test(lower[idx - 1])) {
          continue;
        }

        // Find sentence/line boundary and cap window at 220 chars
        const prevDot = text.lastIndexOf('.', idx);
        const prevNl = text.lastIndexOf('\n', idx);
        const rawStart = Math.max(0, Math.max(prevDot, prevNl) + 1);
        const start = idx - rawStart > 120 ? Math.max(rawStart, idx - 100) : rawStart;

        const nextDot = text.indexOf('.', idx + kw.length);
        const nextNl = text.indexOf('\n', idx + kw.length);
        const naturalEnd = nextDot === -1 ? nextNl : nextNl === -1 ? nextDot : Math.min(nextDot, nextNl);
        let end = naturalEnd === -1 ? Math.min(text.length, idx + 120) : naturalEnd;
        if (end - start > 220) end = Math.min(text.length, start + 220);

        const snippet = text.slice(start, end).trim().replace(/[\r\n]+/g, ' ');

        if (snippet.length > 20) {
          // If brand tokens exist, verify the snippet or immediate section/heading relates to the brand
          if (brandTokens.length > 0) {
            const snippetLower = snippet.toLowerCase();
            const hasBrandInSnippet = brandTokens.some((bt) => snippetLower.includes(bt));
            if (!hasBrandInSnippet) {
              const blockStart = Math.max(0, text.lastIndexOf('\n', idx));
              const blockEnd = text.indexOf('\n', idx) === -1 ? text.length : text.indexOf('\n', idx);
              const currentLine = text.slice(blockStart, blockEnd).toLowerCase();

              const contextBefore = text.slice(Math.max(0, idx - 250), idx).toLowerCase();
              const lastHeaderOrBulletMatch = contextBefore.match(/(?:###|\n\s*\d+[\.\)])\s*([^\n\r]+)/g);
              const immediateHeading = lastHeaderOrBulletMatch
                ? lastHeaderOrBulletMatch[lastHeaderOrBulletMatch.length - 1]
                : '';

              const hasBrandInLineOrHeading =
                brandTokens.some((bt) => currentLine.includes(bt)) ||
                brandTokens.some((bt) => immediateHeading.includes(bt));

              if (!hasBrandInLineOrHeading) {
                // Belonged to another competitor/entity; skip
                continue;
              }
            }
          }
          return `»...${snippet}...«`;
        }
      }
    }
    return null;
  }

  private static extractSiteDelivery(text: string, crawl: CrawlResult): { hasFreeShipping: boolean; threshold: string | null; explicitPaid: boolean; mentioned: boolean; summary: string } {
    const hasFree =
      /brezplačn(?:a|o|i)?\s+dostav/i.test(text) ||
      /brezplačna\s+poštnina/i.test(text) ||
      /free\s+(?:shipping|delivery)/i.test(text);
    const thresholdMatch = text.match(/(?:brezplačn[a-z]*\s+dostav[a-z]*|free\s+shipping)\s+(?:nad|od|over|above|from)?\s*(?:€|\$|eur|usd)?\s*(\d+)\s*(?:€|\$|eur|usd)?/i);
    const explicitPaid = /dostav[a-z]*\s+se\s+obračuna|poštnin[a-z]*\s+znaša|shipping\s+(?:fee|cost|charge)/i.test(text);

    let summary = 'Na spletni strani ni izrecno navedenih pogojev dostave.';
    if (thresholdMatch) {
      summary = `Spletna stran navaja: Brezplačna dostava nad ${thresholdMatch[1]} €.`;
    } else if (hasFree) {
      summary = 'Spletna stran oglašuje brezplačno dostavo.';
    } else if (explicitPaid) {
      summary = 'Spletna stran navaja plačljivo dostavo.';
    }

    return {
      hasFreeShipping: hasFree,
      threshold: thresholdMatch ? `nad ${thresholdMatch[1]} €` : null,
      explicitPaid,
      mentioned: hasFree || explicitPaid || text.includes('dostav') || text.includes('shipping') || text.includes('delivery'),
      summary,
    };
  }

  private static extractSitePayments(text: string): { hasInstallments: boolean; methods: string[]; summary: string } {
    const methods: string[] = [];
    if (text.includes('leanpay')) methods.push('Leanpay');
    if (text.includes('diners')) methods.push('Diners');
    if (text.includes('klarna')) methods.push('Klarna');
    if (text.includes('paypal')) methods.push('PayPal');
    if (/nakup\s+na\s+obroke|obročno|installments?|pay\s+in\s+\d/i.test(text)) methods.push('Obroki');
    if (text.includes('kartic') || text.includes('credit card')) methods.push('Plačilne kartice');

    return {
      hasInstallments: methods.length > 0 || /obrok|installment/i.test(text),
      methods,
      summary: methods.length > 0
        ? `Zaznani načini plačila na strani: ${methods.join(', ')}.`
        : 'Na strani nismo zaznali podrobnih pogojev financiranja.',
    };
  }

  private static extractSiteWarranty(text: string): { mentioned: boolean; summary: string } {
    const hasWarranty =
      /garancij[a-z]*/i.test(text) ||
      /vračil[a-z]*\s+v\s+\d+\s+dneh/i.test(text) ||
      /warranty|guarantee|\d+[\s-]day\s+returns?/i.test(text);
    return {
      mentioned: hasWarranty,
      summary: hasWarranty
        ? 'Spletna stran vsebuje informacije o garanciji ali pravici do vračila.'
        : 'Na strani ni izrecnih podatkov o garancijskih rokih.',
    };
  }

  private static extractSiteLocations(text: string, brandName: string): { hasPhysical: boolean; summary: string } {
    const hasPhysical =
      /poslovalnic|saloni?|trgovin[a-z]*\s+v\s+(?:ljubljan|maribor|celj|kopr|btc)|prevzem\s+v\s+trgovini|store\s+locations?|showrooms?|our\s+stores/i.test(text);
    return {
      hasPhysical,
      summary: hasPhysical
        ? 'Potrjeno: Zaznane uradne poslovalnice oziroma fizični naslovi.'
        : 'Spletna stran deluje predvsem kot digitalna / spletna trgovina.',
    };
  }
}
