import { FED_INSTITUTIONAL_CRITERIA_SEED } from './evaluation-fed-institutional.seed';

describe('FED_INSTITUTIONAL_CRITERIA_SEED', () => {
  it('defines 12 institutional indicators', () => {
    expect(FED_INSTITUTIONAL_CRITERIA_SEED).toHaveLength(12);
  });

  it('uses Focus, Engagement and Discipline blocks', () => {
    const bloques = new Set(FED_INSTITUTIONAL_CRITERIA_SEED.map((c) => c.bloque));
    expect(bloques.has('Focus')).toBe(true);
    expect(bloques.has('Engagement')).toBe(true);
    expect(bloques.has('Discipline')).toBe(true);
  });

  it('includes textoAyuda for each criterion', () => {
    for (const c of FED_INSTITUTIONAL_CRITERIA_SEED) {
      expect(c.textoAyuda.trim().length).toBeGreaterThan(10);
    }
  });
});
