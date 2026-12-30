import { describe, it, expect } from 'vitest';
import {
  cleanDomainRoot,
  inferCompanyName,
  inferIndustry,
  getTopCompetitorSuggestions,
} from '@/lib/engine/brand-inference';

describe('Brand Inference & Competitor Suggestion Engine', () => {
  describe('cleanDomainRoot', () => {
    it('normalizes full URLs with protocols, paths, and www', () => {
      expect(cleanDomainRoot('https://www.theother.si/')).toBe('theother');
      expect(cleanDomainRoot('http://theother.si/o-nas')).toBe('theother');
      expect(cleanDomainRoot('https://www.theother.si?ref=123')).toBe('theother');
    });

    it('handles subdomains and common Slovenian / international TLDs', () => {
      expect(cleanDomainRoot('shop.bigbang.si')).toBe('bigbang');
      expect(cleanDomainRoot('https://harveynorman.si')).toBe('harveynorman');
      expect(cleanDomainRoot('https://optiweb.com')).toBe('optiweb');
      expect(cleanDomainRoot('https://petrol.si')).toBe('petrol');
      expect(cleanDomainRoot('https://mimovrste.com')).toBe('mimovrste');
    });
  });

  describe('inferCompanyName', () => {
    it('accurately resolves known Slovenian brands and agencies', () => {
      expect(inferCompanyName('https://www.theother.si/')).toBe('The Other');
      expect(inferCompanyName('theother.si')).toBe('The Other');
      expect(inferCompanyName('https://bigbang.si')).toBe('Big Bang');
      expect(inferCompanyName('https://harveynorman.si')).toBe('Harvey Norman');
      expect(inferCompanyName('https://sensilab.si')).toBe('Sensilab');
      expect(inferCompanyName('https://dromagency.com')).toBe('DROM agency');
      expect(inferCompanyName('agencija101.si')).toBe('Agencija 101');
      expect(inferCompanyName('futuraddb.si')).toBe('Futura DDB');
      expect(inferCompanyName('petrol.si')).toBe('Petrol');
      expect(inferCompanyName('lesnina.si')).toBe('Lesnina XXXL');
    });

    it('infers clean titles for hyphenated and unlisted brand domains', () => {
      expect(inferCompanyName('super-hrana.si')).toBe('Super Hrana');
      expect(inferCompanyName('creative-studio.si')).toBe('Creative Studio');
      expect(inferCompanyName('thebrand.si')).toBe('The Brand');
      expect(inferCompanyName('lumendigital.si')).toBe('Lumen Digital');
    });
  });

  describe('inferIndustry', () => {
    it('infers correct industry category for known brands', () => {
      expect(inferIndustry('theother.si')).toBe('Marketing & Digitalna Agencija');
      expect(inferIndustry('bigbang.si')).toBe('Elektronika & Bela Tehnika');
      expect(inferIndustry('sensilab.si')).toBe('Prehranska Dopolnila & Zdravje');
      expect(inferIndustry('lesnina.si')).toBe('Pohištvo & Oprema za Dom');
      expect(inferIndustry('petrol.si')).toBe('Energetika, Goriva & Mobilnost');
      expect(inferIndustry('telemach.si')).toBe('Telekomunikacije & Internet');
    });

    it('infers industry from domain keywords when brand is unknown', () => {
      expect(inferIndustry('novamarketing.si')).toBe('Marketing & Digitalna Agencija');
      expect(inferIndustry('mojaspletna-trgovina.si')).toBe('Elektronika & E-Trgovina');
      expect(inferIndustry('zdravahrana-dopolnila.si')).toBe('Zdravje & Prehranska Dopolnila');
    });
  });

  describe('getTopCompetitorSuggestions', () => {
    it('auto-suggests competitors for The Other without self-inclusion', () => {
      const suggestions = getTopCompetitorSuggestions('https://www.theother.si/');
      expect(suggestions.length).toBeGreaterThan(3);
      expect(suggestions).toContain('DROM agency');
      expect(suggestions).toContain('Futura DDB');
      expect(suggestions).toContain('Agencija 101');
      // Target brand must be excluded
      expect(suggestions).not.toContain('The Other');
      expect(suggestions.some((s) => s.toLowerCase() === 'the other')).toBe(false);
    });

    it('auto-suggests competitors for Big Bang without self-inclusion', () => {
      const suggestions = getTopCompetitorSuggestions('https://www.bigbang.si/');
      expect(suggestions).toContain('Mimovrste');
      expect(suggestions).toContain('Shoppster');
      expect(suggestions).not.toContain('Big Bang');
    });

    it('auto-suggests competitors for Sensilab without self-inclusion', () => {
      const suggestions = getTopCompetitorSuggestions('https://sensilab.si/');
      expect(suggestions).toContain('Malinca');
      expect(suggestions).toContain('Biostile');
      expect(suggestions).not.toContain('Sensilab');
    });

    it('accurately resolves Used Products Ljubljana and suggests real pawn/used shop competitors', () => {
      expect(inferCompanyName('www.usedproductsljubljana.si')).toBe('Used Products Ljubljana');
      expect(inferIndustry('www.usedproductsljubljana.si')).toBe('Zastavljalnica, Odkup & Rabljeni Izdelki');

      const suggestions = getTopCompetitorSuggestions('www.usedproductsljubljana.si', 'Pawn Shop');
      expect(suggestions).toContain('Zastavljalnica Ljubljana');
      expect(suggestions).toContain('Odkup.si');
      expect(suggestions).toContain('Bolha.com');
      expect(suggestions).toContain('Cash Converters');
      expect(suggestions).not.toContain('Optiweb');
      expect(suggestions).not.toContain('Used Products Ljubljana');
    });

    it('auto-suggests relevant digital/eCommerce agencies for Optiweb without self-inclusion', () => {
      const suggestions = getTopCompetitorSuggestions('https://www.optiweb.com');
      expect(suggestions).toContain('Innovatif');
      expect(suggestions).toContain('Red Orbit');
      expect(suggestions).not.toContain('Optiweb');
      expect(suggestions.some((s) => s.toLowerCase() === 'optiweb')).toBe(false);
      // Digital agencies should not suggest general retail stores
      expect(suggestions).not.toContain('Mimovrste');
    });
  });
});

