import { Text } from '@react-three/drei';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { Chemical, ContainerMoldType, DragKind, GraphicsMode } from '../../types/lab';
import { distanceXZ, projectRayToCarryPlane } from './dragPlane';

interface ReagentContainersProps {
  stagedChemicals: Chemical[];
  vesselPosition: [number, number, number];
  vesselMouthHeight: number;
  selectedBottleId: string | null;
  autoPourCmd: { chemicalId: string; nonce: number } | null;
  graphicsMode: GraphicsMode;
  onPourChemical: (chemical: Chemical) => void;
  onSelectBottle: (chemical: Chemical) => void;
  onLockOrbit: (locked: boolean) => void;
  onHoverChange: (label: string | null) => void;
  onDragChange: (kind: DragKind, label: string | null) => void;
}

const SCRATCH_HIT = new THREE.Vector3();
const MAGNETIC_SNAP_RADIUS = 0.85;

// Kệ hóa chất nâng cao phía sau bàn (y = SHELF_TOP_Y = 0.62, z = -1.16)
// Giãn rộng khoảng cách X giữa các chai (>= 0.76 đơn vị), tách thoáng 2 bên cốc trung tâm để tuyệt đối KHÔNG chạm thân hay nhãn
const SHELF_TOP_Y = 0.62;
const STAGING_SLOTS: [number, number][] = [
  [-1.3, -1.16],
  [0.86, -1.16],
  [1.64, -1.16],
];

// ===== 6 KHUÔN VỎ 3D TÁI SỬ DỤNG (Khởi tạo 1 lần duy nhất, 0 allocation trong useFrame) =====
function buildBottleLathe(radius: number, bodyH: number, neckR: number, totalH: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(radius, 0.0),
    new THREE.Vector2(radius, bodyH),
    new THREE.Vector2(neckR, bodyH + 0.12),
    new THREE.Vector2(neckR, totalH),
    new THREE.Vector2(neckR + 0.015, totalH + 0.02),
    new THREE.Vector2(0.0, totalH + 0.02),
  ];
  const g = new THREE.LatheGeometry(pts, 28);
  g.computeVertexNormals();
  return g;
}

function buildJarLathe(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.19, 0.0),
    new THREE.Vector2(0.2, 0.04),
    new THREE.Vector2(0.2, 0.44),
    new THREE.Vector2(0.165, 0.49),
    new THREE.Vector2(0.165, 0.56),
    new THREE.Vector2(0.0, 0.56),
  ];
  const g = new THREE.LatheGeometry(pts, 26);
  g.computeVertexNormals();
  return g;
}

function buildWatchDishLathe(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.26, 0.08),
    new THREE.Vector2(0.24, 0.095),
    new THREE.Vector2(0.17, 0.025),
    new THREE.Vector2(0.0, 0.025),
  ];
  const g = new THREE.LatheGeometry(pts, 28);
  g.computeVertexNormals();
  return g;
}

function inferMoldType(chem: Chemical): ContainerMoldType {
  if (chem.containerType) return chem.containerType;
  if (chem.category === 'acid') return 'amber_dropper';
  if (chem.category === 'metal') return 'metal_dish';
  if (chem.category === 'indicator') return 'indicator_dropper';
  if (chem.category === 'everyday') return 'everyday_pack';
  if (chem.state === 'solid') return 'plastic_jar';
  return 'clear_bottle';
}

function createLabelCanvasTexture(chem: Chemical): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const isCola = chem.id === 'coca_cola';
    const isBaking = chem.id === 'baking_soda_s';
    // Nền nhãn trắng mờ chống lóa, độ tương phản cao
    ctx.fillStyle = isCola ? '#b91c1c' : isBaking ? '#c2410c' : '#f1f5f9';
    ctx.fillRect(0, 0, 512, 256);

    // Thanh màu GHS phía trên
    const ghsColor =
      chem.ghsLevel === 'corrosive'
        ? '#dc2626'
        : chem.ghsLevel === 'toxic'
          ? '#7f1d1d'
          : chem.ghsLevel === 'flammable'
            ? '#ea580c'
            : chem.ghsLevel === 'irritant'
              ? '#d97706'
              : '#059669';
    ctx.fillStyle = ghsColor;
    ctx.fillRect(0, 0, 512, 30);

    ctx.strokeStyle = isCola || isBaking ? '#ffffff' : '#0f172a';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 34, 496, 214);

    // Công thức lớn đậm nét
    ctx.fillStyle = isCola || isBaking ? '#ffffff' : '#020617';
    ctx.font = '900 72px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const title = isCola ? 'COLA' : isBaking ? 'NaHCO3' : chem.formula.slice(0, 12);
    ctx.fillText(title, 256, 122);

    // Tên IUPAC đầy đủ (giữ số oxi hóa (II), (III))
    ctx.fillStyle = isCola || isBaking ? '#fef3c7' : '#1e293b';
    ctx.font = '700 32px system-ui, sans-serif';
    const shortName = chem.nameVi.replace(/\s+\([^)]*\)\s*$/, '').trim().slice(0, 22);
    ctx.fillText(shortName, 256, 198);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Cache CanvasTexture toàn cục theo chemical.id — chống rò rỉ VRAM khi gắn/gỡ chai lọ 3D
const LABEL_TEXTURE_CACHE = new Map<string, THREE.CanvasTexture>();

function getCachedLabelTexture(chem: Chemical): THREE.CanvasTexture {
  const existing = LABEL_TEXTURE_CACHE.get(chem.id);
  if (existing) return existing;
  const tex = createLabelCanvasTexture(chem);
  LABEL_TEXTURE_CACHE.set(chem.id, tex);
  return tex;
}

interface SharedGeometries {
  amberBottle: THREE.LatheGeometry;
  clearBottle: THREE.LatheGeometry;
  indicatorBottle: THREE.LatheGeometry;
  plasticJar: THREE.LatheGeometry;
  watchDish: THREE.LatheGeometry;
  vinegarBottle: THREE.LatheGeometry;
}

interface DraggableContainerProps {
  chem: Chemical;
  slotIndex: number;
  vesselPosition: [number, number, number];
  vesselMouthHeight: number;
  isSelected: boolean;
  autoPourNonce: number;
  geoms: SharedGeometries;
  graphicsMode: GraphicsMode;
  onPour: (chem: Chemical) => void;
  onSelect: (chem: Chemical) => void;
  onLockOrbit: (locked: boolean) => void;
  onHoverChange: (label: string | null) => void;
  onDragChange: (kind: DragKind, label: string | null) => void;
}

function DraggableContainer({
  chem,
  slotIndex,
  vesselPosition,
  vesselMouthHeight,
  isSelected,
  autoPourNonce,
  geoms,
  graphicsMode,
  onPour,
  onSelect,
  onLockOrbit,
  onHoverChange,
  onDragChange,
}: DraggableContainerProps) {
  const { camera, gl } = useThree();
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group>(null);
  const streamRef = useRef<THREE.Mesh>(null);

  const [homeX, homeZ] = STAGING_SLOTS[slotIndex % STAGING_SLOTS.length];
  const draggingRef = useRef(false);
  const movedDistRef = useRef(0);
  const overBeakerRef = useRef(false);
  const pourTimerRef = useRef(0);
  const autoFlightTimeRef = useRef(-1);
  const autoFlightPouredRef = useRef(false);
  const lastAutoNonceRef = useRef(0);
  const targetPosRef = useRef(new THREE.Vector3(homeX, SHELF_TOP_Y, homeZ));

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const pointerNdc = useMemo(() => new THREE.Vector2(), []);
  const labelTex = useMemo(() => getCachedLabelTexture(chem), [chem]);
  const mold = inferMoldType(chem);

  useEffect(() => {
    targetPosRef.current.set(homeX, SHELF_TOP_Y, homeZ);
  }, [homeX, homeZ]);

  useEffect(() => {
    if (autoPourNonce > 0 && autoPourNonce !== lastAutoNonceRef.current) {
      lastAutoNonceRef.current = autoPourNonce;
      autoFlightTimeRef.current = 0;
      autoFlightPouredRef.current = false;
    }
  }, [autoPourNonce]);

  useEffect(() => {
    const dom = gl.domElement;

    const handleMove = (ev: PointerEvent) => {
      if (!draggingRef.current) return;
      const rect = dom.getBoundingClientRect();
      pointerNdc.set(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(pointerNdc, camera);
      if (projectRayToCarryPlane(raycaster.ray, 1.0, SCRATCH_HIT)) {
        movedDistRef.current += Math.hypot(
          SCRATCH_HIT.x - targetPosRef.current.x,
          SCRATCH_HIT.z - targetPosRef.current.z
        );
        const dist = distanceXZ(SCRATCH_HIT.x, SCRATCH_HIT.z, vesselPosition[0], vesselPosition[2]);
        const nearBeaker = dist < MAGNETIC_SNAP_RADIUS;
        overBeakerRef.current = nearBeaker;

        if (nearBeaker) {
          // Magnetic Snap: hút mượt vào miệng bình để rót chính xác
          targetPosRef.current.set(
            vesselPosition[0] + 0.44,
            vesselPosition[1] + vesselMouthHeight + 0.34,
            vesselPosition[2] + 0.06
          );
        } else {
          targetPosRef.current.set(SCRATCH_HIT.x, 0.92, SCRATCH_HIT.z);
        }
        onDragChange(
          'chemical',
          nearBeaker
            ? `🟢 Đã hút vào miệng bình — Thả tay để RÓT ${chem.nameVi} (${chem.formula})!`
            : `🟢 Đang cầm ${chem.nameVi} (${chem.formula}) — Kéo tới vòng Xanh lá trên miệng bình`
        );
      }
    };

    const handleUp = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      onLockOrbit(false);
      document.body.style.cursor = 'auto';

      const wasClick = movedDistRef.current < 0.16;
      if (overBeakerRef.current) {
        pourTimerRef.current = 0.6;
        onPour(chem);
      } else if (wasClick) {
        onSelect(chem);
      }
      targetPosRef.current.set(homeX, SHELF_TOP_Y, homeZ);
      overBeakerRef.current = false;
      onDragChange(null, null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [
    camera,
    chem,
    gl,
    homeX,
    homeZ,
    onDragChange,
    onLockOrbit,
    onPour,
    onSelect,
    pointerNdc,
    raycaster,
    vesselMouthHeight,
    vesselPosition,
  ]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const dragFactor = 1 - Math.exp(-(draggingRef.current ? 18 : 11) * dt);
    if (pourTimerRef.current > 0) {
      pourTimerRef.current = Math.max(0, pourTimerRef.current - dt);
    }

    if (groupRef.current) {
      // Auto-pour flight animation (Tap-1 Bottle -> Tap-2 Vessel or "Rót ngay")
      if (autoFlightTimeRef.current >= 0) {
        autoFlightTimeRef.current += dt;
        const ft = autoFlightTimeRef.current;
        const pourX = vesselPosition[0] + 0.48;
        const pourY = vesselPosition[1] + vesselMouthHeight + 0.36;
        const pourZ = vesselPosition[2] + 0.08;

        let destX = homeX;
        let destY = SHELF_TOP_Y;
        let destZ = homeZ;
        let destRotZ = 0;
        let showStream = false;

        if (ft < 0.42) {
          const p = THREE.MathUtils.smoothstep(ft / 0.42, 0, 1);
          destX = THREE.MathUtils.lerp(homeX, pourX, p);
          destY = THREE.MathUtils.lerp(SHELF_TOP_Y, pourY, p) + Math.sin(p * Math.PI) * 0.28;
          destZ = THREE.MathUtils.lerp(homeZ, pourZ, p);
          destRotZ = THREE.MathUtils.lerp(0, -0.35, p);
        } else if (ft < 0.96) {
          destX = pourX;
          destY = pourY;
          destZ = pourZ;
          destRotZ = -0.92;
          showStream = true;
          if (!autoFlightPouredRef.current && ft >= 0.56) {
            autoFlightPouredRef.current = true;
            onPour(chem);
          }
        } else if (ft < 1.38) {
          const p = THREE.MathUtils.smoothstep((ft - 0.96) / 0.42, 0, 1);
          destX = THREE.MathUtils.lerp(pourX, homeX, p);
          destY = THREE.MathUtils.lerp(pourY, SHELF_TOP_Y, p) + Math.sin(p * Math.PI) * 0.22;
          destZ = THREE.MathUtils.lerp(pourZ, homeZ, p);
          destRotZ = THREE.MathUtils.lerp(-0.92, 0, p);
        } else {
          autoFlightTimeRef.current = -1;
        }

        groupRef.current.position.set(destX, destY, destZ);
        groupRef.current.rotation.z = destRotZ;
        if (streamRef.current) streamRef.current.visible = showStream;
        return;
      }

      if (streamRef.current) {
        streamRef.current.visible = draggingRef.current && overBeakerRef.current;
      }

      const pouring = pourTimerRef.current > 0 || (draggingRef.current && overBeakerRef.current);
      const destY = draggingRef.current
        ? targetPosRef.current.y
        : pourTimerRef.current > 0
          ? SHELF_TOP_Y + 0.42
          : isSelected
            ? SHELF_TOP_Y + 0.16
            : hovered
              ? SHELF_TOP_Y + 0.08
              : SHELF_TOP_Y;

      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, targetPosRef.current.x, dragFactor);
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, destY, dragFactor);
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, targetPosRef.current.z, dragFactor);
      groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, pouring ? -0.84 : 0, dragFactor);
    }
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onLockOrbit(true);
    draggingRef.current = true;
    movedDistRef.current = 0;
    document.body.style.cursor = 'grabbing';
    targetPosRef.current.set(homeX, 0.92, homeZ);
    onDragChange(
      'chemical',
      `🟢 Đã nhấc ${chem.nameVi} (${chem.formula}) — Kéo tới vòng Xanh lá hoặc chạm để chọn rồi chạm cốc!`
    );
  };

  const isHigh = graphicsMode === 'high';
  const sdfLabelTitle =
    chem.id === 'coca_cola'
      ? 'COLA'
      : chem.id === 'baking_soda_s'
        ? 'NaHCO₃'
        : chem.formula.slice(0, 12);
  const sdfShortName = chem.nameVi.replace(/\s+\([^)]*\)\s*$/, '').trim().slice(0, 18);
  const ghsBarHex =
    chem.ghsLevel === 'corrosive'
      ? '#dc2626'
      : chem.ghsLevel === 'toxic'
        ? '#7f1d1d'
        : chem.ghsLevel === 'flammable'
          ? '#ea580c'
          : chem.ghsLevel === 'irritant'
            ? '#d97706'
            : '#059669';

  return (
    <group
      ref={groupRef}
      position={[homeX, SHELF_TOP_Y, homeZ]}
      onPointerDown={handlePointerDown}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        if (!draggingRef.current) {
          document.body.style.cursor = 'grab';
          onHoverChange(`${chem.nameVi} (${chem.formula}) — Cầm lên & kéo rót vào cốc trung tâm`);
        }
      }}
      onPointerOut={() => {
        setHovered(false);
        if (!draggingRef.current) {
          document.body.style.cursor = 'auto';
          onHoverChange(null);
        }
      }}
    >
      {/* Enlarged 1.5x invisible touch/mouse hitbox so grabbing bottles never misses */}
      <mesh position={[0, 0.42, 0]}>
        <cylinderGeometry args={[0.29, 0.29, 0.92, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Pouring liquid stream visible while tilted over vessel */}
      <mesh ref={streamRef} visible={false} position={[-0.22, 0.52, 0]} rotation={[0, 0, 0.92]}>
        <cylinderGeometry args={[0.022, 0.016, 0.56, 8]} />
        <meshBasicMaterial color={chem.defaultColorHex} transparent opacity={0.78} />
      </mesh>

      {/* KHUÔN 1: Chai thủy tinh nâu nhỏ giọt (Acid / AgNO3 / H2O2) */}
      {mold === 'amber_dropper' && (
        <group>
          <mesh geometry={geoms.amberBottle} castShadow={isHigh} receiveShadow={isHigh}>
            <meshPhysicalMaterial
              color="#78350f"
              transparent
              opacity={isHigh ? 0.78 : 0.86}
              roughness={0.14}
              metalness={0.05}
            />
          </mesh>
          <mesh position={[0, 0.68, 0]}>
            <cylinderGeometry args={[0.068, 0.072, 0.09, 18]} />
            <meshStandardMaterial color="#1e293b" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.79, 0]}>
            <capsuleGeometry args={[0.045, 0.08, 6, 12]} />
            <meshStandardMaterial color="#0f172a" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.27, 0]}>
            <cylinderGeometry args={[0.173, 0.173, 0.2, 24, 1, true]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.65} />
          </mesh>
        </group>
      )}

      {/* KHUÔN 2: Chai thủy tinh trong nắp nhám (Muối / Base / Hữu cơ lỏng) */}
      {mold === 'clear_bottle' && (
        <group>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.165, 0.165, 0.36, 22]} />
            <meshStandardMaterial
              color={chem.defaultColorHex}
              transparent
              opacity={Math.max(0.45, chem.defaultOpacity)}
              roughness={0.15}
            />
          </mesh>
          <mesh geometry={geoms.clearBottle}>
            <meshPhysicalMaterial
              color="#f4faff"
              transparent
              opacity={0.2}
              roughness={0.04}
              metalness={0.05}
              clearcoat={1}
              depthWrite={false}
              side={THREE.FrontSide}
            />
          </mesh>
          {/* Nắp thủy tinh nhám */}
          <mesh position={[0, 0.72, 0]}>
            <cylinderGeometry args={[0.095, 0.075, 0.11, 18]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.27, 0]}>
            <cylinderGeometry args={[0.183, 0.183, 0.2, 24, 1, true]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.65} />
          </mesh>
        </group>
      )}

      {/* KHUÔN 3: Lọ nhựa mờ nắp vặn (Chất rắn dạng bột / tinh thể) */}
      {mold === 'plastic_jar' && (
        <group>
          <mesh position={[0, 0.18, 0]}>
            <cylinderGeometry args={[0.175, 0.175, 0.3, 22]} />
            <meshStandardMaterial color={chem.defaultColorHex} roughness={0.9} />
          </mesh>
          <mesh geometry={geoms.plasticJar} castShadow={isHigh}>
            <meshStandardMaterial color="#f1f5f9" transparent opacity={0.55} roughness={0.55} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0.59, 0]} castShadow={isHigh}>
            <cylinderGeometry args={[0.175, 0.175, 0.09, 24]} />
            <meshStandardMaterial color="#1d4ed8" roughness={0.42} />
          </mesh>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.203, 0.203, 0.19, 24, 1, true]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.65} />
          </mesh>
        </group>
      )}

      {/* KHUÔN 4: Đĩa thủy tinh đựng mảnh / hạt Kim loại */}
      {mold === 'metal_dish' && (
        <group>
          <mesh geometry={geoms.watchDish} castShadow={isHigh} receiveShadow={isHigh}>
            <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.46} roughness={0.1} />
          </mesh>
          {/* 5 mảnh/hạt kim loại có ánh kim PBR */}
          {[
            [-0.08, 0.05, -0.04],
            [0.06, 0.05, -0.05],
            [0.0, 0.06, 0.03],
            [-0.05, 0.05, 0.08],
            [0.09, 0.05, 0.06],
          ].map(([mx, my, mz], i) => (
            <mesh key={i} position={[mx, my, mz]} rotation={[i * 0.5, i * 0.9, 0.3]} castShadow={isHigh}>
              <boxGeometry args={[0.09, 0.03, 0.05]} />
              <meshStandardMaterial color={chem.defaultColorHex} metalness={0.86} roughness={0.24} />
            </mesh>
          ))}
          {/* Thẻ nhãn nhỏ dựng cạnh đĩa (nền trắng sạch, chữ SDF nét bên trên) */}
          <mesh position={[0, 0.09, 0.26]} rotation={[-0.45, 0, 0]}>
            <planeGeometry args={[0.28, 0.14]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.6} />
          </mesh>
        </group>
      )}

      {/* KHUÔN 5: Lọ nhỏ giọt chất chỉ thị (I2 / Phenolphthalein / Giấy quỳ) */}
      {mold === 'indicator_dropper' && (
        <group>
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.115, 0.115, 0.32, 20]} />
            <meshStandardMaterial
              color={chem.defaultColorHex}
              transparent
              opacity={Math.max(0.5, chem.defaultOpacity)}
              roughness={0.14}
            />
          </mesh>
          <mesh geometry={geoms.indicatorBottle} castShadow={isHigh}>
            <meshPhysicalMaterial color="#f8fafc" transparent opacity={0.38} roughness={0.1} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0.65, 0]}>
            <cylinderGeometry args={[0.06, 0.065, 0.08, 16]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.76, 0]}>
            <capsuleGeometry args={[0.036, 0.08, 6, 12]} />
            <meshStandardMaterial color="#dc2626" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.25, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <cylinderGeometry args={[0.134, 0.134, 0.2, 22, 1, true]} />
            <meshBasicMaterial map={labelTex} />
          </mesh>
        </group>
      )}

      {/* KHUÔN 6: Vỏ vật phẩm đời thường đặc trưng (Lon Cola / Hộp Baking Soda / Chai Giấm / Dầu / Nước) */}
      {mold === 'everyday_pack' && (
        <group>
          {chem.id === 'baking_soda_s' ? (
            <group>
              <mesh position={[0, 0.28, 0]} castShadow={isHigh}>
                <boxGeometry args={[0.32, 0.56, 0.18]} />
                <meshStandardMaterial color="#ea580c" roughness={0.62} />
              </mesh>
              <mesh position={[0, 0.3, 0.092]}>
                <planeGeometry args={[0.28, 0.22]} />
                <meshBasicMaterial map={labelTex} />
              </mesh>
            </group>
          ) : chem.id === 'coca_cola' ? (
            <group>
              <mesh position={[0, 0.29, 0]} castShadow={isHigh}>
                <cylinderGeometry args={[0.155, 0.155, 0.58, 26]} />
                <meshStandardMaterial color="#dc2626" metalness={0.42} roughness={0.26} />
              </mesh>
              <mesh position={[0, 0.585, 0]}>
                <cylinderGeometry args={[0.145, 0.155, 0.025, 24]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.82} roughness={0.22} />
              </mesh>
              <mesh position={[0, 0.3, 0]} rotation={[0, -Math.PI / 2, 0]}>
                <cylinderGeometry args={[0.158, 0.158, 0.22, 24, 1, true]} />
                <meshBasicMaterial map={labelTex} />
              </mesh>
            </group>
          ) : (
            <group>
              <mesh position={[0, 0.24, 0]}>
                <cylinderGeometry args={[0.135, 0.145, 0.42, 22]} />
                <meshStandardMaterial
                  color={chem.defaultColorHex}
                  transparent
                  opacity={Math.max(0.42, chem.defaultOpacity)}
                  roughness={0.14}
                />
              </mesh>
              <mesh geometry={geoms.vinegarBottle} castShadow={isHigh}>
                <meshPhysicalMaterial color="#f0f9ff" transparent opacity={0.34} roughness={0.08} depthWrite={false} />
              </mesh>
              <mesh position={[0, 0.77, 0]}>
                <cylinderGeometry args={[0.055, 0.06, 0.08, 16]} />
                <meshStandardMaterial color={chem.id === 'water_l' ? '#0284c7' : '#b45309'} roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.28, 0]} rotation={[0, -Math.PI / 2, 0]}>
                <cylinderGeometry args={[0.162, 0.162, 0.2, 24, 1, true]} />
                <meshBasicMaterial map={labelTex} />
              </mesh>
            </group>
          )}
        </group>
      )}

      {/* Nhãn SDF sắc nét gắn phía trước mọi lọ/đĩa — không bao giờ mờ hay răng cưa khi zoom */}
      <group
        position={[
          0,
          mold === 'metal_dish' ? 0.14 : 0.28,
          mold === 'metal_dish' ? 0.25 : mold === 'plastic_jar' ? 0.21 : 0.19,
        ]}
      >
        <mesh>
          <planeGeometry args={[0.28, 0.15]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.064, 0.002]}>
          <planeGeometry args={[0.28, 0.022]} />
          <meshBasicMaterial color={ghsBarHex} />
        </mesh>
        <Text
          position={[0, 0.01, 0.004]}
          fontSize={0.056}
          color="#020617"
          anchorX="center"
          anchorY="middle"
          fontWeight={800}
          maxWidth={0.26}
        >
          {sdfLabelTitle}
        </Text>
        <Text
          position={[0, -0.044, 0.004]}
          fontSize={0.024}
          color="#334155"
          anchorX="center"
          anchorY="middle"
          fontWeight={600}
          maxWidth={0.26}
        >
          {sdfShortName}
        </Text>
      </group>

      {(hovered || isSelected) && !draggingRef.current && (
        <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.24, 0.31, 28]} />
          <meshBasicMaterial color={isSelected ? '#16a34a' : '#38bdf8'} transparent opacity={0.92} />
        </mesh>
      )}
    </group>
  );
}

export function ReagentContainers({
  stagedChemicals,
  vesselPosition,
  vesselMouthHeight,
  selectedBottleId,
  autoPourCmd,
  graphicsMode,
  onPourChemical,
  onSelectBottle,
  onLockOrbit,
  onHoverChange,
  onDragChange,
}: ReagentContainersProps) {
  const geoms = useMemo<SharedGeometries>(
    () => ({
      amberBottle: buildBottleLathe(0.17, 0.46, 0.062, 0.64),
      clearBottle: buildBottleLathe(0.18, 0.46, 0.072, 0.65),
      indicatorBottle: buildBottleLathe(0.13, 0.44, 0.052, 0.61),
      plasticJar: buildJarLathe(),
      watchDish: buildWatchDishLathe(),
      vinegarBottle: buildBottleLathe(0.158, 0.48, 0.052, 0.73),
    }),
    []
  );

  const isHigh = graphicsMode === 'high';

  return (
    <group>
      {/* Kệ gỗ óc chó nâng cao gọn gàng ở phía sau để đặt các chai hóa chất 3D (giãn rộng, 0 giao cắt dụng cụ) */}
      <group position={[0.17, 0, -1.16]}>
        {/* Mặt kệ trên */}
        <mesh position={[0, SHELF_TOP_Y - 0.03, 0]} castShadow={isHigh} receiveShadow={isHigh}>
          <boxGeometry args={[3.72, 0.06, 0.56]} />
          <meshStandardMaterial color="#8c5a36" roughness={0.48} metalness={0.08} />
        </mesh>
        {/* 2 chân thép đen nhám */}
        {[-1.68, 1.68].map((lx) => (
          <mesh key={lx} position={[lx, (SHELF_TOP_Y - 0.06) / 2, 0]} castShadow={isHigh}>
            <boxGeometry args={[0.08, SHELF_TOP_Y - 0.06, 0.48]} />
            <meshStandardMaterial color="#1e293b" roughness={0.42} metalness={0.78} />
          </mesh>
        ))}
      </group>

      {stagedChemicals.slice(0, 3).map((chem, idx) => (
        <DraggableContainer
          key={chem.id}
          chem={chem}
          slotIndex={idx}
          vesselPosition={vesselPosition}
          vesselMouthHeight={vesselMouthHeight}
          isSelected={selectedBottleId === chem.id}
          autoPourNonce={autoPourCmd && autoPourCmd.chemicalId === chem.id ? autoPourCmd.nonce : 0}
          geoms={geoms}
          graphicsMode={graphicsMode}
          onPour={onPourChemical}
          onSelect={onSelectBottle}
          onLockOrbit={onLockOrbit}
          onHoverChange={onHoverChange}
          onDragChange={onDragChange}
        />
      ))}
    </group>
  );
}
