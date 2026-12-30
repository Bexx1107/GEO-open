/**
 * Intelligent Brand, Industry & Competitor Inference Engine
 * Detects company names from domains/URLs and auto-suggests industry-specific competitors.
 */

interface KnownBrandDef {
  name: string;
  industry: string;
  competitors: string[];
  categories?: string[];
}

const KNOWN_BRANDS: Record<string, KnownBrandDef> = {
  theother: {
    name: 'The Other',
    industry: 'Marketing & Digitalna Agencija',
    competitors: [
      'DROM agency',
      'Futura DDB',
      'Agencija 101',
      'Pristop',
      'Madwise',
      'POINT OUT',
      'Kokos Agency',
      'Spletnik',
      'Optiweb',
      'Red Orbit',
      'Innovatif',
    ],
  },
  drom: {
    name: 'DROM agency',
    industry: 'Marketing & Digitalna Agencija',
    competitors: ['The Other', 'Futura DDB', 'Agencija 101', 'Pristop', 'Madwise', 'POINT OUT', 'Kokos Agency'],
  },
  dromagency: {
    name: 'DROM agency',
    industry: 'Marketing & Digitalna Agencija',
    competitors: ['The Other', 'Futura DDB', 'Agencija 101', 'Pristop', 'Madwise', 'POINT OUT', 'Kokos Agency'],
  },
  futura: {
    name: 'Futura DDB',
    industry: 'Marketing & Oglaševalska Agencija',
    competitors: ['Pristop', 'Agencija 101', 'DROM agency', 'The Other', 'Luna \TBWA', 'Innovatif'],
  },
  futuraddb: {
    name: 'Futura DDB',
    industry: 'Marketing & Oglaševalska Agencija',
    competitors: ['Pristop', 'Agencija 101', 'DROM agency', 'The Other', 'Luna \TBWA', 'Innovatif'],
  },
  agencija101: {
    name: 'Agencija 101',
    industry: 'Marketing & Digitalna Agencija',
    competitors: ['DROM agency', 'The Other', 'Pristop', 'Futura DDB', 'Madwise', 'POINT OUT'],
  },
  pristop: {
    name: 'Pristop',
    industry: 'Komuniciranje & Marketing Agencija',
    competitors: ['Futura DDB', 'Agencija 101', 'DROM agency', 'The Other', 'Luna \TBWA', 'Propiar'],
  },
  madwise: {
    name: 'Madwise',
    industry: 'Digitalni Marketing & Performance',
    competitors: ['Red Orbit', 'Optiweb', 'The Other', 'DROM agency', 'POINT OUT', 'Spletnik'],
  },
  pointout: {
    name: 'POINT OUT',
    industry: 'Digitalni Marketing & Rast',
    competitors: ['Madwise', 'The Other', 'DROM agency', 'Red Orbit', 'Optiweb', 'Kokos Agency'],
  },
  kokos: {
    name: 'Kokos Agency',
    industry: 'Digitalni Marketing & Družbena Omrežja',
    competitors: ['DROM agency', 'The Other', 'Agencija 101', 'Madwise', 'POINT OUT', 'Spletnik'],
  },
  kokosagency: {
    name: 'Kokos Agency',
    industry: 'Digitalni Marketing & Družbena Omrežja',
    competitors: ['DROM agency', 'The Other', 'Agencija 101', 'Madwise', 'POINT OUT', 'Spletnik'],
  },
  spletnik: {
    name: 'Spletnik',
    industry: 'Spletne Strani & Digitalni Marketing',
    competitors: ['Optiweb', 'Red Orbit', 'Madwise', 'The Other', 'DROM agency'],
  },
  optiweb: {
    name: 'Optiweb',
    industry: 'Digitalni Razvoj & Spletne Trgovine',
    competitors: ['Red Orbit', 'Innovatif', 'Dspot', 'Agiledrop', 'The Other', 'Madwise'],
  },
  redorbit: {
    name: 'Red Orbit',
    industry: 'Performance Marketing & SEO',
    competitors: ['Optiweb', 'Madwise', 'The Other', 'POINT OUT', 'Spletnik'],
  },
  innovatif: {
    name: 'Innovatif',
    industry: 'Digitalne Izkušnje & Spletni Razvoj',
    competitors: ['Optiweb', 'Renderspace', 'Futura DDB', 'Agiledrop', 'Dspot'],
  },
  bigbang: {
    name: 'Big Bang',
    industry: 'Elektronika & Bela Tehnika',
    competitors: ['Mimovrste', 'Shoppster', 'EnaA', 'Harvey Norman', 'Merkur'],
    categories: ['Bela tehnika', 'Elektronika', 'Pametni telefoni', 'Televizorji', 'Računalniki', 'Mali gospodinjski aparati'],
  },
  mimovrste: {
    name: 'Mimovrste',
    industry: 'Spletna Trgovina (E-Commerce)',
    competitors: ['Big Bang', 'Shoppster', 'EnaA', 'Harvey Norman', 'Merkur'],
    categories: ['Bela tehnika', 'Mali gospodinjski aparati', 'Elektronika', 'Računalništvo', 'Dom in vrt', 'Oprema za dom'],
  },
  shoppster: {
    name: 'Shoppster',
    industry: 'Spletna Trgovina & Tržnica',
    competitors: ['Mimovrste', 'Big Bang', 'EnaA', 'Harvey Norman'],
    categories: ['Bela tehnika', 'Mali gospodinjski aparati', 'Elektronika', 'Dom in vrt', 'Moda in lepota'],
  },
  enaa: {
    name: 'EnaA',
    industry: 'Spletna Trgovina z IT Opremo',
    competitors: ['Mimovrste', 'Big Bang', 'Shoppster', 'Anni'],
    categories: ['Računalniki in oprema', 'Bela tehnika', 'Pametni telefoni', 'Elektronika', 'Avto oprema'],
  },
  harveynorman: {
    name: 'Harvey Norman',
    industry: 'Pohištvo, Elektronika & Bela Tehnika',
    competitors: ['Big Bang', 'Mimovrste', 'Lesnina XXXL', 'Rutar', 'IKEA Slovenija'],
    categories: [
      'Pohištvo in sedežne garniture',
      'Spalnice in ležišča',
      'Bela tehnika in aparati',
      'Kuhinje',
      'Elektronika in TV',
      'Računalništvo',
    ],
  },
  sensilab: {
    name: 'Sensilab',
    industry: 'Prehranska Dopolnila & Zdravje',
    competitors: ['Malinca', 'Biostile', 'Nutrisslim', 'Moja Lekarna', 'Lekarnar'],
    categories: ['Prehranska dopolnila', 'Vitamini in minerali', 'Hujšanje in detox', 'Kolagen in lepota'],
  },
  malinca: {
    name: 'Malinca',
    industry: 'Zdrava Prehrana & Naravna Kozmetika',
    competitors: ['Sensilab', 'Biostile', 'Nutrisslim', 'Moja Lekarna'],
    categories: ['Prehranska dopolnila', 'Naravna kozmetika', 'Zdrava prehrana', 'Vitamini in superživila'],
  },
  biostile: {
    name: 'Biostile',
    industry: 'Prehranska Dopolnila & Zdravje',
    competitors: ['Sensilab', 'Malinca', 'Nutrisslim', 'Moja Lekarna'],
    categories: ['Prehranska dopolnila', 'Zdravje in vitalnost', 'Kolagen', 'Čaji in napitki'],
  },
  nutrisslim: {
    name: 'Nutrisslim',
    industry: 'Superživila & Prehranska Dopolnila',
    competitors: ['Sensilab', 'Malinca', 'Biostile'],
    categories: ['Superživila', 'Športna prehrana', 'Prehranska dopolnila', 'Zdravi napitki'],
  },
  petrol: {
    name: 'Petrol',
    industry: 'Energetika, Goriva & Mobilnost',
    competitors: ['MOL Slovenija', 'OMV / INA', 'GEN-I', 'Ece', 'Energija Plus'],
    categories: ['Goriva in mobilnost', 'Energenti in elektrika', 'Spletna trgovina Petrol Klub', 'Avto oprema'],
  },
  mol: {
    name: 'MOL Slovenija',
    industry: 'Energetika & Bencinski Servisi',
    competitors: ['Petrol', 'OMV / INA', 'Shell Slovenija', 'GEN-I'],
  },
  geni: {
    name: 'GEN-I',
    industry: 'Elektrika & Sončne Elektrarne',
    competitors: ['Petrol', 'Ece', 'Energija Plus', 'Elektro Ljubljana'],
    categories: ['Sončne elektrarne', 'Električna energija', 'Zemeljski plin', 'Toplotne črpalke'],
  },
  lesnina: {
    name: 'Lesnina XXXL',
    industry: 'Pohištvo & Oprema za Dom',
    competitors: ['IKEA Slovenija', 'JYSK', 'Rutar', 'Mömax', 'Harvey Norman'],
    categories: ['Pohištvo', 'Kuhinje', 'Dnevne sobe', 'Spalnice in ležišča', 'Vrtno pohištvo', 'Oprema za dom'],
  },
  xxxlesnina: {
    name: 'Lesnina XXXL',
    industry: 'Pohištvo & Oprema za Dom',
    competitors: ['IKEA Slovenija', 'JYSK', 'Rutar', 'Mömax', 'Harvey Norman'],
    categories: ['Pohištvo', 'Kuhinje', 'Dnevne sobe', 'Spalnice in ležišča', 'Vrtno pohištvo', 'Oprema za dom'],
  },
  ikea: {
    name: 'IKEA Slovenija',
    industry: 'Pohištvo & Oprema za Dom',
    competitors: ['Lesnina XXXL', 'JYSK', 'Mömax', 'Rutar'],
    categories: ['Pohištvo', 'Kuhinje', 'Dnevne sobe', 'Spalnice', 'Oprema za dom', 'Pisarniško pohištvo'],
  },
  jysk: {
    name: 'JYSK',
    industry: 'Pohištvo, Ležišča & Vrt',
    competitors: ['Lesnina XXXL', 'IKEA Slovenija', 'Mömax', 'Rutar'],
    categories: ['Pohištvo za dom', 'Ležišča in vzmetnice', 'Vrtno pohištvo', 'Posteljnina in tekstil'],
  },
  rutar: {
    name: 'Rutar',
    industry: 'Pohištveni Center',
    competitors: ['Lesnina XXXL', 'IKEA Slovenija', 'Mömax', 'Harvey Norman'],
    categories: ['Pohištvo', 'Kuhinje', 'Dnevne sobe', 'Spalnice', 'Jedilnice', 'Oprema za dom'],
  },
  telemach: {
    name: 'Telemach',
    industry: 'Telekomunikacije & Internet',
    competitors: ['Telekom Slovenije', 'A1 Slovenija', 'T-2'],
  },
  telekom: {
    name: 'Telekom Slovenije',
    industry: 'Telekomunikacije & Digitalne Storitve',
    competitors: ['Telemach', 'A1 Slovenija', 'T-2'],
  },
  a1: {
    name: 'A1 Slovenija',
    industry: 'Telekomunikacije & Mobilna Telefonija',
    competitors: ['Telekom Slovenije', 'Telemach', 'T-2'],
  },
  t2: {
    name: 'T-2',
    industry: 'Optični Internet & Televizija',
    competitors: ['Telemach', 'Telekom Slovenije', 'A1 Slovenija'],
  },
  triglav: {
    name: 'Zavarovalnica Triglav',
    industry: 'Zavarovalništvo & Finančne Storitve',
    competitors: ['Generali', 'Zavarovalnica Sava', 'Grawe'],
  },
  generali: {
    name: 'Generali',
    industry: 'Zavarovalništvo & Asistenca',
    competitors: ['Zavarovalnica Triglav', 'Zavarovalnica Sava', 'Grawe'],
  },
  sava: {
    name: 'Zavarovalnica Sava',
    industry: 'Zavarovalništvo',
    competitors: ['Zavarovalnica Triglav', 'Generali', 'Grawe'],
  },
  nlb: {
    name: 'NLB',
    industry: 'Bančništvo & Finance',
    competitors: ['Nova KBM / OTP', 'SKB', 'Intesa Sanpaolo', 'Addiko Bank'],
  },
  usedproductsljubljana: {
    name: 'Used Products Ljubljana',
    industry: 'Zastavljalnica, Odkup & Rabljeni Izdelki',
    competitors: ['Zastavljalnica Ljubljana', 'Odkup.si', 'Bolha.com', 'Cash Converters', 'Bazar Slovenija'],
  },
  usedproducts: {
    name: 'Used Products',
    industry: 'Zastavljalnica, Odkup & Rabljeni Izdelki',
    competitors: ['Zastavljalnica Ljubljana', 'Odkup.si', 'Bolha.com', 'Cash Converters', 'Bazar Slovenija'],
  },
};

/**
 * Normalizes any raw domain or URL to its root slug for matching.
 */
export function cleanDomainRoot(urlOrDomain: string): string {
  if (!urlOrDomain) return '';
  let str = urlOrDomain.trim().toLowerCase();
  str = str.replace(/^https?:\/\//i, '');
  str = str.replace(/^www\d?\./i, '');
  str = str.replace(/[?#].*$/, ''); // strip query and hash
  str = str.replace(/\/.*$/, ''); // strip path
  str = str.replace(/:[0-9]+$/, ''); // strip port

  // Strip multi-part TLDs
  str = str.replace(/\.(com|co|org|net|gov|edu)\.[a-z]{2}$/i, '');
  // Strip single TLDs
  str = str.replace(/\.(si|com|eu|net|org|agency|digital|hr|de|at|it|co|io|dev|cloud|app|online|shop|store|tech|me|info|biz)$/i, '');

  // Strip common subdomains if any remain
  str = str.replace(/^(blog|shop|store|app|m|mobile|sl|en|de|hr|staging|dev|portal)\./i, '');

  // If there are still dots, take the right-most part (e.g. foo.bar -> bar)
  if (str.includes('.')) {
    const parts = str.split('.');
    str = parts[parts.length - 1];
  }

  return str.replace(/[^a-z0-9-]/g, '');
}

const COMMON_BUSINESS_WORDS = [
  // Commercial & retail
  'used', 'products', 'product', 'pawn', 'shop', 'store', 'market', 'center', 'centre',
  'digital', 'agency', 'studio', 'media', 'creative', 'design', 'solutions', 'consulting',
  'group', 'holding', 'express', 'direct', 'online', 'outlet', 'service', 'servis',
  'second', 'hand', 'vintage', 'retro', 'trade', 'trading', 'commerce', 'bazar',
  // Slovenian specific business terms
  'zastavljalnica', 'odkup', 'prodaja', 'posojilnica', 'trgovina', 'salon',
  'nepremicnine', 'gradnja', 'avto', 'moto', 'prevozi', 'odvetnik', 'zobozdravnik',
  'klinika', 'optika', 'lekarne', 'lekarna', 'zavarovalnica', 'bencin', 'turizem',
  'hrana', 'zdravje', 'lepota', 'moda', 'oblacila', 'obutev', 'pohistvo',
  // Geographic / location names
  'ljubljana', 'maribor', 'celje', 'kranj', 'koper', 'novo', 'mesto', 'velenje',
  'gorica', 'slovenija', 'slovenia', 'adria', 'super', 'smart', 'top', 'pro', 'plus',
];

function segmentCompoundWords(slug: string): string[] | null {
  const sorted = [...COMMON_BUSINESS_WORDS].sort((a, b) => b.length - a.length);
  const words: string[] = [];
  let remaining = slug.toLowerCase();

  while (remaining.length > 0) {
    let matched = false;
    for (const w of sorted) {
      if (remaining.startsWith(w)) {
        words.push(w.charAt(0).toUpperCase() + w.slice(1));
        remaining = remaining.slice(w.length);
        matched = true;
        break;
      }
    }
    if (!matched) {
      if (words.length > 0 && remaining.length >= 2) {
        words.push(remaining.charAt(0).toUpperCase() + remaining.slice(1));
        remaining = '';
      } else {
        return null;
      }
    }
  }

  return words.length > 1 ? words : null;
}

/**
 * Infers a clean, human-readable company or brand name from a URL or domain.
 * e.g. "https://www.theother.si/" -> "The Other"
 * e.g. "https://harveynorman.si" -> "Harvey Norman"
 * e.g. "https://www.usedproductsljubljana.si" -> "Used Products Ljubljana"
 */
export function isKnownBrand(urlOrDomain: string): boolean {
  const root = cleanDomainRoot(urlOrDomain);
  if (!root) return false;
  const normalizedKey = root.replace(/[-_]/g, '');
  return Boolean(KNOWN_BRANDS[normalizedKey] || KNOWN_BRANDS[root]);
}

export function inferCompanyName(urlOrDomain: string): string {
  const root = cleanDomainRoot(urlOrDomain);
  if (!root) return '';

  const normalizedKey = root.replace(/[-_]/g, '');
  if (KNOWN_BRANDS[normalizedKey]) {
    return KNOWN_BRANDS[normalizedKey].name;
  }
  if (KNOWN_BRANDS[root]) {
    return KNOWN_BRANDS[root].name;
  }

  // Handle common word compounds and prefixes
  let processed = root;

  // Split hyphenated words
  if (processed.includes('-')) {
    return processed
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }

  // Split common prefixes like "the" (e.g. theother -> The Other)
  if (processed.startsWith('the') && processed.length > 4) {
    const rest = processed.slice(3);
    return `The ${rest.charAt(0).toUpperCase() + rest.slice(1)}`;
  }

  // Split common suffixes like "agency", "studio", "digital", "group", "shop", "store"
  const commonSuffixes = ['agency', 'studio', 'digital', 'group', 'shop', 'store', 'media', 'tech', 'lab'];
  for (const sfx of commonSuffixes) {
    if (processed.endsWith(sfx) && processed.length > sfx.length + 2) {
      const base = processed.slice(0, -sfx.length);
      return `${base.charAt(0).toUpperCase() + base.slice(1)} ${sfx.charAt(0).toUpperCase() + sfx.slice(1)}`;
    }
  }

  // Attempt smart dictionary compound word segmentation (e.g. usedproductsljubljana -> Used Products Ljubljana)
  const segmented = segmentCompoundWords(processed);
  if (segmented) {
    return segmented.join(' ');
  }

  // Default title casing
  return processed.charAt(0).toUpperCase() + processed.slice(1);
}

/**
 * Infers industry from domain or brand name.
 */
export function inferIndustry(urlOrDomain: string, brandName?: string): string {
  const root = cleanDomainRoot(urlOrDomain);
  const normalizedKey = root.replace(/[-_]/g, '');
  if (KNOWN_BRANDS[normalizedKey]) {
    return KNOWN_BRANDS[normalizedKey].industry;
  }

  const combined = `${root} ${brandName || ''}`.toLowerCase();

  // 1. Zastavljalnica, Odkup & Rabljeni Izdelki / Pawn Shop / Second Hand
  if (
    combined.includes('pawn') ||
    combined.includes('zastavljaln') ||
    combined.includes('odkup') ||
    combined.includes('used') ||
    combined.includes('secondhand') ||
    combined.includes('second-hand') ||
    combined.includes('rabljeno') ||
    combined.includes('rabljena') ||
    combined.includes('bazar') ||
    combined.includes('posojilnic')
  ) {
    return 'Zastavljalnica, Odkup & Rabljeni Izdelki';
  }

  // 2. Marketing, Oglaševanje & Digitalne Agencije (FIXED: word boundaries for 'pr' to avoid matching 'products')
  if (
    combined.includes('agency') ||
    combined.includes('agencij') ||
    combined.includes('market') ||
    combined.includes('digital') ||
    combined.includes('media') ||
    combined.includes('kreativ') ||
    combined.includes('seo') ||
    /\bpr\b/.test(combined) ||
    combined.includes('public relations') ||
    combined.includes('odnosi z javnostmi')
  ) {
    return 'Marketing & Digitalna Agencija';
  }

  // 2b. CBD, Konopljini Izdelki & Well-being
  if (
    combined.includes('cbd') ||
    combined.includes('konoplj') ||
    combined.includes('hemp') ||
    combined.includes('cannabis') ||
    combined.includes('kanna') ||
    combined.includes('redeye') ||
    combined.includes('red-eye')
  ) {
    return 'CBD & Konopljini Izdelki';
  }

  // 3. Programska Oprema, IT & Razvoj
  if (
    combined.includes('softver') ||
    combined.includes('software') ||
    combined.includes('app') ||
    combined.includes('kodo') ||
    combined.includes('razvoj') ||
    combined.includes('tech')
  ) {
    return 'Razvoj Programske Opreme & IT';
  }

  // 4. Avtomobilizem & Prodaja Vozil
  if (
    combined.includes('avto') ||
    combined.includes('auto') ||
    combined.includes('vozil') ||
    combined.includes('car') ||
    combined.includes('moto')
  ) {
    return 'Avtomobilizem & Prodaja Vozil';
  }

  // 5. Nepremičnine & Posredovanje
  if (
    combined.includes('nepremicnin') ||
    combined.includes('realestate') ||
    combined.includes('stanovanj') ||
    combined.includes('hise')
  ) {
    return 'Nepremičnine & Posredovanje';
  }

  // 6. Turizem, Hoteli & Potovanja
  if (
    combined.includes('hotel') ||
    combined.includes('turiz') ||
    combined.includes('travel') ||
    combined.includes('potov') ||
    combined.includes('apartma') ||
    combined.includes('resort')
  ) {
    return 'Turizem, Nastanitve & Potovanja';
  }

  // 7. Elektronika & E-Trgovina
  if (
    combined.includes('elektronik') ||
    combined.includes('racunal') ||
    combined.includes('trgovin') ||
    combined.includes('shop') ||
    combined.includes('store')
  ) {
    return 'Elektronika & E-Trgovina';
  }

  // 8. Pohištvo & Oprema za Dom
  if (
    combined.includes('pohistv') ||
    /\bdom\b/.test(combined) ||
    combined.includes('oprema za dom') ||
    combined.includes('salon') ||
    combined.includes('lezi') ||
    combined.includes('vrt')
  ) {
    return 'Pohištvo & Oprema za Dom';
  }

  // 9. Zdravje & Prehranska Dopolnila
  if (
    combined.includes('zdrav') ||
    combined.includes('lekarn') ||
    combined.includes('prehran') ||
    combined.includes('dopolnil') ||
    combined.includes('vital') ||
    combined.includes('kozm')
  ) {
    return 'Zdravje & Prehranska Dopolnila';
  }

  // 10. Energetika & Mobilnost
  if (
    combined.includes('energ') ||
    combined.includes('goriv') ||
    combined.includes('bencin') ||
    combined.includes('solar')
  ) {
    return 'Energetika & Mobilnost';
  }

  // 11. Pravo & Odvetništvo
  if (
    combined.includes('odvetnik') ||
    combined.includes('law') ||
    combined.includes('pravn') ||
    combined.includes('legal')
  ) {
    return 'Pravne Storitve & Odvetništvo';
  }

  // 12. Zdravstvo & Dentalne Storitve
  if (
    combined.includes('zobozdrav') ||
    combined.includes('dental') ||
    combined.includes('klinik') ||
    combined.includes('medic')
  ) {
    return 'Zdravstvo & Dentalne Storitve';
  }

  return 'Splošne Storitve & Prodaja';
}

/**
 * Returns prioritized list of competitor names for a given domain/brand.
 */
export function getTopCompetitorSuggestions(
  urlOrDomain: string,
  industry?: string,
  brandName?: string
): string[] {
  const root = cleanDomainRoot(urlOrDomain);
  const normalizedKey = root.replace(/[-_]/g, '');

  let baseList: string[] = [];
  if (KNOWN_BRANDS[normalizedKey]) {
    baseList = [...KNOWN_BRANDS[normalizedKey].competitors];
  }

  const effectiveIndustry = industry || inferIndustry(urlOrDomain, brandName);
  const indLower = effectiveIndustry.toLowerCase();

  let industryList: string[] = [];
  if (
    indLower.includes('zastavljaln') ||
    indLower.includes('pawn') ||
    indLower.includes('rablj') ||
    indLower.includes('odkup') ||
    indLower.includes('second')
  ) {
    industryList = [
      'Zastavljalnica Ljubljana',
      'Odkup.si',
      'Bolha.com',
      'Cash Converters',
      'Ceneje.si',
      'Bazar Slovenija',
    ];
  } else if (indLower.includes('marketing') || indLower.includes('agencij') || indLower.includes('digital')) {
    industryList = [
      'DROM agency',
      'Futura DDB',
      'Agencija 101',
      'Pristop',
      'Madwise',
      'POINT OUT',
      'Kokos Agency',
      'Spletnik',
      'Optiweb',
      'Red Orbit',
      'Innovatif',
      'Dspot',
      'Agiledrop',
    ];
  } else if (indLower.includes('elektronik') || indLower.includes('trgovin') || indLower.includes('racunal')) {
    industryList = ['Big Bang', 'Mimovrste', 'Shoppster', 'EnaA', 'Harvey Norman', 'Merkur'];
  } else if (indLower.includes('pohištv') || indLower.includes('dom')) {
    industryList = ['Lesnina XXXL', 'IKEA Slovenija', 'JYSK', 'Rutar', 'Harvey Norman', 'Mömax'];
  } else if (indLower.includes('cbd') || indLower.includes('konoplj') || indLower.includes('hemp') || indLower.includes('cannabis') || indLower.includes('redeye')) {
    industryList = ['Hemptouch', 'CBD.si', 'Konoplja.si', 'Hempika', 'Canatura', 'Kanabi'];
  } else if (indLower.includes('zdrav') || indLower.includes('dopolnil') || indLower.includes('lekarn')) {
    industryList = ['Sensilab', 'Malinca', 'Biostile', 'Nutrisslim', 'Moja Lekarna', 'Lekarnar'];
  } else if (indLower.includes('avto') || indLower.includes('auto') || indLower.includes('vozil')) {
    industryList = ['Avto.net', 'Porsche Slovenija', 'Avtotehna Vis', 'A-Cosmos', 'Vozila.si'];
  } else if (indLower.includes('nepremicnin') || indLower.includes('realestate')) {
    industryList = ['Nepremicnine.net', 'Stoja Real Estate', 'Danubia', 'Renes', 'Dodoma'];
  } else if (indLower.includes('turiz') || indLower.includes('hotel') || indLower.includes('potov')) {
    industryList = ['Kompas', 'Palma', 'Relax Turizem', 'Sonček', 'Nomago'];
  } else if (indLower.includes('pravn') || indLower.includes('odvetnik')) {
    industryList = ['Odvetniška pisarna Čeferin', 'Rojs Peljhan Prelesnik', 'Jadek & Pensa', 'Kavčič, Rogl & Bračun'];
  } else if (indLower.includes('dental') || indLower.includes('zobozdrav') || indLower.includes('klinik')) {
    industryList = ['Dentalni center Clarus', 'Artident', 'Studio 3Z', 'Dentalna Akademija'];
  } else if (indLower.includes('energ') || indLower.includes('goriv')) {
    industryList = ['Petrol', 'MOL Slovenija', 'OMV / INA', 'GEN-I', 'Ece', 'Energija Plus'];
  } else if (indLower.includes('telekom') || indLower.includes('mobil')) {
    industryList = ['Telemach', 'Telekom Slovenije', 'A1 Slovenija', 'T-2'];
  } else if (indLower.includes('financ') || indLower.includes('zavarov') || indLower.includes('banc')) {
    industryList = ['Zavarovalnica Triglav', 'Generali', 'Zavarovalnica Sava', 'NLB', 'Nova KBM / OTP'];
  } else {
    // Retail & marketplace leaders (pure e-commerce, never mix digital agencies)
    industryList = ['Mimovrste', 'Big Bang', 'Shoppster', 'EnaA', 'Bolha.com'];
  }

  // Exclude common geographic and generic suffix tokens from brand filtering
  const COMMON_GEO_TOKENS = new Set([
    'ljubljana', 'maribor', 'celje', 'kranj', 'koper', 'novo', 'mesto', 'velenje',
    'gorica', 'slovenija', 'slovenia', 'adria', 'balkan', 'europe', 'central', 'center',
    'shop', 'store', 'agency', 'studio', 'd.o.o.', 'doo', 'd.d.', 'dd',
  ]);

  const targetName = (brandName || inferCompanyName(urlOrDomain)).toLowerCase().trim();
  const targetTokens = [
    root,
    ...targetName.split(/[\s-_]+/),
  ].filter((tok) => tok && tok.length > 2 && !COMMON_GEO_TOKENS.has(tok));

  const merged = Array.from(new Set([...baseList, ...industryList]));
  return merged.filter((candidate) => {
    const candLower = candidate.toLowerCase().trim();
    if (candLower === targetName) return false;
    // Exclude if candidate matches the core non-geo brand name token
    return !targetTokens.some((tok) => candLower.includes(tok));
  });
}

/**
 * Returns canonical product / service categories for known brands.
 */
export function getKnownBrandCategories(identifier: string): string[] | undefined {
  if (!identifier) return undefined;
  const root = cleanDomainRoot(identifier);
  const normalizedKey = root.replace(/[-_]/g, '');
  if (KNOWN_BRANDS[normalizedKey]?.categories) {
    return KNOWN_BRANDS[normalizedKey].categories;
  }
  const clean = identifier.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const [key, brand] of Object.entries(KNOWN_BRANDS)) {
    if (clean.includes(key) || key.includes(clean)) {
      if (brand.categories && brand.categories.length > 0) return brand.categories;
    }
  }
  return undefined;
}

