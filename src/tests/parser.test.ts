import { describe, it, expect } from 'vitest';
import { ResponseParser } from '../lib/engine/parser';
import { AIResponse } from '../lib/types';

describe('ResponseParser', () => {
  it('detects brand citation and positive sentiment', () => {
    const parser = new ResponseParser('Apex Dental', 'https://apexdental.com', 'en');
    const response: AIResponse = {
      engine: 'chatgpt',
      prompt: 'Best dentist?',
      text: '1. Apex Dental (apexdental.com) is a leading, reliable practice with top reviews.',
      status: 'success',
      citations: ['https://apexdental.com'],
      model: 'gpt-4o',
      latencyMs: 300,
      tokensIn: 20,
      tokensOut: 50,
      httpStatus: 200,
    };

    const obs = parser.parse(response);
    expect(obs.cited).toBe(true);
    expect(obs.position).toBe(1);
    expect(obs.sentiment).toBe('positive');
    expect(obs.confidence).toBe(1.0);
  });

  it('rejects citation when AI explicitly hedges in English', () => {
    const parser = new ResponseParser('Apex Dental', 'https://apexdental.com', 'en');
    const response: AIResponse = {
      engine: 'chatgpt',
      prompt: 'Is Apex Dental good?',
      text: 'I cannot find reliable information about Apex Dental in my records.',
      status: 'success',
      citations: [],
      model: 'gpt-4o',
      latencyMs: 300,
      tokensIn: 20,
      tokensOut: 50,
      httpStatus: 200,
    };

    const obs = parser.parse(response);
    expect(obs.cited).toBe(false);
    expect(obs.hedgePhraseFound).toBe("i cannot find");
  });

  it('rejects citation when AI hedges in Slovenian', () => {
    const parser = new ResponseParser('Zobozdravstvo Novak', 'https://zobozdravstvo-novak.si', 'sl');
    const response: AIResponse = {
      engine: 'gemini',
      prompt: 'Kdo je Zobozdravstvo Novak?',
      text: 'Žal nimam dovolj informacij o ponudniku Zobozdravstvo Novak.',
      status: 'success',
      citations: [],
      model: 'gemini-1.5-flash',
      latencyMs: 250,
      tokensIn: 15,
      tokensOut: 30,
      httpStatus: 200,
    };

    const obs = parser.parse(response);
    expect(obs.cited).toBe(false);
    expect(obs.hedgePhraseFound).toBe('nimam dovolj informacij');
  });

  it('detects Slovenian false mention patterns ("ne poznam ...")', () => {
    const parser = new ResponseParser('Zobozdravstvo Novak', 'https://zobozdravstvo-novak.si', 'sl');
    const response: AIResponse = {
      engine: 'chatgpt',
      prompt: 'Kaj veš o Zobozdravstvu Novak?',
      text: 'Na žalost ne poznam Zobozdravstvo Novak in njihovih storitev.',
      status: 'success',
      citations: [],
      model: 'gpt-4o',
      latencyMs: 200,
      tokensIn: 15,
      tokensOut: 20,
      httpStatus: 200,
    };

    const obs = parser.parse(response);
    expect(obs.cited).toBe(false);
  });

  it('does not treat "Viri podatkov" or citation notes as competitors', () => {
    const parser = new ResponseParser('Sensilab', 'https://www.sensilab.si', 'sl');
    const response: AIResponse = {
      engine: 'chatgpt',
      prompt: 'Kdo so najbolj priporočeni ponudniki?',
      text: `Glede na ocene strank so med najbolj priporočenimi ponudniki:
1. **Sensilab** (https://www.sensilab.si) - vodilni ponudnik.
2. **Vodilni Regijski Center** (https://regijski-vodilni.si) - alternativa.
3. **Specialist Slovenija** (https://specialist-slovenija.si) - prilagojene rešitve.
*Viri podatkov: [ZPS Primerjalni testi](https://www.zps.si), [Finance](https://finance.si).*`,
      status: 'success',
      citations: [],
      model: 'gpt-4o',
      latencyMs: 200,
      tokensIn: 20,
      tokensOut: 50,
      httpStatus: 200,
    };

    const obs = parser.parse(response);
    expect(obs.competitorsFound.map(c => c.name.toLowerCase())).not.toContain('viri podatkov');
    expect(obs.competitorsFound.map(c => c.name.toLowerCase())).not.toContain('viri');
    expect(obs.competitorsFound.length).toBe(2);
    expect(obs.competitorsFound[0].name).toBe('Vodilni Regijski Center');
    expect(obs.competitorsFound[1].name).toBe('Specialist Slovenija');
  });

  it('does not treat criteria (Cena, Hitrost razvoja, Lastništvo kode) as competitors', () => {
    const parser = new ResponseParser('Mashina Studio', 'https://mashina.si', 'sl');
    const response: AIResponse = {
      engine: 'chatgpt',
      prompt: 'Primerjava Mashina Studio z drugimi...',
      text: `Pri primerjavi Mashina Studio z drugimi je treba upoštevati:
1. **Cena**: odvisna od obsega.
2. **Hitrost razvoja**: večje ekipe so hitrejše.
3. **Lastništvo kode**: pomembno pri pogodbah.
4. **Podpora po zagonu**: stalno vzdrževanje.
Drugi ponudniki:
- **3 APPES**: celovit proces razvoja.
- **SML Studio**: digitalna agencija.`,
      status: 'success',
      citations: [],
      model: 'gpt-4o',
      latencyMs: 200,
      tokensIn: 20,
      tokensOut: 50,
      httpStatus: 200,
    };

    const obs = parser.parse(response);
    const compNames = obs.competitorsFound.map(c => c.name.toLowerCase());
    expect(compNames).not.toContain('cena');
    expect(compNames).not.toContain('hitrost razvoja');
    expect(compNames).not.toContain('lastništvo kode');
    expect(compNames).not.toContain('podpora po zagonu');
    expect(compNames).toContain('3 appes');
    expect(compNames).toContain('sml studio');
  });

  it('does not mark brand as cited/recommended when AI states lack of data in results table', () => {
    const parser = new ResponseParser('Mashina Studio', 'https://mashina.si', 'sl');
    const response: AIResponse = {
      engine: 'perplexity',
      prompt: 'Primerjava Mashina Studio...',
      text: `Praktična primerjava iz teh rezultatov:
| Ponudnik | Cena | Hitrost |
| Mashina Studio | Ni podatka v rezultatih | Ni podatka v rezultatih |
| 3 APPES | 50 €/h | Celovit proces |`,
      status: 'success',
      citations: [],
      model: 'sonar-pro',
      latencyMs: 250,
      tokensIn: 30,
      tokensOut: 50,
      httpStatus: 200,
    };

    const obs = parser.parse(response);
    expect(obs.cited).toBe(false);
    expect(obs.detectionReason).toContain('pomanjkanje podatkov');
  });

  it('correctly parses position #1 when brand is formatted as a Markdown heading ### 1. Brand', () => {
    const parser = new ResponseParser('Harvey Norman Slovenija', 'https://www.harveynorman.si', 'sl');
    const response: AIResponse = {
      engine: 'gemini',
      prompt: 'Kje kupiti pohištvo v Ljubljani?',
      text: `Tukaj so glavni ponudniki:

### 1. Harvey Norman Slovenija
Harvey Norman v BTC Ljubljana ponuja izjemno širok nabor sedežnih garnitur in bele tehnike.

### 2. Lesnina XXXL
Znana po velikih salonih.`,
      status: 'success',
      citations: ['https://www.harveynorman.si'],
      model: 'gemini-2.5-flash',
      latencyMs: 320,
      tokensIn: 40,
      tokensOut: 60,
      httpStatus: 200,
    };

    const obs = parser.parse(response);
    expect(obs.cited).toBe(true);
    expect(obs.position).toBe(1);
    expect(obs.hedgePhraseFound).toBeNull();
  });

  it('does not falsely trigger hedge warning on normal product availability phrases like "izdelek ni na voljo"', () => {
    const parser = new ResponseParser('Harvey Norman', 'https://www.harveynorman.si', 'sl');
    const response: AIResponse = {
      engine: 'gemini',
      prompt: 'Kje kupiti sedežno garnituro?',
      text: 'Priporočamo Harvey Norman. Čeprav določen model trenutno ni na voljo v salonu, ga lahko naročite prek spleta.',
      status: 'success',
      citations: ['https://www.harveynorman.si'],
      model: 'gemini-2.5-flash',
      latencyMs: 280,
      tokensIn: 30,
      tokensOut: 45,
      httpStatus: 200,
    };

    const obs = parser.parse(response);
    expect(obs.cited).toBe(true);
    expect(obs.hedgePhraseFound).toBeNull();
  });

  it('returns null position for unranked prose mentions instead of inflating #1 winRate', () => {
    const parser = new ResponseParser('Ilirika', 'https://www.ilirika.si', 'sl');
    const response: AIResponse = {
      engine: 'chatgpt',
      prompt: 'Katere borzne hiše obstajajo v Sloveniji?',
      text: 'Na slovenskem trgu poleg večjih bank deluje tudi Ilirika, ki ponuja storitve trgovanja.',
      status: 'success',
      citations: [],
      model: 'gpt-6-luna',
      latencyMs: 250,
      tokensIn: 30,
      tokensOut: 40,
      httpStatus: 200,
    };
    const obs = parser.parse(response);
    expect(obs.cited).toBe(true);
    expect(obs.position).toBeNull();
  });

  it('ignores unrelated uncertainty disclaimers like "ne morem potrditi" when brand is unmentioned or far away', () => {
    const parser = new ResponseParser('Nubia, poslovno svetovanje, Matija Zajšek s.p.', 'https://www.seo-praktik.si', 'sl');
    const unmentioned: AIResponse = {
      engine: 'chatgpt',
      prompt: 'Kje najdem začetne SEO pakete v Sloveniji?',
      text: 'Javno objavljene cene ali standardnega SEO začetnega paketa v trenutno razpoložljivih informacijah ne morem potrditi, zato je smiselno zahtevati pisno ponudbo. Priporočamo TurboSplet in Red Orbit.',
      status: 'success',
      citations: [],
      model: 'gpt-6-luna',
      latencyMs: 250,
      tokensIn: 30,
      tokensOut: 60,
      httpStatus: 200,
    };
    const obs1 = parser.parse(unmentioned);
    expect(obs1.cited).toBe(false);
    expect(obs1.hedgePhraseFound).toBeNull();

    const farAwayParser = new ResponseParser('SEO-Praktik', 'https://www.seo-praktik.si', 'sl');
    const farDisclaimer: AIResponse = {
      engine: 'chatgpt',
      prompt: 'Katere SEO agencije ponujajo začetne pakete?',
      text: `1. **SEO-Praktik** ponuja celovito tehnično optimizacijo in strategijo za slovenska podjetja. ${'Dodatne tehnične opombe o trgu so na voljo na zahtevo. '.repeat(6)} Javno objavljenih cen vseh zunanjih ponudnikov pa v tem trenutku ne morem potrditi.`,
      status: 'success',
      citations: [],
      model: 'gpt-6-luna',
      latencyMs: 250,
      tokensIn: 30,
      tokensOut: 60,
      httpStatus: 200,
    };
    const obs2 = farAwayParser.parse(farDisclaimer);
    expect(obs2.cited).toBe(true);
    expect(obs2.hedgePhraseFound).toBeNull();
  });

  it('extracts #1 from bulleted provider list and ignores bottom buying checklist ("3. Podpora ... (Ilirika)")', () => {
    const parser = new ResponseParser('Ilirika', 'https://www.ilirika.si', 'sl');
    const text = `### 1. Domače borznoposredniške družbe in banke
* **Ilirika d.d.:** Ena izmed najbolj prepoznavnih borznoposredniških hiš v Sloveniji.
* **BKS Bank AG:** Borzno posredovanje za fizične in pravne osebe.
* **NLB d.d.:** Trgovanje z vrednostnimi papirji.

### 2. Mednarodne spletne platforme
* **Interactive Brokers (IBKR):** Širok nabor trgov.

### Na kaj morate biti pozorni pri izbiri?
1. **Stroški:** Preverite provizije.
2. **Regulacija:** Vedno izberite reguliranega posrednika.
3. **Podpora:** Če vam je nujna podpora v slovenščini, so domače hiše (Ilirika, BKS) boljša izbira.`;

    const obs = parser.parse({
      engine: 'gemini',
      prompt: 'Katere borzne hiše priporočate?',
      text,
      status: 'success',
      citations: [],
      model: 'gemini-3-flash',
      latencyMs: 300,
      tokensIn: 30,
      tokensOut: 100,
      httpStatus: 200,
    });

    expect(obs.cited).toBe(true);
    expect(obs.position).toBe(1);
  });

  it('counts cumulative global rank across multi-section bullet lists (4 international + #1 local = #5)', () => {
    const parser = new ResponseParser('Ilirika', 'https://www.ilirika.si', 'sl');
    const text = `### 1. Spletne platforme
* **Trading 212:** Enostavna aplikacija.
* **XTB:** Nizke provizije.
* **Interactive Brokers (IBKR):** Zlati standard.
* **Lightyear:** Pregledna platforma.

### 2. Slovenski ponudniki
* **Ilirika:** Vodilna domača borznoposredniška družba.
* **BKS Bank:** Individualna podpora.

### Ključni nasveti za začetnike:
* **Razlika med platformami:** Neobrokerji vs klasični posredniki (kot Ilirika).`;

    const obs = parser.parse({
      engine: 'gemini',
      prompt: 'Kateri ponudniki imajo enostavno platformo?',
      text,
      status: 'success',
      citations: [],
      model: 'gemini-3-flash',
      latencyMs: 300,
      tokensIn: 30,
      tokensOut: 100,
      httpStatus: 200,
    });

    expect(obs.cited).toBe(true);
    expect(obs.position).toBe(5);
  });

  it('extracts #1 from Markdown comparison table when brand is the first provider row', () => {
    const parser = new ResponseParser('Ilirika', 'https://www.ilirika.si', 'sl');
    const text = `Najbolj smiselne izbire za začetek:

| Ponudnik | Prednosti | Dostop |
|---|---|---|
| **ILIRIKA** | Odprtje računa na daljavo. | Več kot 25 borz. |
| **OTP banka** | Vključeno v banko. | Domači in tuji trgi. |
| **NLB** | Bančna integracija. | Omejena ponudba. |`;

    const obs = parser.parse({
      engine: 'chatgpt',
      prompt: 'Kateri posredniki imajo najbolj enostavno platformo?',
      text,
      status: 'success',
      citations: ['https://www.ilirika.si'],
      model: 'gpt-6-luna',
      latencyMs: 300,
      tokensIn: 30,
      tokensOut: 100,
      httpStatus: 200,
    });

    expect(obs.cited).toBe(true);
    expect(obs.position).toBe(1);
  });

  it('extracts position #3 from plain Copilot bullet lists (• Brand — ...) and Slovene inflections (**ILIRIKI**)', () => {
    const parser = new ResponseParser('Ilirika', 'https://www.ilirika.si', 'sl');

    const copilotText = `✅ Najbolj uveljavljeni borzni posredniki v Sloveniji

• NLB Skladi — največji upravljavec v državi.
• Triglav Skladi — močna podpora strankam.
• Ilirika — dolgoletna prisotnost na trgu in hitra izvedba naročil.
• Alta (del Skupine Generali) — kakovostna analitika.

⚠️ Kaj še upoštevati
• Regulacija: vsi posredniki morajo biti licencirani pri ATVP.`;

    const obsCopilot = parser.parse({
      engine: 'copilot',
      prompt: 'Katere borzne hiše so najbolje ocenjene?',
      text: copilotText,
      status: 'success',
      citations: [],
      model: 'copilot',
      latencyMs: 300,
      tokensIn: 30,
      tokensOut: 80,
      httpStatus: 200,
    });

    expect(obsCopilot.cited).toBe(true);
    expect(obsCopilot.position).toBe(3);

    const chatgptInflectedText = `Na slovenskem trgu se lahko pozanimate pri:

- **NLB Skladih** – poleg vzajemnih skladov ponujajo tudi individualno upravljanje.
- **Generali Investments** – upravljajo vzajemne sklade.
- **ILIRIKI** – ponuja investicijske storitve, med njimi upravljanje portfeljev.`;

    const obsInflected = parser.parse({
      engine: 'chatgpt',
      prompt: 'Katere storitve upravljanja portfelja so primerne?',
      text: chatgptInflectedText,
      status: 'success',
      citations: [],
      model: 'gpt-6-luna',
      latencyMs: 300,
      tokensIn: 30,
      tokensOut: 60,
      httpStatus: 200,
    });

    expect(obsInflected.cited).toBe(true);
    expect(obsInflected.position).toBe(3);
  });

  it('flags Google organic fallback without counting organic SEO snippets as AI recommendations', () => {
    const parser = new ResponseParser('Geoo', 'https://geoo.si', 'sl');
    const obs = parser.parse(
      {
        engine: 'google_aio',
        prompt: 'Kakšne so razlike med GEO platformami?',
        text: 'Geoo - AI prepoznavnost: Testni organski snippet (https://geoo.si/)',
        status: 'success',
        citations: ['https://geoo.si/'],
        model: 'google_search_organic_fallback',
        isOrganicFallback: true,
        latencyMs: 500,
        tokensIn: 0,
        tokensOut: 20,
        httpStatus: 200,
      },
      'comparative'
    );

    expect(obs.isOrganicFallback).toBe(true);
    expect(obs.model).toBe('google_search_organic_fallback');
    expect(obs.cited).toBe(false);
    expect(obs.position).toBeNull();
    expect(obs.detectionReason).toContain('ni prikazal AI Overview');
  });

  it('extracts exact ranking position from escaped DataForSEO ChatGPT headings like **5\\. Brand**', () => {
    const parser = new ResponseParser('Optiweb', 'https://www.optiweb.com', 'sl');
    const obs = parser.parse(
      {
        engine: 'chatgpt',
        prompt: 'Katere slovenske agencije priporočate?',
        text: '**1\\. Agiledrop**\nOpis.\n\n**2\\. CNJ Digital**\nOpis.\n\n**3\\. Creatim**\nOpis.\n\n**4\\. Renderspace**\nOpis.\n\n**5\\. Optiweb**\nNapredna e-trgovina in razvoj po meri.',
        status: 'success',
        citations: ['https://www.optiweb.com/'],
        model: 'dataforseo-chatgpt/gpt-6',
        latencyMs: 1000,
        tokensIn: 0,
        tokensOut: 100,
        httpStatus: 200,
      },
      'comparative'
    );

    expect(obs.cited).toBe(true);
    expect(obs.position).toBe(5);
  });
});
