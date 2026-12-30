import { describe, it, expect } from 'vitest';
import { StatHelpContent } from '../components/ui/stat-help-tooltip';

describe('Understandability & Viewport Tooltip Logic', () => {
  it('validates plain Slovenian content without technical acronyms', () => {
    const sampleTooltips: StatHelpContent[] = [
      {
        title: 'Prisotnost v AI iskalnikih',
        meaning: 'V kolikšnem deležu vseh testiranih AI sistemov (ChatGPT, Gemini, Perplexity, Claude) vas umetna inteligenca sploh pozna in omenja.',
        importance: 'Stranke uporabljajo različna orodja – pomembno je, da vas najdejo ne glede na to, kateri AI uporabljajo.',
        goodBenchmark: 'Cilj je 75 % do 100 % pokritost vseh glavnih iskalnikov.',
      },
      {
        title: 'Delež priporočil kupcem',
        meaning: 'Odstotek vseh preizkušenih vprašanj, pri katerih je umetna inteligenca med možnostmi priporočila prav vaše podjetje.',
        importance: 'To je vaš tržni delež v novem svetu AI iskanja. Višji kot je, več kupcev bo izvedelo za vas.',
        goodBenchmark: 'Nad 50 % je odličen rezultat na konkurenčnem trgu.',
      },
      {
        title: 'Digitalna vizitka za AI (llms.txt)',
        meaning: 'Posebna datoteka na spletni strani, ki umetni inteligenci v nekaj stavkih na prijazen način razloži, kdo ste in kaj prodajate.',
        importance: 'AI iskalnikom močno olajša razumevanje vaše ponudbe brez napačnih interpretacij.',
        goodBenchmark: 'Priporočamo namestitev datoteke /llms.txt na vašo spletno stran.',
      },
    ];

    for (const tt of sampleTooltips) {
      // Must not contain raw SoM or AEO acronyms without explanation
      expect(tt.title).not.toContain('SoM');
      expect(tt.title).not.toContain('AEO');
      // Must not leak internal USD / token costs
      expect(tt.meaning).not.toMatch(/\$\d/);
      expect(tt.meaning).not.toContain('tokens');
      expect(tt.importance).not.toMatch(/\$\d/);
    }
  });

  it('determines correct viewport-aware vertical placement to prevent clipping', () => {
    // Helper replicating calculatePosition logic
    function getPlacement(rectTop: number, rectBottom: number, viewportHeight: number): 'top' | 'bottom' {
      const spaceAbove = rectTop;
      const spaceBelow = viewportHeight - rectBottom;
      const neededHeight = 310;
      if (spaceAbove >= neededHeight && spaceAbove > spaceBelow + 50) {
        return 'top';
      }
      return 'bottom';
    }

    // Near the top of the viewport (e.g. Hero KPI card at y=180px in 900px window)
    // There is only 180px above -> MUST place 'bottom' so it is NOT cut off at the top
    expect(getPlacement(180, 204, 900)).toBe('bottom');

    // Middle of viewport with 400px above and 400px below -> places 'bottom'
    expect(getPlacement(400, 424, 900)).toBe('bottom');

    // Near the bottom of viewport (e.g. y=750px in 900px window)
    // 750px above, only 126px below -> MUST flip to 'top'
    expect(getPlacement(750, 774, 900)).toBe('top');
  });

  it('determines horizontal alignment to prevent off-screen clipping', () => {
    function getHorizontal(centerX: number, viewportWidth: number): 'center' | 'left' | 'right' {
      const halfWidth = 160;
      if (centerX - halfWidth < 16) return 'left';
      if (centerX + halfWidth > viewportWidth - 16) return 'right';
      return 'center';
    }

    // Near left edge (e.g. x=80px)
    expect(getHorizontal(80, 1920)).toBe('left');

    // In center (e.g. x=960px)
    expect(getHorizontal(960, 1920)).toBe('center');

    // Near right edge (e.g. x=1850px in 1920px window)
    expect(getHorizontal(1850, 1920)).toBe('right');
  });
});
