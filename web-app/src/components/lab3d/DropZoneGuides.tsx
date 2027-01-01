import { Billboard, Text } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { DragKind } from '../../types/lab';
import { BURNER_POS, MAT_POS, TRIPOD_TOP_POS, WASH_ZONE_POS } from './dragPlane';

interface DropZoneGuidesProps {
  dragKind: DragKind;
  vesselPosition: [number, number, number];
  vesselMouthHeight: number;
  vesselOnTripod: boolean;
  burnerOn: boolean;
}

interface GuideBeaconProps {
  position: [number, number, number];
  color: string;
  label: string;
  radius?: number;
  labelOffsetY?: number;
  labelOffsetX?: number;
}

function createRoundedPillGeometry(width: number, height: number, r: number): THREE.ShapeGeometry {
  const hw = width / 2;
  const hh = height / 2;
  const radius = Math.min(r, hw, hh);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + radius, -hh);
  shape.lineTo(hw - radius, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + radius);
  shape.lineTo(hw, hh - radius);
  shape.quadraticCurveTo(hw, hh, hw - radius, hh);
  shape.lineTo(-hw + radius, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - radius);
  shape.lineTo(-hw, -hh + radius);
  shape.quadraticCurveTo(-hw, -hh, -hw + radius, -hh);
  return new THREE.ShapeGeometry(shape, 8);
}

function GuideBeacon({
  position,
  color,
  label,
  radius = 0.56,
  labelOffsetY = 0.34,
  labelOffsetX = 0,
}: GuideBeaconProps) {
  const ringRef = useRef<THREE.Mesh>(null);
  const pulseRef = useRef<THREE.Mesh>(null);

  const pillW = Math.max(1.22, Math.min(2.25, label.length * 0.075 + 0.38));

  const { outerGeom, innerGeom } = useMemo(
    () => ({
      outerGeom: createRoundedPillGeometry(pillW + 0.05, 0.3, 0.085),
      innerGeom: createRoundedPillGeometry(pillW, 0.255, 0.068),
    }),
    [pillW]
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const s = 1 + Math.sin(t * 5.2) * 0.06;
    if (ringRef.current) {
      ringRef.current.scale.set(s, s, 1);
    }
    if (pulseRef.current) {
      const p = 1 + ((t * 1.1) % 0.45);
      pulseRef.current.scale.set(p, p, 1);
    }
  });

  return (
    <group position={position}>
      {/* Main Luminous Ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} renderOrder={990}>
        <ringGeometry args={[radius * 0.82, radius, 48]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.92}
          side={THREE.DoubleSide}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
      {/* Expanding Pulse Halo */}
      <mesh ref={pulseRef} rotation={[-Math.PI / 2, 0, 0]} renderOrder={989}>
        <ringGeometry args={[radius * 0.96, radius * 1.06, 48]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.42}
          side={THREE.DoubleSide}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
      {/* Soft Fill Disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={988}>
        <circleGeometry args={[radius * 0.8, 36]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.14}
          side={THREE.DoubleSide}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>

      {/*
        Zero Z-Fighting Billboard Pill:
        - Planar 2D ShapeGeometry (0 thickness), depthTest=false & depthWrite=false
        - Border renderOrder=998, Dark Pill renderOrder=999
        - SDF Text offset +0.04 on local +Z, depthTest=false, depthWrite=false, renderOrder=1000
      */}
      <Billboard
        position={[labelOffsetX, labelOffsetY, 0]}
        follow
        lockX={false}
        lockY={false}
        lockZ={false}
      >
        <mesh geometry={outerGeom} position={[0, 0, 0]} renderOrder={998}>
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.98}
            depthTest={false}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={2}
          />
        </mesh>
        <mesh geometry={innerGeom} position={[0, 0, 0.008]} renderOrder={999}>
          <meshBasicMaterial
            color="#0f172a"
            transparent
            opacity={0.95}
            depthTest={false}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={1}
          />
        </mesh>
        <Text
          position={[0, 0, 0.045]}
          fontSize={0.105}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          fontWeight={800}
          renderOrder={1000}
          material-depthTest={false}
          material-depthWrite={false}
          material-toneMapped={false}
        >
          {label}
        </Text>
      </Billboard>
    </group>
  );
}

/**
 * HỆ THỐNG CHỈ DẪN VÙNG THẢ 5 MÀU (Color-Coded Guidance):
 * 1. Xanh lá (#22c55e): Pha chế / Cho vào bình
 * 2. Cam (#f97316): Đun nóng trên kiềng / Đốt trực tiếp trên lửa
 * 3. Đỏ (#ef4444): Châm lửa / Đậy nắp tắt lửa
 * 4. Tím (#a855f7): Đo nhiệt độ / Thử pH / Khuấy
 * 5. Xanh lam (#38bdf8): Đặt xuống bàn / Rửa & Cất lại
 */
export function DropZoneGuides({
  dragKind,
  vesselPosition,
  vesselMouthHeight,
  vesselOnTripod,
  burnerOn,
}: DropZoneGuidesProps) {
  if (!dragKind) return null;

  const mouthPos: [number, number, number] = [
    vesselPosition[0],
    vesselPosition[1] + vesselMouthHeight,
    vesselPosition[2],
  ];

  return (
    <group>
      {/* 1. XANH LÁ: Pha chế / Cho hóa chất vào bình */}
      {dragKind === 'chemical' && (
        <GuideBeacon
          position={mouthPos}
          color="#22c55e"
          label="Thả để cho vào bình"
          radius={0.62}
          labelOffsetY={0.42}
        />
      )}

      {/* 2 & 5. CAM + XANH LAM: Khi cầm Cốc / Bình tam giác / Bát sứ */}
      {dragKind === 'vessel' && (
        <>
          <GuideBeacon
            position={[TRIPOD_TOP_POS[0], TRIPOD_TOP_POS[1] + 0.02, TRIPOD_TOP_POS[2]]}
            color="#f97316"
            label="Đặt lên kiềng để đun"
            radius={0.56}
            labelOffsetY={0.48}
          />
          <GuideBeacon
            position={[MAT_POS[0], MAT_POS[1] + 0.04, MAT_POS[2]]}
            color="#38bdf8"
            label="Đặt xuống bàn"
            radius={0.78}
            labelOffsetY={vesselOnTripod ? 0.38 : 0.96}
          />
          <GuideBeacon
            position={[WASH_ZONE_POS[0], WASH_ZONE_POS[1] + 0.04, WASH_ZONE_POS[2]]}
            color="#38bdf8"
            label="Rửa / Cất lại"
            radius={0.42}
            labelOffsetY={0.38}
          />
        </>
      )}

      {/* 2 & 1. CAM + XANH LÁ: Khi cầm Panh kẹp mẫu kim loại */}
      {dragKind === 'tongs' && (
        <>
          <GuideBeacon
            position={[BURNER_POS[0], 1.18, BURNER_POS[2]]}
            color="#f97316"
            label={burnerOn ? 'Đưa vào lửa để đốt' : 'Bật lửa trước để đốt'}
            radius={0.46}
            labelOffsetY={0.45}
            labelOffsetX={0.14}
          />
          <GuideBeacon
            position={mouthPos}
            color="#22c55e"
            label="Thả mẫu vào bình"
            radius={0.58}
            labelOffsetY={0.4}
          />
        </>
      )}

      {/* 3. ĐỎ: Khi cầm Que diêm (Châm lửa) hoặc Nắp đậy (Đậy nắp tắt lửa) — lệch cao thoáng bên phải tránh cắt qua cốc */}
      {dragKind === 'match' && (
        <GuideBeacon
          position={[BURNER_POS[0], 0.94, BURNER_POS[2]]}
          color="#ef4444"
          label="Châm lửa"
          radius={0.46}
          labelOffsetY={0.58}
          labelOffsetX={0.18}
        />
      )}

      {dragKind === 'cap' && (
        <GuideBeacon
          position={[BURNER_POS[0], 0.94, BURNER_POS[2]]}
          color="#ef4444"
          label="Đậy nắp tắt lửa"
          radius={0.48}
          labelOffsetY={0.62}
          labelOffsetX={0.16}
        />
      )}

      {/* 4. TÍM: Khi cầm Nhiệt kế / Giấy quỳ / Đũa khuấy */}
      {dragKind === 'measure' && (
        <GuideBeacon
          position={mouthPos}
          color="#a855f7"
          label="Đo nhiệt độ / Thử pH / Khuấy"
          radius={0.62}
          labelOffsetY={0.42}
        />
      )}
    </group>
  );
}
