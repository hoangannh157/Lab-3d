import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { LensResult, RefractionResult } from '../../engine/physicsEngine';
import type { GraphicsMode } from '../../types/lab';

interface OpticsLab3DProps {
  subMode: 'refraction' | 'lens';
  refractionResult: RefractionResult;
  n1: number;
  n2: number;
  lensResult: LensResult;
  screenDistanceCm: number;
  graphicsMode: GraphicsMode;
  onHoverChange: (label: string | null) => void;
}

let cachedFullProtractorTex: THREE.CanvasTexture | null = null;
let cachedRailTex: THREE.CanvasTexture | null = null;

function getFullProtractorTexture(): THREE.CanvasTexture {
  if (cachedFullProtractorTex) return cachedFullProtractorTex;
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

    // Horizontal interface line (Medium 1 vs Medium 2)
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.stroke();

    // Full vertical dashed normal line
    ctx.save();
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();
    ctx.restore();

    // Degree ticks & crisp numbers on outer ring
    for (let deg = 0; deg <= 90; deg += 15) {
      const rad = (deg * Math.PI) / 180;
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          if (deg === 0 && sx === 1) continue;
          if (deg === 90 && sy === 1) continue;
          const x1 = cx + sx * Math.sin(rad) * (r - 32);
          const y1 = cy + sy * Math.cos(rad) * (r - 32);
          const x2 = cx + sx * Math.sin(rad) * r;
          const y2 = cy + sy * Math.cos(rad) * r;
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          if (deg > 0 && deg < 90) {
            const lx = cx + sx * Math.sin(rad) * (r - 62);
            const ly = cy + sy * Math.cos(rad) * (r - 62);
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 24px system-ui';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${deg}°`, lx, ly);
          }
        }
      }
    }

    // Đặt nhãn 2 dòng gọn gàng trong vùng trắng rộng bên trái (giữa mép bản bán trụ x=-190 và số 75° x=-392) -> 0% đè chữ hay đè kính
    const drawTwoLinePill = (
      x: number,
      y: number,
      w: number,
      line1: string,
      line2: string,
      bg: string,
      fg: string
    ) => {
      ctx.fillStyle = bg;
      ctx.strokeStyle = fg;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - 28, w, 56, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.font = 'bold 20px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(line1, x, y - 10);
      ctx.font = '600 17px system-ui';
      ctx.fillText(line2, x, y + 12);
    };

    drawTwoLinePill(cx - 285, cy + 58, 150, 'Môi trường 1', '(Tới)', 'rgba(248, 250, 252, 0.98)', '#0f172a');
    drawTwoLinePill(cx - 285, cy - 58, 150, 'Môi trường 2', '(Khúc xạ)', 'rgba(224, 242, 254, 0.98)', '#0369a1');
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedFullProtractorTex = tex;
  return tex;
}

function getRailTexture(): THREE.CanvasTexture {
  if (cachedRailTex) return cachedRailTex;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, 1024, 128);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 24px system-ui';
    ctx.textAlign = 'center';
    for (let cm = -50; cm <= 50; cm += 5) {
      const x = ((cm + 50) / 100) * 980 + 22;
      const isMajor = cm % 10 === 0;
      ctx.fillRect(x - 1.5, 0, 3, isMajor ? 40 : 22);
      if (isMajor) {
        ctx.fillText(`${Math.abs(cm)}`, x, 72);
      }
    }
    ctx.fillStyle = '#0284c7';
    ctx.font = 'bold 22px system-ui';
    ctx.fillText('Thước quang học (cm) — O = 0 cm', 512, 112);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedRailTex = tex;
  return tex;
}

function createHalfDiscGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 0.84, 0, Math.PI, false);
  shape.lineTo(0.84, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.3,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 48,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function createHalfDiscEdgesGeometry(halfDisc: THREE.ExtrudeGeometry): THREE.EdgesGeometry {
  return new THREE.EdgesGeometry(halfDisc, 24);
}

function createConvexLensGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const R = 0.54;
  const maxThick = 0.13;
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = (t - 0.5) * 2 * R;
    const norm = y / R;
    const r = Math.max(0.012, maxThick * (1 - norm * norm));
    pts.push(new THREE.Vector2(r, y));
  }
  return new THREE.LatheGeometry(pts, 32);
}

const RAY_LEN = 1.88;

function RefractionBench({
  refractionResult,
  n1,
  n2,
  graphicsMode,
  onHoverChange,
}: {
  refractionResult: RefractionResult;
  n1: number;
  n2: number;
  graphicsMode: GraphicsMode;
  onHoverChange: (label: string | null) => void;
}) {
  const isHigh = graphicsMode === 'high';
  const protractorTex = useMemo(() => getFullProtractorTexture(), []);
  const halfDiscGeo = useMemo(() => createHalfDiscGeometry(), []);
  const halfDiscEdges = useMemo(() => createHalfDiscEdgesGeometry(halfDiscGeo), [halfDiscGeo]);

  const incidentRef = useRef<THREE.Group>(null);
  const refractedRef = useRef<THREE.Group>(null);
  const reflectedRef = useRef<THREE.Group>(null);

  const curIRad = useRef((refractionResult.incidentAngleDeg * Math.PI) / 180);
  const curRRad = useRef(((refractionResult.refractedAngleDeg ?? 0) * Math.PI) / 180);

  const targetIRad = (refractionResult.incidentAngleDeg * Math.PI) / 180;
  const targetRRad = ((refractionResult.refractedAngleDeg ?? 0) * Math.PI) / 180;

  useFrame((_, delta) => {
    const k = Math.min(1, delta * 10);
    curIRad.current = THREE.MathUtils.lerp(curIRad.current, targetIRad, k);
    curRRad.current = THREE.MathUtils.lerp(curRRad.current, targetRRad, k);

    if (incidentRef.current) {
      incidentRef.current.rotation.y = -curIRad.current;
    }
    if (refractedRef.current) {
      refractedRef.current.visible = !refractionResult.totalInternalReflection;
      refractedRef.current.rotation.y = -curRRad.current;
    }
    if (reflectedRef.current) {
      reflectedRef.current.rotation.y = curIRad.current;
    }
  });

  const blockOnMedium1 = n1 > n2;
  const isTir = refractionResult.totalInternalReflection;

  return (
    <group position={[0, 0.04, 0.12]}>
      {/* Circular Protractor Base */}
      <mesh position={[0, 0.06, 0]} receiveShadow={isHigh} castShadow={isHigh}>
        <cylinderGeometry args={[2.08, 2.16, 0.12, 64]} />
        <meshStandardMaterial color="#1e293b" roughness={0.46} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.123, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.04, 64]} />
        <meshBasicMaterial map={protractorTex} />
      </mesh>

      {/* Crystal-Clear Transparent Optical Glass Semicircular Prism + Subtle Rim Outline */}
      <group
        position={[0, 0.135, 0]}
        rotation={[0, blockOnMedium1 ? Math.PI : 0, 0]}
        onPointerOver={() =>
          onHoverChange(
            `Bản bán trụ thủy tinh trong suốt (n = ${Math.max(n1, n2).toFixed(2)}) — ${
              isTir
                ? 'ĐANG XẢY RA PHẢN XẠ TOÀN PHẦN!'
                : `Góc khúc xạ r = ${refractionResult.refractedAngleDeg?.toFixed(1)}°`
            }`
          )
        }
        onPointerOut={() => onHoverChange(null)}
      >
        <mesh geometry={halfDiscGeo}>
          <meshPhysicalMaterial
            color="#dff6ff"
            transparent
            opacity={0.2}
            roughness={0.04}
            metalness={0.05}
            clearcoat={1}
            clearcoatRoughness={0.04}
            depthWrite={false}
            side={THREE.FrontSide}
          />
        </mesh>
        {/* Crisp edge contour so glass prism boundary is unmistakably sharp */}
        <lineSegments geometry={halfDiscEdges}>
          <lineBasicMaterial color="#0284c7" transparent opacity={0.55} />
        </lineSegments>
      </group>

      {/* Monochromatic Red Point of Incidence I */}
      <mesh position={[0, 0.28, 0]}>
        <sphereGeometry args={[0.052, 16, 16]} />
        <meshStandardMaterial color="#ff3333" emissive="#ff1a1a" emissiveIntensity={2.0} />
      </mesh>

      {/* 1. Incident Monochromatic RED Beam SI + Direction Cone Arrow (toward I) */}
      <group ref={incidentRef} position={[0, 0.28, 0]}>
        <mesh position={[0, 0, RAY_LEN]} rotation={[Math.PI / 2, 0, 0]} castShadow={isHigh}>
          <cylinderGeometry args={[0.07, 0.08, 0.36, 18]} />
          <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.26} />
        </mesh>
        <mesh position={[0, 0, RAY_LEN - 0.19]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.042, 0.06, 0.05, 16]} />
          <meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={1.1} />
        </mesh>
        <mesh position={[0, 0, RAY_LEN / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.019, 0.019, RAY_LEN, 12]} />
          <meshStandardMaterial color="#ff3333" emissive="#ff1a1a" emissiveIntensity={2.0} />
        </mesh>
        <mesh position={[0, 0, RAY_LEN * 0.55]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.048, 0.13, 14]} />
          <meshStandardMaterial color="#ff4444" emissive="#ff1a1a" emissiveIntensity={2.2} />
        </mesh>
      </group>

      {/* 2. Refracted Monochromatic RED Beam IR + Direction Cone Arrow (away from I into Medium 2) */}
      <group ref={refractedRef} position={[0, 0.28, 0]}>
        <mesh position={[0, 0, -RAY_LEN / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.017, 0.017, RAY_LEN, 12]} />
          <meshStandardMaterial color="#ff3333" emissive="#ff1a1a" emissiveIntensity={1.85} />
        </mesh>
        <mesh position={[0, 0, -RAY_LEN * 0.55]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.046, 0.13, 14]} />
          <meshStandardMaterial color="#ff4444" emissive="#ff1a1a" emissiveIntensity={2.0} />
        </mesh>
      </group>

      {/* 3. Reflected / Total Internal Reflection Monochromatic RED Beam (faint red normally, full bright red on TIR) */}
      <group ref={reflectedRef} position={[0, 0.28, 0]}>
        <mesh position={[0, 0, RAY_LEN / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry
            args={[isTir ? 0.021 : 0.01, isTir ? 0.021 : 0.01, RAY_LEN, 12]}
          />
          <meshStandardMaterial
            color="#ff3333"
            emissive="#ff1a1a"
            emissiveIntensity={isTir ? 2.2 : 0.45}
            transparent
            opacity={isTir ? 1.0 : 0.3}
          />
        </mesh>
        <mesh position={[0, 0, RAY_LEN * 0.55]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[isTir ? 0.05 : 0.032, isTir ? 0.13 : 0.09, 14]} />
          <meshStandardMaterial
            color="#ff4444"
            emissive="#ff1a1a"
            emissiveIntensity={isTir ? 2.2 : 0.45}
            transparent
            opacity={isTir ? 1.0 : 0.34}
          />
        </mesh>
      </group>
    </group>
  );
}

// Helper to align a unit-length cylinder along segment A -> B without allocations
function updateRayMesh(
  mesh: THREE.Mesh | null,
  x1: number,
  y1: number,
  x2: number,
  y2: number
) {
  if (!mesh) return;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  mesh.position.set((x1 + x2) / 2, (y1 + y2) / 2, 0);
  mesh.scale.set(1, len, 1);
  mesh.rotation.set(0, 0, Math.atan2(dy, dx) - Math.PI / 2);
}

const CM_SCALE = 0.048;
const AXIS_Y = 0.92;

function ConvergingLensBench({
  lensResult,
  screenDistanceCm,
  graphicsMode,
  onHoverChange,
}: {
  lensResult: LensResult;
  screenDistanceCm: number;
  graphicsMode: GraphicsMode;
  onHoverChange: (label: string | null) => void;
}) {
  const isHigh = graphicsMode === 'high';
  const railTex = useMemo(() => getRailTexture(), []);
  const lensGeo = useMemo(() => createConvexLensGeometry(), []);

  const ray1aRef = useRef<THREE.Mesh>(null);
  const ray1bRef = useRef<THREE.Mesh>(null);
  const ray2Ref = useRef<THREE.Mesh>(null);
  const screenGroupRef = useRef<THREE.Group>(null);
  const objGroupRef = useRef<THREE.Group>(null);

  const f = lensResult.focalLengthCm;
  const d = lensResult.objectDistanceCm;
  const dPrime = lensResult.imageDistanceCm;
  const objHWorld = 0.28;

  const targetObjX = -Math.min(48, d) * CM_SCALE;
  const targetScreenX = Math.min(48, screenDistanceCm) * CM_SCALE;
  const fWorld = Math.min(45, f) * CM_SCALE;

  const isReal = lensResult.imageType === 'real_inverted' && dPrime !== null;
  const focusErrorCm = isReal && dPrime !== null ? Math.abs(screenDistanceCm - dPrime) : 99;
  const sharpness = isReal ? Math.max(0.15, 1 - focusErrorCm / 12) : 0;
  const imgHWorld =
    isReal && lensResult.magnification !== null
      ? Math.min(0.62, objHWorld * lensResult.magnification)
      : 0;

  useFrame((_, delta) => {
    const k = Math.min(1, delta * 9);
    if (objGroupRef.current) {
      objGroupRef.current.position.x = THREE.MathUtils.lerp(
        objGroupRef.current.position.x,
        targetObjX,
        k
      );
    }
    if (screenGroupRef.current) {
      screenGroupRef.current.position.x = THREE.MathUtils.lerp(
        screenGroupRef.current.position.x,
        targetScreenX,
        k
      );
    }

    const ox = objGroupRef.current ? objGroupRef.current.position.x : targetObjX;
    const sx = screenGroupRef.current ? screenGroupRef.current.position.x : targetScreenX;
    const topY = AXIS_Y + objHWorld;

    updateRayMesh(ray1aRef.current, ox, topY, 0, topY);
    const endX = Math.max(sx, fWorld + 0.4);
    const slope1 = -objHWorld / Math.max(0.05, fWorld);
    updateRayMesh(ray1bRef.current, 0, topY, endX, topY + slope1 * endX);

    const slope2 = -objHWorld / Math.max(0.05, -ox);
    updateRayMesh(ray2Ref.current, ox, topY, endX, AXIS_Y + slope2 * endX);
  });

  return (
    <group position={[0, 0.04, 0.1]}>
      <mesh position={[0, 0.09, 0]} castShadow={isHigh} receiveShadow={isHigh}>
        <boxGeometry args={[4.95, 0.18, 0.56]} />
        <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.45} />
      </mesh>
      <mesh position={[0, 0.183, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.86, 0.44]} />
        <meshBasicMaterial map={railTex} />
      </mesh>

      <mesh position={[0, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.005, 0.005, 4.7, 8]} />
        <meshBasicMaterial color="#64748b" />
      </mesh>

      {[-fWorld, fWorld].map((fx, idx) => (
        <group key={idx} position={[fx, 0.28, 0]}>
          <mesh>
            <cylinderGeometry args={[0.014, 0.014, 0.22, 10]} />
            <meshStandardMaterial color="#0284c7" />
          </mesh>
          <mesh position={[0, 0.14, 0]}>
            <sphereGeometry args={[0.042, 12, 12]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.8} />
          </mesh>
        </group>
      ))}

      <group
        position={[0, AXIS_Y, 0]}
        onPointerOver={() => onHoverChange(`Thấu kính hội tụ (tiêu cự f = ${f} cm) tại quang tâm O`)}
        onPointerOut={() => onHoverChange(null)}
      >
        <mesh position={[0, -0.58, 0]}>
          <cylinderGeometry args={[0.032, 0.04, 0.44, 14]} />
          <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.55, 0.032, 12, 36]} />
          <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.28} />
        </mesh>
        <mesh geometry={lensGeo} rotation={[0, 0, Math.PI / 2]}>
          <meshPhysicalMaterial
            color="#dff6ff"
            transparent
            opacity={0.24}
            roughness={0.04}
            metalness={0.05}
            clearcoat={1}
            clearcoatRoughness={0.04}
            depthWrite={false}
            side={THREE.FrontSide}
          />
        </mesh>
      </group>

      <group
        ref={objGroupRef}
        position={[targetObjX, 0, 0]}
        onPointerOver={() => onHoverChange(`Vật sáng AB đặt cách thấu kính d = ${d} cm`)}
        onPointerOut={() => onHoverChange(null)}
      >
        <mesh position={[0, 0.54, 0]}>
          <boxGeometry args={[0.14, 0.72, 0.28]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} />
        </mesh>
        <mesh position={[0, AXIS_Y + objHWorld / 2 - 0.02, 0]}>
          <cylinderGeometry args={[0.022, 0.022, objHWorld - 0.04, 12]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.6} />
        </mesh>
        <mesh position={[0, AXIS_Y + objHWorld, 0]}>
          <coneGeometry args={[0.055, 0.09, 14]} />
          <meshStandardMaterial color="#ff4444" emissive="#ef4444" emissiveIntensity={1.8} />
        </mesh>
      </group>

      <group
        ref={screenGroupRef}
        position={[targetScreenX, 0, 0]}
        onPointerOver={() =>
          onHoverChange(
            isReal && dPrime !== null
              ? `Màn chắn tại ${screenDistanceCm} cm (Ảnh thật rõ nét tại d' = ${dPrime.toFixed(1)} cm)`
              : 'Màn chắn: Không hứng được ảnh thật khi d ≤ f (ảnh ảo cùng chiều)'
          )
        }
        onPointerOut={() => onHoverChange(null)}
      >
        <mesh position={[0, 0.34, 0]}>
          <boxGeometry args={[0.14, 0.32, 0.3]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} />
        </mesh>
        <mesh position={[0, AXIS_Y, 0]} castShadow={isHigh}>
          <boxGeometry args={[0.05, 1.38, 1.08]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.85} />
        </mesh>

        {isReal && imgHWorld > 0.02 && (
          <group position={[-0.032, AXIS_Y, 0]}>
            <mesh position={[0, -imgHWorld / 2, 0]}>
              <boxGeometry args={[0.012, imgHWorld, 0.045 + (1 - sharpness) * 0.14]} />
              <meshStandardMaterial
                color="#ff4444"
                emissive="#ef4444"
                emissiveIntensity={sharpness * 1.9}
                transparent
                opacity={Math.min(0.96, sharpness + 0.15)}
              />
            </mesh>
            <mesh position={[0, -imgHWorld, 0]} rotation={[0, 0, Math.PI]}>
              <coneGeometry args={[0.05 + (1 - sharpness) * 0.05, 0.09, 12]} />
              <meshStandardMaterial
                color="#ff4444"
                emissive="#ef4444"
                emissiveIntensity={sharpness * 2.0}
                transparent
                opacity={Math.min(0.96, sharpness + 0.15)}
              />
            </mesh>
          </group>
        )}
      </group>

      {/* Principal Monochromatic Red Rays */}
      <mesh ref={ray1aRef}>
        <cylinderGeometry args={[0.01, 0.01, 1, 8]} />
        <meshStandardMaterial color="#ff3333" emissive="#ef4444" emissiveIntensity={1.6} />
      </mesh>
      <mesh ref={ray1bRef}>
        <cylinderGeometry args={[0.01, 0.01, 1, 8]} />
        <meshStandardMaterial color="#ff3333" emissive="#ef4444" emissiveIntensity={1.6} />
      </mesh>
      <mesh ref={ray2Ref}>
        <cylinderGeometry args={[0.01, 0.01, 1, 8]} />
        <meshStandardMaterial color="#ff3333" emissive="#ef4444" emissiveIntensity={1.6} />
      </mesh>
    </group>
  );
}

export function OpticsLab3D(props: OpticsLab3DProps) {
  if (props.subMode === 'refraction') {
    return (
      <RefractionBench
        refractionResult={props.refractionResult}
        n1={props.n1}
        n2={props.n2}
        graphicsMode={props.graphicsMode}
        onHoverChange={props.onHoverChange}
      />
    );
  }
  return (
    <ConvergingLensBench
      lensResult={props.lensResult}
      screenDistanceCm={props.screenDistanceCm}
      graphicsMode={props.graphicsMode}
      onHoverChange={props.onHoverChange}
    />
  );
}
