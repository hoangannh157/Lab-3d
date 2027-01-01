import { RoundedBox, Text } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  type ArchimedesResult,
  LIQUIDS,
  type LiquidId,
  MATERIALS,
  type MaterialId,
} from '../../engine/physicsEngine';
import type { GraphicsMode } from '../../types/lab';

interface ArchimedesLab3DProps {
  materialId: MaterialId;
  liquidId: LiquidId;
  placement: 'on_scale' | 'in_liquid';
  baseWaterVolumeCm3: number;
  result: ArchimedesResult;
  graphicsMode: GraphicsMode;
  onTogglePlacement: () => void;
  onHoverChange: (label: string | null) => void;
}

function createCylinderWallGeometry(): THREE.LatheGeometry {
  // Thành ống thủy tinh rỗng từ y=0.08 lên y=1.76 (tách riêng đế thủy tinh đặc để triệt tiêu 100% Z-fighting & sọc phản xạ đáy)
  const pts = [
    new THREE.Vector2(0.46, 0.08),
    new THREE.Vector2(0.46, 1.72),
    new THREE.Vector2(0.5, 1.76),
    new THREE.Vector2(0.43, 1.76),
    new THREE.Vector2(0.42, 0.08),
  ];
  const g = new THREE.LatheGeometry(pts, 48);
  g.computeVertexNormals();
  return g;
}

const CYL_X = 0.68;
const SCALE_X = -1.08;
const BLOCK_SIZE = 0.34;
const CYL_MAX_VOL = 350;
const CYL_INNER_H = 1.52;
// Nâng đáy cột nước lên +0.045 so với đáy trong bình (0.10) và thu bán kính 0.388 (< 0.42) để triệt tiêu 100% Z-fighting
const LIQUID_BOTTOM_Y = 0.145;
const LIQUID_RADIUS = 0.388;
const TICK_VOLUMES = [50, 100, 150, 200, 250, 300];

export function ArchimedesLab3D({
  materialId,
  liquidId,
  placement,
  baseWaterVolumeCm3,
  result,
  graphicsMode,
  onTogglePlacement,
  onHoverChange,
}: ArchimedesLab3DProps) {
  const isHigh = graphicsMode === 'high';
  const matSpec = MATERIALS[materialId];
  const liqSpec = LIQUIDS[liquidId];
  const cylGeo = useMemo(() => createCylinderWallGeometry(), []);

  const blockRef = useRef<THREE.Group>(null);
  const liquidRef = useRef<THREE.Mesh>(null);
  const meniscusRef = useRef<THREE.Mesh>(null);
  const stringRef = useRef<THREE.Mesh>(null);
  const clockRef = useRef(0);

  const displayedVolume =
    placement === 'in_liquid' ? result.waterLevelCm3 : baseWaterVolumeCm3;
  const targetLiquidHeight = Math.max(0.15, (displayedVolume / CYL_MAX_VOL) * CYL_INNER_H);
  const liquidSurfaceY = LIQUID_BOTTOM_Y + targetLiquidHeight;

  const targetBlockX = placement === 'on_scale' ? SCALE_X : CYL_X;
  const targetBlockY =
    placement === 'on_scale'
      ? 0.36 + BLOCK_SIZE / 2
      : result.floats
        ? liquidSurfaceY + BLOCK_SIZE * (0.5 - result.submergedFraction)
        : Math.max(LIQUID_BOTTOM_Y + 0.06 + BLOCK_SIZE / 2, liquidSurfaceY - 0.42);

  useFrame((_, delta) => {
    clockRef.current += delta;
    const k = Math.min(1, delta * 7.5);

    if (liquidRef.current) {
      liquidRef.current.scale.y = THREE.MathUtils.lerp(
        liquidRef.current.scale.y,
        targetLiquidHeight,
        k
      );
      liquidRef.current.position.y = LIQUID_BOTTOM_Y + liquidRef.current.scale.y / 2;
      if (meniscusRef.current) {
        meniscusRef.current.position.y = LIQUID_BOTTOM_Y + liquidRef.current.scale.y;
      }
    }

    if (blockRef.current) {
      const bob =
        placement === 'in_liquid' && result.floats
          ? Math.sin(clockRef.current * 2.6) * 0.018
          : 0;
      blockRef.current.position.x = THREE.MathUtils.lerp(
        blockRef.current.position.x,
        targetBlockX,
        k
      );
      blockRef.current.position.y = THREE.MathUtils.lerp(
        blockRef.current.position.y,
        targetBlockY + bob,
        k
      );
    }

    if (stringRef.current && blockRef.current) {
      const hookY = 2.24;
      const topOfBlockY = blockRef.current.position.y + BLOCK_SIZE / 2;
      const showString =
        placement === 'in_liquid' && Math.abs(blockRef.current.position.x - CYL_X) < 0.25;
      stringRef.current.visible = showString;
      if (showString) {
        const len = Math.max(0.05, hookY - topOfBlockY);
        stringRef.current.scale.y = len;
        stringRef.current.position.y = topOfBlockY + len / 2;
      }
    }
  });

  const scaleMainText = placement === 'on_scale' ? `${result.massG.toFixed(1)} g` : '0.0 g';
  const scaleSubText =
    placement === 'on_scale' ? `P = ${result.weightN.toFixed(2)} N` : 'Đặt vật để cân';
  const dynMainText =
    placement === 'in_liquid'
      ? `${result.springScaleReadingN.toFixed(2)} N`
      : `${result.weightN.toFixed(2)} N`;

  return (
    <group>
      {/* Left: Beveled Electronic Digital Scale with Razor-Sharp SDF <Text> */}
      <group
        position={[SCALE_X, 0, 0.15]}
        onClick={(e) => {
          e.stopPropagation();
          if (placement !== 'on_scale') onTogglePlacement();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
          onHoverChange('Cân điện tử — Bấm để đặt vật lên bàn cân đo khối lượng m');
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'default';
          onHoverChange(null);
        }}
      >
        <RoundedBox
          args={[1.18, 0.28, 1.12]}
          radius={0.045}
          smoothness={4}
          position={[0, 0.16, 0]}
          castShadow={isHigh}
          receiveShadow={isHigh}
        >
          <meshStandardMaterial color="#f1f5f9" roughness={0.32} metalness={0.08} />
        </RoundedBox>
        {[
          [-0.46, 0.02, -0.44],
          [0.46, 0.02, -0.44],
          [-0.46, 0.02, 0.44],
          [0.46, 0.02, 0.44],
        ].map(([fx, fy, fz], i) => (
          <mesh key={i} position={[fx, fy, fz]}>
            <cylinderGeometry args={[0.05, 0.055, 0.04, 14]} />
            <meshStandardMaterial color="#1e293b" roughness={0.85} />
          </mesh>
        ))}
        {/* Glossy Brushed Stainless Weighing Pan */}
        <mesh position={[0, 0.325, -0.05]} castShadow={isHigh}>
          <cylinderGeometry args={[0.42, 0.44, 0.055, 40]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
        </mesh>

        {/* Recessed OLED Bezel + SDF Vector Text (Zero aliasing at any zoom) */}
        <RoundedBox args={[0.94, 0.24, 0.04]} radius={0.02} smoothness={3} position={[0, 0.16, 0.555]}>
          <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.4} />
        </RoundedBox>
        <mesh position={[0, 0.16, 0.577]}>
          <planeGeometry args={[0.88, 0.205]} />
          <meshBasicMaterial color="#071c17" />
        </mesh>
        <Text
          position={[0.38, 0.19, 0.581]}
          fontSize={0.088}
          color="#34d399"
          anchorX="right"
          anchorY="middle"
          fontWeight={800}
        >
          {scaleMainText}
        </Text>
        <Text
          position={[-0.38, 0.105, 0.581]}
          fontSize={0.042}
          color="#a7f3d0"
          anchorX="left"
          anchorY="middle"
          fontWeight={600}
        >
          {scaleSubText}
        </Text>
      </group>

      {/* Center-Right: Brushed Steel Stand + Slender Digital Dynamometer (SDF Text) + Borosilicate Cylinder */}
      <group position={[CYL_X, 0, 0.1]}>
        <RoundedBox
          args={[0.52, 0.1, 0.72]}
          radius={0.03}
          smoothness={3}
          position={[0.78, 0.05, -0.15]}
          castShadow={isHigh}
        >
          <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.3} />
        </RoundedBox>
        <mesh position={[0.78, 1.48, -0.15]} castShadow={isHigh}>
          <cylinderGeometry args={[0.036, 0.036, 2.95, 22]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.16} />
        </mesh>
        <mesh position={[0.38, 2.78, -0.04]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.026, 0.026, 0.9, 16]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} />
        </mesh>

        {/* Slender Lab Digital Dynamometer with SDF Text */}
        <group position={[0, 2.48, 0]}>
          <mesh position={[0, 0.24, 0]}>
            <cylinderGeometry args={[0.045, 0.055, 0.12, 16]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.18} />
          </mesh>
          <RoundedBox args={[0.56, 0.34, 0.14]} radius={0.035} smoothness={4} castShadow={isHigh}>
            <meshStandardMaterial color="#0f172a" roughness={0.34} metalness={0.45} />
          </RoundedBox>
          <mesh position={[0, 0, 0.072]}>
            <planeGeometry args={[0.49, 0.26]} />
            <meshBasicMaterial color="#071c17" />
          </mesh>
          <Text
            position={[0.2, 0.04, 0.076]}
            fontSize={0.095}
            color="#34d399"
            anchorX="right"
            anchorY="middle"
            fontWeight={800}
          >
            {dynMainText}
          </Text>
          {placement === 'in_liquid' ? (
            <group position={[-0.21, -0.068, 0.076]}>
              <Text fontSize={0.048} color="#a7f3d0" anchorX="left" anchorY="middle" fontWeight={700}>
                F
              </Text>
              <Text
                position={[0.029, -0.014, 0]}
                fontSize={0.031}
                color="#a7f3d0"
                anchorX="left"
                anchorY="middle"
                fontWeight={700}
              >
                A
              </Text>
              <Text
                position={[0.058, 0, 0]}
                fontSize={0.046}
                color="#a7f3d0"
                anchorX="left"
                anchorY="middle"
                fontWeight={600}
              >
                {`= ${result.buoyantForceN.toFixed(2)} N`}
              </Text>
            </group>
          ) : (
            <Text
              position={[-0.21, -0.07, 0.076]}
              fontSize={0.045}
              color="#a7f3d0"
              anchorX="left"
              anchorY="middle"
              fontWeight={600}
            >
              Chờ nhúng vật
            </Text>
          )}
          <mesh position={[0, -0.21, 0]}>
            <cylinderGeometry args={[0.022, 0.018, 0.09, 12]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} />
          </mesh>
        </group>

        {/* Thin Steel Wire */}
        <mesh ref={stringRef} position={[0, 1.5, 0]} visible={false}>
          <cylinderGeometry args={[0.009, 0.009, 1, 8]} />
          <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.22} />
        </mesh>

        {/* Graduated Glass Cylinder with SDF Scale Labels */}
        <group
          onClick={(e) => {
            e.stopPropagation();
            if (placement !== 'in_liquid') onTogglePlacement();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
            onHoverChange(
              `Bình chia độ (${liqSpec.nameVi}) — Mực nước: ${displayedVolume.toFixed(1)} ml (Bấm để nhúng vật)`
            );
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'default';
            onHoverChange(null);
          }}
        >
          {/* Inner Liquid Column (inset -0.032 from wall & +0.045 above floor -> ZERO Z-fighting) */}
          <mesh ref={liquidRef} position={[0, 0.58, 0]} scale={[1, 0.9, 1]} renderOrder={1}>
            <cylinderGeometry args={[LIQUID_RADIUS, LIQUID_RADIUS, 1, 40]} />
            <meshPhysicalMaterial
              color={liqSpec.colorHex}
              transparent
              opacity={0.4}
              roughness={0.05}
              ior={1.333}
              depthWrite={false}
            />
          </mesh>
          {/* Meniscus Ring */}
          <mesh ref={meniscusRef} position={[0, 1.04, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={2}>
            <torusGeometry args={[LIQUID_RADIUS - 0.002, 0.009, 10, 40]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.62} roughness={0.05} />
          </mesh>

          {/* Crisp Tick Bars + Vector SDF <Text> for 100 ml / 200 ml / 300 ml */}
          {TICK_VOLUMES.map((vol) => {
            const y = LIQUID_BOTTOM_Y + (vol / CYL_MAX_VOL) * CYL_INNER_H;
            const isHundred = vol % 100 === 0;
            return (
              <group key={vol} position={[0, y, 0.47]}>
                <mesh position={[-0.04, 0, 0]}>
                  <boxGeometry args={[isHundred ? 0.14 : 0.08, isHundred ? 0.009 : 0.006, 0.004]} />
                  <meshBasicMaterial color={isHundred ? '#0f172a' : '#475569'} />
                </mesh>
                {isHundred && (
                  <Text
                    position={[0.06, 0, 0.003]}
                    fontSize={0.062}
                    color="#0f172a"
                    anchorX="left"
                    anchorY="middle"
                    fontWeight={800}
                  >
                    {`${vol} ml`}
                  </Text>
                )}
              </group>
            );
          })}

          {/* Solid Glass Cylinder Base Foot (separates bottom cleanly -> ZERO Z-fighting stripes) */}
          <mesh position={[0, 0.04, 0]}>
            <cylinderGeometry args={[0.52, 0.56, 0.08, 48]} />
            <meshPhysicalMaterial
              color="#dcecf7"
              transparent
              opacity={0.72}
              roughness={0.14}
              ior={1.5}
              clearcoat={0.8}
            />
          </mesh>

          {/* Crystal-Clear Glass Wall (Sharp MeshPhysicalMaterial, ZERO pixelation, castShadow=false) */}
          <mesh geometry={cylGeo} renderOrder={3}>
            <meshPhysicalMaterial
              color="#f4faff"
              transparent
              opacity={0.16}
              roughness={0.04}
              metalness={0.05}
              clearcoat={1}
              clearcoatRoughness={0.04}
              depthWrite={false}
              side={THREE.FrontSide}
            />
          </mesh>
        </group>
      </group>

      {/* Glossy Beveled Material Block */}
      <group
        ref={blockRef}
        position={[targetBlockX, targetBlockY, 0.1]}
        onClick={(e) => {
          e.stopPropagation();
          onTogglePlacement();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
          onHoverChange(
            `${matSpec.nameVi} (V = ${result.volumeCm3} cm³, m = ${result.massG} g) — Bấm để ${
              placement === 'on_scale' ? 'nhúng vào bình nước' : 'đưa lên cân điện tử'
            }`
          );
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'default';
          onHoverChange(null);
        }}
      >
        <RoundedBox
          args={[BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE]}
          radius={0.028}
          smoothness={3}
          castShadow={isHigh}
          renderOrder={2}
        >
          <meshStandardMaterial
            color={materialId === 'aluminum' ? '#94a3b8' : matSpec.colorHex}
            roughness={materialId === 'wood' ? 0.65 : 0.22}
            metalness={materialId === 'wood' ? 0.06 : 0.82}
            envMapIntensity={1.35}
          />
        </RoundedBox>
        {/* Subtle dark engraved calibration band around block so it stands out sharply inside water */}
        <mesh position={[0, 0, 0]} renderOrder={2}>
          <boxGeometry args={[BLOCK_SIZE + 0.006, 0.032, BLOCK_SIZE + 0.006]} />
          <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh position={[0, BLOCK_SIZE / 2 + 0.032, 0]}>
          <torusGeometry args={[0.036, 0.011, 8, 16]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.92} roughness={0.15} />
        </mesh>
      </group>
    </group>
  );
}
