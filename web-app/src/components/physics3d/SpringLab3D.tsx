import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { SpringResult } from '../../engine/physicsEngine';
import type { GraphicsMode } from '../../types/lab';

interface SpringLab3DProps {
  massesGrams: number[];
  l0Cm: number;
  maxLimitN: number;
  result: SpringResult;
  graphicsMode: GraphicsMode;
  onAddWeight: (grams: number) => void;
  onRemoveLastWeight: () => void;
  onHoverChange: (label: string | null) => void;
}

const BENCH_WEIGHTS = [
  { grams: 50, color: '#d97706', radius: 0.12, height: 0.12, x: 1.05 },
  { grams: 100, color: '#b45309', radius: 0.145, height: 0.16, x: 1.42 },
  { grams: 200, color: '#92400e', radius: 0.175, height: 0.21, x: 1.85 },
  { grams: 500, color: '#78350f', radius: 0.21, height: 0.28, x: 2.35 },
];

let cachedRulerTex: THREE.CanvasTexture | null = null;
let cachedScaleTex: THREE.CanvasTexture | null = null;

function getRulerTexture(): THREE.CanvasTexture {
  if (cachedRulerTex) return cachedRulerTex;
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 0, 160, 1024);
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 156, 1020);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 26px system-ui';
    // 0 cm at top (y=40) to 26 cm at bottom (y=980)
    for (let cm = 0; cm <= 26; cm++) {
      const y = 40 + (cm / 26) * 940;
      ctx.fillRect(0, y - 1.5, 44, 3);
      if (cm % 2 === 0) {
        ctx.fillText(`${cm}`, 54, y + 9);
      }
      if (cm < 26) {
        for (let mm = 1; mm < 10; mm++) {
          const ym = y + (mm / 10) * (940 / 26);
          ctx.fillRect(0, ym - 0.8, mm === 5 ? 30 : 18, 1.6);
        }
      }
    }
    ctx.font = 'bold 22px system-ui';
    ctx.fillText('cm', 110, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedRulerTex = tex;
  return tex;
}

function getDynamometerTexture(): THREE.CanvasTexture {
  if (cachedScaleTex) return cachedScaleTex;
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 192, 640);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('LỰC KẾ (N)', 96, 38);

    // 0 to 5 N
    for (let i = 0; i <= 50; i++) {
      const val = i / 10;
      const y = 76 + (val / 5) * 510;
      const isMajor = i % 10 === 0;
      const isHalf = i % 5 === 0;
      ctx.fillStyle = val >= 4.5 ? '#dc2626' : '#334155';
      ctx.fillRect(20, y - 1.5, isMajor ? 52 : isHalf ? 36 : 22, isMajor ? 3.5 : 2);
      if (isMajor) {
        ctx.font = 'bold 28px system-ui';
        ctx.textAlign = 'left';
        ctx.fillText(`${val.toFixed(0)} N`, 84, y + 10);
      }
    }
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 18px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('GHĐ: 5.0 N', 96, 620);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedScaleTex = tex;
  return tex;
}

function createHelixGeometry(): THREE.TubeGeometry {
  const points: THREE.Vector3[] = [];
  const turns = 11;
  const samples = turns * 18;
  const radius = 0.095;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const angle = t * turns * Math.PI * 2;
    const y = -t; // 0 down to -1 unit length
    points.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, samples, 0.014, 8, false);
}

const SPRING_TOP_Y = 2.68;
const CM_TO_WORLD = 0.072; // 10 cm = 0.72 world units

export function SpringLab3D({
  massesGrams,
  l0Cm,
  maxLimitN,
  result,
  graphicsMode,
  onAddWeight,
  onRemoveLastWeight,
  onHoverChange,
}: SpringLab3DProps) {
  const isHigh = graphicsMode === 'high';
  const springGroupRef = useRef<THREE.Group>(null);
  const hookGroupRef = useRef<THREE.Group>(null);
  const needleRef = useRef<THREE.Mesh>(null);
  const markerRef = useRef<THREE.Mesh>(null);

  const helixGeo = useMemo(() => createHelixGeometry(), []);
  const rulerTex = useMemo(() => getRulerTexture(), []);
  const scaleTex = useMemo(() => getDynamometerTexture(), []);

  const targetSpringLen = result.lengthCm * CM_TO_WORLD;
  const targetForceFrac = Math.min(1.12, result.weightN / Math.max(0.1, maxLimitN));

  useFrame((_, delta) => {
    const k = Math.min(1, delta * 9);
    if (springGroupRef.current) {
      springGroupRef.current.scale.y = THREE.MathUtils.lerp(
        springGroupRef.current.scale.y,
        targetSpringLen,
        k
      );
    }
    if (hookGroupRef.current) {
      const targetHookY = SPRING_TOP_Y - targetSpringLen;
      hookGroupRef.current.position.y = THREE.MathUtils.lerp(
        hookGroupRef.current.position.y,
        targetHookY,
        k
      );
    }
    if (needleRef.current) {
      // Scale face spans y = 2.52 down to 1.48 (height 1.04)
      const targetNeedleY = 2.52 - targetForceFrac * 0.96;
      needleRef.current.position.y = THREE.MathUtils.lerp(
        needleRef.current.position.y,
        targetNeedleY,
        k
      );
    }
    if (markerRef.current) {
      const targetMarkerY = SPRING_TOP_Y - targetSpringLen;
      markerRef.current.position.y = THREE.MathUtils.lerp(
        markerRef.current.position.y,
        targetMarkerY,
        k
      );
    }
  });

  // Compute stacked weight offsets below the hook
  const stackedWeights = useMemo(() => {
    let offsetY = -0.14;
    return massesGrams.map((g, idx) => {
      const spec =
        BENCH_WEIGHTS.find((w) => w.grams === g) ?? {
          grams: g,
          color: '#b45309',
          radius: 0.14,
          height: 0.16,
          x: 0,
        };
      const centerY = offsetY - spec.height / 2;
      offsetY -= spec.height + 0.015;
      return { ...spec, centerY, key: `${idx}-${g}` };
    });
  }, [massesGrams]);

  const l0WorldY = SPRING_TOP_Y - l0Cm * CM_TO_WORLD;

  return (
    <group position={[-0.35, 0, 0]}>
      {/* Heavy Metal Lab Stand Base */}
      <mesh position={[-0.65, 0.06, 0]} castShadow={isHigh} receiveShadow={isHigh}>
        <boxGeometry args={[1.55, 0.12, 1.05]} />
        <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.65} />
      </mesh>

      {/* Vertical Support Rod */}
      <mesh position={[-1.18, 1.55, 0]} castShadow={isHigh}>
        <cylinderGeometry args={[0.04, 0.04, 2.95, 20]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.22} metalness={0.85} />
      </mesh>

      {/* Top Horizontal Clamp Bar */}
      <mesh position={[-0.45, 2.86, 0]} rotation={[0, 0, Math.PI / 2]} castShadow={isHigh}>
        <cylinderGeometry args={[0.032, 0.032, 1.65, 16]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.28} metalness={0.8} />
      </mesh>
      <mesh position={[-1.18, 2.86, 0]}>
        <boxGeometry args={[0.16, 0.16, 0.16]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.5} />
      </mesh>

      {/* Millimeter Ruler mounted vertically beside spring */}
      <group position={[-0.58, SPRING_TOP_Y - (26 * CM_TO_WORLD) / 2, -0.02]}>
        <mesh castShadow={isHigh}>
          <boxGeometry args={[0.3, 26 * CM_TO_WORLD + 0.14, 0.04]} />
          <meshStandardMaterial map={rulerTex} roughness={0.6} />
        </mesh>
      </group>

      {/* l0 Reference Line (blue tick) */}
      <mesh position={[-0.36, l0WorldY, 0.02]}>
        <boxGeometry args={[0.18, 0.015, 0.015]} />
        <meshStandardMaterial color="#0284c7" emissive="#0284c7" emissiveIntensity={0.4} />
      </mesh>

      {/* Live Length Pointer (green/red) */}
      <mesh ref={markerRef} position={[-0.32, l0WorldY, 0.03]}>
        <boxGeometry args={[0.28, 0.022, 0.022]} />
        <meshStandardMaterial
          color={result.overLimit ? '#ef4444' : '#10b981'}
          emissive={result.overLimit ? '#ef4444' : '#10b981'}
          emissiveIntensity={0.65}
        />
      </mesh>

      {/* Helical Spring */}
      <group position={[0, SPRING_TOP_Y, 0]}>
        {/* Top ring */}
        <mesh position={[0, 0.08, 0]}>
          <torusGeometry args={[0.06, 0.015, 10, 20]} />
          <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.25} />
        </mesh>
        <group ref={springGroupRef} scale={[1, l0Cm * CM_TO_WORLD, 1]}>
          <mesh geometry={helixGeo} castShadow={isHigh}>
            <meshStandardMaterial
              color={result.overLimit ? '#ef4444' : '#94a3b8'}
              emissive={result.overLimit ? '#991b1b' : '#000000'}
              emissiveIntensity={result.overLimit ? 0.5 : 0}
              metalness={0.88}
              roughness={0.2}
            />
          </mesh>
        </group>
      </group>

      {/* Hook + Hanging Stacked Weights (click to remove bottom weight) */}
      <group
        ref={hookGroupRef}
        position={[0, l0WorldY, 0]}
        onClick={(e) => {
          e.stopPropagation();
          if (massesGrams.length > 0) onRemoveLastWeight();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = massesGrams.length > 0 ? 'pointer' : 'default';
          onHoverChange(
            massesGrams.length > 0
              ? `Đang treo ${result.totalMassG} g (${result.weightN.toFixed(2)} N) — Bấm để tháo quả nặng cuối`
              : 'Móc treo lò xo (0 g) — Bấm quả nặng bên phải để treo'
          );
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'default';
          onHoverChange(null);
        }}
      >
        {/* Hook stem & J-bend */}
        <mesh position={[0, -0.05, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.12, 10]} />
          <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[0, -0.12, 0]}>
          <torusGeometry args={[0.04, 0.012, 8, 16, Math.PI * 1.4]} />
          <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.25} />
        </mesh>

        {stackedWeights.map((w) => (
          <group key={w.key} position={[0, w.centerY, 0]}>
            <mesh castShadow={isHigh}>
              <cylinderGeometry args={[w.radius, w.radius * 1.04, w.height, 24]} />
              <meshStandardMaterial
                color={w.color}
                metalness={0.72}
                roughness={0.28}
              />
            </mesh>
            <mesh position={[0, w.height / 2 + 0.015, 0]}>
              <cylinderGeometry args={[0.032, 0.032, 0.03, 12]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.8} roughness={0.2} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Companion Dynamometer Gauge Panel (right of spring) */}
      <group position={[0.45, 2.02, 0]}>
        <mesh castShadow={isHigh}>
          <boxGeometry args={[0.38, 1.32, 0.1]} />
          <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.053]}>
          <planeGeometry args={[0.34, 1.24]} />
          <meshBasicMaterial map={scaleTex} />
        </mesh>
      </group>
      {/* Dynamometer Needle */}
      <mesh ref={needleRef} position={[0.45, 2.52, 0.068]}>
        <boxGeometry args={[0.32, 0.026, 0.02]} />
        <meshStandardMaterial
          color={result.overLimit ? '#dc2626' : '#ef4444'}
          emissive="#dc2626"
          emissiveIntensity={result.overLimit ? 1.1 : 0.45}
        />
      </mesh>

      {/* Bench Tray with Clickable Slotted Weights (50g / 100g / 200g / 500g) */}
      <mesh position={[1.7, 0.03, 0.15]} receiveShadow={isHigh}>
        <boxGeometry args={[1.95, 0.06, 0.85]} />
        <meshStandardMaterial color="#475569" roughness={0.6} metalness={0.25} />
      </mesh>
      {BENCH_WEIGHTS.map((w) => (
        <group
          key={w.grams}
          position={[w.x, 0.06 + w.height / 2, 0.15]}
          onClick={(e) => {
            e.stopPropagation();
            onAddWeight(w.grams);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
            onHoverChange(`Bấm để treo thêm quả nặng ${w.grams} g (${(w.grams / 100).toFixed(1)} N)`);
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'default';
            onHoverChange(null);
          }}
        >
          <mesh castShadow={isHigh}>
            <cylinderGeometry args={[w.radius, w.radius * 1.04, w.height, 24]} />
            <meshStandardMaterial color={w.color} metalness={0.75} roughness={0.26} />
          </mesh>
          <mesh position={[0, w.height / 2 + 0.028, 0]}>
            <torusGeometry args={[0.035, 0.011, 8, 16]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
