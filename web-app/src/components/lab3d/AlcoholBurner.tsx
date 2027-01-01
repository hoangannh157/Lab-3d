import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { DragKind, GraphicsMode } from '../../types/lab';
import { BURNER_POS, distanceXZ, projectRayToCarryPlane } from './dragPlane';

interface AlcoholBurnerProps {
  burnerOn: boolean;
  graphicsMode: GraphicsMode;
  onIgniteBurner: () => void;
  onSnuffBurner: () => void;
  onSelectBurner: () => void;
  onHoverChange: (label: string | null) => void;
  onDragChange: (kind: DragKind, label: string | null) => void;
}

function createBurnerBodyGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.35, 0.05),
    new THREE.Vector2(0.33, 0.3),
    new THREE.Vector2(0.14, 0.48),
    new THREE.Vector2(0.13, 0.58),
    new THREE.Vector2(0.1, 0.58),
    new THREE.Vector2(0.1, 0.46),
    new THREE.Vector2(0.28, 0.28),
    new THREE.Vector2(0.28, 0.05),
    new THREE.Vector2(0.0, 0.05),
  ];
  const geom = new THREE.LatheGeometry(pts, 32);
  geom.computeVertexNormals();
  return geom;
}

const TRIPOD_ANGLES = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
const CAP_REST_LOCAL = new THREE.Vector3(0.4, 0.0, 0.44);
const CAP_SNUFF_LOCAL = new THREE.Vector3(0.0, 0.61, 0.0);
const MATCH_REST_LOCAL = new THREE.Vector3(0.58, 0.04, -0.28);
const SCRATCH_WORLD = new THREE.Vector3();

export function AlcoholBurner({
  burnerOn,
  graphicsMode,
  onIgniteBurner,
  onSnuffBurner,
  onSelectBurner,
  onHoverChange,
  onDragChange,
}: AlcoholBurnerProps) {
  const { camera, gl } = useThree();
  const [hovered, setHovered] = useState<'burner' | 'cap' | 'match' | null>(null);

  const outerFlameRef = useRef<THREE.Mesh>(null);
  const innerFlameRef = useRef<THREE.Mesh>(null);
  const flameLightRef = useRef<THREE.PointLight>(null);
  const capGroupRef = useRef<THREE.Group>(null);
  const matchGroupRef = useRef<THREE.Group>(null);

  const dragItemRef = useRef<'cap' | 'match' | null>(null);
  const dragLocalPosRef = useRef(new THREE.Vector3());
  const movedDistRef = useRef(0);
  const overBurnerRef = useRef(false);

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const pointerNdc = useMemo(() => new THREE.Vector2(), []);
  const bodyGeom = useMemo(() => createBurnerBodyGeometry(), []);

  useEffect(() => {
    const dom = gl.domElement;

    const onMove = (ev: PointerEvent) => {
      const item = dragItemRef.current;
      if (!item) return;
      const rect = dom.getBoundingClientRect();
      pointerNdc.set(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(pointerNdc, camera);
      if (projectRayToCarryPlane(raycaster.ray, 0.78, SCRATCH_WORLD)) {
        const lx = SCRATCH_WORLD.x - BURNER_POS[0];
        const lz = SCRATCH_WORLD.z - BURNER_POS[2];
        movedDistRef.current += Math.hypot(
          lx - dragLocalPosRef.current.x,
          lz - dragLocalPosRef.current.z
        );
        const nearWick = distanceXZ(SCRATCH_WORLD.x, SCRATCH_WORLD.z, BURNER_POS[0], BURNER_POS[2]) < 0.72;
        overBurnerRef.current = nearWick;
        dragLocalPosRef.current.set(lx, nearWick ? 0.74 : 0.45, lz);
        onDragChange(
          item,
          item === 'match'
            ? nearWick
              ? '🔥 Thả Que diêm để CHÂM LỬA đèn cồn!'
              : '🔥 Kéo Que diêm vào bấc đèn cồn (vòng Đỏ) để châm lửa'
            : nearWick
              ? '🛑 Thả Nắp thủy tinh để ĐẬY NẮP TẮT LỬA an toàn!'
              : '🛑 Kéo Nắp thủy tinh úp lên ngọn lửa (vòng Đỏ) để tắt lửa'
        );
      }
    };

    const onUp = () => {
      const item = dragItemRef.current;
      if (!item) return;
      dragItemRef.current = null;
      document.body.style.cursor = 'auto';
      const wasClick = movedDistRef.current < 0.14;
      if (overBurnerRef.current || wasClick) {
        if (item === 'match') {
          onIgniteBurner();
        } else {
          onSnuffBurner();
        }
      }
      overBurnerRef.current = false;
      onDragChange(null, null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [camera, gl, onDragChange, onIgniteBurner, onSnuffBurner, pointerNdc, raycaster]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerpK = 1 - Math.exp(-10 * dt);

    // Animate glass snuffer cap: sits on burner collar when off (snuffed), rests beside lamp when on
    if (capGroupRef.current) {
      const targetCap =
        dragItemRef.current === 'cap'
          ? dragLocalPosRef.current
          : burnerOn
            ? CAP_REST_LOCAL
            : CAP_SNUFF_LOCAL;
      capGroupRef.current.position.lerp(targetCap, lerpK);
    }

    // Animate matchstick
    if (matchGroupRef.current) {
      const targetMatch =
        dragItemRef.current === 'match' ? dragLocalPosRef.current : MATCH_REST_LOCAL;
      matchGroupRef.current.position.lerp(targetMatch, lerpK);
    }

    if (!burnerOn) return;
    const t = state.clock.elapsedTime;
    const flickerY = 1 + Math.sin(t * 17.5) * 0.13 + Math.cos(t * 29.0) * 0.07;
    const flickerXZ = 1 + Math.cos(t * 14.2) * 0.08;
    const swayX = Math.sin(t * 9.5) * 0.014;

    if (outerFlameRef.current) {
      outerFlameRef.current.scale.set(flickerXZ, flickerY, flickerXZ);
      outerFlameRef.current.position.x = swayX;
    }
    if (innerFlameRef.current) {
      innerFlameRef.current.scale.set(flickerXZ * 0.92, flickerY * 0.95, flickerXZ * 0.92);
      innerFlameRef.current.position.x = swayX * 0.6;
    }
    if (flameLightRef.current) {
      flameLightRef.current.intensity = 1.9 + Math.sin(t * 21.0) * 0.35;
    }
  });

  const startDragCap = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    dragItemRef.current = 'cap';
    movedDistRef.current = 0;
    dragLocalPosRef.current.copy(burnerOn ? CAP_REST_LOCAL : CAP_SNUFF_LOCAL);
    document.body.style.cursor = 'grabbing';
    onDragChange('cap', '🛑 Đang cầm Nắp đậy thủy tinh — Úp lên bấc đèn để tắt lửa an toàn!');
  };

  const startDragMatch = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    dragItemRef.current = 'match';
    movedDistRef.current = 0;
    dragLocalPosRef.current.copy(MATCH_REST_LOCAL);
    document.body.style.cursor = 'grabbing';
    onDragChange('match', '🔥 Đang cầm Que diêm — Kéo vào bấc đèn cồn để châm lửa!');
  };

  return (
    <group position={BURNER_POS}>
      {/* Main Tripod & Alcohol Lamp Clickable Target */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          onSelectBurner();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered('burner');
          document.body.style.cursor = 'pointer';
          onHoverChange(
            burnerOn
              ? 'Trạm Đun Đèn cồn (Đang cháy) — Bấm để mở nút [Đậy nắp tắt lửa] hoặc kéo nắp thủy tinh vào'
              : 'Trạm Đun Đèn cồn (Đang tắt) — Bấm để mở nút [Châm lửa] hoặc kéo Que diêm vào bấc'
          );
        }}
        onPointerOut={() => {
          setHovered(null);
          document.body.style.cursor = 'auto';
          onHoverChange(null);
        }}
      >
        {/* 3-Legged Metal Tripod Stand + Wire Gauze */}
        <mesh position={[0, 0.87, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow={graphicsMode === 'high'}>
          <torusGeometry args={[0.43, 0.024, 10, 32]} />
          <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.28} />
        </mesh>

        <mesh position={[0, 0.895, 0]} castShadow={graphicsMode === 'high'}>
          <boxGeometry args={[0.92, 0.018, 0.92]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.4} />
        </mesh>

        {/* White Ceramic Heat-Diffuser Disk */}
        <mesh position={[0, 0.908, 0]}>
          <cylinderGeometry args={[0.3, 0.3, 0.014, 28]} />
          <meshStandardMaterial
            color={burnerOn ? '#fff7ed' : '#f1f5f9'}
            emissive={burnerOn ? '#ea580c' : '#000000'}
            emissiveIntensity={burnerOn ? 0.25 : 0}
            roughness={0.88}
          />
        </mesh>

        {TRIPOD_ANGLES.map((angle) => (
          <group key={angle} rotation={[0, -angle, 0]}>
            <mesh position={[0.46, 0.435, 0]} rotation={[0, 0, 0.15]} castShadow={graphicsMode === 'high'}>
              <cylinderGeometry args={[0.022, 0.022, 0.91, 10]} />
              <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.3} />
            </mesh>
            <mesh position={[0.52, 0.018, 0]}>
              <cylinderGeometry args={[0.032, 0.036, 0.036, 10]} />
              <meshStandardMaterial color="#1e293b" roughness={0.85} />
            </mesh>
          </group>
        ))}

        {/* Ethanol inside burner */}
        <mesh position={[0, 0.17, 0]} renderOrder={1}>
          <cylinderGeometry args={[0.24, 0.275, 0.22, 24]} />
          <meshStandardMaterial color="#cfe9fc" transparent opacity={0.42} roughness={0.1} depthWrite={false} />
        </mesh>

        {/* Crystal-Clear Glass Burner Body (NO MeshTransmissionMaterial, NO castShadow!) */}
        <mesh geometry={bodyGeom} renderOrder={2}>
          <meshPhysicalMaterial
            color="#f4faff"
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

        {/* Brass Collar */}
        <mesh position={[0, 0.59, 0]} castShadow={graphicsMode === 'high'}>
          <cylinderGeometry args={[0.125, 0.135, 0.1, 24]} />
          <meshStandardMaterial color="#d4a043" metalness={0.82} roughness={0.24} />
        </mesh>

        {/* Cotton Wick */}
        <mesh position={[0, 0.67, 0]}>
          <cylinderGeometry args={[0.025, 0.028, 0.12, 12]} />
          <meshStandardMaterial color={burnerOn ? '#332419' : '#e7e5e4'} roughness={0.95} />
        </mesh>

        {/* Dynamic Animated Flame */}
        {burnerOn && (
          <group position={[0, 0.74, 0]}>
            <mesh ref={outerFlameRef} position={[0, 0.24, 0]}>
              <coneGeometry args={[0.1, 0.44, 16]} />
              <meshStandardMaterial
                color="#fb923c"
                emissive="#f97316"
                emissiveIntensity={2.2}
                transparent
                opacity={0.9}
                depthWrite={false}
              />
            </mesh>
            <mesh ref={innerFlameRef} position={[0, 0.13, 0]}>
              <coneGeometry args={[0.055, 0.24, 14]} />
              <meshStandardMaterial
                color="#60a5fa"
                emissive="#3b82f6"
                emissiveIntensity={2.4}
                transparent
                opacity={0.95}
                depthWrite={false}
              />
            </mesh>
            {graphicsMode === 'high' && (
              <pointLight
                ref={flameLightRef}
                position={[0, 0.35, 0]}
                color="#ff9d42"
                distance={4.6}
                decay={2}
                intensity={1.9}
              />
            )}
          </group>
        )}
      </group>

      {/* Removable Glass Snuffer Cap (Nắp đậy thủy tinh rời — kéo úp hoặc bấm để tắt lửa an toàn) */}
      <group
        ref={capGroupRef}
        position={[CAP_SNUFF_LOCAL.x, CAP_SNUFF_LOCAL.y, CAP_SNUFF_LOCAL.z]}
        onPointerDown={startDragCap}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered('cap');
          document.body.style.cursor = 'grab';
          onHoverChange('Nắp đậy thủy tinh — Kéo úp lên đèn cồn hoặc bấm để tắt lửa an toàn (không thổi bằng miệng!)');
        }}
        onPointerOut={() => {
          setHovered(null);
          if (!dragItemRef.current) document.body.style.cursor = 'auto';
          onHoverChange(null);
        }}
      >
        <mesh position={[0, 0.1, 0]} renderOrder={3}>
          <cylinderGeometry args={[0.105, 0.125, 0.18, 22]} />
          <meshPhysicalMaterial
            color="#e0f2fe"
            transparent
            opacity={0.34}
            roughness={0.05}
            clearcoat={1}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, 0.21, 0]}>
          <sphereGeometry args={[0.042, 14, 14]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.25} />
        </mesh>
      </group>

      {/* Interactive Matchstick (Que diêm đặt cạnh đèn — kéo hoặc bấm để châm lửa) */}
      <group
        ref={matchGroupRef}
        position={[MATCH_REST_LOCAL.x, MATCH_REST_LOCAL.y, MATCH_REST_LOCAL.z]}
        rotation={[0, 0.45, 0]}
        onPointerDown={startDragMatch}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered('match');
          document.body.style.cursor = 'grab';
          onHoverChange('Que diêm — Kéo vào bấc đèn cồn hoặc bấm để châm lửa');
        }}
        onPointerOut={() => {
          setHovered(null);
          if (!dragItemRef.current) document.body.style.cursor = 'auto';
          onHoverChange(null);
        }}
      >
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow={graphicsMode === 'high'}>
          <cylinderGeometry args={[0.014, 0.014, 0.36, 10]} />
          <meshStandardMaterial color="#e5c08b" roughness={0.8} />
        </mesh>
        <mesh position={[-0.19, 0, 0]}>
          <sphereGeometry args={[0.026, 12, 12]} />
          <meshStandardMaterial color="#dc2626" emissive="#991b1b" emissiveIntensity={0.4} roughness={0.5} />
        </mesh>
      </group>

      {hovered === 'burner' && (
        <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.56, 0.62, 42]} />
          <meshBasicMaterial color={burnerOn ? '#fb923c' : '#38bdf8'} transparent opacity={0.82} />
        </mesh>
      )}
    </group>
  );
}
