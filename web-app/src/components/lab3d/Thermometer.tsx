import { RoundedBox, Text } from '@react-three/drei';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { DragKind, GraphicsMode } from '../../types/lab';
import { distanceXZ, projectRayToCarryPlane } from './dragPlane';

interface ThermometerProps {
  temperatureC: number;
  graphicsMode: GraphicsMode;
  vesselPosition: [number, number, number];
  vesselMouthHeight: number;
  dipped: boolean;
  isSelected?: boolean;
  onSetDipped: (dipped: boolean) => void;
  onMeasureTemp: () => void;
  onSelectThermometer: () => void;
  onLockOrbit: (locked: boolean) => void;
  onHoverChange: (label: string | null) => void;
  onDragChange: (kind: DragKind, label: string | null) => void;
}

// Vị trí nghỉ an toàn ở mép phải-trước bàn, cách thành cốc trung tâm > 0.95 đơn vị (TUYỆT ĐỐI KHÔNG chạm/đâm thành cốc)
const HOME_X = 1.66;
const HOME_Z = 1.18;
const SCRATCH_HIT = new THREE.Vector3();

export function Thermometer({
  temperatureC,
  graphicsMode,
  vesselPosition,
  vesselMouthHeight,
  dipped,
  isSelected = false,
  onSetDipped,
  onMeasureTemp,
  onSelectThermometer,
  onLockOrbit,
  onHoverChange,
  onDragChange,
}: ThermometerProps) {
  const { camera, gl } = useThree();
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group>(null);

  const draggingRef = useRef(false);
  const movedDistRef = useRef(0);
  const overVesselRef = useRef(false);
  const dragTargetRef = useRef(new THREE.Vector3(HOME_X, 0, HOME_Z));

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const pointerNdc = useMemo(() => new THREE.Vector2(), []);

  // Tọa độ đo chuẩn: thân LCD nằm ngoài thành bình (x + 1.06), cao hơn miệng bình (+0.34), đầu dò nghiêng từ trên miệng bình xuống chất lỏng
  const dipX = vesselPosition[0] + 1.04;
  const dipY = vesselPosition[1] + vesselMouthHeight + 0.3;
  const dipZ = vesselPosition[2] + 0.1;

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
      if (projectRayToCarryPlane(raycaster.ray, 0.92, SCRATCH_HIT)) {
        movedDistRef.current += Math.hypot(
          SCRATCH_HIT.x - dragTargetRef.current.x,
          SCRATCH_HIT.z - dragTargetRef.current.z
        );
        const nearVessel =
          distanceXZ(SCRATCH_HIT.x, SCRATCH_HIT.z, vesselPosition[0], vesselPosition[2]) < 1.15;
        overVesselRef.current = nearVessel;
        if (nearVessel) {
          dragTargetRef.current.set(dipX, dipY, dipZ);
        } else {
          dragTargetRef.current.set(SCRATCH_HIT.x, 0.65, SCRATCH_HIT.z);
        }
        onDragChange(
          'measure',
          nearVessel
            ? `🟣 Thả Nhiệt kế để cắm đầu dò qua miệng bình đo nhiệt độ (${temperatureC.toFixed(1)} °C)!`
            : '🟣 Đang cầm Nhiệt kế điện tử — Kéo tới vòng Tím trên miệng bình để đo nhiệt độ'
        );
      }
    };

    const handleUp = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      onLockOrbit(false);
      document.body.style.cursor = 'auto';

      const wasClick = movedDistRef.current < 0.16;
      if (overVesselRef.current) {
        onSetDipped(true);
        onMeasureTemp();
      } else if (wasClick) {
        onSelectThermometer();
      } else {
        onSetDipped(false);
      }

      overVesselRef.current = false;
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
    dipX,
    dipY,
    dipZ,
    gl,
    onDragChange,
    onLockOrbit,
    onMeasureTemp,
    onSelectThermometer,
    onSetDipped,
    pointerNdc,
    raycaster,
    temperatureC,
    vesselPosition,
  ]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const factor = 1 - Math.exp(-(draggingRef.current ? 18 : 11) * dt);
    if (groupRef.current) {
      const dipping = dipped || (draggingRef.current && overVesselRef.current);
      const destX = draggingRef.current
        ? dragTargetRef.current.x
        : dipped
          ? dipX
          : HOME_X;
      const destY = draggingRef.current
        ? dragTargetRef.current.y
        : dipped
          ? dipY
          : hovered
            ? 0.06
            : 0;
      const destZ = draggingRef.current
        ? dragTargetRef.current.z
        : dipped
          ? dipZ
          : HOME_Z;

      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, destX, factor);
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, destY, factor);
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, destZ, factor);
      // Khi nghỉ: xoay Y = -1.25 để đầu dò hướng dọc về phía sau-phải (tuyệt đối KHÔNG chĩa vào cốc)
      // Khi đo: xoay Z = +0.86 rad (~49°) để đầu dò đi qua TRÊN miệng bình xuống dung dịch, thân LCD ngoài bình
      groupRef.current.rotation.z = THREE.MathUtils.lerp(
        groupRef.current.rotation.z,
        dipping ? 0.86 : 0,
        factor
      );
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        dipping ? -0.1 : -1.15,
        factor
      );
    }
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onLockOrbit(true);
    draggingRef.current = true;
    movedDistRef.current = 0;
    document.body.style.cursor = 'grabbing';
    dragTargetRef.current.set(
      groupRef.current?.position.x ?? HOME_X,
      0.65,
      groupRef.current?.position.z ?? HOME_Z
    );
    onDragChange(
      'measure',
      '🟣 Đã cầm Nhiệt kế điện tử — Kéo tới vòng Tím trên miệng bình hoặc chạm để chọn rồi chạm bình!'
    );
  };

  return (
    <group
      ref={groupRef}
      position={[HOME_X, 0, HOME_Z]}
      rotation={[0, -1.15, 0]}
      onPointerDown={handlePointerDown}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        if (!draggingRef.current) {
          document.body.style.cursor = 'grab';
          onHoverChange(
            `Nhiệt kế điện tử (${temperatureC.toFixed(1)} °C) — Bấm chọn hoặc kéo vào miệng bình`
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
      {/* Enlarged 1.5x invisible hitbox covering LCD & probe */}
      <mesh position={[-0.36, 0.14, 0]}>
        <boxGeometry args={[1.65, 0.36, 0.68]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      <RoundedBox
        args={[0.72, 0.15, 0.42]}
        radius={0.035}
        smoothness={4}
        position={[0, 0.085, 0]}
        castShadow={graphicsMode === 'high'}
        receiveShadow={graphicsMode === 'high'}
      >
        <meshStandardMaterial color={hovered ? '#ffffff' : '#f1f5f9'} roughness={0.3} metalness={0.08} />
      </RoundedBox>

      {/* Recessed LCD + Razor-Sharp SDF Text */}
      <mesh position={[0.04, 0.163, -0.04]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.5, 0.23]} />
        <meshStandardMaterial color="#c8d5cb" roughness={0.45} />
      </mesh>
      <Text
        position={[0.02, 0.167, -0.035]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.11}
        color="#0f172a"
        anchorX="center"
        anchorY="middle"
        fontWeight={700}
      >
        {`${temperatureC.toFixed(1)} °C`}
      </Text>

      <mesh position={[-0.14, 0.166, 0.13]}>
        <boxGeometry args={[0.085, 0.02, 0.052]} />
        <meshStandardMaterial color="#ef4444" roughness={0.35} />
      </mesh>
      <mesh position={[0.0, 0.166, 0.13]}>
        <boxGeometry args={[0.085, 0.02, 0.052]} />
        <meshStandardMaterial color="#64748b" roughness={0.35} />
      </mesh>
      <mesh position={[0.14, 0.166, 0.13]}>
        <boxGeometry args={[0.085, 0.02, 0.052]} />
        <meshStandardMaterial color="#0284c7" roughness={0.35} />
      </mesh>

      {/* Stainless Steel Probe Stem */}
      <mesh
        position={[-0.78, 0.085, 0]}
        rotation={[0, 0, Math.PI / 2]}
        castShadow={graphicsMode === 'high'}
      >
        <cylinderGeometry args={[0.017, 0.012, 0.88, 16]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.16} />
      </mesh>

      {(hovered || isSelected) && !draggingRef.current && (
        <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.44, 0.5, 32]} />
          <meshBasicMaterial color="#a855f7" transparent opacity={0.88} />
        </mesh>
      )}
    </group>
  );
}
