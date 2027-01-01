import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { DragKind, GraphicsMode } from '../../types/lab';
import { BURNER_POS, distanceXZ, projectRayToCarryPlane } from './dragPlane';

export type BurnMetalId = 'mg_s' | 'al_s' | 'fe_s' | 'cu_s';

export const BURN_METAL_SPECS: Record<
  BurnMetalId,
  {
    symbol: string;
    nameVi: string;
    metalHex: string;
    flameHex: string;
    equation: string;
    phenomenonVi: string;
  }
> = {
  mg_s: {
    symbol: 'Mg',
    nameVi: 'Magnesium (Mg)',
    metalHex: '#e2e8f0',
    flameHex: '#ffffff',
    equation: '2Mg + O2 -> 2MgO',
    phenomenonVi: 'Dải Magnesium (Mg) cháy sáng chói lòa trong oxygen tạo khói trắng magnesium oxide (MgO).',
  },
  al_s: {
    symbol: 'Al',
    nameVi: 'Aluminium (Al)',
    metalHex: '#cbd5e1',
    flameHex: '#fef08a',
    equation: '4Al + 3O2 -> 2Al2O3',
    phenomenonVi: 'Kim loại Aluminium (Al) cháy phát tia sáng trắng vàng tạo chất rắn trắng aluminium oxide (Al₂O₃).',
  },
  fe_s: {
    symbol: 'Fe',
    nameVi: 'Iron (Fe)',
    metalHex: '#64748b',
    flameHex: '#fb923c',
    equation: '3Fe + 2O2 -> Fe3O4',
    phenomenonVi: 'Dây Iron (Fe) cháy nóng đỏ bắn ra các tia lửa sáng vàng cam tạo iron(II,III) oxide (Fe₃O₄).',
  },
  cu_s: {
    symbol: 'Cu',
    nameVi: 'Copper (Cu)',
    metalHex: '#c86d3b',
    flameHex: '#34d399',
    equation: '2Cu + O2 -> 2CuO',
    phenomenonVi: 'Mảnh Copper (Cu) nung trên ngọn lửa chuyển dần sang lớp phủ đen copper(II) oxide (CuO), ngọn lửa có ánh xanh lục nhẹ.',
  },
};

interface MetalTongsProps {
  visible: boolean;
  metalId: BurnMetalId;
  inFlame: boolean;
  burnerOn: boolean;
  vesselPosition: [number, number, number];
  graphicsMode: GraphicsMode;
  onSetInFlame: (inFlame: boolean) => void;
  onDropMetalIntoVessel: (metalId: BurnMetalId) => void;
  onSelectTongs: () => void;
  onLockOrbit: (locked: boolean) => void;
  onHoverChange: (label: string | null) => void;
  onDragChange: (kind: DragKind, label: string | null) => void;
}

const TONGS_HOME = new THREE.Vector3(0.95, 0.08, 1.38);
const TONGS_FLAME_POS = new THREE.Vector3(BURNER_POS[0] - 0.56, 1.18, BURNER_POS[2] + 0.14);
const SCRATCH_HIT = new THREE.Vector3();

export function MetalTongs({
  visible,
  metalId,
  inFlame,
  burnerOn,
  vesselPosition,
  graphicsMode,
  onSetInFlame,
  onDropMetalIntoVessel,
  onSelectTongs,
  onLockOrbit,
  onHoverChange,
  onDragChange,
}: MetalTongsProps) {
  const { camera, gl } = useThree();
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group>(null);
  const sparkRef = useRef<THREE.Mesh>(null);

  const draggingRef = useRef(false);
  const movedDistRef = useRef(0);
  const dragPosRef = useRef(new THREE.Vector3().copy(TONGS_HOME));

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const pointerNdc = useMemo(() => new THREE.Vector2(), []);

  const spec = BURN_METAL_SPECS[metalId];
  const isBurning = visible && inFlame && burnerOn;

  useEffect(() => {
    if (!visible) return;
    const dom = gl.domElement;

    const onMove = (ev: PointerEvent) => {
      if (!draggingRef.current) return;
      const rect = dom.getBoundingClientRect();
      pointerNdc.set(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(pointerNdc, camera);
      if (projectRayToCarryPlane(raycaster.ray, 1.05, SCRATCH_HIT)) {
        movedDistRef.current += Math.hypot(
          SCRATCH_HIT.x - dragPosRef.current.x,
          SCRATCH_HIT.z - dragPosRef.current.z
        );
        const nearFlame =
          distanceXZ(SCRATCH_HIT.x, SCRATCH_HIT.z, BURNER_POS[0], BURNER_POS[2]) < 0.78;
        const nearVessel =
          distanceXZ(SCRATCH_HIT.x, SCRATCH_HIT.z, vesselPosition[0], vesselPosition[2]) < 0.85;
        if (nearFlame) {
          dragPosRef.current.copy(TONGS_FLAME_POS);
        } else if (nearVessel) {
          dragPosRef.current.set(vesselPosition[0] - 0.35, vesselPosition[1] + 1.48, vesselPosition[2]);
        } else {
          dragPosRef.current.set(SCRATCH_HIT.x, 0.72, SCRATCH_HIT.z);
        }
        onDragChange(
          'tongs',
          nearFlame
            ? burnerOn
              ? `🟠 Thả Panh kẹp để ĐỐT ${spec.nameVi} trên ngọn lửa đèn cồn!`
              : '🟠 Hãy châm lửa đèn cồn trước rồi đưa panh vào đốt!'
            : nearVessel
              ? `🟢 Thả Panh kẹp để thả mẫu ${spec.nameVi} vào bình phản ứng!`
              : `🟠 Kéo vào ngọn lửa (Cam) để đốt hoặc miệng bình (Xanh lá) để thả ${spec.symbol}`
        );
      }
    };

    const onUp = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      onLockOrbit(false);
      document.body.style.cursor = 'auto';
      const wasClick = movedDistRef.current < 0.16;
      if (wasClick) {
        onSelectTongs();
      } else {
        const x = dragPosRef.current.x;
        const z = dragPosRef.current.z;
        const nearFlame = distanceXZ(x, z, BURNER_POS[0], BURNER_POS[2]) < 0.85;
        const nearVessel = distanceXZ(x, z, vesselPosition[0], vesselPosition[2]) < 0.85;
        if (nearFlame) {
          onSetInFlame(true);
        } else if (nearVessel) {
          onSetInFlame(false);
          onDropMetalIntoVessel(metalId);
        } else {
          onSetInFlame(false);
        }
      }
      onDragChange(null, null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [
    burnerOn,
    camera,
    gl,
    metalId,
    onDragChange,
    onDropMetalIntoVessel,
    onLockOrbit,
    onSelectTongs,
    onSetInFlame,
    pointerNdc,
    raycaster,
    spec.nameVi,
    spec.symbol,
    vesselPosition,
    visible,
  ]);

  useFrame((state, delta) => {
    if (!visible || !groupRef.current) return;
    const dt = Math.min(delta, 0.05);
    const k = 1 - Math.exp(-10 * dt);
    const dest = draggingRef.current
      ? dragPosRef.current
      : inFlame
        ? TONGS_FLAME_POS
        : TONGS_HOME;

    groupRef.current.position.lerp(dest, k);
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      inFlame ? 0.12 : -0.35,
      k
    );
    groupRef.current.rotation.z = THREE.MathUtils.lerp(
      groupRef.current.rotation.z,
      inFlame ? -0.14 : 0,
      k
    );

    if (sparkRef.current && isBurning) {
      const t = state.clock.elapsedTime;
      const pulse = 1 + Math.sin(t * 28) * 0.25 + Math.cos(t * 41) * 0.12;
      sparkRef.current.scale.setScalar(pulse);
    }
  });

  if (!visible) return null;

  const handleDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onLockOrbit(true);
    draggingRef.current = true;
    movedDistRef.current = 0;
    dragPosRef.current.copy(inFlame ? TONGS_FLAME_POS : TONGS_HOME);
    document.body.style.cursor = 'grabbing';
    onDragChange(
      'tongs',
      `🟠 Đang cầm Panh kẹp mẫu ${spec.nameVi} — Đưa vào ngọn lửa (Cam) để đốt hoặc vào bình (Xanh lá)!`
    );
  };

  return (
    <group
      ref={groupRef}
      position={[TONGS_HOME.x, TONGS_HOME.y, TONGS_HOME.z]}
      onPointerDown={handleDown}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        if (!draggingRef.current) {
          document.body.style.cursor = 'grab';
          onHoverChange(
            `Panh kẹp kim loại (đang kẹp ${spec.nameVi}) — Bấm thao tác nhanh hoặc kéo vào lửa để đốt`
          );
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
      {/* Enlarged 1.5x invisible hitbox for Metal Tongs */}
      <mesh position={[0.05, 0.04, 0]}>
        <boxGeometry args={[1.35, 0.24, 0.34]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Two Brushed Stainless Tongs Arms */}
      <mesh position={[0, 0.02, 0.04]} rotation={[0, -0.08, Math.PI / 2]} castShadow={graphicsMode === 'high'}>
        <cylinderGeometry args={[0.015, 0.012, 0.92, 12]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.02, -0.04]} rotation={[0, 0.08, Math.PI / 2]} castShadow={graphicsMode === 'high'}>
        <cylinderGeometry args={[0.015, 0.012, 0.92, 12]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
      </mesh>
      {/* Insulated Grip Rings */}
      <mesh position={[-0.45, 0.02, 0.075]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.055, 0.012, 8, 18]} />
        <meshStandardMaterial color="#dc2626" roughness={0.45} />
      </mesh>
      <mesh position={[-0.45, 0.02, -0.075]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.055, 0.012, 8, 18]} />
        <meshStandardMaterial color="#dc2626" roughness={0.45} />
      </mesh>

      {/* Clamped Metal Sample Ribbon at Right Tip */}
      <mesh position={[0.52, 0.02, 0]} castShadow={graphicsMode === 'high'}>
        <boxGeometry args={[0.18, 0.026, 0.07]} />
        <meshStandardMaterial
          color={isBurning ? spec.flameHex : spec.metalHex}
          emissive={isBurning ? spec.flameHex : '#000000'}
          emissiveIntensity={isBurning ? 4.5 : 0}
          metalness={0.86}
          roughness={0.22}
        />
      </mesh>

      {/* Vivid Combustion Flash & Spark Halo when burning in flame */}
      {isBurning && (
        <group position={[0.56, 0.04, 0]}>
          <mesh ref={sparkRef}>
            <sphereGeometry args={[0.16, 16, 16]} />
            <meshBasicMaterial color={spec.flameHex} transparent opacity={0.55} depthWrite={false} />
          </mesh>
          {graphicsMode === 'high' && (
            <pointLight color={spec.flameHex} intensity={3.5} distance={4.0} />
          )}
        </group>
      )}

      {hovered && !draggingRef.current && (
        <mesh position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.42, 0.47, 36]} />
          <meshBasicMaterial color="#f97316" transparent opacity={0.82} />
        </mesh>
      )}
    </group>
  );
}
