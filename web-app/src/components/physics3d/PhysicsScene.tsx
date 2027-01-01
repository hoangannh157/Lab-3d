import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type {
  ArchimedesResult,
  CircuitMode,
  CircuitResult,
  LensResult,
  LiquidId,
  MaterialId,
  PhysicsLabId,
  ReflectionResult,
  RefractionResult,
  SpringResult,
} from '../../engine/physicsEngine';
import type { GraphicsMode } from '../../types/lab';
import { LabRoom3D } from '../lab3d/LabRoom3D';
import { ArchimedesLab3D } from './ArchimedesLab3D';
import { CircuitLab3D } from './CircuitLab3D';
import { OpticsLab3D } from './OpticsLab3D';
import { ReflectionLab3D } from './ReflectionLab3D';
import { SpringLab3D } from './SpringLab3D';

export interface PhysicsSceneHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetCamera: () => void;
}

export interface PhysicsSceneProps {
  activeLabId: PhysicsLabId;
  graphicsMode: GraphicsMode;
  // Lab 1
  massesGrams: number[];
  l0Cm: number;
  maxLimitN: number;
  springResult: SpringResult;
  onAddWeight: (grams: number) => void;
  onRemoveLastWeight: () => void;
  // Lab 2
  reflectionResult: ReflectionResult;
  // Lab 3
  materialId: MaterialId;
  liquidId: LiquidId;
  archimedesPlacement: 'on_scale' | 'in_liquid';
  baseWaterVolumeCm3: number;
  archimedesResult: ArchimedesResult;
  onToggleArchimedesPlacement: () => void;
  // Lab 4
  voltageV: number;
  switchClosed: boolean;
  circuitMode: CircuitMode;
  r1Ohm: number;
  r2Ohm: number;
  rheostatOhm: number;
  circuitResult: CircuitResult;
  onToggleSwitch: () => void;
  // Lab 5
  opticsSubMode: 'refraction' | 'lens';
  refractionResult: RefractionResult;
  n1: number;
  n2: number;
  lensResult: LensResult;
  screenDistanceCm: number;
  // Shared
  onHoverChange: (label: string | null) => void;
}

// Khung camera tối ưu riêng cho từng bài Vật lí (nằm gọn trong phòng lab 360° maxDistance = 6.6)
const LAB_CAMERA_PRESETS: Record<
  PhysicsLabId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  spring_dynamometer: { pos: [0.3, 2.45, 6.2], target: [-0.15, 1.15, 0.1] },
  light_reflection: { pos: [0.0, 3.6, 5.2], target: [0.0, 0.25, 0.32] },
  density_archimedes: { pos: [0.4, 2.65, 6.35], target: [0.0, 1.24, 0.1] },
  ohm_circuit: { pos: [0.55, 2.6, 5.95], target: [0.0, 0.72, 0.1] },
  refraction_lens: { pos: [0.0, 3.65, 5.25], target: [0.0, 0.24, 0.22] },
};

function LabCameraSync({
  activeLabId,
  controlsRef,
}: {
  activeLabId: PhysicsLabId;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}) {
  const { camera } = useThree();
  useEffect(() => {
    const preset = LAB_CAMERA_PRESETS[activeLabId];
    camera.position.set(...preset.pos);
    if (controlsRef.current) {
      controlsRef.current.target.set(...preset.target);
      controlsRef.current.update();
    } else {
      camera.lookAt(...preset.target);
    }
  }, [activeLabId, camera, controlsRef]);
  return null;
}

const DEFAULT_CAM_POS: [number, number, number] = [0.4, 2.65, 6.35];
const DEFAULT_TARGET: [number, number, number] = [0.0, 1.24, 0.1];

export const PhysicsScene = forwardRef<PhysicsSceneHandle, PhysicsSceneProps>(
  function PhysicsScene(props, ref) {
    const isHigh = props.graphicsMode === 'high';
    const controlsRef = useRef<OrbitControlsImpl>(null);

    useImperativeHandle(ref, () => ({
      zoomIn() {
        const ctrl = controlsRef.current;
        if (!ctrl) return;
        ctrl.object.position.lerp(ctrl.target, 0.18);
        ctrl.update();
      },
      zoomOut() {
        const ctrl = controlsRef.current;
        if (!ctrl) return;
        const offset = ctrl.object.position.clone().sub(ctrl.target);
        offset.multiplyScalar(1.22);
        if (offset.length() <= 6.6) {
          ctrl.object.position.copy(ctrl.target).add(offset);
          ctrl.update();
        }
      },
      resetCamera() {
        const ctrl = controlsRef.current;
        if (!ctrl) return;
        const preset = LAB_CAMERA_PRESETS[props.activeLabId];
        ctrl.object.position.set(...preset.pos);
        ctrl.target.set(...preset.target);
        ctrl.update();
      },
    }));

    return (
      <Canvas
        shadows={isHigh}
        dpr={isHigh ? [1.5, 2] : 1}
        camera={{ position: DEFAULT_CAM_POS, fov: 40, near: 0.1, far: 50 }}
        gl={{
          antialias: isHigh,
          preserveDrawingBuffer: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        className="h-full w-full"
      >
        <color attach="background" args={['#e8f0f7']} />
        <fog attach="fog" args={['#e8f0f7', 18, 34]} />

        <hemisphereLight args={['#ffffff', '#cbd5e1', isHigh ? 0.88 : 1.32]} />
        {/* 3-Point Studio Lighting: Warm Key + Cool Fill + Crisp Rim */}
        <directionalLight
          position={[4.5, 6.5, 4.8]}
          intensity={isHigh ? 1.55 : 1.42}
          color="#fff6e5"
          castShadow={isHigh}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-near={1}
          shadow-camera-far={16}
          shadow-camera-left={-4.8}
          shadow-camera-right={4.8}
          shadow-camera-top={4.8}
          shadow-camera-bottom={-4.8}
          shadow-bias={-0.0005}
        />
        <directionalLight position={[-4.2, 3.4, 2.2]} intensity={0.55} color="#cfe8ff" />
        {isHigh && (
          <directionalLight position={[0.4, 4.5, -4.4]} intensity={0.95} color="#e0f2fe" />
        )}

        {isHigh && (
          <Environment resolution={128} frames={1}>
            <Lightformer
              form="rect"
              intensity={2.4}
              color="#ffffff"
              position={[0, 5.4, 2.2]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={[9, 4.5, 1]}
            />
            <Lightformer
              form="rect"
              intensity={1.65}
              color="#e0f2fe"
              position={[-5.2, 2.5, 1.2]}
              rotation={[0, Math.PI / 2, 0]}
              scale={[6, 3.2, 1]}
            />
            <Lightformer
              form="rect"
              intensity={1.45}
              color="#fef3c7"
              position={[5.2, 2.5, 1.8]}
              rotation={[0, -Math.PI / 2, 0]}
              scale={[6, 3.2, 1]}
            />
            <Lightformer
              form="ring"
              intensity={1.3}
              color="#ffffff"
              position={[0, 3.8, -4.6]}
              scale={[4, 4, 1]}
            />
          </Environment>
        )}

        <LabRoom3D graphicsMode={props.graphicsMode} variant="physics" />
        <LabCameraSync activeLabId={props.activeLabId} controlsRef={controlsRef} />

        {props.activeLabId === 'spring_dynamometer' && (
          <SpringLab3D
            massesGrams={props.massesGrams}
            l0Cm={props.l0Cm}
            maxLimitN={props.maxLimitN}
            result={props.springResult}
            graphicsMode={props.graphicsMode}
            onAddWeight={props.onAddWeight}
            onRemoveLastWeight={props.onRemoveLastWeight}
            onHoverChange={props.onHoverChange}
          />
        )}

        {props.activeLabId === 'light_reflection' && (
          <ReflectionLab3D
            result={props.reflectionResult}
            graphicsMode={props.graphicsMode}
            onHoverChange={props.onHoverChange}
          />
        )}

        {props.activeLabId === 'density_archimedes' && (
          <ArchimedesLab3D
            materialId={props.materialId}
            liquidId={props.liquidId}
            placement={props.archimedesPlacement}
            baseWaterVolumeCm3={props.baseWaterVolumeCm3}
            result={props.archimedesResult}
            graphicsMode={props.graphicsMode}
            onTogglePlacement={props.onToggleArchimedesPlacement}
            onHoverChange={props.onHoverChange}
          />
        )}

        {props.activeLabId === 'ohm_circuit' && (
          <CircuitLab3D
            voltageV={props.voltageV}
            switchClosed={props.switchClosed}
            circuitMode={props.circuitMode}
            r1Ohm={props.r1Ohm}
            r2Ohm={props.r2Ohm}
            rheostatOhm={props.rheostatOhm}
            result={props.circuitResult}
            graphicsMode={props.graphicsMode}
            onToggleSwitch={props.onToggleSwitch}
            onHoverChange={props.onHoverChange}
          />
        )}

        {props.activeLabId === 'refraction_lens' && (
          <OpticsLab3D
            subMode={props.opticsSubMode}
            refractionResult={props.refractionResult}
            n1={props.n1}
            n2={props.n2}
            lensResult={props.lensResult}
            screenDistanceCm={props.screenDistanceCm}
            graphicsMode={props.graphicsMode}
            onHoverChange={props.onHoverChange}
          />
        )}

        {isHigh && (
          <ContactShadows
            frames={1}
            position={[0, 0.005, 0.1]}
            opacity={0.28}
            scale={11.5}
            blur={2.4}
            far={2.6}
            resolution={256}
          />
        )}

        {isHigh && (
          <EffectComposer multisampling={4}>
            <Bloom mipmapBlur luminanceThreshold={1.0} intensity={0.35} />
          </EffectComposer>
        )}

        <OrbitControls
          ref={controlsRef}
          makeDefault
          target={DEFAULT_TARGET}
          enablePan={false}
          minDistance={2.2}
          maxDistance={6.6}
          minPolarAngle={0.22}
          maxPolarAngle={Math.PI / 2 - 0.06}
          enableDamping
          dampingFactor={0.07}
        />
      </Canvas>
    );
  }
);
