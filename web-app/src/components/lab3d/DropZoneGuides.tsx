import { Billboard, Text } from '@react-three/drei';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { DragKind } from '../../types/lab';
import { BURNER_POS, MAT_POS, TRIPOD_TOP_POS, WASH_ZONE_POS } from './dragPlane';

interface DropZoneGuidesProps {
  dragKind: DragKind;
  isTapMode?: boolean;
  vesselPosition: [number, number, number];
  vesselMouthHeight: number;
  vesselOnTripod: boolean;
  burnerOn: boolean;
  onTapZone?: (zone: 'vessel_mouth' | 'tripod' | 'mat' | 'wash' | 'burner_wick' | 'flame') => void;
}

interface GuideBeaconProps {
  position: [number, number, number];
  color: string;
  label: string;
  radius?: number;
  labelOffsetY?: number;
  labelOffsetX?: number;
  onClick?: () => void;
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
  onClick,
}: GuideBeaconProps) {
  const ringRef = useRef<THREE.Mesh>(null);
  const pulseRef = useRef<THREE.Mesh>(null);

  const pillW = Math.max(1.26, Math.min(2.35, label.length * 0.074 + 0.4));

  const { outerGeom, innerGeom } = useMemo(
    () => ({
      outerGeom: createRoundedPillGeometry(pillW + 0.05, 0.3, 0.085),
      innerGeom: createRoundedPillGeometry(pillW, 0.255, 0.068),
    }),
    [pillW]
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const s = 1 + Math.sin(t * 5.2) * 0.07;
    if (ringRef.current) {
      ringRef.current.scale.set(s, s, 1);
    }
    if (pulseRef.current) {
      const p = 1 + ((t * 1.15) % 0.48);
      pulseRef.current.scale.set(p, p, 1);
    }
  });

  const handleTap = (e: ThreeEvent<MouseEvent>) => {
    if (!onClick) return;
    e.stopPropagation();
    onClick();
  };

  return (
    <group
      position={position}
      onClick={handleTap}
      onPointerOver={(e) => {
        if (!onClick) return;
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        if (!onClick) return;
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Main Luminous Ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} renderOrder={990}>
        <ringGeometry args={[radius * 0.8, radius, 44]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.94}
          side={THREE.DoubleSide}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
      {/* Expanding Pulse Halo */}
      <mesh ref={pulseRef} rotation={[-Math.PI / 2, 0, 0]} renderOrder={989}>
        <ringGeometry args={[radius * 0.96, radius * 1.07, 44]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.44}
          side={THREE.DoubleSide}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
      {/* Clickable Soft Fill Disc (enlarged for effortless mobile tap-2) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={988}>
        <circleGeometry args={[radius * 1.05, 32]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.18}
          side={THREE.DoubleSide}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>

      {/* Zero Z-Fighting Clickable Billboard Pill */}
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
          fontSize={0.102}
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
 * HỆ THỐNG CHỈ DẪN VÙNG THẢ & CHẠM 2 BƯỚC (5 MÃ MÀU):
 * 1. Xanh lá (#22c55e): Pha chế / Cho vào bình
 * 2. Cam (#f97316): Đun nóng trên kiềng / Đốt trực tiếp trên lửa
 * 3. Đỏ (#ef4444): Châm lửa / Đậy nắp tắt lửa
 * 4. Tím (#a855f7): Đo nhiệt độ / Thử pH / Khuấy
 * 5. Xanh lam (#38bdf8): Đặt xuống bàn / Rửa & Cất lại
 */
export function DropZoneGuides({
  dragKind,
  isTapMode = false,
  vesselPosition,
  vesselMouthHeight,
  vesselOnTripod,
  burnerOn,
  onTapZone,
}: DropZoneGuidesProps) {
  if (!dragKind) return null;

  const mouthPos: [number, number, number] = [
    vesselPosition[0],
    vesselPosition[1] + vesselMouthHeight,
    vesselPosition[2],
  ];

  const tapHandler = (zone: 'vessel_mouth' | 'tripod' | 'mat' | 'wash' | 'burner_wick' | 'flame') =>
    isTapMode && onTapZone ? () => onTapZone(zone) : undefined;

  return (
    <group>
      {/* 1. XANH LÁ: Pha chế / Cho hóa chất vào bình */}
      {dragKind === 'chemical' && (
        <GuideBeacon
          position={mouthPos}
          color="#22c55e"
          label={isTapMode ? 'Chạm vào bình để rót' : 'Thả để cho vào bình'}
          radius={0.66}
          labelOffsetY={0.42}
          onClick={tapHandler('vessel_mouth')}
        />
      )}

      {/* 2 & 5. CAM + XANH LAM: Khi cầm hoặc chọn Cốc / Bình tam giác / Bát sứ */}
      {dragKind === 'vessel' && (
        <>
          <GuideBeacon
            position={[TRIPOD_TOP_POS[0], TRIPOD_TOP_POS[1] + 0.02, TRIPOD_TOP_POS[2]]}
            color="#f97316"
            label={isTapMode ? 'Chạm kiềng để đun' : 'Đặt lên kiềng để đun'}
            radius={0.58}
            labelOffsetY={0.48}
            onClick={tapHandler('tripod')}
          />
          <GuideBeacon
            position={[MAT_POS[0], MAT_POS[1] + 0.04, MAT_POS[2]]}
            color="#38bdf8"
            label="Đặt xuống bàn"
            radius={0.78}
            labelOffsetY={vesselOnTripod ? 0.38 : 0.96}
            onClick={tapHandler('mat')}
          />
          <GuideBeacon
            position={[WASH_ZONE_POS[0], WASH_ZONE_POS[1] + 0.04, WASH_ZONE_POS[2]]}
            color="#38bdf8"
            label="Rửa / Cất lại"
            radius={0.44}
            labelOffsetY={0.38}
            onClick={tapHandler('wash')}
          />
        </>
      )}

      {/* 2 & 1. CAM + XANH LÁ: Khi cầm hoặc chọn Panh kẹp mẫu kim loại */}
      {dragKind === 'tongs' && (
        <>
          <GuideBeacon
            position={[BURNER_POS[0], 1.18, BURNER_POS[2]]}
            color="#f97316"
            label={burnerOn ? 'Đưa vào lửa để đốt' : 'Bật lửa trước để đốt'}
            radius={0.48}
            labelOffsetY={0.45}
            labelOffsetX={0.14}
            onClick={tapHandler('flame')}
          />
          <GuideBeacon
            position={mouthPos}
            color="#22c55e"
            label="Thả mẫu vào bình"
            radius={0.6}
            labelOffsetY={0.4}
            onClick={tapHandler('vessel_mouth')}
          />
        </>
      )}

      {/* 3. ĐỎ: Khi cầm hoặc chọn Que diêm (Châm lửa) / Nắp đậy (Đậy nắp tắt lửa) */}
      {dragKind === 'match' && (
        <GuideBeacon
          position={[BURNER_POS[0], 0.94, BURNER_POS[2]]}
          color="#ef4444"
          label={isTapMode ? 'Chạm bấc để châm lửa' : 'Châm lửa'}
          radius={0.5}
          labelOffsetY={0.58}
          labelOffsetX={0.18}
          onClick={tapHandler('burner_wick')}
        />
      )}

      {dragKind === 'cap' && (
        <GuideBeacon
          position={[BURNER_POS[0], 0.94, BURNER_POS[2]]}
          color="#ef4444"
          label={isTapMode ? 'Chạm lửa để đậy nắp' : 'Đậy nắp tắt lửa'}
          radius={0.5}
          labelOffsetY={0.62}
          labelOffsetX={0.16}
          onClick={tapHandler('burner_wick')}
        />
      )}

      {/* 4. TÍM: Khi cầm hoặc chọn Nhiệt kế / Giấy quỳ / Đũa khuấy */}
      {dragKind === 'measure' && (
        <GuideBeacon
          position={mouthPos}
          color="#a855f7"
          label={isTapMode ? 'Chạm bình để đo / thử pH' : 'Đo nhiệt độ / Thử pH / Khuấy'}
          radius={0.64}
          labelOffsetY={0.42}
          onClick={tapHandler('vessel_mouth')}
        />
      )}
    </group>
  );
}
