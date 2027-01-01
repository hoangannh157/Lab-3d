import { describe, expect, it } from 'vitest';
import { CHEMICAL_CATALOG, evaluateMixture } from '../engine/ruleEngine';
import {
  REAL_WORLD_SCENARIO_LIST,
  formatChemicalSubscripts,
  resolveRealWorldMatch,
} from './realWorldChemistry';

function pickChemicals(ids: string[]) {
  return ids
    .map((id) => CHEMICAL_CATALOG.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));
}

describe('realWorldChemistry — Dynamic Mapping & Scientific Safety Lock', () => {
  it('provides all 10 interactive real-world chemistry scenarios', () => {
    expect(REAL_WORLD_SCENARIO_LIST).toHaveLength(10);
  });

  it('KHÓA AN TOÀN: NaOH + HCl triggers mandatory warning against drinking/field-applying NaOH', () => {
    const ids = ['naoh_aq', 'hcl_aq'];
    const result = evaluateMixture(ids);
    const match = resolveRealWorldMatch(ids, pickChemicals(ids), result);

    expect(match.isOutOfScope).toBe(false);
    expect(match.scenario?.id).toBe('soil_liming');
    expect(match.safetyLockBannerVi).toBeTruthy();
    expect(match.safetyLockBannerVi).toContain('TUYỆT ĐỐI KHÔNG uống');
    expect(match.safetyLockBannerVi).toContain('Ca(OH)₂');
    expect(match.safetyLockBannerVi).toContain('NaHCO₃');
  });

  it('KHÓA AN TOÀN: CuSO4 + NaOH triggers mandatory warning against spraying NaOH on crops', () => {
    const ids = ['cuso4_aq', 'naoh_aq'];
    const result = evaluateMixture(ids);
    const match = resolveRealWorldMatch(ids, pickChemicals(ids), result);

    expect(match.isOutOfScope).toBe(false);
    expect(match.scenario?.id).toBe('bordeaux_fungicide');
    expect(match.safetyLockBannerVi).toBeTruthy();
    expect(match.safetyLockBannerVi).toContain('TUYỆT ĐỐI KHÔNG phun');
    expect(match.safetyLockBannerVi).toContain('Ca(OH)₂');
  });

  it('KHÓA AN TOÀN: Ca(OH)2 + CuSO4 (safe real-world reagent) does not falsely trigger caustic NaOH lock', () => {
    const ids = ['cuso4_aq', 'caoh2_aq'];
    const result = evaluateMixture(ids);
    const match = resolveRealWorldMatch(ids, pickChemicals(ids), result);

    expect(match.scenario?.id).toBe('bordeaux_fungicide');
    expect(match.safetyLockBannerVi).toBeNull();
  });

  it('maps all key KHTN 6-9 free-mode pairs dynamically to the right real-world scenario', () => {
    const cases: [string[], string, boolean?][] = [
      [['caco3_s', 'vinegar_aq'], 'kettle_descaling_acid_rain'],
      [['baking_soda_s', 'vinegar_aq'], 'baking_fire_extinguisher'],
      [['fe2o3_s', 'hcl_aq'], 'rust_removal'],
      [['c6h12o6_aq', 'tollens_aq'], 'silver_mirror_thermos', true],
      [['starch_aq', 'i2_aq'], 'starch_food_test'],
      [['h2o2_aq', 'mno2_s'], 'wound_h2o2_catalase'],
      [['fe_s', 'hcl_aq'], 'sour_soup_cookware'],
      [['cu_s', 'hcl_aq'], 'sour_soup_cookware'],
      [['cooking_oil_l', 'water_l'], 'oil_water_filtration'],
    ];

    for (const [ids, expectedId, burnerOn] of cases) {
      const result = evaluateMixture(ids, { burnerOn: Boolean(burnerOn) });
      const match = resolveRealWorldMatch(ids, pickChemicals(ids), result);
      expect(match.isOutOfScope).toBe(false);
      expect(match.scenario?.id).toBe(expectedId);
    }
  });

  it('does not fabricate examples for Tier 3 out-of-scope mixtures and suggests 2 verified pairs', () => {
    const fakeTier3 = {
      kind: 'out_of_scope' as const,
      tier: 'tier3_unverified' as const,
      phenomenonVi: 'Ngoài phạm vi mô phỏng kiểm chứng.',
      thermalStatus: 'neutral' as const,
      ghsLevel: 'irritant' as const,
      safetyAlertVi: 'Chưa kiểm chứng.',
      targetVisual: {
        liquidLevel: 0.4,
        liquidColorHex: '#cbd5e1',
        liquidOpacity: 0.4,
        bubbleRate: 0,
        bubbleColorHex: '#ffffff',
        precipitateAmount: 0,
        precipitateColorHex: '#ffffff',
        smokeLevel: 0,
        temperatureC: 25,
        pH: 7,
        burnerOn: false,
        progress: 0,
      },
    };
    const match = resolveRealWorldMatch(['unknown_x', 'unknown_y'], [], fakeTier3);
    expect(match.isOutOfScope).toBe(true);
    expect(match.scenario).toBeNull();
    expect(match.suggestedPairs).toHaveLength(2);
  });

  it('formats chemical subscripts in GHS text cleanly without breaking GHS codes or percentages', () => {
    const raw = 'GHS05: Acid mạnh H2SO4, khí CO2, nước H2O, Ca(OH)2 và tiến trình 100%.';
    const formatted = formatChemicalSubscripts(raw);
    expect(formatted).toContain('GHS05');
    expect(formatted).toContain('H₂SO₄');
    expect(formatted).toContain('CO₂');
    expect(formatted).toContain('H₂O');
    expect(formatted).toContain('Ca(OH)₂');
    expect(formatted).toContain('100%');
  });
});
