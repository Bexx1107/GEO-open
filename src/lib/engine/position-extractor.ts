/**
 * Deterministic provider ranking extractor shared by ResponseParser and AIJudge.
 * Extracts a 1-based ranking position across explicit numbered provider lists,
 * ordered bullet lists (* **Brand:** ...), and Markdown comparison tables, while
 * ignoring generic section headers and numbered buying-advice checklists.
 */

const GENERIC_CRITERIA_OR_SECTION_RE =
  /^(?:domač|mednarodn|tuj[iea]|spletn[iea]|slovensk[iea]|glavn|vodiln|ostal|drug[iea]|splošn|lokaln|ponudnik|platform|družb|borznoposred|bank[ea]|broker|trgovin|salon|storitev|storitve|rešitv|orodj|sistem|izdelk|možnost|kategorij|uvod|povzetek|zaključek|zakljucek|priporočil|priporocil|nasvet|ključn|kljucn|kriterij|dejavnik|strošk|strosk|cen[ea]|provizij|regulacij|podpor|varnost|davk|davčn|obdavč|dostop|hitrost|lastništv|zanesljivost|kakovost|vzdrževanj|garancij|prednost|slabost|razlik|opozoril|viri|vir|reference|opomb|demo|vrst[ae]\s+naložb|naložb|trgovanj|instrument|minimaln|običajn|nižj|posebn|struktur|upravlj|performanč|transakcij|vplačil|izplačil|skrbništv|značilnost|tveganj|preglednost|odzivnost|enostavnost|omejitv|likvidnost|izbir[ae]|kaj še|na kaj|kako izbrati|overview|summary|conclusion|tips|criteria|pricing|cost|fees|support|security|pros|cons|sources|other|local|international|online)\b/i;

const ADVICE_OR_TAIL_SECTION_RE =
  /^(?:#{1,4}\s*|\*{2})?(?:na kaj|kaj še|klju[cč]ni nasvet|kriterij|nasveti|primerjava po klju|zaklju[cč]ek|povzetek|priporo[cč]ilo|viri|reference|kako izbrati|za natančnejši predlog|tips|key factors|how to choose|summary|conclusion|sources)/i;

const TABLE_HEADER_CELL_RE =
  /^(?:ponudnik|ponudnik oziroma model|platforma|borzna hiša|družba|banka|ime|znamka|broker|kriterij|storitev|možnost|provider|platform|company|brand|name|criteria|service|feature)$/i;

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isGenericOrAdviceLabel(label: string): boolean {
  const clean = label
    .replace(/[*_`[\]()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean || clean.length < 2) return true;
  if (/^\d+$/.test(clean)) return true;
  if (GENERIC_CRITERIA_OR_SECTION_RE.test(clean)) return true;
  if (/(?:^|\s)(?:borznoposredniške družbe|spletne platforme|slovenski ponudniki|na kaj morate biti pozorni|ključni nasveti)/i.test(clean)) {
    return true;
  }
  return false;
}

function lineMatchesBrand(line: string, brandReg: RegExp, domainReg: RegExp | null): boolean {
  return brandReg.test(line) || (domainReg !== null && domainReg.test(line));
}

function buildBrandMatcher(brandName: string, cleanDomain: string = '') {
  const trimmedBrand = brandName.trim();
  const brandReg = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegex(trimmedBrand)}(?=$|[^\\p{L}\\p{N}]|[aouie]?)`, 'iu');
  const brandSubReg = new RegExp(escapeRegex(trimmedBrand), 'i');
  // Match Slavic/Slovene noun declensions when brand ends in vowel (e.g. "Ilirika" -> "Iliriki", "Iliriko", "Ilirike")
  const hasSlavicStem = trimmedBrand.length >= 5 && !/\s/.test(trimmedBrand) && /[aeiou]$/i.test(trimmedBrand);
  const brandInflectedReg = hasSlavicStem
    ? new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegex(trimmedBrand.slice(0, -1))}(?:a|e|i|o|u|ah|am|ami|in[aeio]?)?(?=$|[^\\p{L}\\p{N}])`, 'iu')
    : null;
  const domainClean = cleanDomain.trim().toLowerCase();
  const domainReg = domainClean.length > 3 ? new RegExp(escapeRegex(domainClean), 'i') : null;
  const matchesTarget = (s: string) =>
    brandReg.test(s) ||
    brandSubReg.test(s) ||
    (brandInflectedReg !== null && brandInflectedReg.test(s)) ||
    (domainReg !== null && domainReg.test(s));
  return { trimmedBrand, brandReg, brandInflectedReg, matchesTarget };
}

export function findBrandMatchIndex(text: string, brandName: string): number {
  if (!text || !brandName.trim()) return -1;
  const exactIdx = text.toLowerCase().indexOf(brandName.trim().toLowerCase());
  if (exactIdx !== -1) return exactIdx;
  const { brandInflectedReg } = buildBrandMatcher(brandName);
  if (brandInflectedReg) {
    const m = brandInflectedReg.exec(text);
    if (m) return m.index;
  }
  return -1;
}

export function matchesBrandText(text: string, brandName: string, cleanDomain: string = ''): boolean {
  if (!text || !brandName.trim()) return false;
  return buildBrandMatcher(brandName, cleanDomain).matchesTarget(text);
}

export function extractProviderPositionFromText(
  text: string,
  brandName: string,
  cleanDomain: string = ''
): number | null {
  if (!text || !brandName.trim()) return null;

  const { trimmedBrand, matchesTarget } = buildBrandMatcher(brandName, cleanDomain);

  const lines = text.split('\n');

  // Collect ordered provider candidates from:
  // 1) Explicit numbered provider items ("1. Brand", "### 1. Brand", "**1.** Brand") excluding generic/advice headers
  // 2) Ordered bullet provider entries ("* **Brand:** ...", "- **Brand** - ...", "• Brand — ...")
  // 3) Markdown comparison table rows ("| **Brand** | ... |")
  let inAdviceSection = false;
  const numberedProviders: { num: number; label: string; rawLine: string; matchesBrand: boolean }[] = [];
  const orderedEntities: { label: string; matchesBrand: boolean }[] = [];
  const seenEntities = new Set<string>();

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim().replace(/(\d+)\\([.)])/g, '$1$2');
    if (!trimmed) continue;

    // Strip leading emojis / warning icons for section header inspection (e.g. "⚠️ Kaj še upoštevati", "✅ Najbolj...")
    const headerNormalized = trimmed.replace(/^[\u{2600}-\u{27BF}\u{1F300}-\u{1FAFF}\u{FE0F}\s]+/gu, '').trim();

    if (
      headerNormalized !== trimmed &&
      headerNormalized.length >= 4 &&
      headerNormalized.length <= 90 &&
      !/^[-*•\d|]/.test(headerNormalized)
    ) {
      if (ADVICE_OR_TAIL_SECTION_RE.test(headerNormalized)) {
        inAdviceSection = true;
        continue;
      }
      inAdviceSection = false;
      continue;
    }

    // Reset or enter advice section on markdown headers
    if (/^#{1,4}\s+/.test(trimmed) || /^\*{2}[^*]+:\*{2}$/.test(trimmed)) {
      if (ADVICE_OR_TAIL_SECTION_RE.test(trimmed)) {
        inAdviceSection = true;
        continue;
      }
      // Numbered section heading? e.g. "### 1. Domače borznoposredniške družbe" vs "### 1. Harvey Norman Slovenija"
      const secNumMatch = trimmed.match(/^#{1,4}\s+(\d+)[\.\)]\s*(.+)$/);
      if (secNumMatch) {
        const headingLabel = secNumMatch[2].replace(/[*_`]/g, '').trim();
        if (isGenericOrAdviceLabel(headingLabel)) {
          // Thematic category heading — stay active for bullet lists below it
          inAdviceSection = false;
          continue;
        }
      } else {
        inAdviceSection = false;
        // Plain thematic heading without advice keywords
        if (!/^\d/.test(trimmed.replace(/^#{1,4}\s*/, ''))) {
          continue;
        }
      }
    }

    if (inAdviceSection) continue;

    // Pattern A: Numbered list / numbered heading
    const numMatch = trimmed.match(/^(?:#{1,4}\s*|\*{1,2})?(\d+)[\.\)]\s*(.+)$/);
    if (numMatch) {
      const num = parseInt(numMatch[1], 10);
      const rest = numMatch[2].trim();
      const rawLead = rest.split(/[:–—-]|\(/)[0].replace(/[*_`]/g, '').trim();
      if (!isGenericOrAdviceLabel(rawLead) && num >= 1 && num <= 25) {
        const blockWindow = [trimmed, lines[i + 1] || '', lines[i + 2] || ''].join(' ');
        numberedProviders.push({
          num,
          label: rawLead,
          rawLine: trimmed,
          matchesBrand: matchesTarget(trimmed) || matchesTarget(rawLead) || (rawLead.toLowerCase().includes(trimmedBrand.toLowerCase())),
        });
        if (!numberedProviders[numberedProviders.length - 1].matchesBrand && /^#{1,4}\s+/.test(trimmed)) {
          numberedProviders[numberedProviders.length - 1].matchesBrand = matchesTarget(blockWindow);
        }
      }
      continue;
    }

    // Pattern B: Bulleted provider entry ("* **Ilirika d.d.:** ...", "- **XTB** – ...", "• Ilirika — ...")
    const boldBulletMatch = trimmed.match(/^[-*•]\s+(?:\*\*|__)([^*_\n|]{2,70}?)(?::?\s*(?:\*\*|__)|:\s)/);
    const plainBulletMatch = !boldBulletMatch
      ? trimmed.match(/^[-*•]\s+([\p{Lu}][\p{L}\p{N}&.+/'’\-\s]{1,55}?)(?:\s*\([^)\n]{1,40}\))?\s*(?:—|–|\s+-\s+|:\s)/u)
      : null;
    const bulletEntity = boldBulletMatch?.[1] ?? plainBulletMatch?.[1];
    if (bulletEntity) {
      const rawEntity = bulletEntity.replace(/:$/, '').trim();
      if (!isGenericOrAdviceLabel(rawEntity)) {
        const key = rawEntity.toLowerCase();
        if (!seenEntities.has(key)) {
          seenEntities.add(key);
          orderedEntities.push({
            label: rawEntity,
            matchesBrand: matchesTarget(rawEntity) || matchesTarget(trimmed.slice(0, 120)),
          });
        }
      }
      continue;
    }

    // Pattern C: Markdown comparison table row ("| **ILIRIKA** | ... |")
    if (trimmed.startsWith('|')) {
      const cells = trimmed
        .split('|')
        .map((c) => c.trim())
        .filter((_, idx, arr) => !(idx === 0 && trimmed.startsWith('|')) && !(idx === arr.length - 1 && trimmed.endsWith('|')));
      if (cells.length >= 2) {
        const firstCellRaw = cells[0].replace(/[*_`]/g, '').trim();
        if (
          firstCellRaw &&
          !/^[-:\s]+$/.test(firstCellRaw) &&
          !TABLE_HEADER_CELL_RE.test(firstCellRaw) &&
          !isGenericOrAdviceLabel(firstCellRaw)
        ) {
          const key = firstCellRaw.toLowerCase();
          if (!seenEntities.has(key)) {
            seenEntities.add(key);
            orderedEntities.push({
              label: firstCellRaw,
              matchesBrand: matchesTarget(firstCellRaw),
            });
          }
        }
      }
    }
  }

  // Prefer explicit numbered provider ranking if present (>= 1 numbered provider items)
  if (numberedProviders.length > 0) {
    const hit = numberedProviders.find((p) => p.matchesBrand);
    if (hit) return hit.num;
  }

  // Otherwise resolve from ordered bullet/table provider lists when >= 2 providers are listed
  if (orderedEntities.length >= 2) {
    const idx = orderedEntities.findIndex((e) => e.matchesBrand);
    if (idx !== -1) {
      return idx + 1;
    }
  }

  return null;
}

export { lineMatchesBrand };
