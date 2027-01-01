import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { DragKind, GraphicsMode } from '../../types/lab';
import { distanceXZ, projectRayToCarryPlane } from './dragPlane';

interface TestTubeRackProps {
  graphicsMode: GraphicsMode;
  vesselPosition: [number, number, number];
  onPickTube: (chemicalId: string, label: string) => void;
  onLockOrbit: (locked: boolean) => void;
  onHoverChange: (label: string | null) => void;
  onDragChange: (kind: DragKind, label: string | null) => void;
}

interface TubeSpec {
  chemicalId: string;
  label: string;
  color: string;
  level: number;
}

const TUBES: TubeSpec[] = [
  { chemicalId: 'hcl_aq', label: 'Ống 1: Hydrochloric acid (HCl)', color: '#22c55e', level: 0.62 },
  { chemicalId: 'vinegar_aq', label: 'Ống 2: Giấm ăn (CH₃COOH)', color: '#eab308', level: 0.56 },
  { chemicalId: 'naoh_aq', label: 'Ống 3: Sodium hydroxide (NaOH)', color: '#dbeafe', level: 0.58 },
  { chemicalId: 'cuso4_aq', label: 'Ống 4: Copper(II) sulfate (CuSO₄)', color: '#1d4ed8', level: 0.66 },
  { chemicalId: 'caoh2_aq', label: 'Ống 5: Nước vôi trong Ca(OH)₂', color: '#38bdf8', level: 0.62 },
];

const RACK_POS = new THREE.Vector3(-1.78, 0, -0.35);
const RACK_ROT_Y = 0.28;
const SCRATCH_WORLD = new THREE.Vector3();
const SCRATCH_LOCAL = new THREE.Vector3();

function createTestTubeGlassGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const radius = 0.088;
  const arcSteps = 8;
  for (let i = 0; i <= arcSteps; i++) {
    const theta = (i / arcSteps) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.sin(theta) * radius, radius - Math.cos(theta) * radius));
  }
  pts.push(new THREE.Vector2(radius, 0.96));
  pts.push(new THREE.Vector2(radius + 0.018, 1.0));
  pts.push(new THREE.Vector2(radius + 0.006, 1.005));
  pts.push(new THREE.Vector2(radius - 0.012, 0.95));
  pts.push(new THREE.Vector2(radius - 0.012, radius));

  const geom = new THREE.LatheGeometry(pts, 24);
  geom.computeVertexNormals();
  return geom;
}

function createTestTubeLiquidGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const radius = 0.072;
  const arcSteps = 6;
  for (let i = 0; i <= arcSteps; i++) {
    const theta = (i / arcSteps) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.sin(theta) * radius, radius - Math.cos(theta) * radius));
  }
  pts.push(new THREE.Vector2(radius, 0.8));
  pts.push(new THREE.Vector2(0.0, 0.79));

  const geom = new THREE.LatheGeometry(pts, 20);
  geom.computeVertexNormals();
  return geom;
}

interface InteractiveTubeProps {
  spec: TubeSpec;
  homeX: number;
  rackRef: React.RefObject<THREE.Group | null>;
  tubeGeom: THREE.LatheGeometry;
  liquidGeom: THREE.LatheGeometry;
  graphicsMode: GraphicsMode;
  vesselPosition: [number, number, number];
  onPick: () => void;
  onLockOrbit: (locked: boolean) => void;
  onHoverChange: (label: string | null) => void;
  onDragChange: (kind: DragKind, label: string | null) => void;
}

function InteractiveTube({
  spec,
  homeX,
  rackRef,
  tubeGeom,
  liquidGeom,
  graphicsMode,
  vesselPosition,
  onPick,
  onLockOrbit,
  onHoverChange,
  onDragChange,
}: InteractiveTubeProps) {
  const { camera, gl } = useThree();
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group>(null);

  const draggingRef = useRef(false);
  const movedDistRef = useRef(0);
  const overBeakerRef = useRef(false);
  const pourTimerRef = useRef(0);
  const targetLocalPosRef = useRef(new THREE.Vector3(homeX, 0.085, 0));

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const pointerNdc = useMemo(() => new THREE.Vector2(), []);

  useEffect(() => {
    const dom = gl.domElement;

    const handleMove = (ev: PointerEvent) => {
      if (!draggingRef.current || !rackRef.current) return;
      const rect = dom.getBoundingClientRect();
      pointerNdc.set(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(pointerNdc, camera);
      if (projectRayToCarryPlane(raycaster.ray, 1.15, SCRATCH_WORLD)) {
        const nearBeaker =
          distanceXZ(SCRATCH_WORLD.x, SCRATCH_WORLD.z, vesselPosition[0], vesselPosition[2]) < 0.85;
        overBeakerRef.current = nearBeaker;
        if (nearBeaker) {
          SCRATCH_WORLD.set(vesselPosition[0] + 0.35, vesselPosition[1] + 1.56, vesselPosition[2]);
        } else {
          SCRATCH_WORLD.y = 0.96;
        }

        // Convert desired world carry position into the rack group's local coordinates
        SCRATCH_LOCAL.copy(SCRATCH_WORLD);
        rackRef.current.worldToLocal(SCRATCH_LOCAL);

        movedDistRef.current += Math.hypot(
          SCRATCH_LOCAL.x - targetLocalPosRef.current.x,
          SCRATCH_LOCAL.z - targetLocalPosRef.current.z
        );
        targetLocalPosRef.current.copy(SCRATCH_LOCAL);

        onDragChange(
          'chemical',
          nearBeaker
            ? `🟢 Thả để cho ${spec.label} vào bình!`
            : `✋ Đang cầm ${spec.label} — Kéo vào vòng xanh lá ở miệng bình để rót`
        );
      }
    };

    const handleUp = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      onLockOrbit(false);
      document.body.style.cursor = 'auto';

      const wasClick = movedDistRef.current < 0.16;
      if (overBeakerRef.current || wasClick) {
        pourTimerRef.current = 0.55;
        onPick();
      }
      overBeakerRef.current = false;
      targetLocalPosRef.current.set(homeX, 0.085, 0);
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
  }, [camera, gl, homeX, onDragChange, onLockOrbit, onPick, pointerNdc, rackRef, raycaster, spec.label, vesselPosition]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const factor = 1 - Math.exp(-(draggingRef.current ? 18 : 11) * dt);
    if (pourTimerRef.current > 0) {
      pourTimerRef.current = Math.max(0, pourTimerRef.current - dt);
    }

    if (groupRef.current) {
      const destX = draggingRef.current ? targetLocalPosRef.current.x : homeX;
      const destY = draggingRef.current
        ? targetLocalPosRef.current.y
        : pourTimerRef.current > 0
          ? 0.45
          : hovered
            ? 0.25
            : 0.085;
      const destZ = draggingRef.current ? targetLocalPosRef.current.z : 0;
      const destRotZ =
        (draggingRef.current && overBeakerRef.current) || pourTimerRef.current > 0
          ? -0.82
          : 0;

      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, destX, factor);
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, destY, factor);
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, destZ, factor);
      groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, destRotZ, factor);
    }
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onLockOrbit(true);
    draggingRef.current = true;
    movedDistRef.current = 0;
    document.body.style.cursor = 'grabbing';
    targetLocalPosRef.current.set(homeX, 0.96, 0);
    onDragChange(
      'chemical',
      `✋ Đã nhấc ${spec.label} khỏi giá — Kéo vào vòng xanh lá ở miệng bình để rót!`
    );
  };

  return (
    <group
      ref={groupRef}
      position={[homeX, 0.085, 0]}
      onPointerDown={handlePointerDown}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        if (!draggingRef.current) {
          document.body.style.cursor = 'grab';
          onHoverChange(`${spec.label} — Giữ chuột nhấc lên & kéo rót vào cốc`);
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
      {/* 1.4x invisible tube hitbox */}
      <mesh position={[0, 0.52, 0]}>
        <cylinderGeometry args={[0.13, 0.13, 1.08, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh geometry={liquidGeom} scale={[1, spec.level, 1]} renderOrder={1}>
        <meshStandardMaterial
          color={spec.color}
          transparent
          opacity={spec.chemicalId === 'naoh_aq' ? 0.42 : 0.85}
          roughness={0.14}
        />
      </mesh>
      <mesh geometry={tubeGeom} castShadow={false} renderOrder={2}>
        {graphicsMode === 'high' ? (
          <meshPhysicalMaterial
            color={hovered ? '#bae6fd' : '#f0f9ff'}
            transparent
            opacity={hovered ? 0.28 : 0.18}
            roughness={0.04}
            metalness={0.05}
            clearcoat={1}
            clearcoatRoughness={0.04}
            depthWrite={false}
            side={THREE.FrontSide}
          />
        ) : (
          <meshStandardMaterial
            color={hovered ? '#bae6fd' : '#f0f9ff'}
            transparent
            opacity={hovered ? 0.3 : 0.2}
            roughness={0.08}
            metalness={0.06}
            depthWrite={false}
            side={THREE.FrontSide}
          />
        )}
      </mesh>
    </group>
  );
}

export function TestTubeRack({
  graphicsMode,
  vesselPosition,
  onPickTube,
  onLockOrbit,
  onHoverChange,
  onDragChange,
}: TestTubeRackProps) {
  const rackRef = useRef<THREE.Group>(null);
  const tubeGeom = useMemo(() => createTestTubeGlassGeometry(), []);
  const liquidGeom = useMemo(() => createTestTubeLiquidGeometry(), []);

  return (
    <group ref={rackRef} position={[RACK_POS.x, RACK_POS.y, RACK_POS.z]} rotation={[0, RACK_ROT_Y, 0]}>
      <mesh position={[0, 0.04, 0]} castShadow={graphicsMode === 'high'} receiveShadow={graphicsMode === 'high'}>
        <boxGeometry args={[1.65, 0.08, 0.4]} />
        <meshStandardMaterial color="#b98350" roughness={0.68} />
      </mesh>
      <mesh position={[-0.75, 0.35, 0]} castShadow={graphicsMode === 'high'} receiveShadow={graphicsMode === 'high'}>
        <boxGeometry args={[0.08, 0.58, 0.34]} />
        <meshStandardMaterial color="#a87342" roughness={0.7} />
      </mesh>
      <mesh position={[0.75, 0.35, 0]} castShadow={graphicsMode === 'high'} receiveShadow={graphicsMode === 'high'}>
        <boxGeometry args={[0.08, 0.58, 0.34]} />
        <meshStandardMaterial color="#a87342" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.6, 0.12]} castShadow={graphicsMode === 'high'} receiveShadow={graphicsMode === 'high'}>
        <boxGeometry args={[1.56, 0.06, 0.06]} />
        <meshStandardMaterial color="#c08b58" roughness={0.66} />
      </mesh>
      <mesh position={[0, 0.6, -0.12]} castShadow={graphicsMode === 'high'} receiveShadow={graphicsMode === 'high'}>
        <boxGeometry args={[1.56, 0.06, 0.06]} />
        <meshStandardMaterial color="#c08b58" roughness={0.66} />
      </mesh>

      {TUBES.map((spec, idx) => (
        <InteractiveTube
          key={spec.chemicalId}
          spec={spec}
          homeX={(idx - 2) * 0.28}
          rackRef={rackRef}
          tubeGeom={tubeGeom}
          liquidGeom={liquidGeom}
          graphicsMode={graphicsMode}
          vesselPosition={vesselPosition}
          onPick={() => onPickTube(spec.chemicalId, spec.label)}
          onLockOrbit={onLockOrbit}
          onHoverChange={onHoverChange}
          onDragChange={onDragChange}
        />
      ))}
    </group>
  );
}
