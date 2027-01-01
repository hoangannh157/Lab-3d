import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { ReflectionResult } from '../../engine/physicsEngine';
import type { GraphicsMode } from '../../types/lab';

interface ReflectionLab3DProps {
  result: ReflectionResult;
  graphicsMode: GraphicsMode;
  onHoverChange: (label: string | null) => void;
}

let cachedProtractorTex: THREE.CanvasTexture | null = null;

function getProtractorTexture(): THREE.CanvasTexture {
  if (cachedProtractorTex) return cachedProtractorTex;
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const r = 468;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, size, size);

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#f1f5f9';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#334155';
    ctx.stroke();

    // Subtle concentric rings
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    for (const frac of [0.32, 0.62, 0.84]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * frac, 0, Math.PI);
      ctx.stroke();
    }

    // Mirror baseline
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.stroke();

    // Dashed normal line along +Z
    ctx.save();
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();
    ctx.restore();

    // Degree ticks & numbers 0°..90°
    for (let deg = 0; deg <= 90; deg += 5) {
      const rad = (deg * Math.PI) / 180;
      const isMajor = deg % 15 === 0;
      const inner = isMajor ? r - 36 : r - 18;
      for (const sign of [-1, 1]) {
        if (deg === 0 && sign === 1) continue;
        const x1 = cx + sign * Math.sin(rad) * inner;
        const y1 = cy + Math.cos(rad) * inner;
        const x2 = cx + sign * Math.sin(rad) * r;
        const y2 = cy + Math.cos(rad) * r;
        ctx.strokeStyle = isMajor ? '#0f172a' : '#64748b';
        ctx.lineWidth = isMajor ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        if (isMajor && deg < 90) {
          const lx = cx + sign * Math.sin(rad) * (r - 68);
          const ly = cy + Math.cos(rad) * (r - 68);
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 26px system-ui';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${deg}°`, lx, ly);
        }
      }
    }

    // Nhãn "Pháp tuyến N" đặt ở vùng trống thấp bên phải nét đứt (không đè lên nét đứt xanh, 0° hay tia phản xạ 35°)
    ctx.fillStyle = 'rgba(224, 242, 254, 0.96)';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cx + 18, cy + 296, 178, 40, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0369a1';
    ctx.font = 'bold 21px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Pháp tuyến N', cx + 107, cy + 316);

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 26px system-ui';
    ctx.fillText('MẶT SAU GƯƠNG PHẲNG', cx, cy - 175);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedProtractorTex = tex;
  return tex;
}

const RAY_LEN = 1.88;
const BEAM_Y = 0.28;

export function ReflectionLab3D({
  result,
  graphicsMode,
  onHoverChange,
}: ReflectionLab3DProps) {
  const isHigh = graphicsMode === 'high';
  const protractorTex = useMemo(() => getProtractorTexture(), []);

  const incidentArmRef = useRef<THREE.Group>(null);
  const reflectedArmRef = useRef<THREE.Group>(null);
  const currentAngleRef = useRef<number>((result.incidentAngleDeg * Math.PI) / 180);

  const targetRad = (result.incidentAngleDeg * Math.PI) / 180;

  useFrame((_, delta) => {
    const k = Math.min(1, delta * 10);
    currentAngleRef.current = THREE.MathUtils.lerp(currentAngleRef.current, targetRad, k);
    const a = currentAngleRef.current;

    if (incidentArmRef.current) {
      incidentArmRef.current.rotation.y = -a;
    }
    if (reflectedArmRef.current) {
      reflectedArmRef.current.rotation.y = a;
    }
  });

  return (
    <group position={[0, 0.04, 0.25]}>
      {/* Circular Optical Protractor Table */}
      <mesh
        position={[0, 0.06, 0]}
        receiveShadow={isHigh}
        castShadow={isHigh}
        onPointerOver={() => onHoverChange("Bảng chia độ 0°–90°: Góc tới i luôn bằng góc phản xạ i'")}
        onPointerOut={() => onHoverChange(null)}
      >
        <cylinderGeometry args={[2.12, 2.2, 0.12, 64]} />
        <meshStandardMaterial color="#1e293b" roughness={0.46} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.123, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.08, 64]} />
        <meshBasicMaterial map={protractorTex} />
      </mesh>

      {/* Glossy Flat Mirror (metalness: 0.96, roughness: 0.05) + Outer Clamp Feet (never block 45°/60°) */}
      <group
        position={[0, 0.56, -0.02]}
        onPointerOver={() => onHoverChange('Gương phẳng: Mặt phản xạ kim loại sáng bóng vuông góc pháp tuyến N')}
        onPointerOut={() => onHoverChange(null)}
      >
        {/* Slim Anodized Frame Backing */}
        <mesh position={[0, 0, -0.042]} castShadow={isHigh}>
          <boxGeometry args={[3.54, 0.86, 0.06]} />
          <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.65} />
        </mesh>
        {/* Polished Silver Reflective Surface */}
        <mesh position={[0, 0, -0.008]}>
          <planeGeometry args={[3.42, 0.78]} />
          <meshPhysicalMaterial
            color="#f1f5f9"
            metalness={0.96}
            roughness={0.05}
            reflectivity={1.0}
            clearcoat={1.0}
            clearcoatRoughness={0.04}
          />
        </mesh>
        {/* Clamp Feet pushed to far outer rim (±1.84) so 45° and 60° are 100% unobstructed */}
        {[-1.84, 1.84].map((x) => (
          <mesh key={x} position={[x, -0.37, -0.02]} castShadow={isHigh}>
            <boxGeometry args={[0.18, 0.16, 0.24]} />
            <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.3} />
          </mesh>
        ))}
      </group>

      {/* Dashed 3D Normal Line along +Z */}
      {[0.25, 0.55, 0.85, 1.15, 1.45, 1.75].map((z) => (
        <mesh key={z} position={[0, BEAM_Y - 0.13, z]}>
          <boxGeometry args={[0.02, 0.012, 0.15]} />
          <meshStandardMaterial color="#0284c7" emissive="#0284c7" emissiveIntensity={0.45} />
        </mesh>
      ))}

      {/* Glowing Red Point of Incidence I on Mirror */}
      <mesh position={[0, BEAM_Y, 0.015]}>
        <sphereGeometry args={[0.052, 16, 16]} />
        <meshStandardMaterial color="#ff3b3b" emissive="#ff1e1e" emissiveIntensity={2.0} />
      </mesh>

      {/* Incident Arm: Monochromatic RED Laser + Beam SI + Direction Cone Arrow (pointing toward I) */}
      <group ref={incidentArmRef} position={[0, BEAM_Y, 0]}>
        <group
          position={[0, 0, RAY_LEN]}
          onPointerOver={() =>
            onHoverChange(`Đèn chiếu tia laser đỏ — Góc tới i = ${result.incidentAngleDeg.toFixed(1)}°`)
          }
          onPointerOut={() => onHoverChange(null)}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow={isHigh}>
            <cylinderGeometry args={[0.072, 0.082, 0.4, 20]} />
            <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.26} />
          </mesh>
          <mesh position={[0, 0, -0.21]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.044, 0.062, 0.055, 16]} />
            <meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={1.1} />
          </mesh>
          <mesh position={[0, -0.1, 0]}>
            <boxGeometry args={[0.11, 0.14, 0.15]} />
            <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
          </mesh>
        </group>

        {/* Incident Red Beam SI */}
        <mesh position={[0, 0, RAY_LEN / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.018, 0.018, RAY_LEN, 12]} />
          <meshStandardMaterial color="#ff3333" emissive="#ff1a1a" emissiveIntensity={2.0} />
        </mesh>
        {/* Direction Cone Arrow pointing toward Mirror (-Z) */}
        <mesh position={[0, 0, RAY_LEN * 0.52]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.048, 0.13, 14]} />
          <meshStandardMaterial color="#ff4444" emissive="#ff1a1a" emissiveIntensity={2.2} />
        </mesh>
        {isHigh && (
          <mesh position={[0, 0, RAY_LEN / 2]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.042, 0.042, RAY_LEN, 12]} />
            <meshBasicMaterial color="#ef4444" transparent opacity={0.2} depthWrite={false} />
          </mesh>
        )}
      </group>

      {/* Reflected Arm: Monochromatic RED Reflected Beam IR + Direction Cone Arrow (pointing away from I) */}
      <group ref={reflectedArmRef} position={[0, BEAM_Y, 0]}>
        <mesh position={[0, 0, RAY_LEN / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.017, 0.017, RAY_LEN, 12]} />
          <meshStandardMaterial color="#ff3333" emissive="#ff1a1a" emissiveIntensity={1.9} />
        </mesh>
        {/* Direction Cone Arrow pointing away from Mirror (+Z) */}
        <mesh position={[0, 0, RAY_LEN * 0.52]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.048, 0.13, 14]} />
          <meshStandardMaterial color="#ff4444" emissive="#ff1a1a" emissiveIntensity={2.1} />
        </mesh>
        {isHigh && (
          <mesh position={[0, 0, RAY_LEN / 2]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.04, RAY_LEN, 12]} />
            <meshBasicMaterial color="#ef4444" transparent opacity={0.18} depthWrite={false} />
          </mesh>
        )}
        {/* Detector Target Stop on Rim */}
        <mesh
          position={[0, -0.02, RAY_LEN]}
          castShadow={isHigh}
          onPointerOver={() =>
            onHoverChange(`Tia phản xạ IR (laser đỏ đơn sắc) — Góc phản xạ i' = ${result.reflectedAngleDeg.toFixed(1)}°`)
          }
          onPointerOut={() => onHoverChange(null)}
        >
          <boxGeometry args={[0.16, 0.24, 0.05]} />
          <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.45} />
        </mesh>
        <mesh position={[0, 0, RAY_LEN - 0.03]}>
          <sphereGeometry args={[0.036, 12, 12]} />
          <meshStandardMaterial color="#ff3b3b" emissive="#ff1a1a" emissiveIntensity={1.8} />
        </mesh>
      </group>
    </group>
  );
}
