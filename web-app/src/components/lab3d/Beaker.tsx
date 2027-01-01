import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ApparatusId, DragKind, GraphicsMode, VisualState } from '../../types/lab';
import {
  MAT_POS,
  TRIPOD_TOP_POS,
  WASH_ZONE_POS,
  distanceXZ,
  projectRayToCarryPlane,
} from './dragPlane';

export type VesselType = Exclude<ApparatusId, 'metal_tongs'>;

interface BeakerProps {
  vesselType: VesselType;
  vesselOnTripod: boolean;
  visualState: VisualState;
  graphicsMode: GraphicsMode;
  stirTrigger: number;
  paused: boolean;
  speedMultiplier: number;
  isSelected?: boolean;
  expectingTapTarget?: boolean;
  onStir: () => void;
  onMoveToTripod: (onTripod: boolean) => void;
  onWashVessel: () => void;
  onTapVessel: () => void;
  onLockOrbit: (locked: boolean) => void;
  onHoverChange: (label: string | null) => void;
  onDragChange: (kind: DragKind, label: string | null) => void;
}

const TARGET_LIQUID_COLOR = new THREE.Color();
const TARGET_PRECIP_COLOR = new THREE.Color();
const SCRATCH_HIT = new THREE.Vector3();

// Thông số hình học an toàn: chất lỏng lùi vào -0.04 và nâng đáy +0.05 khỏi đáy thủy tinh -> 0% Z-fighting
export const BEAKER_INNER_RADIUS = 0.58;
export const BEAKER_INNER_BOTTOM_Y = 0.13;
export const BEAKER_MAX_LIQUID_HEIGHT = 1.18;

export function getVesselMouthHeight(vesselType: VesselType): number {
  if (vesselType === 'evaporating_dish') return 0.44;
  if (vesselType === 'erlenmeyer') return 1.48;
  if (vesselType === 'test_tube_clamp') return 1.52;
  if (vesselType === 'filter_funnel') return 2.1;
  return 1.56;
}

const VESSEL_NAME_VI: Record<VesselType, string> = {
  beaker: 'Cốc thủy tinh 250 mL',
  erlenmeyer: 'Bình tam giác (Erlenmeyer)',
  evaporating_dish: 'Bát sứ chịu nhiệt',
  test_tube_clamp: 'Ống nghiệm phản ứng (kẹp gỗ)',
  filter_funnel: 'Cốc & Phễu lọc giấy lọc',
};

function createBeakerWallGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.64, 0.08),
    new THREE.Vector2(0.65, 1.48),
    new THREE.Vector2(0.71, 1.56),
    new THREE.Vector2(0.73, 1.56),
    new THREE.Vector2(0.69, 1.47),
    new THREE.Vector2(0.69, 0.08),
  ];
  const g = new THREE.LatheGeometry(pts, 48);
  g.computeVertexNormals();
  return g;
}

function createErlenmeyerWallGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.66, 0.08),
    new THREE.Vector2(0.69, 0.16),
    new THREE.Vector2(0.28, 1.02),
    new THREE.Vector2(0.27, 1.42),
    new THREE.Vector2(0.33, 1.48),
    new THREE.Vector2(0.31, 1.48),
    new THREE.Vector2(0.24, 1.41),
    new THREE.Vector2(0.25, 1.02),
    new THREE.Vector2(0.65, 0.16),
    new THREE.Vector2(0.62, 0.08),
  ];
  const g = new THREE.LatheGeometry(pts, 48);
  g.computeVertexNormals();
  return g;
}

function createEvaporatingDishGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.34, 0.0),
    new THREE.Vector2(0.56, 0.14),
    new THREE.Vector2(0.66, 0.36),
    new THREE.Vector2(0.7, 0.42),
    new THREE.Vector2(0.64, 0.42),
    new THREE.Vector2(0.52, 0.16),
    new THREE.Vector2(0.32, 0.07),
    new THREE.Vector2(0.0, 0.07),
  ];
  const g = new THREE.LatheGeometry(pts, 48);
  g.computeVertexNormals();
  return g;
}

function createReactionTubeGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const r = 0.21;
  for (let i = 0; i <= 8; i++) {
    const theta = (i / 8) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.sin(theta) * r, r - Math.cos(theta) * r));
  }
  pts.push(new THREE.Vector2(r, 1.44));
  pts.push(new THREE.Vector2(r + 0.03, 1.49));
  pts.push(new THREE.Vector2(r + 0.01, 1.5));
  pts.push(new THREE.Vector2(r - 0.02, 1.43));
  pts.push(new THREE.Vector2(r - 0.02, r));
  const g = new THREE.LatheGeometry(pts, 36);
  g.computeVertexNormals();
  return g;
}

function createLiquidLatheGeometry(): THREE.LatheGeometry {
  const r = BEAKER_INNER_RADIUS;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(r - 0.02, 0.0),
    new THREE.Vector2(r, 0.025),
    new THREE.Vector2(r, 0.99),
    new THREE.Vector2(r - 0.015, 1.0),
    new THREE.Vector2(0.0, 0.992),
  ];
  const geom = new THREE.LatheGeometry(pts, 44);
  geom.computeVertexNormals();
  return geom;
}

function createPrecipitateMoundGeometry(): THREE.LatheGeometry {
  const r = BEAKER_INNER_RADIUS - 0.04;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(r, 0.0),
    new THREE.Vector2(r * 0.94, 0.06),
    new THREE.Vector2(r * 0.72, 0.14),
    new THREE.Vector2(r * 0.4, 0.21),
    new THREE.Vector2(0.0, 0.24),
  ];
  const geom = new THREE.LatheGeometry(pts, 36);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > 0.02) {
      const ripple =
        Math.sin(x * 11.0) * Math.cos(z * 11.0) * 0.014 +
        Math.sin((x + z) * 16.0) * 0.007;
      pos.setY(i, Math.max(0.015, y + ripple));
    }
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

function createGraduationTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.lineWidth = 4;
    ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    const centerX = 270;
    const labels = [
      { ml: '200', y: 120 },
      { ml: '150', y: 210 },
      { ml: '100', y: 300 },
      { ml: '50', y: 390 },
    ];
    ctx.beginPath();
    ctx.moveTo(centerX, 110);
    ctx.lineTo(centerX, 410);
    ctx.stroke();

    for (const item of labels) {
      ctx.beginPath();
      ctx.moveTo(centerX - 38, item.y);
      ctx.lineTo(centerX + 14, item.y);
      ctx.stroke();
      ctx.fillText(item.ml, centerX + 24, item.y);
      if (item.y < 390) {
        ctx.beginPath();
        ctx.moveTo(centerX - 22, item.y + 45);
        ctx.lineTo(centerX, item.y + 45);
        ctx.stroke();
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function Beaker({
  vesselType,
  vesselOnTripod,
  visualState,
  graphicsMode,
  stirTrigger,
  paused,
  speedMultiplier,
  isSelected = false,
  expectingTapTarget = false,
  onStir,
  onMoveToTripod,
  onWashVessel,
  onTapVessel,
  onLockOrbit,
  onHoverChange,
  onDragChange,
}: BeakerProps) {
  const { camera, gl } = useThree();
  const [hovered, setHovered] = useState(false);

  const rootGroupRef = useRef<THREE.Group>(null);
  const liquidMeshRef = useRef<THREE.Mesh>(null);
  const meniscusRef = useRef<THREE.Mesh>(null);
  const liquidMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const precipMeshRef = useRef<THREE.Mesh>(null);
  const precipMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rodPivotRef = useRef<THREE.Group>(null);

  const currentLevelRef = useRef(visualState.liquidLevel);
  const currentPrecipRef = useRef(visualState.precipitateAmount);
  const stirTimeRef = useRef(0);
  const lastTriggerRef = useRef(stirTrigger);

  const draggingVesselRef = useRef(false);
  const draggingRodRef = useRef(false);
  const movedDistRef = useRef(0);
  const dragPosRef = useRef(new THREE.Vector3(...MAT_POS));
  const manualRodPosRef = useRef(new THREE.Vector2(0.22, -0.06));

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const pointerNdc = useMemo(() => new THREE.Vector2(), []);

  const beakerWallGeom = useMemo(() => createBeakerWallGeometry(), []);
  const erlenmeyerWallGeom = useMemo(() => createErlenmeyerWallGeometry(), []);
  const dishGeom = useMemo(() => createEvaporatingDishGeometry(), []);
  const tubeGeom = useMemo(() => createReactionTubeGeometry(), []);
  const liquidGeom = useMemo(() => createLiquidLatheGeometry(), []);
  const precipGeom = useMemo(() => createPrecipitateMoundGeometry(), []);
  const graduationTex = useMemo(() => createGraduationTexture(), []);

  const homePos: [number, number, number] = vesselOnTripod ? TRIPOD_TOP_POS : MAT_POS;

  useEffect(() => {
    const dom = gl.domElement;

    const handleMove = (ev: PointerEvent) => {
      if (!draggingVesselRef.current && !draggingRodRef.current) return;
      const rect = dom.getBoundingClientRect();
      pointerNdc.set(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(pointerNdc, camera);

      if (draggingRodRef.current) {
        if (projectRayToCarryPlane(raycaster.ray, homePos[1] + 1.35, SCRATCH_HIT)) {
          const localX = THREE.MathUtils.clamp(SCRATCH_HIT.x - homePos[0], -0.32, 0.32);
          const localZ = THREE.MathUtils.clamp(SCRATCH_HIT.z - homePos[2], -0.32, 0.32);
          movedDistRef.current += Math.hypot(
            localX - manualRodPosRef.current.x,
            localZ - manualRodPosRef.current.y
          );
          manualRodPosRef.current.set(localX, localZ);
        }
        return;
      }

      if (draggingVesselRef.current && projectRayToCarryPlane(raycaster.ray, 0.95, SCRATCH_HIT)) {
        movedDistRef.current += Math.hypot(
          SCRATCH_HIT.x - dragPosRef.current.x,
          SCRATCH_HIT.z - dragPosRef.current.z
        );
        const nearTripod =
          distanceXZ(SCRATCH_HIT.x, SCRATCH_HIT.z, TRIPOD_TOP_POS[0], TRIPOD_TOP_POS[2]) < 0.78;
        const nearWash =
          distanceXZ(SCRATCH_HIT.x, SCRATCH_HIT.z, WASH_ZONE_POS[0], WASH_ZONE_POS[2]) < 0.75;
        const nearMat =
          vesselOnTripod &&
          distanceXZ(SCRATCH_HIT.x, SCRATCH_HIT.z, MAT_POS[0], MAT_POS[2]) < 0.78;

        if (nearTripod) {
          dragPosRef.current.set(TRIPOD_TOP_POS[0], TRIPOD_TOP_POS[1] + 0.14, TRIPOD_TOP_POS[2]);
        } else if (nearWash) {
          dragPosRef.current.set(WASH_ZONE_POS[0], 0.24, WASH_ZONE_POS[2]);
        } else if (nearMat) {
          dragPosRef.current.set(MAT_POS[0], 0.24, MAT_POS[2]);
        } else {
          dragPosRef.current.set(SCRATCH_HIT.x, 0.56, SCRATCH_HIT.z);
        }
        onDragChange(
          'vessel',
          nearTripod
            ? `🟠 Đã hút vào Kiềng 3 chân — Thả ${VESSEL_NAME_VI[vesselType]} để đun nóng!`
            : nearWash
              ? `🔵 Thả để RỬA SẠCH ${VESSEL_NAME_VI[vesselType]}!`
              : `🟠 Kéo sang Kiềng 3 chân (vòng Cam) để đun, hoặc về Thảm giữa bàn (vòng Xanh lam)`
        );
      }
    };

    const handleUp = () => {
      if (draggingRodRef.current) {
        draggingRodRef.current = false;
        onLockOrbit(false);
        document.body.style.cursor = 'auto';
        onDragChange(null, null);
        onStir();
        return;
      }

      if (!draggingVesselRef.current) return;
      draggingVesselRef.current = false;
      onLockOrbit(false);
      document.body.style.cursor = 'auto';

      const wasClick = movedDistRef.current < 0.18;
      if (wasClick) {
        onTapVessel();
      } else {
        const x = dragPosRef.current.x;
        const z = dragPosRef.current.z;
        const nearTripod = distanceXZ(x, z, TRIPOD_TOP_POS[0], TRIPOD_TOP_POS[2]) < 0.82;
        const nearWash = distanceXZ(x, z, WASH_ZONE_POS[0], WASH_ZONE_POS[2]) < 0.78;
        if (nearTripod) {
          onMoveToTripod(true);
        } else if (nearWash) {
          onWashVessel();
        } else {
          onMoveToTripod(false);
        }
      }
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
    gl,
    homePos,
    onDragChange,
    onLockOrbit,
    onMoveToTripod,
    onStir,
    onTapVessel,
    onWashVessel,
    pointerNdc,
    raycaster,
    vesselOnTripod,
    vesselType,
  ]);

  useFrame((_, delta) => {
    if (stirTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = stirTrigger;
      stirTimeRef.current = 1.6;
    }

    const dt = Math.min(delta, 0.05);
    const moveK = 1 - Math.exp(-(draggingVesselRef.current ? 18 : 11) * dt);

    if (rootGroupRef.current) {
      const tx = draggingVesselRef.current ? dragPosRef.current.x : homePos[0];
      const ty = draggingVesselRef.current ? dragPosRef.current.y : homePos[1];
      const tz = draggingVesselRef.current ? dragPosRef.current.z : homePos[2];
      rootGroupRef.current.position.x = THREE.MathUtils.lerp(rootGroupRef.current.position.x, tx, moveK);
      rootGroupRef.current.position.y = THREE.MathUtils.lerp(rootGroupRef.current.position.y, ty, moveK);
      rootGroupRef.current.position.z = THREE.MathUtils.lerp(rootGroupRef.current.position.z, tz, moveK);
    }

    if (paused) return;

    const simDt = dt * speedMultiplier;
    const lerpFactor = 1 - Math.exp(-4.5 * simDt);

    currentLevelRef.current = THREE.MathUtils.lerp(
      currentLevelRef.current,
      visualState.liquidLevel,
      lerpFactor
    );

    // Tỉ lệ hình học chất lỏng riêng cho từng loại bình
    const isDish = vesselType === 'evaporating_dish';
    const isTube = vesselType === 'test_tube_clamp';
    const isFlask = vesselType === 'erlenmeyer';
    const liqScaleXZ = isTube ? 0.28 : isDish ? 0.72 : isFlask ? 0.84 : 1.0;
    const liqMaxH = isDish ? 0.22 : isFlask ? 0.65 : BEAKER_MAX_LIQUID_HEIGHT;

    if (liquidMeshRef.current) {
      const h = Math.max(0.001, currentLevelRef.current * liqMaxH);
      liquidMeshRef.current.visible = currentLevelRef.current > 0.015;
      liquidMeshRef.current.scale.set(liqScaleXZ, h, liqScaleXZ);
      if (meniscusRef.current) {
        meniscusRef.current.visible = currentLevelRef.current > 0.02;
        meniscusRef.current.position.y = BEAKER_INNER_BOTTOM_Y + h;
        meniscusRef.current.scale.set(liqScaleXZ, liqScaleXZ, 1);
      }
    }

    if (liquidMatRef.current) {
      TARGET_LIQUID_COLOR.set(visualState.liquidColorHex);
      liquidMatRef.current.color.lerp(TARGET_LIQUID_COLOR, lerpFactor);
      // Giữ màu nước trong trẻo tự nhiên (không xám đục)
      const naturalOpacity = Math.min(0.86, Math.max(0.24, visualState.liquidOpacity * 0.92));
      liquidMatRef.current.opacity = THREE.MathUtils.lerp(
        liquidMatRef.current.opacity,
        naturalOpacity,
        lerpFactor
      );
    }

    currentPrecipRef.current = THREE.MathUtils.lerp(
      currentPrecipRef.current,
      visualState.precipitateAmount,
      lerpFactor * 0.72
    );

    if (precipMeshRef.current) {
      const amt = currentPrecipRef.current;
      // Ẩn hoàn toàn khi chưa có kết tủa/chất rắn (0 đốm giả dưới đáy cốc)
      precipMeshRef.current.visible = amt > 0.02;
      precipMeshRef.current.scale.set(
        liqScaleXZ * 0.96,
        Math.max(0.06, amt * (isDish ? 0.65 : 1.05)),
        liqScaleXZ * 0.96
      );
    }

    if (precipMatRef.current) {
      TARGET_PRECIP_COLOR.set(visualState.precipitateColorHex);
      precipMatRef.current.color.lerp(TARGET_PRECIP_COLOR, lerpFactor);
    }

    if (rodPivotRef.current) {
      if (draggingRodRef.current) {
        rodPivotRef.current.position.x = THREE.MathUtils.lerp(
          rodPivotRef.current.position.x,
          manualRodPosRef.current.x,
          0.35
        );
        rodPivotRef.current.position.z = THREE.MathUtils.lerp(
          rodPivotRef.current.position.z,
          manualRodPosRef.current.y,
          0.35
        );
      } else if (stirTimeRef.current > 0) {
        stirTimeRef.current = Math.max(0, stirTimeRef.current - simDt);
        const angle = (1.6 - stirTimeRef.current) * 8.5;
        rodPivotRef.current.rotation.y = angle;
        rodPivotRef.current.position.x = Math.cos(angle) * 0.14;
        rodPivotRef.current.position.z = Math.sin(angle) * 0.14;
      } else {
        rodPivotRef.current.position.x = THREE.MathUtils.lerp(
          rodPivotRef.current.position.x,
          0.2,
          lerpFactor
        );
        rodPivotRef.current.position.z = THREE.MathUtils.lerp(
          rodPivotRef.current.position.z,
          -0.05,
          lerpFactor
        );
        rodPivotRef.current.rotation.y = THREE.MathUtils.lerp(
          rodPivotRef.current.rotation.y,
          0,
          lerpFactor
        );
      }
    }
  });

  const handleVesselDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    // Nếu đang ở chế độ Chạm 1 (ví dụ đã chọn chai hóa chất / nhiệt kế / giấy quỳ) -> Chạm 2 vào cốc thực hiện ngay!
    if (expectingTapTarget) {
      onTapVessel();
      return;
    }
    onLockOrbit(true);
    draggingVesselRef.current = true;
    movedDistRef.current = 0;
    dragPosRef.current.set(...homePos);
    document.body.style.cursor = 'grabbing';
    onDragChange(
      'vessel',
      `🟠 Đang cầm ${VESSEL_NAME_VI[vesselType]} — Kéo lên Kiềng 3 chân (Cam) để đun hoặc chạm chọn rồi chạm Kiềng!`
    );
  };

  const handleRodDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (expectingTapTarget) {
      onTapVessel();
      return;
    }
    onLockOrbit(true);
    draggingRodRef.current = true;
    movedDistRef.current = 0;
    document.body.style.cursor = 'grabbing';
    onDragChange('measure', '🟣 Đang cầm Đũa khuấy thủy tinh — Xoay để khuấy đều dung dịch!');
  };

  const isHigh = graphicsMode === 'high';
  // Chuẩn thủy tinh sắc nét: ZERO MeshTransmissionMaterial, ZERO castShadow sọc răng cưa; Low-spec dùng shader siêu nhẹ
  const glassMaterialProps = {
    color: hovered || isSelected ? '#e0f2fe' : '#f4faff',
    transparent: true,
    opacity: hovered || isSelected ? 0.24 : 0.16,
    roughness: isHigh ? 0.04 : 0.08,
    metalness: 0.05,
    depthWrite: false,
    side: THREE.FrontSide as THREE.Side,
  };

  const showBeakerShell = vesselType === 'beaker' || vesselType === 'filter_funnel';

  return (
    <group
      ref={rootGroupRef}
      position={homePos}
      onPointerDown={handleVesselDown}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        if (!draggingVesselRef.current && !draggingRodRef.current) {
          document.body.style.cursor = 'grab';
          onHoverChange(
            `${VESSEL_NAME_VI[vesselType]} — Bấm chọn thao tác nhanh hoặc kéo lên Kiềng 3 chân để đun`
          );
        }
      }}
      onPointerOut={() => {
        setHovered(false);
        if (!draggingVesselRef.current && !draggingRodRef.current) {
          document.body.style.cursor = 'auto';
          onHoverChange(null);
        }
      }}
    >
      {/* Inner coaxial liquid (lùi vào -0.04 và nâng đáy +0.05 -> 0% Z-fighting) */}
      <mesh ref={liquidMeshRef} geometry={liquidGeom} position={[0, BEAKER_INNER_BOTTOM_Y, 0]} renderOrder={1}>
        <meshPhysicalMaterial
          ref={liquidMatRef}
          color={visualState.liquidColorHex}
          transparent
          opacity={visualState.liquidOpacity}
          roughness={0.08}
          metalness={0.02}
          clearcoat={isHigh ? 0.75 : 0}
          depthWrite={false}
        />
      </mesh>

      {/* Enlarged 1.25x invisible vessel hitbox for effortless mobile tap & drag */}
      <mesh position={[0, vesselType === 'evaporating_dish' ? 0.26 : 0.82, 0]}>
        <cylinderGeometry
          args={[0.84, 0.82, vesselType === 'evaporating_dish' ? 0.56 : 1.68, 12]}
        />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {isSelected && !draggingVesselRef.current && (
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.74, 0.82, 36]} />
          <meshBasicMaterial color="#f97316" transparent opacity={0.92} />
        </mesh>
      )}

      {/* Crisp Meniscus Highlight Ring */}
      <mesh
        ref={meniscusRef}
        position={[0, BEAKER_INNER_BOTTOM_Y + 0.5, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        renderOrder={2}
      >
        <torusGeometry args={[BEAKER_INNER_RADIUS - 0.006, 0.011, 10, 48]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.62} roughness={0.05} depthWrite={false} />
      </mesh>

      {/* Settled Precipitate Mound (chỉ hiện khi precipitateAmount > 0.02, cao hơn đáy thủy tinh +0.05) */}
      <mesh
        ref={precipMeshRef}
        geometry={precipGeom}
        position={[0, BEAKER_INNER_BOTTOM_Y + 0.005, 0]}
        visible={false}
        renderOrder={2}
      >
        <meshStandardMaterial
          ref={precipMatRef}
          color={visualState.precipitateColorHex}
          roughness={0.76}
          metalness={0.06}
          flatShading
        />
      </mesh>

      {/* Glass Stirring Rod (shown on Beaker) */}
      {vesselType === 'beaker' && (
        <group
          ref={rodPivotRef}
          position={[0.2, 1.05, -0.05]}
          onPointerDown={handleRodDown}
          onPointerOver={(e) => {
            e.stopPropagation();
            if (!draggingRodRef.current) {
              document.body.style.cursor = 'grab';
              onHoverChange('Đũa khuấy thủy tinh — Kéo xoay để khuấy đều dung dịch');
            }
          }}
        >
          <mesh rotation={[0.06, 0, -0.24]} renderOrder={3}>
            <cylinderGeometry args={[0.028, 0.028, 2.02, 16]} />
            <meshPhysicalMaterial color="#f8fcff" transparent opacity={0.48} roughness={0.04} clearcoat={1} />
          </mesh>
        </group>
      )}

      {/* === 1. CỐC THỦY TINH 250 mL (hoặc cốc hứng dưới phễu lọc) === */}
      {showBeakerShell && (
        <group>
          {/* Đế thủy tinh phẳng sạch (castShadow=false -> 0 bóng sọc) */}
          <mesh position={[0, 0.04, 0]} renderOrder={3}>
            <cylinderGeometry args={[0.66, 0.68, 0.08, 48]} />
            <meshPhysicalMaterial color="#e6f3fc" transparent opacity={0.34} roughness={0.08} clearcoat={1} depthWrite={false} />
          </mesh>
          {/* Thành cốc thủy tinh trong suốt sắc nét */}
          <mesh geometry={beakerWallGeom} renderOrder={4}>
            {isHigh ? (
              <meshPhysicalMaterial {...glassMaterialProps} clearcoat={1} clearcoatRoughness={0.04} />
            ) : (
              <meshStandardMaterial {...glassMaterialProps} />
            )}
          </mesh>
          {/* Dải sáng phản chiếu mảnh tạo cảm giác thủy tinh thật */}
          <mesh position={[-0.56, 0.82, 0.38]} rotation={[0, -0.58, 0]} renderOrder={5}>
            <planeGeometry args={[0.055, 1.3]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.28} depthWrite={false} />
          </mesh>
          {/* Vòng miệng cốc sắc nét */}
          <mesh position={[0, 1.56, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={5}>
            <torusGeometry args={[0.72, 0.012, 10, 48]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.72} roughness={0.04} metalness={0.2} />
          </mesh>
          {/* Vạch chia dung tích */}
          <mesh position={[0, 0.78, 0]} rotation={[0, -Math.PI * 0.48, 0]} renderOrder={5}>
            <cylinderGeometry args={[0.695, 0.695, 1.28, 36, 1, true]} />
            <meshBasicMaterial map={graduationTex} transparent depthWrite={false} opacity={0.94} />
          </mesh>
        </group>
      )}

      {/* === 2. BÌNH TAM GIÁC (Erlenmeyer) === */}
      {vesselType === 'erlenmeyer' && (
        <group>
          <mesh position={[0, 0.04, 0]} renderOrder={3}>
            <cylinderGeometry args={[0.63, 0.66, 0.08, 48]} />
            <meshPhysicalMaterial color="#e6f3fc" transparent opacity={0.34} roughness={0.08} clearcoat={1} depthWrite={false} />
          </mesh>
          <mesh geometry={erlenmeyerWallGeom} renderOrder={4}>
            <meshPhysicalMaterial {...glassMaterialProps} />
          </mesh>
          <mesh position={[0, 1.48, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={5}>
            <torusGeometry args={[0.32, 0.012, 10, 36]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.75} roughness={0.04} />
          </mesh>
        </group>
      )}

      {/* === 3. BÁT SỨ CHỊU NHIỆT (Evaporating Dish — chuyên đun cô cạn / đốt bột) === */}
      {vesselType === 'evaporating_dish' && (
        <mesh geometry={dishGeom} castShadow={graphicsMode === 'high'} receiveShadow={graphicsMode === 'high'} renderOrder={3}>
          <meshPhysicalMaterial color="#f8fafc" roughness={0.14} metalness={0.02} clearcoat={0.9} clearcoatRoughness={0.1} />
        </mesh>
      )}

      {/* === 4. ỐNG NGHIỆM PHẢN ỨNG (CÓ KẸP GỖ) === */}
      {vesselType === 'test_tube_clamp' && (
        <group>
          <mesh geometry={tubeGeom} renderOrder={4}>
            <meshPhysicalMaterial {...glassMaterialProps} />
          </mesh>
          <mesh position={[0, 1.5, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={5}>
            <torusGeometry args={[0.225, 0.01, 10, 32]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.78} roughness={0.04} />
          </mesh>
          {/* Kẹp gỗ phòng thí nghiệm kẹp cổ ống nghiệm */}
          <group position={[0.42, 1.15, 0]}>
            <mesh castShadow={graphicsMode === 'high'}>
              <boxGeometry args={[0.68, 0.09, 0.14]} />
              <meshStandardMaterial color="#c48f5a" roughness={0.72} />
            </mesh>
            <mesh position={[-0.36, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.23, 0.026, 8, 24]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.82} roughness={0.25} />
            </mesh>
          </group>
        </group>
      )}

      {/* === 5. PHỄU LỌC & GIẤY LỌC (KHTN 6 — Lọc tách chất rắn không tan) === */}
      {vesselType === 'filter_funnel' && (
        <group position={[0, 1.58, 0]}>
          {/* Phễu thủy tinh */}
          <mesh position={[0, 0.22, 0]} rotation={[Math.PI, 0, 0]} renderOrder={5}>
            <coneGeometry args={[0.52, 0.56, 36, 1, true]} />
            <meshPhysicalMaterial {...glassMaterialProps} opacity={0.22} />
          </mesh>
          <mesh position={[0, -0.22, 0]} renderOrder={5}>
            <cylinderGeometry args={[0.06, 0.05, 0.44, 18, 1, true]} />
            <meshPhysicalMaterial {...glassMaterialProps} opacity={0.22} />
          </mesh>
          {/* Nón giấy lọc trắng xếp gọn bên trong phễu */}
          <mesh position={[0, 0.26, 0]} rotation={[Math.PI, 0, 0]} renderOrder={4}>
            <coneGeometry args={[0.48, 0.5, 32, 1, true]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.94} side={THREE.DoubleSide} />
          </mesh>
          {/* Vòng miệng phễu */}
          <mesh position={[0, 0.5, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={6}>
            <torusGeometry args={[0.52, 0.011, 10, 36]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.75} roughness={0.05} />
          </mesh>
        </group>
      )}
    </group>
  );
}
