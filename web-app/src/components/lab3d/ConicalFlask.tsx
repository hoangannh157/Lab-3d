import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { GraphicsMode } from '../../types/lab';
import { distanceToBeakerXZ, projectRayToCarryPlane } from './dragPlane';

interface ConicalFlaskProps {
  graphicsMode: GraphicsMode;
  onPourVinegar: () => void;
  onHoverChange: (label: string | null) => void;
  onGrabChange: (dragging: boolean, overBeaker: boolean, label: string | null) => void;
}

const SCRATCH_HIT = new THREE.Vector3();
const HOME_X = 0.96;
const HOME_Z = -0.42;

function createErlenmeyerGlassGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.03),
    new THREE.Vector2(0.32, 0.03),
    new THREE.Vector2(0.35, 0.07),
    new THREE.Vector2(0.14, 0.62),
    new THREE.Vector2(0.13, 0.94),
    new THREE.Vector2(0.17, 0.99),
    new THREE.Vector2(0.19, 0.99),
    new THREE.Vector2(0.155, 0.93),
    new THREE.Vector2(0.165, 0.62),
    new THREE.Vector2(0.38, 0.07),
    new THREE.Vector2(0.34, 0.0),
    new THREE.Vector2(0.0, 0.0),
  ];
  const geom = new THREE.LatheGeometry(pts, 36);
  geom.computeVertexNormals();
  return geom;
}

function createErlenmeyerLiquidGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.035),
    new THREE.Vector2(0.31, 0.035),
    new THREE.Vector2(0.335, 0.075),
    new THREE.Vector2(0.24, 0.36),
    new THREE.Vector2(0.0, 0.355),
  ];
  const geom = new THREE.LatheGeometry(pts, 30);
  geom.computeVertexNormals();
  return geom;
}

export function ConicalFlask({
  graphicsMode: _graphicsMode,
  onPourVinegar,
  onHoverChange,
  onGrabChange,
}: ConicalFlaskProps) {
  const { camera, gl } = useThree();
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group>(null);

  const draggingRef = useRef(false);
  const movedDistRef = useRef(0);
  const restPosRef = useRef(new THREE.Vector3(HOME_X, 0, HOME_Z));
  const targetPosRef = useRef(new THREE.Vector3(HOME_X, 0, HOME_Z));
  const overBeakerRef = useRef(false);
  const pourAnimRef = useRef(0);

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const pointerNdc = useMemo(() => new THREE.Vector2(), []);
  const glassGeom = useMemo(() => createErlenmeyerGlassGeometry(), []);
  const liquidGeom = useMemo(() => createErlenmeyerLiquidGeometry(), []);

  useEffect(() => {
    const dom = gl.domElement;

    const handlePointerMove = (ev: PointerEvent) => {
      if (!draggingRef.current) return;
      const rect = dom.getBoundingClientRect();
      pointerNdc.set(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(pointerNdc, camera);
      if (projectRayToCarryPlane(raycaster.ray, 0.95, SCRATCH_HIT)) {
        movedDistRef.current += Math.hypot(
          SCRATCH_HIT.x - targetPosRef.current.x,
          SCRATCH_HIT.z - targetPosRef.current.z
        );
        const nearBeaker = distanceToBeakerXZ(SCRATCH_HIT.x, SCRATCH_HIT.z) < 1.05;
        overBeakerRef.current = nearBeaker;
        targetPosRef.current.set(
          SCRATCH_HIT.x,
          nearBeaker ? 1.38 : 0.72,
          SCRATCH_HIT.z
        );
        onGrabChange(
          true,
          nearBeaker,
          nearBeaker
            ? '✋ Đang cầm Bình Giấm ăn trên miệng cốc — Thả tay để rót CH₃COOH!'
            : '✋ Đang cầm Bình tam giác Giấm ăn — Kéo tới miệng cốc để rót hoặc đặt lên bàn'
        );
      }
    };

    const handlePointerUp = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      document.body.style.cursor = 'auto';

      const wasClick = movedDistRef.current < 0.14;
      if (overBeakerRef.current || wasClick) {
        pourAnimRef.current = 0.65;
        targetPosRef.current.set(restPosRef.current.x, 0, restPosRef.current.z);
        onPourVinegar();
      } else {
        // Đặt bình xuống ngay vị trí người dùng thả trên bàn
        restPosRef.current.set(targetPosRef.current.x, 0, targetPosRef.current.z);
        targetPosRef.current.set(restPosRef.current.x, 0, restPosRef.current.z);
      }
      overBeakerRef.current = false;
      onGrabChange(false, false, null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [camera, gl, onGrabChange, onPourVinegar, pointerNdc, raycaster]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const factor = 1 - Math.exp(-10 * dt);

    if (pourAnimRef.current > 0) {
      pourAnimRef.current = Math.max(0, pourAnimRef.current - dt);
    }

    if (groupRef.current) {
      const pouring = pourAnimRef.current > 0 || (draggingRef.current && overBeakerRef.current);
      const destY = draggingRef.current
        ? targetPosRef.current.y
        : pourAnimRef.current > 0
          ? 0.45
          : hovered
            ? 0.1
            : 0;

      groupRef.current.position.x = THREE.MathUtils.lerp(
        groupRef.current.position.x,
        targetPosRef.current.x,
        factor
      );
      groupRef.current.position.y = THREE.MathUtils.lerp(
        groupRef.current.position.y,
        destY,
        factor
      );
      groupRef.current.position.z = THREE.MathUtils.lerp(
        groupRef.current.position.z,
        targetPosRef.current.z,
        factor
      );
      groupRef.current.rotation.z = THREE.MathUtils.lerp(
        groupRef.current.rotation.z,
        pouring ? 0.78 : 0,
        factor
      );
    }
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    draggingRef.current = true;
    movedDistRef.current = 0;
    document.body.style.cursor = 'grabbing';
    targetPosRef.current.set(
      groupRef.current?.position.x ?? HOME_X,
      0.72,
      groupRef.current?.position.z ?? HOME_Z
    );
    onGrabChange(
      true,
      false,
      '✋ Đang cầm Bình tam giác Giấm ăn (CH₃COOH) — Kéo qua miệng cốc để rót!'
    );
  };

  return (
    <group
      ref={groupRef}
      position={[HOME_X, 0, HOME_Z]}
      onPointerDown={handlePointerDown}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        if (!draggingRef.current) {
          document.body.style.cursor = 'grab';
          onHoverChange('Bình tam giác Giấm ăn (CH₃COOH) — Kéo cầm lên & rót vào cốc');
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
      <mesh geometry={liquidGeom} renderOrder={1}>
        <meshStandardMaterial
          color="#d99426"
          transparent
          opacity={0.8}
          roughness={0.12}
        />
      </mesh>

      <mesh geometry={glassGeom} renderOrder={2}>
        <meshPhysicalMaterial
          color={hovered ? '#fef3c7' : '#f4faff'}
          transparent
          opacity={0.18}
          roughness={0.04}
          metalness={0.05}
          clearcoat={1}
          clearcoatRoughness={0.04}
          depthWrite={false}
          side={THREE.FrontSide}
        />
      </mesh>

      {hovered && !draggingRef.current && (
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.4, 0.45, 36]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.85} />
        </mesh>
      )}
    </group>
  );
}
