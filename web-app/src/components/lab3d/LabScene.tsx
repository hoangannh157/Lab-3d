import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { forwardRef, useCallback, useImperativeHandle, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { BenchSelection, Chemical, DragKind, GraphicsMode, VisualState } from '../../types/lab';
import { AlcoholBurner } from './AlcoholBurner';
import { Beaker, type VesselType, getVesselMouthHeight } from './Beaker';
import { DropZoneGuides } from './DropZoneGuides';
import { LabRoom3D } from './LabRoom3D';
import { LitmusStrips } from './LitmusStrips';
import { type BurnMetalId, MetalTongs } from './MetalTongs';
import { Particles } from './Particles';
import { ReagentContainers } from './ReagentContainers';
import { TestTubeRack } from './TestTubeRack';
import { Thermometer } from './Thermometer';
import { MAT_POS, TRIPOD_TOP_POS } from './dragPlane';

export interface LabSceneHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetCamera: () => void;
  setCameraPose: (
    pos: [number, number, number],
    target: [number, number, number]
  ) => void;
  triggerBottlePour: (chemicalId: string) => void;
}

interface LabSceneProps {
  visualState: VisualState;
  animatedProgress?: number;
  graphicsMode: GraphicsMode;
  vesselType: VesselType;
  vesselOnTripod: boolean;
  tongsVisible: boolean;
  tongsMetal: BurnMetalId;
  tongsInFlame: boolean;
  thermometerDipped: boolean;
  litmusActive: boolean;
  stirTrigger: number;
  paused: boolean;
  speedMultiplier: number;
  stagedChemicals: Chemical[];
  benchSelection: BenchSelection;
  onIgniteBurner: () => void;
  onSnuffBurner: () => void;
  onToggleLitmus: () => void;
  onUseDropper: () => void;
  onStir: () => void;
  onMoveVesselToTripod: (onTripod: boolean) => void;
  onWashVessel: () => void;
  onSetThermometerDipped: (dipped: boolean) => void;
  onSetTongsInFlame: (inFlame: boolean) => void;
  onDropMetalIntoVessel: (metalId: BurnMetalId) => void;
  onPickTube: (chemicalId: string, label: string) => void;
  onPourStagedChemical: (chemical: Chemical) => void;
  onMeasureTemp: () => void;
  onSelectBenchItem: (selection: BenchSelection) => void;
  onHoverChange: (label: string | null) => void;
}

const DEFAULT_CAM_POS: [number, number, number] = [0.0, 2.45, 6.15];
const DEFAULT_TARGET: [number, number, number] = [0.15, 0.65, 0.1];

function selectionToGuideKind(
  selection: BenchSelection,
  burnerOn: boolean
): DragKind {
  if (!selection) return null;
  if (selection.kind === 'bottle') return 'chemical';
  if (selection.kind === 'vessel') return 'vessel';
  if (selection.kind === 'tongs') return 'tongs';
  if (selection.kind === 'thermometer' || selection.kind === 'litmus') return 'measure';
  if (selection.kind === 'match') return 'match';
  if (selection.kind === 'cap') return 'cap';
  if (selection.kind === 'burner') return burnerOn ? 'cap' : 'match';
  return null;
}

export const LabScene = forwardRef<LabSceneHandle, LabSceneProps>(function LabScene(
  {
    visualState,
    animatedProgress,
    graphicsMode,
    vesselType,
    vesselOnTripod,
    tongsVisible,
    tongsMetal,
    tongsInFlame,
    thermometerDipped,
    litmusActive,
    stirTrigger,
    paused,
    speedMultiplier,
    stagedChemicals,
    benchSelection,
    onIgniteBurner,
    onSnuffBurner,
    onToggleLitmus,
    onUseDropper,
    onStir,
    onMoveVesselToTripod,
    onWashVessel,
    onSetThermometerDipped,
    onSetTongsInFlame,
    onDropMetalIntoVessel,
    onPickTube,
    onPourStagedChemical,
    onMeasureTemp,
    onSelectBenchItem,
    onHoverChange,
  },
  ref
) {
  const isHigh = graphicsMode === 'high';
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const [activeDragKind, setActiveDragKind] = useState<DragKind>(null);
  const [autoPourCmd, setAutoPourCmd] = useState<{ chemicalId: string; nonce: number } | null>(null);

  const vesselPosition: [number, number, number] = useMemo(
    () => (vesselOnTripod ? TRIPOD_TOP_POS : MAT_POS),
    [vesselOnTripod]
  );
  const vesselMouthHeight = getVesselMouthHeight(vesselType);

  // Khóa OrbitControls NGAY LẬP TỨC (đồng bộ) khi chạm vào bất kỳ vật thể 3D nào để camera không bao giờ cướp thao tác kéo
  const lockOrbit = useCallback((locked: boolean) => {
    if (controlsRef.current) {
      controlsRef.current.enabled = !locked;
    }
  }, []);

  const handleDragChange = useCallback(
    (kind: DragKind, label: string | null) => {
      setActiveDragKind(kind);
      if (controlsRef.current) {
        controlsRef.current.enabled = !kind;
      }
      if (kind && label) {
        onHoverChange(label);
      } else if (!kind) {
        onHoverChange(null);
      }
    },
    [onHoverChange]
  );

  // Luồng Chạm 1 Chọn -> Chạm 2 Thực Hiện (Tap-1 Select -> Tap-2 Execute)
  const handleTapVessel = useCallback(() => {
    if (benchSelection?.kind === 'bottle') {
      setAutoPourCmd({ chemicalId: benchSelection.chemical.id, nonce: Date.now() });
      onSelectBenchItem(null);
      return;
    }
    if (benchSelection?.kind === 'thermometer') {
      onSetThermometerDipped(true);
      onMeasureTemp();
      onSelectBenchItem(null);
      return;
    }
    if (benchSelection?.kind === 'litmus') {
      onToggleLitmus();
      onSelectBenchItem(null);
      return;
    }
    if (benchSelection?.kind === 'tongs') {
      onDropMetalIntoVessel(tongsMetal);
      onSelectBenchItem(null);
      return;
    }
    onSelectBenchItem({ kind: 'vessel' });
  }, [
    benchSelection,
    onDropMetalIntoVessel,
    onMeasureTemp,
    onSelectBenchItem,
    onSetThermometerDipped,
    onToggleLitmus,
    tongsMetal,
  ]);

  const handleTapBurner = useCallback(() => {
    if (benchSelection?.kind === 'vessel') {
      onMoveVesselToTripod(true);
      onSelectBenchItem(null);
      return;
    }
    if (benchSelection?.kind === 'match') {
      onIgniteBurner();
      onSelectBenchItem(null);
      return;
    }
    if (benchSelection?.kind === 'cap') {
      onSnuffBurner();
      onSelectBenchItem(null);
      return;
    }
    if (benchSelection?.kind === 'tongs') {
      onSetTongsInFlame(true);
      onSelectBenchItem(null);
      return;
    }
    onSelectBenchItem({ kind: 'burner' });
  }, [
    benchSelection,
    onIgniteBurner,
    onMoveVesselToTripod,
    onSelectBenchItem,
    onSetTongsInFlame,
    onSnuffBurner,
  ]);

  const handleTapDropZone = useCallback(
    (zone: 'vessel_mouth' | 'tripod' | 'mat' | 'wash' | 'burner_wick' | 'flame') => {
      if (zone === 'vessel_mouth') {
        handleTapVessel();
        return;
      }
      if (zone === 'tripod') {
        onMoveVesselToTripod(true);
        onSelectBenchItem(null);
        return;
      }
      if (zone === 'mat') {
        onMoveVesselToTripod(false);
        onSelectBenchItem(null);
        return;
      }
      if (zone === 'wash') {
        onWashVessel();
        onSelectBenchItem(null);
        return;
      }
      if (zone === 'flame') {
        onSetTongsInFlame(true);
        onSelectBenchItem(null);
        return;
      }
      if (zone === 'burner_wick') {
        if (benchSelection?.kind === 'cap' || (benchSelection?.kind === 'burner' && visualState.burnerOn)) {
          onSnuffBurner();
        } else {
          onIgniteBurner();
        }
        onSelectBenchItem(null);
      }
    },
    [
      benchSelection,
      handleTapVessel,
      onIgniteBurner,
      onMoveVesselToTripod,
      onSelectBenchItem,
      onSetTongsInFlame,
      onSnuffBurner,
      onWashVessel,
      visualState.burnerOn,
    ]
  );

  // Hiện chỉ dẫn 5 màu ngay khi học sinh ĐANG KÉO hoặc ĐANG CHỌN bất kỳ vật thể nào
  const effectiveGuideKind: DragKind =
    activeDragKind ?? selectionToGuideKind(benchSelection, visualState.burnerOn);
  const isTapMode = !activeDragKind && Boolean(benchSelection);

  const expectingVesselTap =
    !activeDragKind &&
    (benchSelection?.kind === 'bottle' ||
      benchSelection?.kind === 'thermometer' ||
      benchSelection?.kind === 'litmus' ||
      benchSelection?.kind === 'tongs');

  const expectingBurnerTap =
    !activeDragKind &&
    (benchSelection?.kind === 'vessel' ||
      benchSelection?.kind === 'match' ||
      benchSelection?.kind === 'cap' ||
      benchSelection?.kind === 'tongs');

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
      ctrl.object.position.set(...DEFAULT_CAM_POS);
      ctrl.target.set(...DEFAULT_TARGET);
      ctrl.update();
    },
    setCameraPose(pos, target) {
      const ctrl = controlsRef.current;
      if (!ctrl) return;
      ctrl.object.position.set(pos[0], pos[1], pos[2]);
      ctrl.target.set(target[0], target[1], target[2]);
      ctrl.update();
    },
    triggerBottlePour(chemicalId: string) {
      setAutoPourCmd({ chemicalId, nonce: Date.now() });
    },
  }));

  return (
    <Canvas
      shadows={isHigh}
      dpr={isHigh ? [1.5, 2] : 1}
      camera={{ position: DEFAULT_CAM_POS, fov: 39, near: 0.1, far: 50 }}
      gl={{
        antialias: isHigh,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.04,
      }}
      onPointerMissed={() => onSelectBenchItem(null)}
      className="h-full w-full touch-none"
    >
      <color attach="background" args={['#e8f0f7']} />
      <fog attach="fog" args={['#e8f0f7', 18, 34]} />

      <hemisphereLight args={['#ffffff', '#cbd5e1', isHigh ? 0.9 : 1.35]} />
      {/* 3-Point Studio Lighting: Warm Key + Cool Fill + Crisp Rim (Low-spec omits heavy 3rd directional & PMREM Env) */}
      <directionalLight
        position={[4.2, 6.2, 4.5]}
        intensity={isHigh ? 1.55 : 1.42}
        color="#fff6e5"
        castShadow={isHigh}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={16}
        shadow-camera-left={-4.5}
        shadow-camera-right={4.5}
        shadow-camera-top={4.5}
        shadow-camera-bottom={-4.5}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-4.0, 3.2, 2.0]} intensity={0.55} color="#cfe8ff" />
      {isHigh && (
        <directionalLight position={[0.4, 4.4, -4.2]} intensity={0.95} color="#e0f2fe" />
      )}

      {isHigh && (
        <Environment resolution={128} frames={1}>
          <Lightformer form="rect" intensity={2.4} color="#ffffff" position={[0, 5.2, 2.2]} rotation={[Math.PI / 2, 0, 0]} scale={[9, 4.5, 1]} />
          <Lightformer form="rect" intensity={1.6} color="#e0f2fe" position={[-5.2, 2.4, 1.2]} rotation={[0, Math.PI / 2, 0]} scale={[6, 3.2, 1]} />
          <Lightformer form="rect" intensity={1.5} color="#fef3c7" position={[5.2, 2.4, 1.8]} rotation={[0, -Math.PI / 2, 0]} scale={[6, 3.2, 1]} />
          <Lightformer form="ring" intensity={1.3} color="#ffffff" position={[0, 3.6, -4.6]} scale={[4, 4, 1]} />
        </Environment>
      )}

      <LabRoom3D graphicsMode={graphicsMode} variant="chemistry" />

      <Beaker
        vesselType={vesselType}
        vesselOnTripod={vesselOnTripod}
        visualState={visualState}
        graphicsMode={graphicsMode}
        stirTrigger={stirTrigger}
        paused={paused}
        speedMultiplier={speedMultiplier}
        isSelected={benchSelection?.kind === 'vessel'}
        expectingTapTarget={expectingVesselTap}
        onStir={onStir}
        onMoveToTripod={onMoveVesselToTripod}
        onWashVessel={onWashVessel}
        onTapVessel={handleTapVessel}
        onLockOrbit={lockOrbit}
        onHoverChange={onHoverChange}
        onDragChange={handleDragChange}
      />
      <Particles
        visualState={visualState}
        graphicsMode={graphicsMode}
        animatedProgress={animatedProgress}
        vesselPosition={vesselPosition}
      />
      <TestTubeRack
        graphicsMode={graphicsMode}
        vesselPosition={vesselPosition}
        onPickTube={onPickTube}
        onLockOrbit={lockOrbit}
        onHoverChange={onHoverChange}
        onDragChange={handleDragChange}
      />
      <AlcoholBurner
        burnerOn={visualState.burnerOn}
        graphicsMode={graphicsMode}
        selectedKind={
          benchSelection?.kind === 'burner' ||
          benchSelection?.kind === 'match' ||
          benchSelection?.kind === 'cap'
            ? benchSelection.kind
            : null
        }
        expectingBurnerTap={expectingBurnerTap}
        onIgniteBurner={onIgniteBurner}
        onSnuffBurner={onSnuffBurner}
        onTapBurner={handleTapBurner}
        onSelectMatch={() => onSelectBenchItem({ kind: 'match' })}
        onSelectCap={() => onSelectBenchItem({ kind: 'cap' })}
        onLockOrbit={lockOrbit}
        onHoverChange={onHoverChange}
        onDragChange={handleDragChange}
      />
      <Thermometer
        temperatureC={visualState.temperatureC}
        graphicsMode={graphicsMode}
        vesselPosition={vesselPosition}
        vesselMouthHeight={vesselMouthHeight}
        dipped={thermometerDipped}
        isSelected={benchSelection?.kind === 'thermometer'}
        onSetDipped={onSetThermometerDipped}
        onMeasureTemp={onMeasureTemp}
        onSelectThermometer={() => onSelectBenchItem({ kind: 'thermometer' })}
        onLockOrbit={lockOrbit}
        onHoverChange={onHoverChange}
        onDragChange={handleDragChange}
      />
      <LitmusStrips
        pH={visualState.pH}
        litmusActive={litmusActive}
        isSelected={benchSelection?.kind === 'litmus'}
        graphicsMode={graphicsMode}
        vesselPosition={vesselPosition}
        onToggleLitmus={onToggleLitmus}
        onUseDropper={onUseDropper}
        onSelectLitmus={() => onSelectBenchItem({ kind: 'litmus' })}
        onLockOrbit={lockOrbit}
        onHoverChange={onHoverChange}
        onDragChange={handleDragChange}
      />
      <ReagentContainers
        stagedChemicals={stagedChemicals}
        vesselPosition={vesselPosition}
        vesselMouthHeight={vesselMouthHeight}
        selectedBottleId={benchSelection?.kind === 'bottle' ? benchSelection.chemical.id : null}
        autoPourCmd={autoPourCmd}
        graphicsMode={graphicsMode}
        onPourChemical={onPourStagedChemical}
        onSelectBottle={(chem) => onSelectBenchItem({ kind: 'bottle', chemical: chem })}
        onLockOrbit={lockOrbit}
        onHoverChange={onHoverChange}
        onDragChange={handleDragChange}
      />
      <MetalTongs
        visible={tongsVisible}
        metalId={tongsMetal}
        inFlame={tongsInFlame}
        burnerOn={visualState.burnerOn}
        vesselPosition={vesselPosition}
        graphicsMode={graphicsMode}
        onSetInFlame={onSetTongsInFlame}
        onDropMetalIntoVessel={onDropMetalIntoVessel}
        onSelectTongs={() => onSelectBenchItem({ kind: 'tongs' })}
        onLockOrbit={lockOrbit}
        onHoverChange={onHoverChange}
        onDragChange={handleDragChange}
      />

      {/* Hệ thống chỉ dẫn vùng thả & chạm 2 bước 5 mã màu */}
      <DropZoneGuides
        dragKind={effectiveGuideKind}
        isTapMode={isTapMode}
        vesselPosition={vesselPosition}
        vesselMouthHeight={vesselMouthHeight}
        vesselOnTripod={vesselOnTripod}
        burnerOn={visualState.burnerOn}
        onTapZone={handleTapDropZone}
      />

      {/* Baked static shadow (frames=1) in High mode ONLY -> 0 per-frame shadow blur overhead */}
      {isHigh && (
        <ContactShadows
          frames={1}
          position={[0, 0.003, 0.1]}
          opacity={0.34}
          scale={9.2}
          blur={2.1}
          far={2.6}
          resolution={256}
        />
      )}

      {isHigh && (
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur luminanceThreshold={1.0} intensity={0.32} />
        </EffectComposer>
      )}

      {/* Automatically pauses camera rotation immediately while user drags any 3D lab object */}
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enabled={!activeDragKind}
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
});
