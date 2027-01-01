import { describe, expect, it } from 'vitest';
import { PHYSICS_LABS } from '../engine/physicsEngine';
import {
  PHYSICS_REAL_WORLD_LIST,
  computeCargoShipDraft,
  computeDimmerCircuit,
  computeHouseholdBreaker,
  computeMagnifyingLens,
  computeMarketScale,
  computePeriscopeRay,
  computeSpearfishingRefraction,
  computeSubmarineBuoyancy,
  resolvePhysicsRealWorldMatch,
} from './realWorldPhysics';

describe('realWorldPhysics — 10 Deterministic Physics Real-World Scenarios', () => {
  it('provides exactly 10 real-world physics scenarios covering all 5 KHTN 6-9 labs', () => {
    expect(PHYSICS_REAL_WORLD_LIST).toHaveLength(10);
    for (const lab of PHYSICS_LABS) {
      const count = PHYSICS_REAL_WORLD_LIST.filter((s) => s.labId === lab.id).length;
      expect(count).toBe(2);
      const match = resolvePhysicsRealWorldMatch(lab.id);
      expect(match.scenario.labId).toBe(lab.id);
    }
  });

  it('Lớp 6: Market hanging scale obeys P = 10m and detects overload > 2.5 kg', () => {
    const normal = computeMarketScale([100, 300, 500]); // 900g => 9N
    expect(normal.weightN).toBeCloseTo(9.0, 2);
    expect(normal.overLimit).toBe(false);

    const overload = computeMarketScale([1500, 1500]); // 3000g => 30N > 25N
    expect(overload.weightN).toBeCloseTo(30.0, 2);
    expect(overload.overLimit).toBe(true);
  });

  it('Lớp 7: Periscope aligns cleanly at 45° with i = i\' = 45°', () => {
    const aligned = computePeriscopeRay(45);
    expect(aligned.aligned).toBe(true);
    expect(aligned.incidentDeg).toBe(45);
    expect(aligned.reflectedDeg).toBe(45);
    expect(aligned.exitDeviationDeg).toBe(0);
  });

  it('Lớp 8: Submarine ballast transitions cleanly between floating, neutral, and diving', () => {
    expect(computeSubmarineBuoyancy(0).state).toBe('floating');
    expect(computeSubmarineBuoyancy(18).state).toBe('neutral');
    expect(computeSubmarineBuoyancy(32).state).toBe('diving');
  });

  it('Lớp 8: Cargo ship floats higher in sea water (1030 kg/m³) than fresh water (1000 kg/m³)', () => {
    const fresh = computeCargoShipDraft(5, 'fresh');
    const sea = computeCargoShipDraft(5, 'sea');
    expect(sea.displacedVolumeM3).toBeLessThan(fresh.displacedVolumeM3);
    expect(computeCargoShipDraft(9, 'fresh').sinks).toBe(true);
  });

  it('Lớp 9: Dimmer fuse trips when R_b drops too low (I > 2.2 A) and resets current to 0 when blown', () => {
    const safe = computeDimmerCircuit(8, false); // I = 12 / 12 = 1 A
    expect(safe.currentA).toBeCloseTo(1.0, 2);
    expect(safe.shouldBlowFuse).toBe(false);

    const overload = computeDimmerCircuit(0, false); // I = 12 / 4 = 3 A > 2.2 A
    expect(overload.currentA).toBeCloseTo(3.0, 2);
    expect(overload.shouldBlowFuse).toBe(true);

    const blown = computeDimmerCircuit(0, true);
    expect(blown.currentA).toBe(0);
  });

  it('Lớp 9: Household parallel circuit trips CB when kettle + fan + LED exceed 8.5 A; series turns all off if any switch is open', () => {
    const tripped = computeHouseholdBreaker(
      { led: true, fan: true, kettle: true },
      'parallel'
    );
    expect(tripped.totalPowerW).toBe(1875);
    expect(tripped.tripped).toBe(true);

    const seriesOff = computeHouseholdBreaker(
      { led: true, fan: false, kettle: true },
      'series'
    );
    expect(seriesOff.allOffDueToSeries).toBe(true);
    expect(seriesOff.totalCurrentA).toBe(0);
  });

  it('Lớp 9: Spearfishing refraction bends ray away from normal (r > i) from water to air', () => {
    const r = computeSpearfishingRefraction(30);
    expect(r.totalInternalReflection).toBe(false);
    expect(r.refractedAngleDeg).toBeGreaterThan(30);
  });

  it('Lớp 9: Magnifying glass produces virtual upright magnified image for d < f', () => {
    const lens = computeMagnifyingLens(6, 10);
    expect(lens.imageType).toBe('virtual_upright');
    expect(Math.abs(lens.magnification ?? 0)).toBeGreaterThan(1);
  });
});
