import { describe, expect, it } from 'vitest';
import sharedCasesJson from '../../../data-pipeline/shared_test_cases.json';
import experimentsJson from '../data/experiments.json';
import type { ExperimentFSM } from '../types/lab';
import { advanceExperimentFsm, createInitialFsmState } from './experimentFsm';
import { CHEMICAL_CATALOG, evaluateMixture } from './ruleEngine';

interface SharedTestCase {
  id: string;
  chemicalIds: string[];
  burnerOn: boolean;
  expectedKind: string;
  expectedTier: string;
  expectBubbles: boolean;
  expectPrecipitate: boolean;
  expectedEquationLatex?: string;
}

const SHARED_CASES: SharedTestCase[] = sharedCasesJson as SharedTestCase[];

describe('Deterministic 3-Tier Rule Engine — Shared 40-Case Parity Suite', () => {
  it('Loads at least 38 Tier-1 chemicals & everyday items with strict GDPT 2018 IUPAC names', () => {
    expect(CHEMICAL_CATALOG.length).toBeGreaterThanOrEqual(38);
    const forbidden = /\b(axit|bazơ|oxit|đồng sunfat)\b/i;
    for (const chem of CHEMICAL_CATALOG) {
      expect(chem.nameVi).not.toMatch(forbidden);
      expect(chem.safetyNoteVi).not.toMatch(forbidden);
    }
  });

  for (const tc of SHARED_CASES) {
    it(`Shared case ${tc.id}`, () => {
      const res = evaluateMixture(tc.chemicalIds, { burnerOn: tc.burnerOn });
      expect(res.kind).toBe(tc.expectedKind);
      expect(res.tier).toBe(tc.expectedTier);
      if (tc.expectBubbles) {
        expect(res.targetVisual.bubbleRate).toBeGreaterThan(0);
      } else {
        expect(res.targetVisual.bubbleRate).toBe(0);
      }
      if (tc.expectPrecipitate) {
        expect(res.targetVisual.precipitateAmount).toBeGreaterThan(0);
      } else {
        expect(res.targetVisual.precipitateAmount).toBe(0);
      }
      if (tc.expectedKind === 'physical' || tc.expectedKind === 'out_of_scope') {
        expect(res.equationLatex).toBeUndefined();
      }
      if (tc.expectedEquationLatex) {
        expect(res.equationLatex).toBe(tc.expectedEquationLatex);
      }
    });
  }

  it('Turns vivid pink with Phenolphthalein in NaOH and decolorizes after HCl neutralization', () => {
    const pink = evaluateMixture(['naoh_aq', 'phenolphthalein_aq']);
    expect(pink.targetVisual.liquidColorHex).toBe('#ec4899');

    const neutralized = evaluateMixture(['naoh_aq', 'hcl_aq', 'phenolphthalein_aq']);
    expect(neutralized.kind).toBe('chemical');
    expect(neutralized.targetVisual.pH).toBe(7.0);
    expect(neutralized.targetVisual.liquidColorHex).not.toBe('#ec4899');
  });
});

describe('8 KHTN 6-9 Experiment FSMs', () => {
  const experiments = experimentsJson as ExperimentFSM[];

  it('Contains all 8 verified FSM experiments spanning grades 6, 8, and 9', () => {
    expect(experiments.length).toBe(8);
    const grades = new Set(experiments.map((e) => e.grade));
    expect(grades.has(6)).toBe(true);
    expect(grades.has(8)).toBe(true);
    expect(grades.has(9)).toBe(true);
  });

  it('Advances CuSO4 + NaOH FSM and flags out-of-order safety violation', () => {
    const exp = experiments.find((e) => e.id === 'exp_khtn8_cuso4_naoh')!;
    let state = createInitialFsmState(exp);
    state = advanceExperimentFsm(exp, state, {
      action: 'add_chemical',
      chemicalId: 'naoh_aq',
    });
    expect(state.safetyViolations.length).toBe(1);
    expect(state.score).toBe(85);

    state = advanceExperimentFsm(exp, state, { action: 'add_chemical', chemicalId: 'cuso4_aq' });
    state = advanceExperimentFsm(exp, state, { action: 'add_chemical', chemicalId: 'naoh_aq' });
    state = advanceExperimentFsm(exp, state, { action: 'dip_litmus', chemicalId: 'litmus_paper' });
    expect(state.completed).toBe(true);
  });
});
