import { describe, expect, it } from 'vitest';
import sharedPhysicsJson from '../../../data-pipeline/shared_physics_tests.json';
import {
  type ArchimedesInput,
  type CircuitInput,
  type LensInput,
  type ReflectionInput,
  type RefractionInput,
  type SpringInput,
  solveConvergingLens,
  solveDensityArchimedes,
  solveLightReflection,
  solveOhmCircuit,
  solveRefraction,
  solveSpringDynamometer,
} from './physicsEngine';

interface PhysicsTestCase {
  id: string;
  lab: 'spring' | 'reflection' | 'archimedes' | 'ohm' | 'refraction' | 'lens';
  input: Record<string, unknown>;
  expected: Record<string, unknown>;
}

const CASES = sharedPhysicsJson as PhysicsTestCase[];

describe('Deterministic Physics Engine (KHTN 6–9) — Shared 25-Case Suite', () => {
  it('Covers at least 20 verified numeric cases across all 5 physics labs', () => {
    expect(CASES.length).toBeGreaterThanOrEqual(20);
  });

  for (const tc of CASES) {
    it(`Physics case ${tc.id}`, () => {
      let actual: Record<string, unknown>;
      if (tc.lab === 'spring') {
        actual = solveSpringDynamometer(tc.input as unknown as SpringInput) as unknown as Record<string, unknown>;
      } else if (tc.lab === 'reflection') {
        actual = solveLightReflection(tc.input as unknown as ReflectionInput) as unknown as Record<string, unknown>;
      } else if (tc.lab === 'archimedes') {
        actual = solveDensityArchimedes(tc.input as unknown as ArchimedesInput) as unknown as Record<string, unknown>;
      } else if (tc.lab === 'ohm') {
        actual = solveOhmCircuit(tc.input as unknown as CircuitInput) as unknown as Record<string, unknown>;
      } else if (tc.lab === 'refraction') {
        actual = solveRefraction(tc.input as unknown as RefractionInput) as unknown as Record<string, unknown>;
      } else {
        actual = solveConvergingLens(tc.input as unknown as LensInput) as unknown as Record<string, unknown>;
      }

      for (const [key, expVal] of Object.entries(tc.expected)) {
        if (typeof expVal === 'number') {
          expect(actual[key]).toBeCloseTo(expVal, 2);
        } else {
          expect(actual[key]).toBe(expVal);
        }
      }
    });
  }
});
