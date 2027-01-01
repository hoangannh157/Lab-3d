import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { DragKind, GraphicsMode } from '../../types/lab';
import { distanceXZ, projectRayToCarryPlane } from './dragPlane';

interface LitmusStripsProps {
  pH: number | null;
  litmusActive: boolean;
  isSelected?: boolean;
  graphicsMode: GraphicsMode;
  vesselPosition: [number, number, number];
  onToggleLitmus: () => void;
  onUseDropper: () => void;
  onSelectLitmus: () => void;
  onLockOrbit: (locked: boolean) => void;
  onHoverChange: (label: string | null) => void;
  onDragChange: (kind: DragKind, label: string | null) => void;
}

const TARGET_STRIP1_COLOR = new THREE.Color();
const TARGET_STRIP2_COLOR = new THREE.Color();
const NEUTRAL_PURPLE = '#9b7bd8';

const TRAY_POS = new THREE.Vector3(-1.32, 0, 1.24);
const TRAY_ROT_Y = 0.3;
const SCRATCH_WORLD = new THREE.Vector3();
const SCRATCH_LOCAL = new THREE.Vector3();

function getStripColors(pH: number | null, active: boolean): [string, string] {
  if (!active || pH === null) {
    return ['#e17878', '#8b7be0'];
  }
  if (pH <= 3.5) return ['#dc2626', '#ef4444'];
  if (pH < 6.5) return ['#ef4444', '#f87171'];
  if (pH >= 10.5) return ['#1d4ed8', '#2563eb'];
  if (pH > 7.5) return ['#2563eb', '#3b82f6'];
  return [NEUTRAL_PURPLE, NEUTRAL_PURPLE];
}

export function LitmusStrips({
  pH,
  litmusActive,
  isSelected = false,
  graphicsMode,
  vesselPosition,
  onToggleLitmus,
  onUseDropper,
  onSelectLitmus,
  onLockOrbit,
  onHoverChange,
  onDragChange,
}: LitmusStripsProps) {
  const { camera, gl } = useThree();
  const [hoveredPart, setHoveredPart] = useState<'dropper' | 'litmus' | null>(null);

  const trayRef = useRef<THREE.Group>(null);
  const strip1MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const strip2MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const strip1GroupRef = useRef<THREE.Group>(null);
  const dropperGroupRef = useRef<THREE.Group>(null);

  const draggingPartRef = useRef<'dropper' | 'litmus' | null>(null);
  const movedDistRef = useRef(0);
  const overBeakerRef = useRef(false);
  const dropperTargetLocalRef = useRef(new THREE.Vector3(-0.3, 0.1, 0.02));
  const stripTargetLocalRef = useRef(new THREE.Vector3(0.24, 0.068, 0.12));

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const pointerNdc = useMemo(() => new THREE.Vector2(), []);

  useEffect(() => {
    const dom = gl.domElement;

    const handleMove = (ev: PointerEvent) => {
      const activePart = draggingPartRef.current;
      if (!activePart || !trayRef.current) return;

      const rect = dom.getBoundingClientRect();
      pointerNdc.set(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(pointerNdc, camera);
      if (projectRayToCarryPlane(raycaster.ray, 1.05, SCRATCH_WORLD)) {
        const nearBeaker =
          distanceXZ(SCRATCH_WORLD.x, SCRATCH_WORLD.z, vesselPosition[0], vesselPosition[2]) < 0.92;
        overBeakerRef.current = nearBeaker;
        if (nearBeaker) {
          // Magnetic snap over vessel center
          SCRATCH_WORLD.set(vesselPosition[0], vesselPosition[1] + 1.48, vesselPosition[2]);
        } else {
          SCRATCH_WORLD.y = 0.88;
        }

        SCRATCH_LOCAL.copy(SCRATCH_WORLD);
        trayRef.current.worldToLocal(SCRATCH_LOCAL);

        const targetRef =
          activePart === 'dropper' ? dropperTargetLocalRef : stripTargetLocalRef;
        movedDistRef.current += Math.hypot(
          SCRATCH_LOCAL.x - targetRef.current.x,
          SCRATCH_LOCAL.z - targetRef.current.z
        );
        targetRef.current.copy(SCRATCH_LOCAL);

        if (activePart === 'dropper') {
          onDragChange(
            'measure',
            nearBeaker
              ? '🟣 Thả Ống nhỏ giọt để lấy mẫu thử pH!'
              : '✋ Đang cầm Ống nhỏ giọt — Kéo vào vòng tím ở miệng bình'
          );
        } else {
          onDragChange(
            'measure',
            nearBeaker
              ? '🟣 Thả Giấy quỳ tím để nhúng đo pH!'
              : '✋ Đang cầm Giấy quỳ tím — Kéo vào vòng tím ở miệng bình'
          );
        }
      }
    };

    const handleUp = () => {
      const activePart = draggingPartRef.current;
      if (!activePart) return;
      draggingPartRef.current = null;
      onLockOrbit(false);
      document.body.style.cursor = 'auto';

      const wasClick = movedDistRef.current < 0.16;
      if (activePart === 'dropper') {
        if (overBeakerRef.current) {
          onUseDropper();
        } else if (wasClick) {
          onSelectLitmus();
        }
        dropperTargetLocalRef.current.set(-0.3, 0.1, 0.02);
      } else {
        if (overBeakerRef.current) {
          onToggleLitmus();
        } else if (wasClick) {
          onSelectLitmus();
        }
        stripTargetLocalRef.current.set(0.24, 0.068, 0.12);
      }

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
  }, [camera, gl, onDragChange, onLockOrbit, onSelectLitmus, onToggleLitmus, onUseDropper, pointerNdc, raycaster, vesselPosition]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const factor = 1 - Math.exp(-(draggingPartRef.current ? 18 : 11) * dt);

    const isDippedNow =
      litmusActive || (draggingPartRef.current === 'litmus' && overBeakerRef.current);
    const [hex1, hex2] = getStripColors(pH, isDippedNow);
    TARGET_STRIP1_COLOR.set(hex1);
    TARGET_STRIP2_COLOR.set(hex2);

    if (strip1MatRef.current) strip1MatRef.current.color.lerp(TARGET_STRIP1_COLOR, factor);
    if (strip2MatRef.current) strip2MatRef.current.color.lerp(TARGET_STRIP2_COLOR, factor);

    // Animate Litmus Strip #1 carry & vertical dip
    if (strip1GroupRef.current) {
      const isDraggingStrip = draggingPartRef.current === 'litmus';
      const targetX = isDraggingStrip ? stripTargetLocalRef.current.x : 0.24;
      const targetY = isDraggingStrip
        ? stripTargetLocalRef.current.y
        : litmusActive
          ? 0.11
          : hoveredPart === 'litmus'
            ? 0.12
            : 0.068;
      const targetZ = isDraggingStrip ? stripTargetLocalRef.current.z : 0.12;
      const targetRotX = isDraggingStrip && overBeakerRef.current ? Math.PI * 0.48 : 0;

      strip1GroupRef.current.position.x = THREE.MathUtils.lerp(strip1GroupRef.current.position.x, targetX, factor);
      strip1GroupRef.current.position.y = THREE.MathUtils.lerp(strip1GroupRef.current.position.y, targetY, factor);
      strip1GroupRef.current.position.z = THREE.MathUtils.lerp(strip1GroupRef.current.position.z, targetZ, factor);
      strip1GroupRef.current.rotation.x = THREE.MathUtils.lerp(strip1GroupRef.current.rotation.x, targetRotX, factor);
    }

    // Animate Dropper Pipette carry & tilt
    if (dropperGroupRef.current) {
      const isDraggingDropper = draggingPartRef.current === 'dropper';
      const targetX = isDraggingDropper ? dropperTargetLocalRef.current.x : -0.3;
      const targetY = isDraggingDropper
        ? dropperTargetLocalRef.current.y
        : hoveredPart === 'dropper'
          ? 0.18
          : 0.1;
      const targetZ = isDraggingDropper ? dropperTargetLocalRef.current.z : 0.02;
      const targetRotZ = isDraggingDropper && overBeakerRef.current ? -1.1 : isDraggingDropper ? -0.35 : 0;

      dropperGroupRef.current.position.x = THREE.MathUtils.lerp(dropperGroupRef.current.position.x, targetX, factor);
      dropperGroupRef.current.position.y = THREE.MathUtils.lerp(dropperGroupRef.current.position.y, targetY, factor);
      dropperGroupRef.current.position.z = THREE.MathUtils.lerp(dropperGroupRef.current.position.z, targetZ, factor);
      dropperGroupRef.current.rotation.z = THREE.MathUtils.lerp(dropperGroupRef.current.rotation.z, targetRotZ, factor);
    }
  });

  const handleDropperDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onLockOrbit(true);
    draggingPartRef.current = 'dropper';
    movedDistRef.current = 0;
    document.body.style.cursor = 'grabbing';
    dropperTargetLocalRef.current.set(-0.3, 0.85, 0.02);
    onDragChange('measure', '✋ Đã cầm Ống nhỏ giọt — Kéo vào vòng tím hoặc chạm bình để thử pH!');
  };

  const handleLitmusDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onLockOrbit(true);
    draggingPartRef.current = 'litmus';
    movedDistRef.current = 0;
    document.body.style.cursor = 'grabbing';
    stripTargetLocalRef.current.set(0.24, 0.85, 0.12);
    onDragChange('measure', '✋ Đã cầm Giấy quỳ tím — Kéo vào vòng tím hoặc chạm bình để đo pH!');
  };

  return (
    <group ref={trayRef} position={[TRAY_POS.x, TRAY_POS.y, TRAY_POS.z]} rotation={[0, TRAY_ROT_Y, 0]}>
      {/* White Ceramic Rectangular Dish */}
      <group>
        <mesh position={[0, 0.025, 0]} castShadow={graphicsMode === 'high'} receiveShadow={graphicsMode === 'high'}>
          <boxGeometry args={[1.18, 0.05, 0.72]} />
          <meshStandardMaterial color="#f5f5f4" roughness={0.22} metalness={0.05} />
        </mesh>
        <mesh position={[0, 0.06, -0.34]}>
          <boxGeometry args={[1.18, 0.04, 0.04]} />
          <meshStandardMaterial color="#e7e5e4" roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.06, 0.34]}>
          <boxGeometry args={[1.18, 0.04, 0.04]} />
          <meshStandardMaterial color="#e7e5e4" roughness={0.24} />
        </mesh>
        <mesh position={[-0.57, 0.06, 0]}>
          <boxGeometry args={[0.04, 0.04, 0.72]} />
          <meshStandardMaterial color="#e7e5e4" roughness={0.24} />
        </mesh>
        <mesh position={[0.57, 0.06, 0]}>
          <boxGeometry args={[0.04, 0.04, 0.72]} />
          <meshStandardMaterial color="#e7e5e4" roughness={0.24} />
        </mesh>
      </group>

      {/* Grabbable Glass Dropper Pipette */}
      <group
        ref={dropperGroupRef}
        position={[-0.3, 0.1, 0.02]}
        rotation={[0, -0.25, 0]}
        onPointerDown={handleDropperDown}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHoveredPart('dropper');
          if (!draggingPartRef.current) {
            document.body.style.cursor = 'grab';
            onHoverChange('Ống nhỏ giọt — Kéo tới cốc hoặc chạm chọn rồi chạm cốc để thử pH');
          }
        }}
        onPointerOut={() => {
          setHoveredPart(null);
          if (!draggingPartRef.current) {
            document.body.style.cursor = 'auto';
            onHoverChange(null);
          }
        }}
      >
        {/* 1.5x Invisible Hitbox for Dropper */}
        <mesh position={[-0.1, 0.05, 0]}>
          <boxGeometry args={[1.05, 0.24, 0.3]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <mesh position={[-0.38, 0.02, 0]} rotation={[0, 0, Math.PI / 2]} castShadow={graphicsMode === 'high'}>
          <capsuleGeometry args={[0.055, 0.16, 8, 16]} />
          <meshStandardMaterial color="#27272a" roughness={0.78} />
        </mesh>
        <mesh position={[0.04, 0.0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow={false}>
          <cylinderGeometry args={[0.014, 0.032, 0.68, 14]} />
          <meshPhysicalMaterial
            color="#f0f9ff"
            transparent
            opacity={0.28}
            roughness={0.05}
            clearcoat={1}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Grabbable Litmus Paper Strips */}
      <group
        onPointerDown={handleLitmusDown}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHoveredPart('litmus');
          if (!draggingPartRef.current) {
            document.body.style.cursor = 'grab';
            onHoverChange('Giấy quỳ tím — Kéo nhúng vào cốc hoặc chạm chọn rồi chạm cốc');
          }
        }}
        onPointerOut={() => {
          setHoveredPart(null);
          if (!draggingPartRef.current) {
            document.body.style.cursor = 'auto';
            onHoverChange(null);
          }
        }}
      >
        {/* 1.5x Invisible Hitbox for Litmus Strips */}
        <mesh position={[0.32, 0.1, 0.08]}>
          <boxGeometry args={[0.52, 0.22, 0.85]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <group ref={strip1GroupRef} position={[0.24, 0.068, 0.12]} rotation={[0, 0.2, 0]}>
          <mesh castShadow={graphicsMode === 'high'}>
            <boxGeometry args={[0.13, 0.014, 0.62]} />
            <meshStandardMaterial ref={strip1MatRef} color="#e17878" roughness={0.86} />
          </mesh>
        </group>

        <group position={[0.42, 0.068, 0.06]} rotation={[0, 0.22, 0]}>
          <mesh castShadow={graphicsMode === 'high'}>
            <boxGeometry args={[0.13, 0.014, 0.62]} />
            <meshStandardMaterial ref={strip2MatRef} color="#8b7be0" roughness={0.86} />
          </mesh>
        </group>
      </group>

      {(hoveredPart || isSelected) && !draggingPartRef.current && (
        <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.68, 0.74, 36]} />
          <meshBasicMaterial color="#a855f7" transparent opacity={0.86} />
        </mesh>
      )}
    </group>
  );
}
