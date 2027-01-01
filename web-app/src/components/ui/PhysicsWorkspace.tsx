import {
  AlertTriangle,
  ArrowRight,
  Atom,
  BookOpen,
  Bot,
  Compass,
  FileDown,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RotateCcw,
  RotateCw,
  Save,
  Table2,
  Trash2,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  type CircuitMode,
  LIQUIDS,
  type LiquidId,
  MATERIALS,
  type MaterialId,
  PHYSICS_LABS,
  type PhysicsLabId,
  solveConvergingLens,
  solveDensityArchimedes,
  solveLightReflection,
  solveOhmCircuit,
  solveRefraction,
  solveSpringDynamometer,
} from '../../engine/physicsEngine';
import {
  type AiExplanationResponse,
  requestPhysicsExplanation,
  submitExperimentSession,
} from '../../services/api';
import { type SgkFigureEntry, findSgkFigureForKey } from '../../data/sgkFigures';
import type { GraphicsMode } from '../../types/lab';
import { PhysicsScene, type PhysicsSceneHandle } from '../physics3d/PhysicsScene';
import { FormattedAiText } from './FormattedAiText';
import { MathFormula } from './MathFormula';
import type { PrintableReportData } from './PrintableLabReport';
import { SgkReferenceModal } from './SgkReferenceModal';

export interface PhysicsLiveSnapshot {
  activeLabId: PhysicsLabId;
  springWeightN: number;
  springOverLimit: boolean;
  reflectedAngleDeg: number;
  materialId: MaterialId;
  archimedesPlacement: 'on_scale' | 'in_liquid';
  archimedesDensityKgM3: number;
  circuitSwitchClosed: boolean;
  circuitCurrentA: number;
  circuitOvercurrent: boolean;
}

interface PhysicsWorkspaceProps {
  activeLabId: PhysicsLabId;
  onSelectLab: (labId: PhysicsLabId) => void;
  graphicsMode: GraphicsMode;
  onTelemetryChange?: (snapshot: PhysicsLiveSnapshot) => void;
  onOpenRealWorld?: () => void;
  onExportReport?: (report: Omit<PrintableReportData, 'snapshotDataUrl' | 'generatedAt'>) => void;
}

interface MeasurementRow {
  id: string;
  cols: string[];
}

export function PhysicsWorkspace({
  activeLabId,
  graphicsMode,
  onTelemetryChange,
  onOpenRealWorld,
  onExportReport,
}: PhysicsWorkspaceProps) {
  const sceneRef = useRef<PhysicsSceneHandle>(null);
  const sessionStartRef = useRef<number>(Date.now());
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [leftCollapsed, setLeftCollapsed] = useState(() =>
    typeof window !== 'undefined'
      ? window.innerWidth < 1024 || window.innerHeight < 520
      : false
  );
  const [rightCollapsed, setRightCollapsed] = useState(() =>
    typeof window !== 'undefined'
      ? window.innerWidth < 1024 || window.innerHeight < 520
      : false
  );

  // Lab 1 (KHTN 6): Spring Dynamometer
  const [massesGrams, setMassesGrams] = useState<number[]>([100, 100]);
  const l0Cm = 10.0;
  const maxLimitN = 5.0;

  // Lab 2 (KHTN 7): Light Reflection
  const [reflectionAngle, setReflectionAngle] = useState<number>(35);

  // Lab 3 (KHTN 8): Density & Archimedes
  const [materialId, setMaterialId] = useState<MaterialId>('aluminum');
  const [liquidId, setLiquidId] = useState<LiquidId>('water');
  const [archimedesPlacement, setArchimedesPlacement] = useState<'on_scale' | 'in_liquid'>('in_liquid');
  const baseWaterVolumeCm3 = 200;

  // Lab 4 (KHTN 9): Ohm's Law & Circuit
  const [voltageV, setVoltageV] = useState<number>(6.0);
  const [switchClosed, setSwitchClosed] = useState<boolean>(true);
  const [circuitMode, setCircuitMode] = useState<CircuitMode>('series');
  const [r1Ohm, setR1Ohm] = useState<number>(10);
  const [r2Ohm, setR2Ohm] = useState<number>(20);
  const [rheostatOhm, setRheostatOhm] = useState<number>(0);

  // Lab 5 (KHTN 9): Refraction & Converging Lens
  const [opticsSubMode, setOpticsSubMode] = useState<'refraction' | 'lens'>('refraction');
  const [refractionAngle, setRefractionAngle] = useState<number>(40);
  const [n1, setN1] = useState<number>(1.0);
  const [n2, setN2] = useState<number>(1.5);
  const [focalLengthCm, setFocalLengthCm] = useState<number>(12);
  const [objectDistanceCm, setObjectDistanceCm] = useState<number>(24);
  const [screenDistanceCm, setScreenDistanceCm] = useState<number>(24);

  // Measurement logs per lab
  const [tables, setTables] = useState<Record<PhysicsLabId, MeasurementRow[]>>({
    spring_dynamometer: [],
    light_reflection: [],
    density_archimedes: [],
    ohm_circuit: [],
    refraction_lens: [],
  });

  // AI Explanation, Save Session & SGK Reference Figure Modal
  const [aiExplanation, setAiExplanation] = useState<AiExplanationResponse | null>(null);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [sgkModalFigure, setSgkModalFigure] = useState<SgkFigureEntry | null>(null);
  const activeSgkFigure = useMemo(() => findSgkFigureForKey(activeLabId), [activeLabId]);

  const activeLab = useMemo(
    () => PHYSICS_LABS.find((l) => l.id === activeLabId) ?? PHYSICS_LABS[0],
    [activeLabId]
  );

  // Deterministic Physics Calculations
  const springResult = useMemo(
    () => solveSpringDynamometer({ massesGrams, l0Cm, maxLimitN }),
    [massesGrams]
  );
  const reflectionResult = useMemo(
    () => solveLightReflection({ incidentAngleDeg: reflectionAngle }),
    [reflectionAngle]
  );
  const archimedesResult = useMemo(
    () => solveDensityArchimedes({ materialId, liquidId, baseWaterVolumeCm3 }),
    [materialId, liquidId]
  );
  const circuitResult = useMemo(
    () =>
      solveOhmCircuit({
        voltageV,
        switchClosed,
        circuitMode,
        r1Ohm,
        r2Ohm,
        rheostatOhm,
      }),
    [voltageV, switchClosed, circuitMode, r1Ohm, r2Ohm, rheostatOhm]
  );
  const refractionResult = useMemo(
    () => solveRefraction({ incidentAngleDeg: refractionAngle, n1, n2 }),
    [refractionAngle, n1, n2]
  );
  const lensResult = useMemo(
    () => solveConvergingLens({ focalLengthCm, objectDistanceCm }),
    [focalLengthCm, objectDistanceCm]
  );

  useEffect(() => {
    onTelemetryChange?.({
      activeLabId,
      springWeightN: springResult.weightN,
      springOverLimit: springResult.overLimit,
      reflectedAngleDeg: reflectionResult.reflectedAngleDeg,
      materialId,
      archimedesPlacement,
      archimedesDensityKgM3: archimedesResult.densityKgM3,
      circuitSwitchClosed: switchClosed,
      circuitCurrentA: circuitResult.currentA,
      circuitOvercurrent: circuitResult.overcurrentWarning,
    });
  }, [
    onTelemetryChange,
    activeLabId,
    springResult.weightN,
    springResult.overLimit,
    reflectionResult.reflectedAngleDeg,
    materialId,
    archimedesPlacement,
    archimedesResult.densityKgM3,
    switchClosed,
    circuitResult.currentA,
    circuitResult.overcurrentWarning,
  ]);

  useEffect(() => {
    setAiExplanation(null);
    setSaveStatus(null);
  }, [activeLabId]);

  const handleRecordRow = () => {
    let cols: string[] = [];
    if (activeLabId === 'spring_dynamometer') {
      cols = [
        `${springResult.totalMassG} g`,
        `${springResult.lengthCm.toFixed(1)} cm`,
        `${springResult.deltaLCm.toFixed(1)} cm`,
        `${springResult.weightN.toFixed(2)} N`,
      ];
    } else if (activeLabId === 'light_reflection') {
      cols = [
        `${reflectionResult.incidentAngleDeg.toFixed(1)}°`,
        `${reflectionResult.reflectedAngleDeg.toFixed(1)}°`,
        `${reflectionResult.angleBetweenRaysDeg.toFixed(1)}°`,
      ];
    } else if (activeLabId === 'density_archimedes') {
      cols = [
        MATERIALS[materialId].nameVi.replace('Khối ', ''),
        `${archimedesResult.massG} g`,
        `${archimedesResult.submergedVolumeCm3} cm³`,
        `${archimedesResult.buoyantForceN.toFixed(2)} N`,
      ];
    } else if (activeLabId === 'ohm_circuit') {
      cols = [
        `${voltageV.toFixed(1)} V`,
        `${circuitResult.rTotalOhm.toFixed(1)} Ω`,
        `${circuitResult.currentA.toFixed(3)} A`,
        `${circuitResult.powerW.toFixed(2)} W`,
      ];
    } else if (opticsSubMode === 'refraction') {
      cols = [
        `${n1}→${n2}`,
        `i=${refractionResult.incidentAngleDeg}°`,
        refractionResult.totalInternalReflection
          ? 'PXTP!'
          : `r=${refractionResult.refractedAngleDeg?.toFixed(1)}°`,
      ];
    } else {
      cols = [
        `f=${focalLengthCm}`,
        `d=${objectDistanceCm}`,
        lensResult.imageDistanceCm !== null ? `d'=${lensResult.imageDistanceCm.toFixed(1)}` : '∞',
      ];
    }

    setTables((prev) => ({
      ...prev,
      [activeLabId]: [
        ...prev[activeLabId].slice(-7),
        { id: `${Date.now()}_${Math.random()}`, cols },
      ],
    }));
  };

  const handleClearTable = () => {
    setTables((prev) => ({ ...prev, [activeLabId]: [] }));
  };

  const buildCurrentContext = (): { context: Record<string, unknown>; question: string } => {
    if (activeLabId === 'spring_dynamometer') {
      return {
        context: {
          masses_g: massesGrams,
          total_mass_g: springResult.totalMassG,
          weight_N: springResult.weightN,
          l0_cm: l0Cm,
          length_cm: springResult.lengthCm,
          delta_l_cm: springResult.deltaLCm,
          over_limit: springResult.overLimit,
        },
        question: `Giải thích mối liên hệ giữa khối lượng ${springResult.totalMassG} g, trọng lượng ${springResult.weightN} N và độ dãn lò xo ${springResult.deltaLCm} cm theo SGK KHTN 6.`,
      };
    }
    if (activeLabId === 'light_reflection') {
      return {
        context: {
          incident_angle_deg: reflectionResult.incidentAngleDeg,
          reflected_angle_deg: reflectionResult.reflectedAngleDeg,
          angle_between_rays_deg: reflectionResult.angleBetweenRaysDeg,
        },
        question: `Giải thích định luật phản xạ ánh sáng khi góc tới i = ${reflectionResult.incidentAngleDeg}° tạo góc phản xạ i' = ${reflectionResult.reflectedAngleDeg}° theo SGK KHTN 7.`,
      };
    }
    if (activeLabId === 'density_archimedes') {
      return {
        context: {
          material: MATERIALS[materialId].nameVi,
          density_kg_m3: archimedesResult.densityKgM3,
          liquid: LIQUIDS[liquidId].nameVi,
          liquid_density_kg_m3: archimedesResult.liquidDensityKgM3,
          floats: archimedesResult.floats,
          submerged_volume_cm3: archimedesResult.submergedVolumeCm3,
          weight_N: archimedesResult.weightN,
          buoyant_force_N: archimedesResult.buoyantForceN,
          spring_scale_N: archimedesResult.springScaleReadingN,
        },
        question: `Giải thích khối lượng riêng và lực đẩy Archimedes khi nhúng ${MATERIALS[materialId].nameVi} (D = ${archimedesResult.densityKgM3} kg/m³) vào ${LIQUIDS[liquidId].nameVi}, thu được F_A = ${archimedesResult.buoyantForceN} N theo SGK KHTN 8.`,
      };
    }
    if (activeLabId === 'ohm_circuit') {
      return {
        context: {
          circuit_mode: circuitMode,
          voltage_V: voltageV,
          switch_closed: switchClosed,
          R1_ohm: r1Ohm,
          R2_ohm: r2Ohm,
          Rb_ohm: rheostatOhm,
          R_total_ohm: circuitResult.rTotalOhm,
          current_A: circuitResult.currentA,
          power_W: circuitResult.powerW,
        },
        question: `Giải thích định luật Ohm và mạch điện ${circuitMode} khi U = ${voltageV} V, Rtđ = ${circuitResult.rTotalOhm} Ω, cường độ dòng điện I = ${circuitResult.currentA} A theo SGK KHTN 9.`,
      };
    }
    if (opticsSubMode === 'refraction') {
      return {
        context: {
          sub_mode: 'refraction',
          n1,
          n2,
          incident_angle_deg: refractionResult.incidentAngleDeg,
          refracted_angle_deg: refractionResult.refractedAngleDeg,
          critical_angle_deg: refractionResult.criticalAngleDeg,
          total_internal_reflection: refractionResult.totalInternalReflection,
        },
        question: refractionResult.totalInternalReflection
          ? `Giải thích hiện tượng phản xạ toàn phần khi ánh sáng đi từ môi trường n1 = ${n1} sang n2 = ${n2} với góc tới i = ${refractionResult.incidentAngleDeg}° (vượt góc tới hạn ${refractionResult.criticalAngleDeg}°) theo SGK KHTN 9.`
          : `Giải thích hiện tượng khúc xạ ánh sáng khi tia sáng đi từ n1 = ${n1} sang n2 = ${n2} với góc tới i = ${refractionResult.incidentAngleDeg}° cho góc khúc xạ r = ${refractionResult.refractedAngleDeg}° theo SGK KHTN 9.`,
      };
    }
    return {
      context: {
        sub_mode: 'converging_lens',
        focal_length_cm: focalLengthCm,
        object_distance_cm: objectDistanceCm,
        image_distance_cm: lensResult.imageDistanceCm,
        image_type: lensResult.imageType,
        magnification: lensResult.magnification,
      },
      question: `Giải thích sự tạo ảnh qua thấu kính hội tụ tiêu cự f = ${focalLengthCm} cm khi đặt vật ở d = ${objectDistanceCm} cm theo SGK KHTN 9.`,
    };
  };

  const handleAskAi = async () => {
    setAiLoading(true);
    try {
      const { context, question } = buildCurrentContext();
      const res = await requestPhysicsExplanation({
        labId: activeLab.id,
        labTitle: activeLab.titleVi,
        grade: activeLab.grade,
        sgkRef: activeLab.sgkRef,
        physicsContext: context,
        question,
      });
      setAiExplanation(res);
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveSession = async () => {
    const durationSeconds = Math.max(
      1,
      Math.round((Date.now() - sessionStartRef.current) / 1000)
    );
    const violationCount =
      (activeLabId === 'spring_dynamometer' && springResult.overLimit ? 1 : 0) +
      (activeLabId === 'ohm_circuit' && circuitResult.overcurrentWarning ? 1 : 0);
    try {
      const res = await submitExperimentSession({
        class_code: `KHTN${activeLab.grade}_PHYSICS`,
        student_alias: 'HS_GUEST_01',
        experiment_id: `phys_${activeLab.id}`,
        safety_violation_count: violationCount,
        fsm_score: Math.min(100, 70 + tables[activeLabId].length * 10),
        quiz_score: 100,
        duration_seconds: durationSeconds,
      });
      setSaveStatus(`Đã lưu phiên Vật lí (${res.storage}) • ${durationSeconds}s`);
    } catch {
      setSaveStatus('Backend chưa chạy trên port 8000 — dữ liệu giữ tạm tại trình duyệt');
    }
  };

  const tableHeaders: Record<PhysicsLabId, string[]> = {
    spring_dynamometer: ['m', 'l', 'Δl', 'P'],
    light_reflection: ['i', "i'", '2i'],
    density_archimedes: ['Vật', 'm', 'V chìm', 'Fₐ'],
    ohm_circuit: ['U', 'Rtđ', 'I', 'P'],
    refraction_lens: opticsSubMode === 'refraction' ? ['n₁→n₂', 'Góc tới', 'Kết quả'] : ['f', 'd', "d'"],
  };

  const contextualHint: Record<PhysicsLabId, string> = {
    spring_dynamometer:
      'KHTN 6: Bấm quả nặng trên khay (50g–500g) để treo lên lò xo, hoặc bấm móc treo để tháo quả cuối; kéo chuột xoay 360°.',
    light_reflection:
      'KHTN 7: Kéo thanh trượt Góc tới (i) bên trái để xoay đèn laser đỏ và kiểm chứng định luật phản xạ i\' = i.',
    density_archimedes:
      'KHTN 8: Bấm trực tiếp vào khối vật liệu, cân điện tử hoặc bình chia độ để cân khối lượng m và đo lực đẩy Archimedes.',
    ohm_circuit:
      'KHTN 9: Bấm trực tiếp vào Khóa K trên mạch để đóng/ngắt điện; chỉnh U, R₁, R₂ và biến trở để đọc kim Ampe kế & Vôn kế.',
    refraction_lens:
      opticsSubMode === 'refraction'
        ? 'KHTN 9: Chỉnh góc tới i và chiết suất n₁, n₂ bên trái để quan sát khúc xạ tia laser đỏ & hiện tượng phản xạ toàn phần.'
        : 'KHTN 9: Kéo tiêu cự f, khoảng cách vật d và vị trí màn chắn bên trái để thu ảnh thật ngược chiều sắc nét qua thấu kính.',
  };

  const hasWarning =
    (activeLabId === 'spring_dynamometer' && springResult.overLimit) ||
    (activeLabId === 'ohm_circuit' && circuitResult.overcurrentWarning);

  const handleExportPhysicsPdf = () => {
    let metrics: { label: string; value: string }[] = [];
    let phenomenonVi = '';
    if (activeLabId === 'spring_dynamometer') {
      metrics = [
        { label: 'Tổng khối lượng (m)', value: `${springResult.totalMassG} g` },
        { label: 'Trọng lượng (P)', value: `${springResult.weightN.toFixed(2)} N` },
        { label: 'Độ biến dạng (Δl)', value: `${springResult.deltaLCm.toFixed(1)} cm` },
      ];
      phenomenonVi = `Treo tổng khối lượng ${springResult.totalMassG} g tạo trọng lượng P = ${springResult.weightN.toFixed(
        2
      )} N làm lò xo dãn Δl = ${springResult.deltaLCm.toFixed(1)} cm (chiều dài l = ${springResult.lengthCm.toFixed(1)} cm).`;
    } else if (activeLabId === 'light_reflection') {
      metrics = [
        { label: 'Góc tới (i)', value: `${reflectionResult.incidentAngleDeg.toFixed(1)}°` },
        { label: "Góc phản xạ (i')", value: `${reflectionResult.reflectedAngleDeg.toFixed(1)}°` },
        { label: 'Góc hợp 2 tia', value: `${reflectionResult.angleBetweenRaysDeg.toFixed(1)}°` },
      ];
      phenomenonVi = `Chiếu tia sáng tới mặt gương phẳng dưới góc tới i = ${reflectionResult.incidentAngleDeg.toFixed(
        1
      )}° cho tia phản xạ nằm trong mặt phẳng tới với góc phản xạ i' = ${reflectionResult.reflectedAngleDeg.toFixed(1)}°.`;
    } else if (activeLabId === 'density_archimedes') {
      metrics = [
        { label: 'Khối lượng (m)', value: `${archimedesResult.massG} g` },
        { label: 'KLR (D = m/V)', value: `${archimedesResult.densityKgM3} kg/m³` },
        { label: 'Lực đẩy (Fₐ)', value: `${archimedesResult.buoyantForceN.toFixed(2)} N` },
      ];
      phenomenonVi = `Đo ${MATERIALS[materialId].nameVi} trong ${LIQUIDS[liquidId].nameVi}: m = ${archimedesResult.massG} g, V chìm = ${archimedesResult.submergedVolumeCm3} cm³, lực đẩy Archimedes Fₐ = ${archimedesResult.buoyantForceN.toFixed(2)} N, số chỉ lực kế F₁ = ${archimedesResult.springScaleReadingN.toFixed(2)} N.`;
    } else if (activeLabId === 'ohm_circuit') {
      metrics = [
        { label: 'Tổng trở toàn mạch', value: `${circuitResult.rTotalOhm.toFixed(2)} Ω` },
        { label: 'Cường độ dòng điện (I)', value: `${circuitResult.currentA.toFixed(3)} A` },
        { label: 'Công suất tiêu thụ (P)', value: `${circuitResult.powerW.toFixed(2)} W` },
      ];
      phenomenonVi = `Mạch điện ${circuitMode} ở hiệu điện thế nguồn U = ${voltageV.toFixed(
        1
      )} V, R₁ = ${r1Ohm} Ω, R₂ = ${r2Ohm} Ω, biến trở ${rheostatOhm} Ω tạo dòng điện I = ${circuitResult.currentA.toFixed(3)} A.`;
    } else {
      metrics =
        opticsSubMode === 'refraction'
          ? [
              { label: 'Chiết suất', value: `${n1} → ${n2}` },
              { label: 'Góc tới (i)', value: `${refractionResult.incidentAngleDeg.toFixed(1)}°` },
              {
                label: 'Góc khúc xạ (r)',
                value: refractionResult.totalInternalReflection
                  ? 'Phản xạ toàn phần'
                  : `${refractionResult.refractedAngleDeg?.toFixed(2)}°`,
              },
            ]
          : [
              { label: 'Tiêu cự (f)', value: `${focalLengthCm} cm` },
              { label: 'Khoảng cách vật (d)', value: `${objectDistanceCm} cm` },
              {
                label: "Vị trí ảnh (d')",
                value:
                  lensResult.imageDistanceCm !== null
                    ? `${lensResult.imageDistanceCm.toFixed(1)} cm`
                    : '∞',
              },
            ];
      phenomenonVi =
        opticsSubMode === 'refraction'
          ? refractionResult.totalInternalReflection
            ? `Góc tới i = ${refractionResult.incidentAngleDeg}° vượt góc tới hạn iₜₕ = ${refractionResult.criticalAngleDeg}° gây phản xạ toàn phần.`
            : `Tia sáng khúc xạ từ n₁ = ${n1} sang n₂ = ${n2} với góc khúc xạ r = ${refractionResult.refractedAngleDeg?.toFixed(2)}°.`
          : `Thấu kính hội tụ f = ${focalLengthCm} cm với vật ở d = ${objectDistanceCm} cm tạo ${
              lensResult.imageType === 'real_inverted' ? 'ảnh thật ngược chiều' : 'ảnh ảo cùng chiều'
            }.`;
    }

    onExportReport?.({
      subject: 'physics',
      titleVi: activeLab.titleVi,
      subtitleVi: `Phòng Lab Vật lí 3D • KHTN lớp ${activeLab.grade}`,
      sgkRef: activeLab.sgkRef,
      formulaMode: 'math',
      formulaLatex: activeLab.formulaLatex,
      metrics,
      tableHeaders: tableHeaders[activeLabId],
      tableRows: tables[activeLabId].map((r) => r.cols),
      phenomenonVi,
      safetyAlertVi: hasWarning
        ? 'Cảnh báo vượt ngưỡng đo an toàn trong quá trình thí nghiệm — cần điều chỉnh về giới hạn cho phép.'
        : 'Các thông số đo đạc nằm trong giới hạn an toàn của dụng cụ thí nghiệm.',
      aiExplanationVi: aiExplanation?.explanation_vi,
      aiCitations: aiExplanation?.sgk_citations,
    });
  };

  return (
    <main className="relative min-h-0 flex-1 overflow-hidden bg-[#dde8f4]">
      <PhysicsScene
        ref={sceneRef}
        activeLabId={activeLabId}
        graphicsMode={graphicsMode}
        massesGrams={massesGrams}
        l0Cm={l0Cm}
        maxLimitN={maxLimitN}
        springResult={springResult}
        onAddWeight={(g) => setMassesGrams((prev) => [...prev, g])}
        onRemoveLastWeight={() => setMassesGrams((prev) => prev.slice(0, -1))}
        reflectionResult={reflectionResult}
        materialId={materialId}
        liquidId={liquidId}
        archimedesPlacement={archimedesPlacement}
        baseWaterVolumeCm3={baseWaterVolumeCm3}
        archimedesResult={archimedesResult}
        onToggleArchimedesPlacement={() =>
          setArchimedesPlacement((p) => (p === 'on_scale' ? 'in_liquid' : 'on_scale'))
        }
        voltageV={voltageV}
        switchClosed={switchClosed}
        circuitMode={circuitMode}
        r1Ohm={r1Ohm}
        r2Ohm={r2Ohm}
        rheostatOhm={rheostatOhm}
        circuitResult={circuitResult}
        onToggleSwitch={() => setSwitchClosed((s) => !s)}
        opticsSubMode={opticsSubMode}
        refractionResult={refractionResult}
        n1={n1}
        n2={n2}
        lensResult={lensResult}
        screenDistanceCm={screenDistanceCm}
        onHoverChange={setHoverLabel}
      />

      {/* LEFT FLOATING PANEL: Collapsible Active Lab Controls */}
      {leftCollapsed ? (
        <button
          type="button"
          onClick={() => setLeftCollapsed(false)}
          className="absolute left-3 top-3 z-20 flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/94 px-3 py-2 text-xs font-bold text-slate-900 shadow-md backdrop-blur-md hover:bg-slate-100 cursor-pointer [@media(max-height:520px)]:left-2 [@media(max-height:520px)]:top-2 [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1.5 [@media(max-height:520px)]:text-[11px]"
          title="Mở bảng điều khiển thí nghiệm"
        >
          <PanelLeftOpen className="h-4 w-4 text-amber-400" />
          <span>Điều khiển</span>
        </button>
      ) : (
      <aside className="absolute bottom-3 left-3 top-3 z-20 flex w-[268px] max-w-[86vw] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white/94 text-slate-900 shadow-lg backdrop-blur-md">
        <div className="border-b border-slate-200 px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-orange-700">
              <Atom className="h-4 w-4" />
              <span>Điều khiển</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-orange-800">
                KHTN {activeLab.grade}
              </span>
              <button
                type="button"
                onClick={() => setLeftCollapsed(true)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                title="Thu gọn bảng điều khiển"
                aria-label="Thu gọn bảng điều khiển"
              >
                <PanelLeftClose className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <h2 className="mt-1 text-xs font-bold leading-snug text-slate-900">
            {activeLab.titleVi}
          </h2>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-1.5">
            <p className="text-[10.5px] text-blue-700">{activeLab.sgkRef}</p>
            {activeSgkFigure && (
              <button
                type="button"
                data-testid="physics-sgk-figure-btn"
                onClick={() => setSgkModalFigure(activeSgkFigure)}
                className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10.5px] font-bold text-blue-800 hover:bg-blue-100 cursor-pointer"
              >
                <BookOpen className="h-3 w-3 text-blue-600" />
                <span>Xem hình SGK (tr. {activeSgkFigure.printed_page})</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto px-3.5 py-3">
          {/* ACTIVE LAB CONTROLS */}
          {activeLabId === 'spring_dynamometer' && (
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-blue-700">Treo quả nặng lên lò xo</div>
              <div className="grid grid-cols-2 gap-1.5">
                {[50, 100, 200, 500].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setMassesGrams((prev) => [...prev, g])}
                    className="flex items-center justify-center gap-1 rounded-lg border border-orange-200 bg-amber-50 py-1.5 text-xs font-semibold text-orange-800 hover:bg-amber-100 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>+{g} g</span>
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setMassesGrams((prev) => prev.slice(0, -1))}
                  disabled={massesGrams.length === 0}
                  className="flex-1 rounded-lg border border-slate-300 bg-slate-100 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
                >
                  Tháo quả cuối
                </button>
                <button
                  type="button"
                  onClick={() => setMassesGrams([])}
                  className="flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-200 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>0 g</span>
                </button>
              </div>
              <div className="rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600">
                Đang treo:{' '}
                <span className="font-mono text-orange-700">
                  {massesGrams.length > 0 ? massesGrams.map((g) => `${g}g`).join(' + ') : 'Chưa treo'}
                </span>
              </div>
            </div>
          )}

          {activeLabId === 'light_reflection' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-blue-700">Góc tới (i)</span>
                <span className="font-mono font-bold text-orange-700">{reflectionAngle}°</span>
              </div>
              <input
                type="range"
                aria-label="Góc tới i"
                min={0}
                max={85}
                step={1}
                value={reflectionAngle}
                onChange={(e) => setReflectionAngle(Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
              <div className="grid grid-cols-4 gap-1">
                {[0, 30, 45, 60].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => setReflectionAngle(deg)}
                    className="rounded-lg border border-slate-300 bg-slate-100 py-1 text-xs font-mono hover:border-amber-400 cursor-pointer"
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeLabId === 'density_archimedes' && (
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-blue-700">1. Chọn khối vật liệu</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(MATERIALS) as MaterialId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMaterialId(id)}
                    className={`rounded-lg border px-2 py-1.5 text-left text-[11px] font-medium transition-all cursor-pointer ${
                      materialId === id
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {MATERIALS[id].nameVi}
                  </button>
                ))}
              </div>

              <div className="text-xs font-bold text-blue-700">2. Chọn chất lỏng</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(LIQUIDS) as LiquidId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setLiquidId(id)}
                    className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                      liquidId === id
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    {LIQUIDS[id].nameVi}
                  </button>
                ))}
              </div>

              <div className="text-xs font-bold text-blue-700">3. Thao tác đo</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setArchimedesPlacement('on_scale')}
                  className={`rounded-lg border py-1.5 text-xs font-semibold cursor-pointer ${
                    archimedesPlacement === 'on_scale'
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-slate-100 text-slate-600'
                  }`}
                >
                  Đặt lên cân
                </button>
                <button
                  type="button"
                  onClick={() => setArchimedesPlacement('in_liquid')}
                  className={`rounded-lg border py-1.5 text-xs font-semibold cursor-pointer ${
                    archimedesPlacement === 'in_liquid'
                      ? 'border-sky-400 bg-blue-50 text-slate-900'
                      : 'border-slate-200 bg-slate-100 text-slate-600'
                  }`}
                >
                  Nhúng vào bình
                </button>
              </div>
            </div>
          )}

          {activeLabId === 'ohm_circuit' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-700">Khóa K (Mạch điện)</span>
                <button
                  type="button"
                  onClick={() => setSwitchClosed((s) => !s)}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                    switchClosed
                      ? 'bg-emerald-500/25 text-emerald-800 ring-1 ring-emerald-400/50'
                      : 'bg-rose-50 text-rose-900 ring-1 ring-rose-400/40'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>{switchClosed ? 'ĐANG ĐÓNG' : 'ĐANG MỞ'}</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['single', '1 Điện trở'],
                    ['series', 'Nối tiếp'],
                    ['parallel', 'Song song'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setCircuitMode(mode)}
                    className={`rounded-lg border py-1 text-[11px] font-semibold cursor-pointer ${
                      circuitMode === mode
                        ? 'border-orange-600 bg-orange-600 text-white'
                        : 'border-slate-200 bg-slate-100 text-slate-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div>
                <div className="flex justify-between text-[11px]">
                  <span>Hiệu điện thế nguồn U</span>
                  <span className="font-mono text-orange-700">{voltageV.toFixed(1)} V</span>
                </div>
                <input
                  type="range"
                  aria-label="Hiệu điện thế nguồn U"
                  min={0}
                  max={12}
                  step={0.5}
                  value={voltageV}
                  onChange={(e) => setVoltageV(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px]">
                  <span>Điện trở R₁</span>
                  <span className="font-mono text-blue-700">{r1Ohm} Ω</span>
                </div>
                <input
                  type="range"
                  aria-label="Điện trở R1"
                  min={2}
                  max={30}
                  step={1}
                  value={r1Ohm}
                  onChange={(e) => setR1Ohm(Number(e.target.value))}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>

              {circuitMode !== 'single' && (
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span>Điện trở R₂</span>
                    <span className="font-mono text-emerald-700">{r2Ohm} Ω</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Điện trở R2"
                    min={2}
                    max={30}
                    step={1}
                    value={r2Ohm}
                    onChange={(e) => setR2Ohm(Number(e.target.value))}
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                </div>
              )}

              <div>
                <div className="flex justify-between text-[11px]">
                  <span>
                    Biến trở con chạy R<sub>b</sub>
                  </span>
                  <span className="font-mono text-rose-700">{rheostatOhm} Ω</span>
                </div>
                <input
                  type="range"
                  aria-label="Biến trở con chạy Rb"
                  min={0}
                  max={30}
                  step={1}
                  value={rheostatOhm}
                  onChange={(e) => setRheostatOhm(Number(e.target.value))}
                  className="w-full accent-rose-400 cursor-pointer"
                />
              </div>
            </div>
          )}

          {activeLabId === 'refraction_lens' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setOpticsSubMode('refraction')}
                  className={`rounded-lg border py-1.5 text-xs font-semibold cursor-pointer ${
                    opticsSubMode === 'refraction'
                      ? 'border-orange-600 bg-orange-600 text-white'
                      : 'border-slate-200 bg-slate-100 text-slate-600'
                  }`}
                >
                  Khúc xạ & PXTP
                </button>
                <button
                  type="button"
                  onClick={() => setOpticsSubMode('lens')}
                  className={`rounded-lg border py-1.5 text-xs font-semibold cursor-pointer ${
                    opticsSubMode === 'lens'
                      ? 'border-sky-400 bg-blue-50 text-slate-900'
                      : 'border-slate-200 bg-slate-100 text-slate-600'
                  }`}
                >
                  Thấu kính hội tụ
                </button>
              </div>

              {opticsSubMode === 'refraction' ? (
                <>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setN1(1.0);
                        setN2(1.5);
                        setRefractionAngle(40);
                      }}
                      className="rounded-lg border border-slate-300 bg-slate-100 py-1 text-[10px] hover:border-sky-400 cursor-pointer"
                    >
                      Không khí → Thủy tinh
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setN1(1.5);
                        setN2(1.0);
                        setRefractionAngle(50);
                      }}
                      className="rounded-lg border border-amber-200 bg-amber-50 py-1 text-[10px] text-orange-800 hover:bg-amber-100 cursor-pointer"
                    >
                      Thủy tinh → KK (PXTP)
                    </button>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px]">
                      <span>Góc tới i</span>
                      <span className="font-mono text-orange-700">{refractionAngle}°</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={85}
                      step={1}
                      value={refractionAngle}
                      onChange={(e) => setRefractionAngle(Number(e.target.value))}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>
                  <div className="space-y-2 text-[11px]">
                    <label className="block space-y-1">
                      <span className="text-slate-500">n₁ (môi trường tới)</span>
                      <select
                        value={n1}
                        onChange={(e) => setN1(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value={1.0}>Không khí (1.00)</option>
                        <option value={1.333}>Nước (1.333)</option>
                        <option value={1.5}>Thủy tinh (1.50)</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-slate-500">n₂ (môi trường khúc xạ)</span>
                      <select
                        value={n2}
                        onChange={(e) => setN2(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value={1.0}>Không khí (1.00)</option>
                        <option value={1.333}>Nước (1.333)</option>
                        <option value={1.5}>Thủy tinh (1.50)</option>
                      </select>
                    </label>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <div className="flex justify-between text-[11px]">
                      <span>Tiêu cự thấu kính f</span>
                      <span className="font-mono text-blue-700">{focalLengthCm} cm</span>
                    </div>
                    <input
                      type="range"
                      min={6}
                      max={20}
                      step={1}
                      value={focalLengthCm}
                      onChange={(e) => setFocalLengthCm(Number(e.target.value))}
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px]">
                      <span>Khoảng cách vật d</span>
                      <span className="font-mono text-emerald-700">{objectDistanceCm} cm</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={45}
                      step={1}
                      value={objectDistanceCm}
                      onChange={(e) => setObjectDistanceCm(Number(e.target.value))}
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px]">
                      <span>Vị trí màn chắn</span>
                      <span className="font-mono text-orange-700">{screenDistanceCm} cm</span>
                    </div>
                    <input
                      type="range"
                      min={8}
                      max={46}
                      step={1}
                      value={screenDistanceCm}
                      onChange={(e) => setScreenDistanceCm(Number(e.target.value))}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>
                  {lensResult.imageDistanceCm !== null && lensResult.imageType === 'real_inverted' && (
                    <button
                      type="button"
                      onClick={() =>
                        setScreenDistanceCm(Math.min(46, Math.max(8, Math.round(lensResult.imageDistanceCm!))))
                      }
                      className="w-full rounded-lg border border-emerald-300 bg-emerald-50 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                    >
                      Tự động kéo màn đến d&apos; = {lensResult.imageDistanceCm.toFixed(1)} cm
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </aside>
      )}

      {/* FLOATING 3D CAMERA PILL */}
      <div
        className={`absolute top-5 z-20 hidden flex-col items-center gap-1.5 rounded-2xl border border-slate-200 bg-white/92 p-1.5 shadow-sm backdrop-blur-md xl:flex ${
          rightCollapsed ? 'right-4 top-14' : 'right-[296px]'
        }`}
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-xl text-amber-400" title="Kéo chuột để xoay 360°">
          <Compass className="h-4 w-4" />
        </div>
        <button
          type="button"
          onClick={() => sceneRef.current?.zoomIn()}
          className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-800 hover:bg-slate-200 cursor-pointer"
          title="Phóng to"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => sceneRef.current?.zoomOut()}
          className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-800 hover:bg-slate-200 cursor-pointer"
          title="Thu nhỏ"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => sceneRef.current?.resetCamera()}
          className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-800 hover:bg-slate-200 cursor-pointer"
          title="Đặt lại góc nhìn 3D"
        >
          <RotateCw className="h-4 w-4" />
        </button>
      </div>

      {/* RIGHT FLOATING PANEL: Collapsible Formulas, Live Metrics, Measurement Table, AI RAG SGK & PDF Export */}
      {rightCollapsed ? (
        <button
          type="button"
          onClick={() => setRightCollapsed(false)}
          className="absolute right-3 top-3 z-20 flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/94 px-3 py-2 text-xs font-bold text-slate-900 shadow-md backdrop-blur-md hover:bg-slate-100 cursor-pointer"
          title="Mở bảng kết quả đo & công thức"
        >
          <PanelRightOpen className="h-4 w-4 text-sky-400" />
          <span>Số liệu &amp; AI</span>
        </button>
      ) : (
      <aside className="absolute bottom-3 right-3 top-3 z-20 flex w-[280px] max-w-[88vw] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white/94 text-slate-900 shadow-lg backdrop-blur-md">
        <div className="border-b border-slate-200 px-3 py-2.5">
          <div className="flex items-center justify-between gap-1">
            <span className="truncate text-[11px] font-bold uppercase tracking-wider text-blue-700">
              KẾT QUẢ &amp; CÔNG THỨC
            </span>
            <div className="flex shrink-0 items-center gap-1">
              <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-700">
                Deterministic
              </span>
              <button
                type="button"
                onClick={() => setRightCollapsed(true)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                title="Thu gọn bảng kết quả để xem 3D toàn màn hình"
                aria-label="Thu gọn bảng kết quả đo"
              >
                <PanelRightClose className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="mt-0.5 text-[10.5px] text-slate-500">{activeLab.sgkRef}</div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3">
          {/* KaTeX Formula Card — auto-scaled so formulas never wrap awkwardly */}
          <div className="overflow-x-auto rounded-xl border border-blue-200 bg-slate-50 px-2.5 py-2.5 text-center text-slate-900">
            <div className="inline-block min-w-full whitespace-nowrap">
              <MathFormula latex={activeLab.formulaLatex} className="text-[12px]" />
            </div>
          </div>

          {/* Over-limit / Overcurrent Safety Warning */}
          {hasWarning && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>
                {activeLabId === 'spring_dynamometer'
                  ? `CẢNH BÁO VƯỢT GHĐ (${maxLimitN} N)! Lực treo ${springResult.weightN.toFixed(
                      2
                    )} N có thể làm biến dạng vĩnh viễn lò xo.`
                  : `CẢNH BÁO QUÁ DÒNG! Cường độ I = ${circuitResult.currentA.toFixed(
                      2
                    )} A vượt ngưỡng an toàn 2.5 A. Hãy giảm U hoặc tăng biến trở!`}
              </span>
            </div>
          )}

          {/* Live Numeric Cards per Lab */}
          {activeLabId === 'spring_dynamometer' && (
            <div className="grid grid-cols-2 gap-2">
              <MetricBox label="Tổng khối lượng (m)" value={`${springResult.totalMassG} g`} />
              <MetricBox label="Trọng lượng (P)" value={`${springResult.weightN.toFixed(2)} N`} accent="text-orange-700" />
              <MetricBox label="Chiều dài (l)" value={`${springResult.lengthCm.toFixed(1)} cm`} />
              <MetricBox label="Độ biến dạng (Δl)" value={`${springResult.deltaLCm.toFixed(1)} cm`} accent="text-emerald-700" />
            </div>
          )}

          {activeLabId === 'light_reflection' && (
            <div className="grid grid-cols-2 gap-2">
              <MetricBox label="Góc tới (i)" value={`${reflectionResult.incidentAngleDeg.toFixed(1)}°`} accent="text-rose-700" />
              <MetricBox label="Góc phản xạ (i')" value={`${reflectionResult.reflectedAngleDeg.toFixed(1)}°`} accent="text-orange-700" />
              <MetricBox label="Góc hợp 2 tia (2i)" value={`${reflectionResult.angleBetweenRaysDeg.toFixed(1)}°`} />
              <MetricBox label="Góc hợp mặt gương" value={`${reflectionResult.grazingAngleDeg.toFixed(1)}°`} />
            </div>
          )}

          {activeLabId === 'density_archimedes' && (
            <div className="grid grid-cols-2 gap-2">
              <MetricBox label="Khối lượng (m)" value={`${archimedesResult.massG} g`} />
              <MetricBox label="KLR (D = m/V)" value={`${archimedesResult.densityKgM3} kg/m³`} accent="text-blue-700" />
              <MetricBox label="Mực nước (V₂)" value={`${archimedesPlacement === 'in_liquid' ? archimedesResult.waterLevelCm3 : baseWaterVolumeCm3} cm³`} />
              <MetricBox label="Lực đẩy (Fₐ)" value={`${archimedesResult.buoyantForceN.toFixed(2)} N`} accent="text-blue-700" />
              <MetricBox label="Lực kế (F₁)" value={`${archimedesResult.springScaleReadingN.toFixed(2)} N`} />
              <MetricBox
                label="Trạng thái"
                value={
                  archimedesResult.floats
                    ? `Nổi (${Math.round(archimedesResult.submergedFraction * 100)}% chìm)`
                    : 'Chìm hoàn toàn'
                }
                accent={archimedesResult.floats ? 'text-emerald-700' : 'text-orange-700'}
              />
            </div>
          )}

          {activeLabId === 'ohm_circuit' && (
            <div className="grid grid-cols-2 gap-2">
              <MetricBox label="Điện trở tải" value={`${circuitResult.rLoadOhm.toFixed(2)} Ω`} />
              <MetricBox label="Tổng trở toàn mạch" value={`${circuitResult.rTotalOhm.toFixed(2)} Ω`} />
              <MetricBox label="Cường độ (I)" value={`${circuitResult.currentA.toFixed(3)} A`} accent="text-orange-700" />
              <MetricBox label="Công suất (P)" value={`${circuitResult.powerW.toFixed(2)} W`} accent="text-emerald-700" />
              <MetricBox label="U₁ / U₂" value={`${circuitResult.u1V.toFixed(1)}V / ${circuitResult.u2V.toFixed(1)}V`} />
              <MetricBox label="I₁ / I₂" value={`${circuitResult.i1A.toFixed(2)}A / ${circuitResult.i2A.toFixed(2)}A`} />
            </div>
          )}

          {activeLabId === 'refraction_lens' && opticsSubMode === 'refraction' && (
            <div className="grid grid-cols-2 gap-2">
              <MetricBox label="Góc tới (i)" value={`${refractionResult.incidentAngleDeg.toFixed(1)}°`} accent="text-rose-700" />
              <MetricBox
                label="Góc khúc xạ (r)"
                value={
                  refractionResult.totalInternalReflection
                    ? 'PX Toàn phần!'
                    : `${refractionResult.refractedAngleDeg?.toFixed(2)}°`
                }
                accent={refractionResult.totalInternalReflection ? 'text-orange-700' : 'text-emerald-700'}
              />
              <MetricBox
                label="Góc tới hạn (iₜₕ)"
                value={
                  refractionResult.criticalAngleDeg !== null
                    ? `${refractionResult.criticalAngleDeg.toFixed(1)}°`
                    : 'Không có (n₁ ≤ n₂)'
                }
              />
              <MetricBox label="Chiết suất" value={`${n1} → ${n2}`} />
            </div>
          )}

          {activeLabId === 'refraction_lens' && opticsSubMode === 'lens' && (
            <div className="grid grid-cols-2 gap-2">
              <MetricBox
                label="Vị trí ảnh (d')"
                value={
                  lensResult.imageDistanceCm !== null
                    ? `${lensResult.imageDistanceCm.toFixed(1)} cm`
                    : 'Ở vô cực (∞)'
                }
                accent="text-emerald-700"
              />
              <MetricBox
                label="Độ phóng đại (k)"
                value={lensResult.magnification !== null ? `${lensResult.magnification.toFixed(2)}×` : '—'}
              />
              <MetricBox
                label="Tính chất ảnh"
                value={
                  lensResult.imageType === 'real_inverted'
                    ? 'Ảnh thật, ngược chiều'
                    : lensResult.imageType === 'virtual_upright'
                      ? 'Ảnh ảo, cùng chiều'
                      : 'Chùm tia song song'
                }
                accent="text-blue-700"
              />
              <MetricBox
                label="Độ nét trên màn"
                value={
                  lensResult.imageType === 'real_inverted' &&
                  lensResult.imageDistanceCm !== null &&
                  Math.abs(screenDistanceCm - lensResult.imageDistanceCm) <= 2.5
                    ? 'Sắc nét!'
                    : 'Đang mờ'
                }
              />
            </div>
          )}

          {/* Recorded Measurement Table */}
          <div className="rounded-xl border border-slate-200 bg-white/65 p-2.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800">
                <Table2 className="h-3.5 w-3.5 text-sky-400" />
                Bảng số liệu thực nghiệm
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleRecordRow}
                  className="rounded-md bg-sky-500/25 px-2 py-0.5 text-[10px] font-bold text-blue-800 hover:bg-sky-500/40 cursor-pointer"
                >
                  + Ghi dòng
                </button>
                {tables[activeLabId].length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearTable}
                    className="rounded-md p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                    title="Xóa bảng đo"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {tables[activeLabId].length === 0 ? (
              <p className="text-[11px] text-slate-500">
                Chưa có số liệu. Hãy thay đổi thông số rồi bấm <strong>+ Ghi dòng</strong> để lập bảng đo.
              </p>
            ) : (
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    {tableHeaders[activeLabId].map((h) => (
                      <th key={h} className="pb-1 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono text-slate-800">
                  {tables[activeLabId].map((row) => (
                    <tr key={row.id}>
                      {row.cols.map((c, idx) => (
                        <td key={idx} className="py-1">
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* AI Hybrid RAG Explanation (subject = 'physics') */}
          <div className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/70 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                <Bot className="h-4 w-4 text-indigo-600" />
                Giải thích chuẩn SGK
              </span>
              <button
                type="button"
                onClick={handleAskAi}
                disabled={aiLoading}
                className="flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                <BookOpen className="h-3 w-3" />
                <span>{aiLoading ? 'Đang tra SGK...' : 'Giải thích SGK'}</span>
              </button>
            </div>

            {aiExplanation && (
              <div className="space-y-2 text-xs leading-relaxed text-slate-800">
                <FormattedAiText
                  text={aiExplanation.explanation_vi}
                  className="text-[11.5px] text-slate-900"
                />
                {aiExplanation.citations && aiExplanation.citations.length > 0 ? (
                  <div className="space-y-1 border-t border-indigo-500/25 pt-2">
                    <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-indigo-700">
                      <BookOpen className="h-3 w-3" />
                      Nguồn SGK GDPT 2018 ({aiExplanation.cache_hit ? 'Cache' : 'Hybrid RAG 240 chunks'})
                    </div>
                    {aiExplanation.citations.slice(0, 3).map((cit, i) => (
                      <div
                        key={i}
                        className="rounded-lg border border-indigo-200 bg-slate-50 px-2 py-1 text-[11px] text-indigo-950"
                      >
                        <strong>KHTN {cit.grade} (KNTT)</strong> • Bài {cit.lesson_number ?? '?'}{' '}
                        {cit.lesson_title ? `— ${cit.lesson_title}` : ''} •{' '}
                        <span className="text-orange-700">
                          tr. {cit.printed_pages?.join(', ') ?? '?'}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  aiExplanation.sgk_citations.length > 0 && (
                    <div className="text-[11px] text-indigo-700">
                      Nguồn: {aiExplanation.sgk_citations.join(' | ')}
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Real-World Jump + Save Session + Export PDF A4 Bar */}
        <div className="space-y-1.5 border-t border-slate-200 bg-slate-50 p-2.5">
          {onOpenRealWorld && (
            <button
              type="button"
              onClick={onOpenRealWorld}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Xem ứng dụng thực tế</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveSession}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Lưu phiên thí nghiệm Vật lí</span>
          </button>
          <button
            type="button"
            onClick={handleExportPhysicsPdf}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-100 cursor-pointer"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>Xuất báo cáo thực hành (PDF)</span>
          </button>
          {saveStatus && (
            <div className="mt-1 text-center text-[10px] font-medium text-emerald-700">{saveStatus}</div>
          )}
        </div>
      </aside>
      )}

      {/* BOTTOM HOVER / CONTEXTUAL PER-LAB HINT PILL (hidden on short landscape phone < 520px) */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 max-w-[92vw] -translate-x-1/2 [@media(max-height:520px)]:hidden">
        <div
          title={hoverLabel || contextualHint[activeLabId]}
          className="truncate rounded-full border border-slate-200 bg-white px-3.5 py-1 text-[11px] text-slate-900 shadow-lg backdrop-blur-md"
        >
          {hoverLabel || contextualHint[activeLabId]}
        </div>
      </div>
      <SgkReferenceModal
        figure={sgkModalFigure}
        onClose={() => setSgkModalFigure(null)}
      />
    </main>
  );
}

function MetricBox({
  label,
  value,
  accent = 'text-slate-900',
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2">
      <div className="text-[10px] text-slate-500">{label}</div>
      <div className={`mt-0.5 font-mono text-xs font-bold ${accent}`}>{value}</div>
    </div>
  );
}
