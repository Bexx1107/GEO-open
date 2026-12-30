import { AIResponse, CitationObservation, SupportedEngine } from '../types';
import { getLocale } from '../locales';
import { isExternalWebCitation } from '../analytics/aggregate';
import { extractProviderPositionFromText, findBrandMatchIndex, matchesBrandText } from './position-extractor';

export class ResponseParser {
  private brandName: string;
  private cleanDomain: string;
  private localeCode: string;

  constructor(brandName: string, brandUrl: string, localeCode: string = 'sl') {
    this.brandName = brandName.trim();
    this.cleanDomain = brandUrl
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\/.*$/, '')
      .trim();
    this.localeCode = localeCode;
  }

  parse(aiResponse: AIResponse, intent: string = 'commercial'): CitationObservation {
    const locale = getLocale(this.localeCode);
    const text = aiResponse.text || '';
    const textLower = text.toLowerCase();

    // If API failed or was empty, record as not measurable
    if (aiResponse.status === 'missing_key' || aiResponse.status === 'api_error' || !text.trim()) {
      return {
        engine: aiResponse.engine,
        promptText: aiResponse.prompt,
        intent,
        cited: false,
        isSourceCitation: false,
        position: null,
        citationType: null,
        sentiment: 'neutral',
        detectionReason: `Engine status: ${aiResponse.status}`,
        confidence: 0,
        matchedSpan: null,
        hedgePhraseFound: null,
        status: aiResponse.status,
        model: aiResponse.model,
        isOrganicFallback: Boolean(aiResponse.isOrganicFallback),
        text: '',
        competitorsFound: [],
        citedSources: [],
      };
    }

    // When Google Search did not show an AI Overview and fell back to organic snippets,
    // never count regular Google organic snippets as an AI brand recommendation.
    if (aiResponse.isOrganicFallback) {
      return {
        engine: aiResponse.engine,
        promptText: aiResponse.prompt,
        intent,
        cited: false,
        isSourceCitation: false,
        position: null,
        citationType: null,
        sentiment: 'neutral',
        detectionReason: 'Google za to poizvedbo ni prikazal AI Overview odgovora (spodaj so le klasični organski Google rezultati).',
        confidence: 0,
        matchedSpan: null,
        hedgePhraseFound: null,
        status: aiResponse.status,
        model: aiResponse.model,
        isOrganicFallback: true,
        text,
        competitorsFound: [],
        citedSources: this.extractCitedSources(text, aiResponse.citations),
      };
    }

    const brandRegexSafe = this.brandName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const domainRegex = new RegExp(`\\b${this.cleanDomain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');

    const brandMentioned = matchesBrandText(text, this.brandName);
    const domainMentioned = domainRegex.test(text);
    const urlInCitations = aiResponse.citations.some((c) =>
      c.toLowerCase().includes(this.cleanDomain)
    );

    const hasOccurrence = brandMentioned || domainMentioned || urlInCitations;

    // Check for query echo (brand only occurs where the prompt is echoed)
    const isEcho = this.isQueryEcho(text, brandRegexSafe, aiResponse.prompt);

    // Check for hedge phrases only when they actually appear near the audited brand/domain
    // (generic disclaimers like "cene ne morem potrditi" when brand is unmentioned are not brand uncertainty)
    const matchedHedge = this.findBrandScopedHedge(
      textLower,
      locale.hedgePhrases,
      brandRegexSafe
    );

    // Check false mention patterns (e.g. "ne poznam Acme")
    let isFalseMention = false;
    const patterns = locale.falseMentionPatterns(brandRegexSafe);
    for (const p of patterns) {
      if (p.test(text)) {
        isFalseMention = true;
        break;
      }
    }

    // Check if brand is cited in context of "lack of data" / "ni podatka v rezultatih"
    const lackOfDataNearBrand = () => {
      const bIdx = findBrandMatchIndex(text, this.brandName);
      if (bIdx === -1) return false;
      const window = textLower.slice(Math.max(0, bIdx - 150), Math.min(textLower.length, bIdx + 200));
      return (
        window.includes('ni podatka v rezultatih') ||
        window.includes('ni podatkov') ||
        window.includes('ne morem potrditi') ||
        window.includes('ni mogoče dokazati') ||
        window.includes('brez podatkov') ||
        window.includes('nimam podatkov')
      );
    };

    // Determine cited status
    let cited = false;
    let detectionReason = 'No brand mention or link found';
    let confidence = 0.9;

    if (hasOccurrence) {
      if (isEcho) {
        cited = false;
        detectionReason = 'Brand appears only in query echo';
        confidence = 0.85;
      } else if (isFalseMention) {
        cited = false;
        detectionReason = `False mention pattern matched: AI explicit negation`;
        confidence = 0.95;
      } else if (lackOfDataNearBrand()) {
        cited = false;
        detectionReason = `Model navaja pomanjkanje podatkov za priporočilo znamke`;
        confidence = 0.9;
      } else if (matchedHedge && !urlInCitations && !domainMentioned) {
        cited = false;
        detectionReason = `Hedge phrase detected: "${matchedHedge}" (AI lacked data)`;
        confidence = 0.8;
      } else {
        cited = true;
        detectionReason = urlInCitations
          ? 'Explicit source citation link verified'
          : domainMentioned
          ? 'Domain URL cited in response'
          : 'Brand entity recommended in text';
        confidence = urlInCitations ? 1.0 : domainMentioned ? 0.95 : 0.85;
      }
    }

    // Calculate semantic rank position (1st, 2nd, 3rd) — null if unranked prose
    let position: number | null = null;
    if (cited) {
      position = this.calculatePosition(text, brandRegexSafe);
    }

    // Citation type: absorbed (in-depth explanation) vs mentioned (quick listing)
    let citationType: 'absorbed' | 'mentioned' | null = null;
    if (cited) {
      const matchIndex = findBrandMatchIndex(text, this.brandName);
      const snippet = matchIndex !== -1 ? text.slice(Math.max(0, matchIndex - 50), matchIndex + 250) : '';
      citationType = snippet.length > 180 ? 'absorbed' : 'mentioned';
    }

    // Sentiment analysis
    let sentiment: 'positive' | 'neutral' | 'negative' = 'neutral';
    if (cited) {
      const positiveHits = locale.positiveWords.filter((w) => textLower.includes(w)).length;
      const negativeHits = locale.negativeWords.filter((w) => textLower.includes(w)).length;
      if (positiveHits > negativeHits) sentiment = 'positive';
      else if (negativeHits > positiveHits) sentiment = 'negative';
    }

    // Find matched span for UI highlight
    let matchedSpan: string | null = null;
    if (hasOccurrence) {
      const idx = findBrandMatchIndex(text, this.brandName);
      if (idx !== -1) {
        const start = Math.max(0, text.lastIndexOf('.', idx) + 1);
        const endIdx = text.indexOf('.', idx + this.brandName.length);
        const end = endIdx === -1 ? text.length : endIdx + 1;
        matchedSpan = text.slice(start, end).trim();
      } else if (domainMentioned) {
        const dIdx = textLower.indexOf(this.cleanDomain);
        matchedSpan = text.slice(Math.max(0, dIdx - 30), dIdx + this.cleanDomain.length + 50).trim();
      }
    }

    // Extract all cited sources (from API citations array, markdown links, and URLs in text)
    const citedSources = this.extractCitedSources(text, aiResponse.citations);

    // Extract competitors recommended in the response
    const competitorsFound = this.extractCompetitors(text);

    // Is it a true source citation (direct URL / citation chip) or just text mention?
    const hasDomainMarkdownLink = new RegExp(`\\[[^\\]]*\\]\\(https?:\\/\\/[^\\)]*${this.cleanDomain}[^\\)]*\\)`, 'i').test(text);
    const isSourceCitation = urlInCitations || domainMentioned || hasDomainMarkdownLink;

    return {
      engine: aiResponse.engine,
      promptText: aiResponse.prompt,
      intent,
      cited,
      isSourceCitation: cited && isSourceCitation,
      position,
      citationType,
      sentiment,
      detectionReason,
      confidence,
      matchedSpan,
      hedgePhraseFound: matchedHedge,
      status: aiResponse.status,
      model: aiResponse.model,
      isOrganicFallback: false,
      text,
      competitorsFound,
      citedSources,
    };
  }

  private extractCitedSources(text: string, apiCitations: string[] = []): string[] {
    const sourcesSet = new Set<string>();

    // 1. Add API citations
    for (const c of apiCitations) {
      if (c && typeof c === 'string' && c.startsWith('http') && isExternalWebCitation(c)) {
        sourcesSet.add(c.trim());
      }
    }

    // 2. Add Markdown link URLs
    const mdRegex = /\[([^\]]+)\]\((https?:\/\/[^\s\)]+)\)/g;
    let match: RegExpExecArray | null;
    while ((match = mdRegex.exec(text)) !== null) {
      const url = match[2].trim();
      if (isExternalWebCitation(url)) {
        sourcesSet.add(url);
      }
    }

    // 3. Add plain URLs in text
    const urlRegex = /https?:\/\/[a-zA-Z0-9\-\.]+\.[a-zA-Z]{2,}(?:\/[^\s\)\"\'<>]*)?/g;
    while ((match = urlRegex.exec(text)) !== null) {
      const clean = match[0].replace(/[\.,;:!\?]+$/, '');
      if (isExternalWebCitation(clean)) {
        sourcesSet.add(clean);
      }
    }

    return Array.from(sourcesSet);
  }

  private extractCompetitors(text: string): { name: string; position: number; domain?: string }[] {
    const competitors: { name: string; position: number; domain?: string }[] = [];
    const seenNames = new Set<string>();
    const brandLower = this.brandName.toLowerCase();
    const domainLower = this.cleanDomain.toLowerCase();

    const ignoredHeaders = new Set([
      'pregled', 'zaključek', 'uvod', 'priporočila', 'priporočilo', 'primerjava',
      'nasvet', 'nasveti', 'opozorilo', 'vir', 'viri', 'viri podatkov', 'vir podatkov',
      'uporabljeni viri', 'citirani viri', 'dodatni viri', 'zunanji viri', 'viri informacij',
      'cenovni razred', 'prednosti', 'slabosti', 'overview', 'conclusion', 'introduction',
      'summary', 'recommendations', 'recommendation', 'sources', 'data sources', 'source',
      'faq', 'vprašanja', 'odgovori', 'merila', 'kriteriji', 'ključni dejavniki', 'pomembno',
      'opomba', 'opombe', 'izbira', 'podatki', 'rezultati', 'položaj v panogi', 'položaj',
      'status', 'pregled ponudnika', 'alternativni ponudniki', 'alternativa', 'primerjava vodilnih',
      'spletna prisotnost', 'reputacija', 'mnenja', 'ocene', 'ocene strank', 'ocene uporabnikov',
      'zgodovina', 'kontakt', 'kontaktni podatki', 'reference', 'zaključna ocena', 'reference in viri',
      'povezave', 'koristne povezave', 'disclaimer', 'opombe k virom', 'seznam ponudnikov',
      'cena', 'cene', 'hitrost', 'hitrost razvoja', 'lastništvo', 'lastništvo kode', 'podpora',
      'podpora po zagonu', 'kakovost', 'zanesljivost', 'varnost', 'garancija', 'vzdrževanje',
      'storitve', 'ponudba', 'roki', 'rok', 'proračun', 'stroški', 'dejavniki', 'kriterij',
      'ponudnik', 'ponudniki', 'razvijalec', 'razvijalci', 'agencija', 'agencije', 'podjetje',
      'price', 'pricing', 'cost', 'costs', 'speed', 'code ownership', 'support', 'quality',
      'reliability', 'timeline', 'budget', 'portfolio', 'features', 'criteria',
      'rešitev', 'rešitve', 'prednost', 'prednosti', 'slabost', 'slabosti',
      'moje praktično priporočilo', 'praktično priporočilo', 'priporočljivi ponudniki',
      'priporočeni ponudniki', 'priporočilo glede na uporabo', 'priporočilo glede na vrsto projekta',
      'kaj priporočam za slovenski trg', 'področje', 'storitve po meri', 'razvoj',
      'namenske rešitve', 'rešitve po meri', 'merila za izbor izvajalca',
      'popis trenutnega sistema', 'temeljito preverite reference'
    ]);

    const lines = text.split('\n');
    let itemNumber = 0;

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      const lowerLine = trimmed.toLowerCase();

      // Skip markdown table headers and divider rows
      if (lowerLine.startsWith('|') && (lowerLine.includes('---|') || lowerLine.includes('ponudnik') || lowerLine.includes('cena') || lowerLine.includes('kriterij') || lowerLine.includes('rešitev') || lowerLine.includes('prednost') || lowerLine.includes('omejitev') || lowerLine.includes('opis') || lowerLine.includes('najprimernejša'))) {
        continue;
      }
      // Skip lines that are clearly source attributions, footnotes, or link lists
      if (
        lowerLine.startsWith('*viri') ||
        lowerLine.startsWith('* viri') ||
        lowerLine.startsWith('- viri') ||
        lowerLine.startsWith('**viri') ||
        lowerLine.startsWith('viri:') ||
        lowerLine.startsWith('vir:') ||
        lowerLine.startsWith('viri podatkov') ||
        lowerLine.startsWith('vir podatkov') ||
        lowerLine.startsWith('uporabljeni viri') ||
        lowerLine.startsWith('citirani viri') ||
        lowerLine.startsWith('*reference') ||
        lowerLine.startsWith('* reference') ||
        lowerLine.startsWith('- reference') ||
        lowerLine.startsWith('**reference') ||
        lowerLine.startsWith('*sources') ||
        lowerLine.startsWith('* sources') ||
        lowerLine.startsWith('sources:') ||
        lowerLine.startsWith('data sources:') ||
        lowerLine.includes('viri podatkov:') ||
        lowerLine.includes('viri:') ||
        (lowerLine.match(/\[[^\]]+\]\([^\)]+\)/g) || []).length >= 2
      ) {
        continue;
      }

      let candidateName = '';
      let position = 0;
      let lineDomain: string | undefined;

      // Extract domain in line if any
      const domainMatch = trimmed.match(/https?:\/\/(?:www\.)?([a-zA-Z0-9\-\.]+\.[a-zA-Z]{2,})/);
      if (domainMatch) {
        lineDomain = domainMatch[1];
      }

      // Pattern 1: Numbered list "1. **Entity Name** - description" or "1. Entity Name (url)"
      const numMatch = trimmed.match(/^(\d+)[\.\)]\s*(?:\*\*)?([^*:\-\(\n]+?)(?:\*\*)?(?:\s*[\:\-\(]|$)(.*)/);
      if (numMatch) {
        itemNumber = parseInt(numMatch[1], 10);
        candidateName = numMatch[2].trim();
        position = itemNumber;
      } else {
        // Pattern 2: Bullet item "- **Entity Name**: desc"
        const bulletMatch = trimmed.match(/^[\*\-\•]\s*(?:\*\*)?([^*:\-\(\n]{3,40}?)(?:\*\*)?(?:\s*[\:\-\(])(.*)/);
        if (bulletMatch) {
          itemNumber++;
          candidateName = bulletMatch[1].trim();
          position = itemNumber;
        } else {
          // Pattern 3: Heading "### 1. Entity Name" or "### Entity Name"
          const headingMatch = trimmed.match(/^###?\s*(?:\d+[\.\)]\s*)?(?:\*\*)?([^*:\-\(\n]{3,40}?)(?:\*\*)?$/);
          if (headingMatch) {
            itemNumber++;
            candidateName = headingMatch[1].trim();
            position = itemNumber;
          } else {
            // Pattern 4: Markdown comparison table row "| Entity Name | ... |"
            const tableRowMatch = trimmed.match(/^\|\s*(?:\*\*)?([^\|*:\-\n]{2,40}?)(?:\*\*)?\s*\|/);
            if (tableRowMatch) {
              const rawCell = tableRowMatch[1].trim();
              if (
                rawCell &&
                !/^(ponudnik|trgovec|podjetje|ime|znamka|provider|company|brand|name|možnost|kategorija|storitve|kriterij|rang|lestvica|rešitev|rešitve|prednost|prednosti|slabost|slabosti|izbira|opis|primer|primeri|možnosti|solution|solutions|omejitve|opombe|glavne prednosti|najprimernejša za)$/i.test(rawCell) &&
                !rawCell.includes('---')
              ) {
                itemNumber++;
                candidateName = rawCell;
                position = itemNumber;
              }
            }
          }
        }
      }

      if (!candidateName) continue;

      // Clean candidate name (strip bullets, markdown bold/hashes, and numbered list prefixes like '1. ')
      candidateName = candidateName
        .replace(/^[#\*\-\•\s]+/, '')
        .replace(/^(\d+[\.\)]\s*)+/, '')
        .replace(/[\*\:\-\(\)]+$/, '')
        .trim();

      const candLower = candidateName.toLowerCase();

      // Skip if too short or too long
      if (candidateName.length < 2 || candidateName.length > 45) continue;

      // Skip target brand or target domain
      if (candLower.includes(brandLower) || brandLower.includes(candLower)) continue;
      if (candLower.includes(domainLower) || (lineDomain && lineDomain.toLowerCase() === domainLower)) continue;

      // Skip generic headings / labels / source prefixes
      if (ignoredHeaders.has(candLower)) continue;

      // Skip if candidate has more than 4 words (real brand names are 1-4 words)
      if (candLower.split(/\s+/).length > 4) continue;

      // Skip phrases starting with prepositions, conjunctions, or question words
      if (/^(za|pri|v|na|ob|z|s|po|pred|med|do|od|vnaprej|kako|zakaj|kaj|kje|kdaj|ali|če)\s+/i.test(candLower)) continue;

      // Skip phrases starting with imperative verbs, assessment actions, or adverbs
      if (/^(preverite|določite|popis|izberite|poiščite|naredite|upoštevajte|primerjajte|preglejte|posvetujte|oddajte|zagotovite|omogočite|zahtevajte|vzpostavite|temeljito|natančno|skrbno|pogosto|neposredno|dodatno|posebej)/i.test(candLower)) continue;

      // Skip generic descriptive noise and column headers
      if (/^(rešitev|rešitve|prednost|prednosti|slabost|slabosti|priporočilo|priporočila|priporočeni|priporočljivi|moje praktično|praktično priporočilo|nasvet|nasveti|kriterij|kriteriji|merila|standardizacija|dokumentacija|specializacija|razvoj|značilnosti|model|cenovni|cena|cene|stroški|roki|podpora|varnost|kakovost|zanesljivost|regionalni|najboljša|najboljši|najmanjše|zahtevnejša|zahtevnejše|osnovna|osnovno|osnovni|kratek|licenčni|pilotna|popis|nov ali|dobava|izdelava|računovodstvo)/i.test(candLower)) continue;
      if (
        candLower.startsWith('vir') ||
        candLower.startsWith('source') ||
        candLower.startsWith('reference') ||
        candLower.startsWith('povezav') ||
        candLower.startsWith('opomb') ||
        candLower.startsWith('opozoril') ||
        candLower.startsWith('disclaimer') ||
        candLower.startsWith('podatk') ||
        candLower.startsWith('seznam')
      ) {
        continue;
      }
      if (candLower.startsWith('kaj ') || candLower.startsWith('kako ') || candLower.startsWith('zakaj ')) continue;
      if (candLower.startsWith('what ') || candLower.startsWith('how ') || candLower.startsWith('why ')) continue;
      if (
        candLower.startsWith('iščite') ||
        candLower.startsWith('preverite') ||
        candLower.startsWith('zahtevajte') ||
        candLower.startsWith('transparentno') ||
        candLower.startsWith('kakšen') ||
        candLower.startsWith('certifikat') ||
        candLower.startsWith('vprašajte') ||
        candLower.startsWith('primerjajte') ||
        candLower.startsWith('poglejte') ||
        candLower.startsWith('poiščite') ||
        candLower.startsWith('izberite') ||
        candLower.startsWith('določite') ||
        candLower.includes('forumih') ||
        candLower.includes('rezultatih') ||
        candLower.includes('poročanje') ||
        candLower.includes('pristop k')
      ) {
        continue;
      }
      if (candLower.includes('položaj') || candLower.includes('pregled') || candLower.includes('alternativ')) continue;

      if (!seenNames.has(candLower)) {
        seenNames.add(candLower);
        competitors.push({
          name: candidateName,
          position: position || competitors.length + 1,
          domain: lineDomain,
        });
      }
    }

    return competitors;
  }

  private findBrandScopedHedge(
    textLower: string,
    phrases: string[],
    brandRegexSafe: string
  ): string | null {
    const entitySpans: Array<{ start: number; end: number }> = [];
    const addMatches = (patternStr: string) => {
      if (!patternStr) return;
      const re = new RegExp(`\\b${patternStr}\\b`, "gi");
      let m: RegExpExecArray | null;
      while ((m = re.exec(textLower)) !== null) {
        entitySpans.push({ start: m.index, end: m.index + m[0].length });
      }
    };

    if (this.brandName.length >= 2) {
      addMatches(brandRegexSafe);
    }
    if (this.cleanDomain.length >= 3) {
      addMatches(this.cleanDomain.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    }

    if (entitySpans.length === 0) {
      return null;
    }

    const windowChars = 180;
    for (const phrase of phrases) {
      const pLow = phrase.toLowerCase();
      let searchFrom = 0;
      while (searchFrom < textLower.length) {
        const idx = textLower.indexOf(pLow, searchFrom);
        if (idx === -1) break;
        const pEnd = idx + pLow.length;
        const nearEntity = entitySpans.some(
          (span) => pEnd >= span.start - windowChars && idx <= span.end + windowChars
        );
        if (nearEntity) {
          return phrase;
        }
        searchFrom = idx + 1;
      }
    }

    return null;
  }

  private isQueryEcho(text: string, brandRegexSafe: string, prompt: string): boolean {
    const lines = text.split('\n');
    const firstTwo = lines.slice(0, 2).join(' ').toLowerCase();
    const promptLower = prompt.toLowerCase();
    return firstTwo.includes(promptLower) && !lines.slice(2).join(' ').match(new RegExp(brandRegexSafe, 'i'));
  }

  private calculatePosition(text: string, _brandRegexSafe: string): number | null {
    return extractProviderPositionFromText(text, this.brandName, this.cleanDomain);
  }
}