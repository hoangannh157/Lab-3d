import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { GraphicsMode, VisualState } from '../../types/lab';
import {
  BEAKER_INNER_BOTTOM_Y,
  BEAKER_INNER_RADIUS,
  BEAKER_MAX_LIQUID_HEIGHT,
} from './Beaker';

interface ParticlesProps {
  visualState: VisualState;
  graphicsMode: GraphicsMode;
  animatedProgress?: number;
  vesselPosition: [number, number, number];
}

const MAX_BUBBLES = 120;
const MAX_PRECIPITATE = 140;
const MAX_SMOKE = 28;

// Module-level scratch objects (ZERO allocations in useFrame)
const DUMMY = new THREE.Object3D();
const SCRATCH_COLOR = new THREE.Color();

interface BubbleSeed {
  angle: number;
  radiusRatio: number;
  phase: number;
  speed: number;
  baseScale: number;
  wobbleFreq: number;
}

interface PrecipSeed {
  angle: number;
  radiusRatio: number;
  y: number;
  fallSpeed: number;
  baseScale: number;
  rotX: number;
  rotY: number;
}

interface SmokeSeed {
  angle: number;
  radius: number;
  phase: number;
  speed: number;
  baseScale: number;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function Particles({
  visualState,
  graphicsMode,
  animatedProgress,
  vesselPosition,
}: ParticlesProps) {
  const bubbleRef = useRef<THREE.InstancedMesh>(null);
  const bubbleMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const precipRef = useRef<THREE.InstancedMesh>(null);
  const precipMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const smokeRef = useRef<THREE.InstancedMesh>(null);
  const smokeMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const bubbleGeom = useMemo(() => new THREE.SphereGeometry(0.028, 8, 8), []);
  const precipGeom = useMemo(() => new THREE.DodecahedronGeometry(0.026, 0), []);
  const smokeGeom = useMemo(() => new THREE.SphereGeometry(0.11, 8, 8), []);

  const bubbleSeeds = useMemo<BubbleSeed[]>(() => {
    const rng = seededRandom(1024);
    return Array.from({ length: MAX_BUBBLES }, () => ({
      angle: rng() * Math.PI * 2,
      radiusRatio: Math.sqrt(rng()) * 0.86,
      phase: rng(),
      speed: 0.45 + rng() * 0.85,
      baseScale: 0.55 + rng() * 1.15,
      wobbleFreq: 2.0 + rng() * 4.0,
    }));
  }, []);

  const precipSeeds = useMemo<PrecipSeed[]>(() => {
    const rng = seededRandom(2048);
    return Array.from({ length: MAX_PRECIPITATE }, () => ({
      angle: rng() * Math.PI * 2,
      radiusRatio: Math.sqrt(rng()) * 0.88,
      y: rng(),
      fallSpeed: 0.14 + rng() * 0.22,
      baseScale: 0.65 + rng() * 1.0,
      rotX: rng() * Math.PI,
      rotY: rng() * Math.PI,
    }));
  }, []);

  const smokeSeeds = useMemo<SmokeSeed[]>(() => {
    const rng = seededRandom(4096);
    return Array.from({ length: MAX_SMOKE }, () => ({
      angle: rng() * Math.PI * 2,
      radius: rng() * 0.28,
      phase: rng(),
      speed: 0.25 + rng() * 0.25,
      baseScale: 0.7 + rng() * 0.9,
    }));
  }, []);

  const smoothLevelRef = useRef(visualState.liquidLevel);
  const bubbleWasEmptyRef = useRef(false);
  const precipWasEmptyRef = useRef(false);
  const smokeWasEmptyRef = useRef(false);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const lowScale = graphicsMode === 'low' ? 0.34 : 1.0;

    smoothLevelRef.current = THREE.MathUtils.lerp(
      smoothLevelRef.current,
      visualState.liquidLevel,
      1 - Math.exp(-4.5 * dt)
    );
    const liquidTopY =
      BEAKER_INNER_BOTTOM_Y +
      Math.max(0.12, smoothLevelRef.current * BEAKER_MAX_LIQUID_HEIGHT);
    const liquidSpan = Math.max(0.1, liquidTopY - BEAKER_INNER_BOTTOM_Y);

    // 1. Rising Gas Bubbles (InstancedMesh - 1 Draw Call; skip GPU upload when idle)
    if (bubbleRef.current) {
      const rate = visualState.bubbleRate;
      const activeCount =
        rate <= 0.01 ? 0 : Math.floor(MAX_BUBBLES * Math.min(1, rate) * lowScale);
      if (activeCount === 0) {
        if (!bubbleWasEmptyRef.current) {
          bubbleRef.current.count = 0;
          bubbleWasEmptyRef.current = true;
        }
      } else {
        bubbleWasEmptyRef.current = false;
        bubbleRef.current.count = activeCount;
        const isFountain = rate >= 0.95; // Coca-Cola + Mentos explosive nucleation

        for (let i = 0; i < activeCount; i++) {
          const seed = bubbleSeeds[i];
          const travelSpeed = seed.speed * (0.65 + rate * 1.45);
          const progress = (seed.phase + t * travelSpeed) % 1;

          const maxRise = isFountain ? liquidSpan + 0.78 : liquidSpan;
          const y = BEAKER_INNER_BOTTOM_Y + 0.03 + progress * maxRise;
          const r = seed.radiusRatio * (BEAKER_INNER_RADIUS - 0.05);
          const wobble = Math.sin(t * seed.wobbleFreq + seed.angle) * 0.03;
          const x = Math.cos(seed.angle) * r + wobble;
          const z = Math.sin(seed.angle) * r + wobble;

          const popEnvelope = progress > 0.9 ? (1 - progress) * 10 : 1;
          const scale = seed.baseScale * (0.65 + progress * 0.65) * popEnvelope;

          DUMMY.position.set(x, y, z);
          DUMMY.rotation.set(0, 0, 0);
          DUMMY.scale.setScalar(Math.max(0.001, scale));
          DUMMY.updateMatrix();
          bubbleRef.current.setMatrixAt(i, DUMMY.matrix);
        }
        bubbleRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    if (bubbleMatRef.current) {
      SCRATCH_COLOR.set(visualState.bubbleColorHex);
      bubbleMatRef.current.color.lerp(SCRATCH_COLOR, 1 - Math.exp(-6 * dt));
    }

    // 2. Settling Precipitate Flakes (chỉ hiển thị khi precipitateAmount > 0.02 — 0 đốm giả dưới đáy cốc)
    if (precipRef.current) {
      const amount = visualState.precipitateAmount;
      const effectiveProgress = animatedProgress ?? visualState.progress;
      const fullySettled = visualState.bubbleRate <= 0.01 && effectiveProgress >= 95;
      const activeCount =
        amount <= 0.02 ? 0 : Math.floor(MAX_PRECIPITATE * Math.min(1, amount) * lowScale);

      if (activeCount === 0) {
        if (!precipWasEmptyRef.current) {
          precipRef.current.count = 0;
          precipWasEmptyRef.current = true;
        }
      } else {
        precipWasEmptyRef.current = false;
        precipRef.current.count = activeCount;
        for (let i = 0; i < activeCount; i++) {
          const seed = precipSeeds[i];
          const isSettled = fullySettled || i % 3 !== 0;
          const r = seed.radiusRatio * (BEAKER_INNER_RADIUS - 0.06);
          let y: number;
          if (isSettled) {
            const radialDome = Math.max(0, 1 - seed.radiusRatio * seed.radiusRatio) * 0.21;
            y = BEAKER_INNER_BOTTOM_Y + 0.025 + (radialDome + seed.y * 0.05) * amount;
          } else {
            const fallCycle = 1 - ((seed.y + t * seed.fallSpeed) % 1);
            y = BEAKER_INNER_BOTTOM_Y + 0.04 + fallCycle * (liquidSpan * 0.68);
          }

          const drift = isSettled ? 0 : Math.sin(t * 1.4 + seed.angle) * 0.02;
          const x = Math.cos(seed.angle) * r + drift;
          const z = Math.sin(seed.angle) * r - drift;

          DUMMY.position.set(x, y, z);
          DUMMY.rotation.set(seed.rotX + (isSettled ? 0 : t * 0.45), seed.rotY, 0);
          DUMMY.scale.setScalar(seed.baseScale * (0.75 + amount * 0.45));
          DUMMY.updateMatrix();
          precipRef.current.setMatrixAt(i, DUMMY.matrix);
        }
        precipRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    if (precipMatRef.current) {
      SCRATCH_COLOR.set(visualState.precipitateColorHex);
      precipMatRef.current.color.lerp(SCRATCH_COLOR, 1 - Math.exp(-5 * dt));
    }

    // 3. Vapor / CO2 Mist Plume (InstancedMesh - 1 Draw Call)
    if (smokeRef.current) {
      const smoke = visualState.smokeLevel;
      const activeCount =
        smoke <= 0.02 ? 0 : Math.floor(MAX_SMOKE * Math.min(1, smoke) * lowScale);

      if (activeCount === 0) {
        if (!smokeWasEmptyRef.current) {
          smokeRef.current.count = 0;
          smokeWasEmptyRef.current = true;
        }
      } else {
        smokeWasEmptyRef.current = false;
        smokeRef.current.count = activeCount;
        for (let i = 0; i < activeCount; i++) {
          const seed = smokeSeeds[i];
          const progress = (seed.phase + t * seed.speed) % 1;
          const y = Math.max(liquidTopY + 0.05, 1.35) + progress * 1.15;
          const spread = seed.radius * (1 + progress * 1.6);
          const x = Math.cos(seed.angle + t * 0.4) * spread;
          const z = Math.sin(seed.angle + t * 0.4) * spread;
          const fade = Math.sin(progress * Math.PI);

          DUMMY.position.set(x, y, z);
          DUMMY.rotation.set(0, 0, 0);
          DUMMY.scale.setScalar(Math.max(0.001, seed.baseScale * (0.6 + progress) * fade));
          DUMMY.updateMatrix();
          smokeRef.current.setMatrixAt(i, DUMMY.matrix);
        }
        smokeRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    if (smokeMatRef.current) {
      smokeMatRef.current.opacity = Math.min(0.28, visualState.smokeLevel * 0.34);
    }
  });

  return (
    <group position={vesselPosition}>
      {/* Rising Gas Bubbles */}
      <instancedMesh
        ref={bubbleRef}
        args={[bubbleGeom, undefined, MAX_BUBBLES]}
        frustumCulled={false}
        renderOrder={2}
      >
        <meshStandardMaterial
          ref={bubbleMatRef}
          color={visualState.bubbleColorHex}
          transparent
          opacity={0.78}
          roughness={0.12}
          metalness={0.1}
        />
      </instancedMesh>

      {/* Settling Precipitate Flakes */}
      <instancedMesh
        ref={precipRef}
        args={[precipGeom, undefined, MAX_PRECIPITATE]}
        frustumCulled={false}
        renderOrder={2}
      >
        <meshStandardMaterial
          ref={precipMatRef}
          color={visualState.precipitateColorHex}
          roughness={0.82}
          metalness={0.08}
        />
      </instancedMesh>

      {/* Vapor / Mist */}
      <instancedMesh
        ref={smokeRef}
        args={[smokeGeom, undefined, MAX_SMOKE]}
        frustumCulled={false}
        renderOrder={5}
      >
        <meshStandardMaterial
          ref={smokeMatRef}
          color="#f1f5f9"
          transparent
          opacity={0.18}
          roughness={1}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}
