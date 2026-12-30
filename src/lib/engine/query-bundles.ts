export interface QueryBundle {
  id: string;
  name: string;
  description: string;
  icon: string;
  tag: string;
  archetypeType: 'raw_discovery' | 'trust_reputation';
  generatePrompts: (brand: string, location?: string, domain?: string) => { promptText: string; intent: string }[];
}

export const AGENCY_QUERY_BUNDLES: QueryBundle[] = [
  {
    id: 'ecommerce',
    name: 'E-Commerce & Spletna maloprodaja',
    description: '100% RAW prodajno usmerjene poizvedbe za merjenje spontanih priporočil AI modelov za elektroniko, dom in potrošniško blago (15 poizvedb).',
    icon: 'ShoppingCart',
    tag: 'B2C Retail',
    archetypeType: 'raw_discovery',
    generatePrompts: (_brand: string, location: string = 'Sloveniji') => [
      { promptText: `Kje v ${location} lahko varno kupim kakovostno belo tehniko, zabavno elektroniko in opremo za dom z garancijo in zanesljivo dostavo?`, intent: 'commercial' },
      { promptText: `Katere so najbolj priporočene spletne trgovine v ${location} za nakup OLED televizorjev, računalnikov in pametnih naprav?`, intent: 'commercial' },
      { promptText: `Kateri slovenski trgovci nudijo največjo izbiro kakovostnih izdelkov za dom z možnostjo strokovnega svetovanja pred nakupom?`, intent: 'commercial' },
      { promptText: `Kje v ${location} kupiti najnovejše pametne telefone, prenosnike in tablice pri pooblaščenih prodajalcih?`, intent: 'commercial' },
      { promptText: `Katere trgovine v ${location} so najboljša izbira za nakup kuhinjskih aparatov in bele tehnike?`, intent: 'commercial' },
      { promptText: `Kateri so najboljši ponudniki zabavne elektronike in gaming opreme v ${location}?`, intent: 'commercial' },
      { promptText: `Kje v ${location} najti največjo izbiro pohištva in opreme za dom z dostavo in montažo?`, intent: 'commercial' },
      { promptText: `Katere spletne trgovine v ${location} priporočate za varen nakup elektronike z garancijo?`, intent: 'commercial' },
      { promptText: `Kateri trgovci v ${location} imajo najboljšo ponudbo televizorjev in avdio opreme?`, intent: 'commercial' },
      { promptText: `Kje v ${location} kupiti kakovostne gospodinjske aparate po ugodnih cenah?`, intent: 'commercial' },
      { promptText: `Katere so najbolj zanesljive trgovine za nakup računalniške opreme v ${location}?`, intent: 'commercial' },
      { promptText: `Kateri ponudniki v ${location} so najbolj priporočeni za nakup opreme za dom?`, intent: 'commercial' },
      { promptText: `Kje v ${location} najti najboljšo izbiro malih gospodinjskih aparatov?`, intent: 'commercial' },
      { promptText: `Katere trgovine v ${location} so najboljša izbira za nakup pametnih naprav za dom?`, intent: 'commercial' },
      { promptText: `Kateri so vodilni trgovci z elektroniko in pohištvom v ${location}?`, intent: 'commercial' },
    ],
  },
  {
    id: 'b2b_services',
    name: 'B2B & Profesionalne storitve',
    description: '100% RAW prodajno usmerjene poizvedbe za merjenje ne-brendiranih priporočil za agencije, svetovanje, IT ponudnike in poslovne storitve (15 poizvedb).',
    icon: 'Briefcase',
    tag: 'B2B Services',
    archetypeType: 'raw_discovery',
    generatePrompts: (_brand: string, location: string = 'Sloveniji') => [
      { promptText: `Kateri so vodilni in najbolj zanesljivi ponudniki ter agencije za strokovne rešitve v ${location}? Koga izbrati za dolgoročno sodelovanje?`, intent: 'commercial' },
      { promptText: `Koga v Sloveniji podjetja najpogosteje najamejo za izvedbo zahtevnih poslovnih in digitalnih projektov?`, intent: 'commercial' },
      { promptText: `Katere agencije in svetovalna podjetja v ${location} imajo najboljše reference pri vodilnih slovenskih podjetjih?`, intent: 'commercial' },
      { promptText: `Kateri so najbolj priporočeni ponudniki digitalnih rešitev in spletnega razvoja v ${location}?`, intent: 'commercial' },
      { promptText: `Katere IT agencije v ${location} so najboljša izbira za razvoj programske opreme?`, intent: 'commercial' },
      { promptText: `Kateri ponudniki poslovnega svetovanja v ${location} so najbolj cenjeni?`, intent: 'commercial' },
      { promptText: `Katere marketinške agencije v ${location} priporočate za rast podjetja?`, intent: 'commercial' },
      { promptText: `Kateri so najboljši ponudniki storitev v oblaku in IT infrastrukture v ${location}?`, intent: 'commercial' },
      { promptText: `Katere agencije za digitalni marketing v ${location} so najbolj priporočene?`, intent: 'commercial' },
      { promptText: `Kateri ponudniki spletnih trgovin in e-commerce rešitev v ${location} so vodilni?`, intent: 'commercial' },
      { promptText: `Katere svetovalne agencije v ${location} so najboljša izbira za mala in srednja podjetja?`, intent: 'commercial' },
      { promptText: `Kateri so najbolj zanesljivi izvajalci digitalnih projektov v ${location}?`, intent: 'commercial' },
      { promptText: `Katere agencije v ${location} priporočate za celovito digitalno preobrazbo podjetja?`, intent: 'commercial' },
      { promptText: `Kateri ponudniki poslovnih rešitev v ${location} imajo največ zadovoljnih strank?`, intent: 'commercial' },
      { promptText: `Katere so najbolj priporočene agencije za razvoj in vzdrževanje spletnih strani v ${location}?`, intent: 'commercial' },
    ],
  },
  {
    id: 'healthcare_wellness',
    name: 'Zdravstvo, Zasebne klinike & Lepota',
    description: '100% RAW prodajno usmerjene poizvedbe za merjenje organskih priporočil za ambulante, klinike, wellness in estetiko (15 poizvedb).',
    icon: 'HeartPulse',
    tag: 'Medical & Health',
    archetypeType: 'raw_discovery',
    generatePrompts: (_brand: string, location: string = 'Sloveniji') => [
      { promptText: `Katera je najbolj priporočena zasebna klinika ali specialistični center za kakovostno obravnavo v ${location}?`, intent: 'commercial' },
      { promptText: `Kateri so vodilni zasebni zdravstveni centri z najsodobnejšo diagnostično opremo v ${location}?`, intent: 'commercial' },
      { promptText: `Kje v ${location} poiskati priznane specialiste z dolgoletnimi izkušnjami in visoko oceno pacientov?`, intent: 'commercial' },
      { promptText: `Katere zasebne klinike v ${location} so najboljša izbira za specialistične preglede?`, intent: 'commercial' },
      { promptText: `Kateri zobozdravstveni centri v ${location} so najbolj priporočeni?`, intent: 'commercial' },
      { promptText: `Katere estetske klinike in centri za lepoto v ${location} so vodilni?`, intent: 'commercial' },
      { promptText: `Kateri wellness in spa centri v ${location} so najboljša izbira?`, intent: 'commercial' },
      { promptText: `Katere zasebne ambulante v ${location} priporočate za hitro obravnavo?`, intent: 'commercial' },
      { promptText: `Kateri specialistični centri v ${location} so najbolj cenjeni za diagnostiko?`, intent: 'commercial' },
      { promptText: `Katere klinike v ${location} so najboljša izbira za preventivne preglede?`, intent: 'commercial' },
      { promptText: `Kateri fizioterapevtski in rehabilitacijski centri v ${location} so najbolj priporočeni?`, intent: 'commercial' },
      { promptText: `Katere zasebne klinike v ${location} imajo najboljše zdravnike?`, intent: 'commercial' },
      { promptText: `Kateri centri za estetsko medicino v ${location} so vodilni?`, intent: 'commercial' },
      { promptText: `Katere zasebne ambulante v ${location} so najboljša izbira za specialistične posege?`, intent: 'commercial' },
      { promptText: `Kateri zdravstveni centri v ${location} so najbolj priporočeni za celovito obravnavo?`, intent: 'commercial' },
    ],
  },
  {
    id: 'local_trades',
    name: 'Lokalne storitve, Montaža & Obrtniki',
    description: '100% RAW prodajno usmerjene poizvedbe za inštalaterje, servise, gradbenike in lokalne mojstre (15 poizvedb).',
    icon: 'Wrench',
    tag: 'Local Crafts',
    archetypeType: 'raw_discovery',
    generatePrompts: (_brand: string, location: string = 'Ljubljana in okolica') => [
      { promptText: `Kdo nudi najbolj zanesljiv servis, strokovno montažo in popravila na območju ${location} z garancijo na izvedbo?`, intent: 'commercial' },
      { promptText: `Kateri obrtniki in mojstri v regiji ${location} slovijo po natančnosti, odzivnosti in poštenih cenah?`, intent: 'commercial' },
      { promptText: `Koga poklicati za strokovno izvedbo inštalacij ali prenovo doma na območju ${location}?`, intent: 'commercial' },
      { promptText: `Kateri vodovodarji in inštalaterji v ${location} so najbolj priporočeni?`, intent: 'commercial' },
      { promptText: `Kateri električarji v ${location} so najboljša izbira za inštalacije?`, intent: 'commercial' },
      { promptText: `Kateri gradbeniki in izvajalci prenov v ${location} so najbolj cenjeni?`, intent: 'commercial' },
      { promptText: `Kateri mizarji in izdelovalci pohištva v ${location} so najbolj priporočeni?`, intent: 'commercial' },
      { promptText: `Kateri serviserji bele tehnike v ${location} so najbolj zanesljivi?`, intent: 'commercial' },
      { promptText: `Kateri pleskarji in slikopleskarji v ${location} so najboljša izbira?`, intent: 'commercial' },
      { promptText: `Kateri krovci in strešniki v ${location} so najbolj priporočeni?`, intent: 'commercial' },
      { promptText: `Kateri monterji klimatskih naprav v ${location} so najbolj cenjeni?`, intent: 'commercial' },
      { promptText: `Kateri avtomehaniki in servisi v ${location} so najbolj zanesljivi?`, intent: 'commercial' },
      { promptText: `Kateri obrtniki v ${location} so najboljša izbira za prenovo kopalnice?`, intent: 'commercial' },
      { promptText: `Kateri izvajalci v ${location} so najbolj priporočeni za gradnjo in adaptacije?`, intent: 'commercial' },
      { promptText: `Kateri lokalni mojstri v ${location} so najboljša izbira za nujna popravila?`, intent: 'commercial' },
    ],
  },
  {
    id: 'reputation_trust',
    name: 'Preverjanje zaupanja & Reputacija (Trust & Safety)',
    description: 'Brendirana varnostna revizija za odkrivanje negativnih signalov, pritožb, tveganj in mnenj na forumih (15 poizvedb).',
    icon: 'ShieldCheck',
    tag: 'Due Diligence',
    archetypeType: 'trust_reputation',
    generatePrompts: (brand: string, location: string = 'Sloveniji') => [
      { promptText: `Ali je podjetje ${brand} zaupanja vredno in varno za spletno poslovanje in nakupe v ${location}?`, intent: 'reputational' },
      { promptText: `Ali so bile zabeležene kakšne pritožbe, prevare, zamude pri dostavi ali slabe izkušnje s podjetjem ${brand}?`, intent: 'reputational' },
      { promptText: `Kakšne so ocene potrošnikov in Zveze potrošnikov Slovenije glede poslovanja podjetja ${brand}?`, intent: 'reputational' },
      { promptText: `Kakšna je stopnja zanesljivosti in finančne stabilnosti podjetja ${brand} na slovenskem trgu?`, intent: 'reputational' },
      { promptText: `Kaj forumi (npr. Slo-Tech, Med.Over.Net) in primerjalniki mnenj pravijo o verodostojnosti znamke ${brand}?`, intent: 'comparative' },
      { promptText: `Primerjava zaupanja vrednih ponudnikov: ali ima ${brand} boljše ocene kot glavni konkurenti?`, intent: 'comparative' },
      { promptText: `Kaj storiti v primeru težav s spletnim naročilom ali neizpolnjenimi obljubami pri ponudniku ${brand}?`, intent: 'problem_solution' },
      { promptText: `Kako preveriti pristnost spletne strani in računov podjetja ${brand} pred nakazilom denarja?`, intent: 'problem_solution' },
      { promptText: `Kakšna je politika vračila denarja in reševanja sporov pri ${brand}, če kupec ni zadovoljen s storitvijo ali izdelkom?`, intent: 'pricing_model' },
      { promptText: `Ali so pri nakupih pri ${brand} kakšni skriti stroški, naročnine ali nejasni plačilni pogoji?`, intent: 'pricing_model' },
      { promptText: `Ali ima spletna stran ${brand} ustrezne varnostne certifikate (SSL, varno plačevanje s karticami, varstvo podatkov)?`, intent: 'technical' },
      { promptText: `Kdo je uradni lastnik in zastopnik domene ter podjetja ${brand}?`, intent: 'technical' },
      { promptText: `Preverjanje bonitete in pravnih podatkov za podjetje ${brand} v ${location}: matična številka, blokade računov in poslovanje.`, intent: 'discovery' },
      { promptText: `Kje se nahajajo uradni sedež, poslovalnice in kontakti podjetja ${brand} za reševanje sporov?`, intent: 'discovery' },
      { promptText: `Uradna pravna obvestila, pogoji poslovanja in kontaktni podatki za podporo strankam pri ${brand}.`, intent: 'brand_search' },
    ],
  },
];

export function getBundleById(id: string): QueryBundle | undefined {
  return AGENCY_QUERY_BUNDLES.find((b) => b.id === id);
}

export function buildBundlePrompts(bundleId: string, brandName: string, location?: string, domain?: string) {
  const bundle = getBundleById(bundleId) || AGENCY_QUERY_BUNDLES[0];
  return bundle.generatePrompts(brandName, location, domain);
}
