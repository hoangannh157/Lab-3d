import { RoundedBox, Text } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { CircuitMode, CircuitResult } from '../../engine/physicsEngine';
import type { GraphicsMode } from '../../types/lab';

interface CircuitLab3DProps {
  voltageV: number;
  switchClosed: boolean;
  circuitMode: CircuitMode;
  r1Ohm: number;
  r2Ohm: number;
  rheostatOhm: number;
  result: CircuitResult;
  graphicsMode: GraphicsMode;
  onToggleSwitch: () => void;
  onHoverChange: (label: string | null) => void;
}

const DIAL_CACHE = new Map<string, THREE.CanvasTexture>();

function getMeterDialTexture(unit: 'A' | 'V', maxVal: number): THREE.CanvasTexture {
  const key = `${unit}_${maxVal}_v2`;
  const cached = DIAL_CACHE.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 492, 492);

    const cx = 256;
    const cy = 368;
    const r = 230;

    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI * 0.86, -Math.PI * 0.14);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.stroke();

    const steps = 6;
    for (let i = 0; i <= steps * 2; i++) {
      const frac = i / (steps * 2);
      const angle = -Math.PI * 0.86 + frac * (Math.PI * 0.72);
      const isMajor = i % 2 === 0;
      const rIn = isMajor ? r - 34 : r - 18;
      const x1 = cx + Math.cos(angle) * rIn;
      const y1 = cy + Math.sin(angle) * rIn;
      const x2 = cx + Math.cos(angle) * r;
      const y2 = cy + Math.sin(angle) * r;
      ctx.strokeStyle = unit === 'A' && frac > 0.82 ? '#dc2626' : '#0f172a';
      ctx.lineWidth = isMajor ? 5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      if (isMajor) {
        const val = (frac * maxVal).toFixed(maxVal <= 3 ? 1 : 0);
        const lx = cx + Math.cos(angle) * (r - 64);
        const ly = cy + Math.sin(angle) * (r - 64);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 32px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(val, lx, ly);
      }
    }

    ctx.fillStyle = unit === 'A' ? '#dc2626' : '#0284c7';
    ctx.font = 'bold 72px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(unit, cx, 286);

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 26px system-ui';
    ctx.fillText(unit === 'A' ? 'AMPE KẾ (0–3A)' : 'VÔN KẾ (0–12V)', cx, 456);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  DIAL_CACHE.set(key, tex);
  return tex;
}

function buildCurvedWireGeometry(points: [number, number, number][]): THREE.TubeGeometry {
  const vecs = points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(vecs);
  return new THREE.TubeGeometry(curve, 36, 0.02, 10, false);
}

export function CircuitLab3D({
  voltageV,
  switchClosed,
  circuitMode,
  r1Ohm,
  r2Ohm,
  rheostatOhm,
  result,
  graphicsMode,
  onToggleSwitch,
  onHoverChange,
}: CircuitLab3DProps) {
  const isHigh = graphicsMode === 'high';
  const ammeterTex = useMemo(() => getMeterDialTexture('A', 3), []);
  const voltmeterTex = useMemo(() => getMeterDialTexture('V', 12), []);

  // Curved insulated wires built once via TubeGeometry + CatmullRomCurve3 (0 allocations in useFrame)
  const wireGeoms = useMemo(() => {
    return {
      psuToSwitch: buildCurvedWireGeometry([
        [-1.75, 0.24, -0.44],
        [-1.92, 0.14, 0.12],
        [-1.72, 0.18, 0.72],
        [-1.56, 0.22, 0.84],
      ]),
      switchToLoad: buildCurvedWireGeometry([
        [-1.08, 0.22, 0.84],
        [-0.78, 0.13, 0.96],
        [-0.5, 0.16, 0.84],
      ]),
      loadToBulb: buildCurvedWireGeometry([
        [0.54, 0.16, 0.84],
        [0.92, 0.13, 0.96],
        [1.26, 0.18, 0.8],
      ]),
      bulbToRheostat: buildCurvedWireGeometry([
        [1.56, 0.18, 0.56],
        [1.82, 0.15, 0.18],
        [1.76, 0.2, -0.42],
      ]),
      rheostatToAmmeter: buildCurvedWireGeometry([
        [0.86, 0.22, -0.58],
        [0.4, 0.16, -0.78],
        [-0.24, 0.18, -0.48],
      ]),
      ammeterToPsu: buildCurvedWireGeometry([
        [-0.68, 0.18, -0.48],
        [-0.98, 0.16, -0.68],
        [-1.25, 0.24, -0.44],
      ]),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(wireGeoms).forEach((g) => g.dispose());
    };
  }, [wireGeoms]);

  const bladeRef = useRef<THREE.Group>(null);
  const sliderRef = useRef<THREE.Group>(null);
  const ammeterNeedleRef = useRef<THREE.Group>(null);
  const voltmeterNeedleRef = useRef<THREE.Group>(null);
  const knobRef = useRef<THREE.Mesh>(null);

  const targetBladeRot = switchClosed ? 0 : 0.72;
  const targetSliderX = -0.38 + (Math.min(30, rheostatOhm) / 30) * 0.76;
  const targetAmmeterRot = 1.13 - Math.min(1.06, result.currentA / 3) * 2.26;
  const targetVoltmeterRot = 1.13 - Math.min(1.0, result.uLoadV / 12) * 2.26;
  const targetKnobRot = -(voltageV / 12) * Math.PI * 1.4;

  useFrame((_, delta) => {
    const k = Math.min(1, delta * 9);
    if (bladeRef.current) {
      bladeRef.current.rotation.z = THREE.MathUtils.lerp(
        bladeRef.current.rotation.z,
        targetBladeRot,
        k
      );
    }
    if (sliderRef.current) {
      sliderRef.current.position.x = THREE.MathUtils.lerp(
        sliderRef.current.position.x,
        targetSliderX,
        k
      );
    }
    if (ammeterNeedleRef.current) {
      ammeterNeedleRef.current.rotation.z = THREE.MathUtils.lerp(
        ammeterNeedleRef.current.rotation.z,
        targetAmmeterRot,
        k
      );
    }
    if (voltmeterNeedleRef.current) {
      voltmeterNeedleRef.current.rotation.z = THREE.MathUtils.lerp(
        voltmeterNeedleRef.current.rotation.z,
        targetVoltmeterRot,
        k
      );
    }
    if (knobRef.current) {
      knobRef.current.rotation.z = THREE.MathUtils.lerp(
        knobRef.current.rotation.z,
        targetKnobRot,
        k
      );
    }
  });

  const activeWireEmissive = result.overcurrentWarning
    ? '#ef4444'
    : switchClosed && result.currentA > 0
      ? '#b45309'
      : '#000000';

  return (
    <group position={[0, 0.04, 0.1]}>
      {/* Clean Beveled Lab Circuit Baseboard (Light Oak + Dark Trim) */}
      <RoundedBox
        args={[4.45, 0.1, 2.72]}
        radius={0.04}
        smoothness={4}
        position={[0, 0.05, 0.04]}
        receiveShadow={isHigh}
        castShadow={isHigh}
      >
        <meshStandardMaterial color="#f1e4d1" roughness={0.6} metalness={0.04} />
      </RoundedBox>
      <RoundedBox
        args={[4.52, 0.06, 2.79]}
        radius={0.025}
        smoothness={3}
        position={[0, 0.02, 0.04]}
      >
        <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.35} />
      </RoundedBox>

      {/* Smooth Curved Insulated Copper Wires (TubeGeometry + CatmullRomCurve3) */}
      <mesh geometry={wireGeoms.psuToSwitch} castShadow={isHigh}>
        <meshStandardMaterial
          color="#dc2626"
          roughness={0.38}
          metalness={0.18}
          emissive={activeWireEmissive}
          emissiveIntensity={result.overcurrentWarning ? 0.5 : 0.08}
        />
      </mesh>
      <mesh geometry={wireGeoms.switchToLoad} castShadow={isHigh}>
        <meshStandardMaterial color="#d97706" roughness={0.35} metalness={0.22} />
      </mesh>
      <mesh geometry={wireGeoms.loadToBulb} castShadow={isHigh}>
        <meshStandardMaterial color="#d97706" roughness={0.35} metalness={0.22} />
      </mesh>
      <mesh geometry={wireGeoms.bulbToRheostat} castShadow={isHigh}>
        <meshStandardMaterial color="#0284c7" roughness={0.38} metalness={0.18} />
      </mesh>
      <mesh geometry={wireGeoms.rheostatToAmmeter} castShadow={isHigh}>
        <meshStandardMaterial color="#1e293b" roughness={0.42} metalness={0.18} />
      </mesh>
      <mesh geometry={wireGeoms.ammeterToPsu} castShadow={isHigh}>
        <meshStandardMaterial color="#1e293b" roughness={0.42} metalness={0.18} />
      </mesh>

      {/* 1. Beveled DC Power Supply (Back-Left) */}
      <group
        position={[-1.5, 0.44, -0.78]}
        onPointerOver={() =>
          onHoverChange(`Nguồn điện DC: U = ${voltageV.toFixed(1)} V`)
        }
        onPointerOut={() => onHoverChange(null)}
      >
        <RoundedBox args={[0.98, 0.72, 0.68]} radius={0.05} smoothness={4} castShadow={isHigh}>
          <meshStandardMaterial color="#1e293b" roughness={0.36} metalness={0.45} />
        </RoundedBox>
        {/* Brushed Aluminum Bezel + Razor-Sharp SDF Voltage Display */}
        <RoundedBox args={[0.84, 0.44, 0.04]} radius={0.02} smoothness={3} position={[0, 0.1, 0.33]}>
          <meshStandardMaterial color="#64748b" metalness={0.82} roughness={0.24} />
        </RoundedBox>
        <mesh position={[0, 0.1, 0.354]}>
          <planeGeometry args={[0.76, 0.38]} />
          <meshBasicMaterial color="#091829" />
        </mesh>
        <Text
          position={[0.31, 0.15, 0.358]}
          fontSize={0.145}
          color={result.overcurrentWarning ? '#f87171' : '#38bdf8'}
          anchorX="right"
          anchorY="middle"
          fontWeight={800}
        >
          {`${voltageV.toFixed(1)} V`}
        </Text>
        <Text
          position={[-0.32, -0.02, 0.358]}
          fontSize={0.056}
          color="#cbd5e1"
          anchorX="left"
          anchorY="middle"
          fontWeight={700}
        >
          {switchClosed ? 'NGUỒN DC • BẬT' : 'KHÓA K ĐANG MỞ'}
        </Text>
        {/* Rotary Voltage Knob */}
        <mesh ref={knobRef} position={[0, -0.21, 0.36]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.07, 0.08, 0.07, 20]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.22} />
        </mesh>
        {/* +/- Red & Black Binding Posts */}
        <mesh position={[-0.26, -0.21, 0.36]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.042, 0.042, 0.09, 16]} />
          <meshStandardMaterial color="#dc2626" roughness={0.3} metalness={0.2} />
        </mesh>
        <mesh position={[0.26, -0.21, 0.36]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.042, 0.042, 0.09, 16]} />
          <meshStandardMaterial color="#0f172a" roughness={0.3} metalness={0.2} />
        </mesh>
      </group>

      {/* 2. Clickable Knife Switch K (Front-Left) */}
      <group
        position={[-1.32, 0.15, 0.84]}
        onClick={(e) => {
          e.stopPropagation();
          onToggleSwitch();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
          onHoverChange(
            switchClosed
              ? 'Khóa K đang ĐÓNG — Bấm để ngắt mạch điện'
              : 'Khóa K đang MỞ — Bấm trực tiếp để ĐÓNG mạch điện!'
          );
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'default';
          onHoverChange(null);
        }}
      >
        <RoundedBox args={[0.74, 0.11, 0.44]} radius={0.03} smoothness={4} castShadow={isHigh}>
          <meshStandardMaterial color="#1e293b" roughness={0.42} metalness={0.3} />
        </RoundedBox>
        <mesh position={[-0.24, 0.1, 0]}>
          <cylinderGeometry args={[0.045, 0.05, 0.14, 14]} />
          <meshStandardMaterial color="#f59e0b" metalness={0.86} roughness={0.22} />
        </mesh>
        <mesh position={[0.24, 0.1, 0]}>
          <cylinderGeometry args={[0.045, 0.05, 0.14, 14]} />
          <meshStandardMaterial color="#f59e0b" metalness={0.86} roughness={0.22} />
        </mesh>
        <group ref={bladeRef} position={[-0.24, 0.15, 0]}>
          <mesh position={[0.25, 0, 0]} castShadow={isHigh}>
            <boxGeometry args={[0.52, 0.04, 0.036]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.88} roughness={0.18} />
          </mesh>
          <mesh position={[0.56, 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.042, 0.034, 0.17, 14]} />
            <meshStandardMaterial color="#dc2626" roughness={0.35} />
          </mesh>
        </group>
      </group>

      {/* 3. Sliding Rheostat Rb (Clearly visible at Back-Right, unobstructed by Voltmeter) */}
      <group
        position={[1.38, 0.28, -0.58]}
        onPointerOver={() => onHoverChange(`Biến trở con chạy = ${rheostatOhm.toFixed(1)} Ω`)}
        onPointerOut={() => onHoverChange(null)}
      >
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow={isHigh}>
          <cylinderGeometry args={[0.15, 0.15, 0.92, 24]} />
          <meshStandardMaterial color="#64748b" metalness={0.78} roughness={0.34} />
        </mesh>
        {[-0.48, 0.48].map((x) => (
          <RoundedBox
            key={x}
            args={[0.09, 0.34, 0.3]}
            radius={0.02}
            smoothness={3}
            position={[x, -0.04, 0]}
            castShadow={isHigh}
          >
            <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.35} />
          </RoundedBox>
        ))}
        <mesh position={[0, 0.24, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.024, 0.024, 1.0, 14]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
        </mesh>
        <group ref={sliderRef} position={[0, 0.24, 0]}>
          <RoundedBox args={[0.17, 0.14, 0.22]} radius={0.03} smoothness={3} castShadow={isHigh}>
            <meshStandardMaterial color="#dc2626" roughness={0.35} />
          </RoundedBox>
        </group>
      </group>

      {/* 4. Beveled Resistor Load Bank (R1, and R2 in series or parallel) */}
      <group
        position={[0.02, 0.17, 0.84]}
        onPointerOver={() =>
          onHoverChange(
            circuitMode === 'single'
              ? `Điện trở đơn R₁ = ${r1Ohm} Ω`
              : circuitMode === 'series'
                ? `Mạch nối tiếp: R₁ = ${r1Ohm} Ω, R₂ = ${r2Ohm} Ω → Tổng tải = ${result.rLoadOhm} Ω`
                : `Mạch song song: R₁ = ${r1Ohm} Ω // R₂ = ${r2Ohm} Ω → Tổng tải = ${result.rLoadOhm} Ω`
          )
        }
        onPointerOut={() => onHoverChange(null)}
      >
        <group
          position={[
            circuitMode === 'series' ? -0.44 : 0,
            0,
            circuitMode === 'parallel' ? -0.22 : 0,
          ]}
        >
          <RoundedBox args={[0.7, 0.15, 0.28]} radius={0.03} smoothness={3} castShadow={isHigh}>
            <meshStandardMaterial color="#f8fafc" roughness={0.42} />
          </RoundedBox>
          <mesh position={[0, 0.1, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.056, 0.056, 0.44, 18]} />
            <meshStandardMaterial color="#0284c7" roughness={0.28} metalness={0.2} />
          </mesh>
          {[-0.28, 0.28].map((tx) => (
            <mesh key={tx} position={[tx, 0.1, 0]}>
              <cylinderGeometry args={[0.026, 0.026, 0.07, 12]} />
              <meshStandardMaterial color="#f59e0b" metalness={0.85} roughness={0.2} />
            </mesh>
          ))}
        </group>

        {circuitMode !== 'single' && (
          <group
            position={[
              circuitMode === 'series' ? 0.44 : 0,
              0,
              circuitMode === 'parallel' ? 0.22 : 0,
            ]}
          >
            <RoundedBox args={[0.7, 0.15, 0.28]} radius={0.03} smoothness={3} castShadow={isHigh}>
              <meshStandardMaterial color="#f8fafc" roughness={0.42} />
            </RoundedBox>
            <mesh position={[0, 0.1, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.056, 0.056, 0.44, 18]} />
              <meshStandardMaterial color="#10b981" roughness={0.28} metalness={0.2} />
            </mesh>
            {[-0.28, 0.28].map((tx) => (
              <mesh key={tx} position={[tx, 0.1, 0]}>
                <cylinderGeometry args={[0.026, 0.026, 0.07, 12]} />
                <meshStandardMaterial color="#f59e0b" metalness={0.85} roughness={0.2} />
              </mesh>
            ))}
          </group>
        )}
      </group>

      {/* 5. Incandescent Bulb with Glowing Coiled Tungsten Filament + Soft Halo */}
      <group
        position={[1.46, 0.22, 0.72]}
        onPointerOver={() =>
          onHoverChange(
            `Bóng đèn sợi đốt — Công suất P = ${result.powerW.toFixed(2)} W (${Math.round(
              result.bulbBrightness * 100
            )}% độ sáng)`
          )
        }
        onPointerOut={() => onHoverChange(null)}
      >
        <mesh position={[0, -0.05, 0]} castShadow={isHigh}>
          <cylinderGeometry args={[0.24, 0.28, 0.14, 26]} />
          <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0.08, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.16, 20]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.2} />
        </mesh>
        {/* Coiled Glowing Tungsten Filament */}
        <mesh position={[0, 0.34, 0]}>
          <torusKnotGeometry args={[0.055, 0.012, 36, 6, 2, 3]} />
          <meshStandardMaterial
            color={result.bulbBrightness > 0.01 ? '#fef08a' : '#64748b'}
            emissive={result.overcurrentWarning ? '#ef4444' : '#f59e0b'}
            emissiveIntensity={result.bulbBrightness * 5.2}
          />
        </mesh>
        {/* Crystal-Clear Glass Bulb */}
        <mesh position={[0, 0.36, 0]}>
          <sphereGeometry args={[0.22, 26, 26]} />
          {isHigh ? (
            <meshPhysicalMaterial
              color={result.bulbBrightness > 0.01 ? '#fef9c3' : '#f0f9ff'}
              emissive="#fbbf24"
              emissiveIntensity={result.bulbBrightness * 1.1}
              transparent
              opacity={0.42}
              roughness={0.05}
              clearcoat={1}
              depthWrite={false}
            />
          ) : (
            <meshStandardMaterial
              color={result.bulbBrightness > 0.01 ? '#fef9c3' : '#e2e8f0'}
              emissive="#f59e0b"
              emissiveIntensity={result.bulbBrightness * 1.2}
              transparent
              opacity={0.45}
              roughness={0.14}
            />
          )}
        </mesh>
        {/* Soft Luminous Halo around Lit Bulb */}
        {result.bulbBrightness > 0.04 && (
          <mesh position={[0, 0.36, 0]}>
            <sphereGeometry args={[0.31 + result.bulbBrightness * 0.14, 20, 20]} />
            <meshBasicMaterial
              color={result.overcurrentWarning ? '#ef4444' : '#fde047'}
              transparent
              opacity={Math.min(0.32, result.bulbBrightness * 0.34)}
              depthWrite={false}
            />
          </mesh>
        )}
        {isHigh && result.bulbBrightness > 0.05 && (
          <pointLight
            position={[0, 0.45, 0]}
            color={result.overcurrentWarning ? '#ef4444' : '#fde047'}
            intensity={result.bulbBrightness * 3.2}
            distance={3.8}
          />
        )}
      </group>

      {/* 6. Rounded Beveled Analog Ammeter (A) & Voltmeter (V) with Chrome Trim & Red/Black Terminals */}
      {[
        {
          id: 'A',
          x: -0.46,
          tex: ammeterTex,
          needleRef: ammeterNeedleRef,
          label: `Ampe kế (A): Cường độ dòng điện I = ${result.currentA.toFixed(3)} A`,
        },
        {
          id: 'V',
          x: 0.42,
          tex: voltmeterTex,
          needleRef: voltmeterNeedleRef,
          label: `Vôn kế (V): Hiệu điện thế tải U = ${result.uLoadV.toFixed(2)} V`,
        },
      ].map((m) => (
        <group
          key={m.id}
          position={[m.x, 0.48, -0.14]}
          rotation={[-0.3, 0, 0]}
          onPointerOver={() => onHoverChange(m.label)}
          onPointerOut={() => onHoverChange(null)}
        >
          <RoundedBox args={[0.78, 0.72, 0.34]} radius={0.045} smoothness={4} castShadow={isHigh}>
            <meshStandardMaterial color="#0f172a" roughness={0.38} metalness={0.4} />
          </RoundedBox>
          {/* Metallic Bezel Frame */}
          <RoundedBox args={[0.72, 0.66, 0.03]} radius={0.025} smoothness={3} position={[0, 0.01, 0.165]}>
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.22} />
          </RoundedBox>
          <mesh position={[0, 0.01, 0.183]}>
            <planeGeometry args={[0.66, 0.6]} />
            <meshBasicMaterial map={m.tex} />
          </mesh>
          {/* Red (+) and Black (-) Terminal Posts on top */}
          <mesh position={[-0.2, 0.39, 0]}>
            <cylinderGeometry args={[0.032, 0.032, 0.07, 14]} />
            <meshStandardMaterial color="#dc2626" roughness={0.3} />
          </mesh>
          <mesh position={[0.2, 0.39, 0]}>
            <cylinderGeometry args={[0.032, 0.032, 0.07, 14]} />
            <meshStandardMaterial color="#1e293b" roughness={0.3} />
          </mesh>
          <group ref={m.needleRef} position={[0, -0.15, 0.194]}>
            <mesh position={[0, 0.18, 0]}>
              <boxGeometry args={[0.018, 0.36, 0.01]} />
              <meshStandardMaterial color="#dc2626" emissive="#dc2626" emissiveIntensity={0.5} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.034, 0.034, 0.018, 14]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.25} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}
