import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { VesselType } from './components/lab3d/Beaker';
import { LabScene, type LabSceneHandle } from './components/lab3d/LabScene';
import { BURN_METAL_SPECS, type BurnMetalId } from './components/lab3d/MetalTongs';
import { AdminCmsModal } from './components/ui/AdminCmsModal';
import { ArenaHud } from './components/ui/ArenaHud';
import { ArenaPanel } from './components/ui/ArenaPanel';
import { BottomControls } from './components/ui/BottomControls';
import { ChemicalSidebar } from './components/ui/ChemicalSidebar';
import {
  type PhysicsLiveSnapshot,
  PhysicsWorkspace,
} from './components/ui/PhysicsWorkspace';
import {
  PrintableLabReport,
  type PrintableReportData,
} from './components/ui/PrintableLabReport';
import { QuickActionBar } from './components/ui/QuickActionBar';
import { ReactionPanel } from './components/ui/ReactionPanel';
import { RealWorldHub } from './components/ui/RealWorldHub';
import { SgkReferenceModal } from './components/ui/SgkReferenceModal';
import { type SubjectMode, TopBar, type WorkspaceTab } from './components/ui/TopBar';
import experimentsJson from './data/experiments.json';
import { resolveRealWorldMatch } from './data/realWorldChemistry';
import { type SgkFigureEntry, findSgkFigureForKey } from './data/sgkFigures';
import {
  advanceExperimentFsm,
  createInitialFsmState,
} from './engine/experimentFsm';
import type { PhysicsLabId } from './engine/physicsEngine';
import {
  CHEMICAL_CATALOG,
  DEMO_SCENARIOS,
  TIER1_RULES,
  evaluateMixture,
} from './engine/ruleEngine';
import {
  type AiExplanationResponse,
  type ArenaRoom,
  type DynamicRealWorldLesson,
  fetchCatalogWithFallback,
  getOrCreateAnonymousSessionId,
  logReactionAsync,
  requestAiExplanation,
  submitExperimentSession,
} from './services/api';
import type {
  BenchSelection,
  Chemical,
  DemoScenario,
  ExperimentFSM,
  GraphicsMode,
  ReactionRuleRecord,
} from './types/lab';

const ALL_EXPERIMENTS = experimentsJson as ExperimentFSM[];
const TUBE_CYCLE = ['cuso4_aq', 'naoh_aq', 'hcl_aq', 'vinegar_aq', 'caoh2_aq'];

export function App() {
  const sceneRef = useRef<LabSceneHandle>(null);

  const [subjectMode, setSubjectMode] = useState<SubjectMode>('chemistry');
  const [realWorldSource, setRealWorldSource] = useState<'chemistry' | 'physics'>('chemistry');
  const [activePhysicsLabId, setActivePhysicsLabId] =
    useState<PhysicsLabId>('spring_dynamometer');
  const [graphicsMode, setGraphicsMode] = useState<GraphicsMode>(() =>
    typeof window !== 'undefined' && (window.innerWidth < 768 || window.innerHeight < 520)
      ? 'low'
      : 'high'
  );

  // LabX Arena live match state
  const [arenaRoom, setArenaRoom] = useState<ArenaRoom | null>(null);
  const [arenaAlias, setArenaAlias] = useState<string>('HS8A1_01');
  const [arenaChallengeIdx, setArenaChallengeIdx] = useState<number>(0);
  const [arenaActive, setArenaActive] = useState<boolean>(false);
  const [arenaSafetyErrors, setArenaSafetyErrors] = useState<number>(0);
  const [arenaWrongAttempts, setArenaWrongAttempts] = useState<number>(0);
  const [detectiveVerified, setDetectiveVerified] = useState<boolean>(false);
  const [mysteryVerified, setMysteryVerified] = useState<boolean>(false);
  const [physicsTelemetry, setPhysicsTelemetry] = useState<PhysicsLiveSnapshot | null>(null);
  const lastOverLimitRef = useRef<boolean>(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('free');
  const [catalog, setCatalog] = useState<Chemical[]>(CHEMICAL_CATALOG);
  const [rules, setRules] = useState<ReactionRuleRecord[]>(TIER1_RULES);
  const [experiments, setExperiments] = useState<ExperimentFSM[]>(ALL_EXPERIMENTS);
  const [dynamicRealWorldLessons, setDynamicRealWorldLessons] = useState<
    DynamicRealWorldLesson[]
  >([]);
  const [adminOpen, setAdminOpen] = useState<boolean>(false);
  const [sgkModalFigure, setSgkModalFigure] = useState<SgkFigureEntry | null>(null);
  const [catalogSource, setCatalogSource] = useState<
    'remote_api' | 'local_instant_catalog'
  >('local_instant_catalog');

  // Default to Demo 1 (CuSO4 + 2NaOH) + 3 staged 3D bottles on shelf ready to grab!
  const [selectedIds, setSelectedIds] = useState<string[]>(['cuso4_aq', 'naoh_aq']);
  const [stagedIds, setStagedIds] = useState<string[]>(['hcl_aq', 'cuso4_aq', 'cu_s']);
  const [activeDemoId, setActiveDemoId] = useState<string | null>('demo_cuso4_naoh');
  const [burnerOn, setBurnerOn] = useState<boolean>(false);
  const [vesselType, setVesselType] = useState<VesselType>('beaker');
  const [vesselOnTripod, setVesselOnTripod] = useState<boolean>(false);
  const [tongsVisible, setTongsVisible] = useState<boolean>(false);
  const [tongsMetal, setTongsMetal] = useState<BurnMetalId>('mg_s');
  const [tongsInFlame, setTongsInFlame] = useState<boolean>(false);
  const [thermometerDipped, setThermometerDipped] = useState<boolean>(false);
  const [benchSelection, setBenchSelection] = useState<BenchSelection>(null);
  const [liveTempC, setLiveTempC] = useState<number>(25.0);
  const [litmusActive, setLitmusActive] = useState<boolean>(true);
  const [stirTrigger, setStirTrigger] = useState<number>(0);
  const [tubeCycleIdx, setTubeCycleIdx] = useState<number>(0);

  const [paused, setPaused] = useState<boolean>(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);
  const [animatedProgress, setAnimatedProgress] = useState<number>(85);

  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  // AI Explanation & Session submission state
  const [aiExplanation, setAiExplanation] = useState<AiExplanationResponse | null>(null);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [printReport, setPrintReport] = useState<PrintableReportData | null>(null);

  // 8+ KHTN 6-9 FSM Experiments Selector (động từ Supabase + fallback local)
  const [activeExpId, setActiveExpId] = useState<string>(ALL_EXPERIMENTS[3]?.id ?? ALL_EXPERIMENTS[0].id);
  const [sgkDropdownOpen, setSgkDropdownOpen] = useState<boolean>(false);
  const sgkDropdownRef = useRef<HTMLDivElement>(null);
  const activeExperiment = useMemo(
    () => experiments.find((e) => e.id === activeExpId) ?? experiments[0] ?? ALL_EXPERIMENTS[0],
    [experiments, activeExpId]
  );
  const activeExpSgkFigure = useMemo(
    () => findSgkFigureForKey(activeExperiment.id),
    [activeExperiment.id]
  );

  useEffect(() => {
    if (!sgkDropdownOpen) return;
    const handleOutside = (ev: MouseEvent) => {
      if (sgkDropdownRef.current && !sgkDropdownRef.current.contains(ev.target as Node)) {
        setSgkDropdownOpen(false);
      }
    };
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setSgkDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [sgkDropdownOpen]);
  const [fsmState, setFsmState] = useState(() =>
    createInitialFsmState(ALL_EXPERIMENTS[3] ?? ALL_EXPERIMENTS[0])
  );
  const sessionStartRef = useRef<number>(Date.now());

  const showToast = (msg: string) => {
    setActionToast(msg);
    window.setTimeout(() => {
      setActionToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const refreshCatalogFromServer = useCallback(async (forceRefresh = false) => {
    const data = await fetchCatalogWithFallback(forceRefresh);
    if (data.chemicals.length > 0) {
      setCatalog(data.chemicals);
    }
    if (data.rules.length > 0) {
      setRules(data.rules);
    }
    if (data.experiments.length > 0) {
      setExperiments(data.experiments);
    }
    setDynamicRealWorldLessons(data.realworldLessons);
    setCatalogSource(data.source);
  }, []);

  useEffect(() => {
    getOrCreateAnonymousSessionId();
    void refreshCatalogFromServer(false);
  }, [refreshCatalogFromServer]);

  const isVesselActivelyHeated = burnerOn && vesselOnTripod;

  const baseReactionResult = useMemo(
    () =>
      evaluateMixture(selectedIds, {
        burnerOn: isVesselActivelyHeated || liveTempC >= 55,
        catalog,
        rules,
      }),
    [selectedIds, isVesselActivelyHeated, liveTempC, catalog, rules]
  );

  // Mô phỏng tăng/giảm nhiệt độ thật khi bình đặt trên kiềng 3 chân + đèn cồn đang cháy
  useEffect(() => {
    const ambientTarget = baseReactionResult.targetVisual.temperatureC;
    const timer = window.setInterval(() => {
      setLiveTempC((prev) => {
        if (isVesselActivelyHeated) {
          const ceiling = vesselType === 'evaporating_dish' ? 165 : 102;
          return Math.min(ceiling, Number((prev + 4.5).toFixed(1)));
        }
        const diff = ambientTarget - prev;
        if (Math.abs(diff) < 0.6) return ambientTarget;
        return Number((prev + diff * 0.22).toFixed(1));
      });
    }, 450);
    return () => window.clearInterval(timer);
  }, [isVesselActivelyHeated, vesselType, baseReactionResult.targetVisual.temperatureC]);

  const reactionResult = useMemo(
    () => ({
      ...baseReactionResult,
      targetVisual: {
        ...baseReactionResult.targetVisual,
        burnerOn,
        temperatureC: liveTempC,
      },
    }),
    [baseReactionResult, burnerOn, liveTempC]
  );

  useEffect(() => {
    if (paused) return;
    const target = reactionResult.targetVisual.progress;
    if (target === 0) {
      setAnimatedProgress(0);
      return;
    }
    setAnimatedProgress(25);
    const delay1 = Math.round(200 / speedMultiplier);
    const delay2 = Math.round(560 / speedMultiplier);
    const t1 = window.setTimeout(() => setAnimatedProgress(Math.min(72, target)), delay1);
    const t2 = window.setTimeout(() => setAnimatedProgress(target), delay2);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [reactionResult, paused, speedMultiplier]);

  useEffect(() => {
    logReactionAsync(selectedIds, burnerOn, reactionResult);
  }, [selectedIds, burnerOn, reactionResult]);

  // Theo dõi lỗi an toàn vật lí (quá GHĐ lò xo / quá dòng điện) trong chế độ Arena
  useEffect(() => {
    if (!arenaActive || !physicsTelemetry) return;
    const dangerNow =
      physicsTelemetry.springOverLimit || physicsTelemetry.circuitOvercurrent;
    if (dangerNow && !lastOverLimitRef.current) {
      setArenaSafetyErrors((n) => n + 1);
    }
    lastOverLimitRef.current = dangerNow;
  }, [arenaActive, physicsTelemetry]);

  const activeArenaChallenge =
    arenaActive && arenaRoom ? arenaRoom.challenges[arenaChallengeIdx] : null;

  const arenaTargetAchieved = useMemo(() => {
    if (!activeArenaChallenge) return false;
    const id = activeArenaChallenge.id;
    const has = (cid: string) => selectedIds.includes(cid);

    if (id === 'chem_1_precipitate') {
      return (
        reactionResult.kind === 'chemical' &&
        reactionResult.targetVisual.precipitateAmount >= 0.5 &&
        reactionResult.targetVisual.bubbleRate === 0 &&
        has('cuso4_aq') &&
        has('naoh_aq')
      );
    }
    if (id === 'chem_2_everyday_co2') {
      return (
        reactionResult.kind === 'chemical' &&
        reactionResult.targetVisual.bubbleRate >= 0.5 &&
        has('baking_soda_s') &&
        has('vinegar_aq')
      );
    }
    if (id === 'chem_3_detective_ph') {
      return litmusActive || has('phenolphthalein_aq') || detectiveVerified;
    }
    if (id === 'chem_4_silver_mirror') {
      return (
        reactionResult.kind === 'chemical' &&
        burnerOn &&
        has('c6h12o6_aq') &&
        has('tollens_aq')
      );
    }
    if (!physicsTelemetry) return false;
    if (id === 'phys_1_spring_target') {
      return (
        physicsTelemetry.activeLabId === 'spring_dynamometer' &&
        Math.abs(physicsTelemetry.springWeightN - 3.0) < 0.05 &&
        !physicsTelemetry.springOverLimit
      );
    }
    if (id === 'phys_2_reflection_45') {
      return (
        physicsTelemetry.activeLabId === 'light_reflection' &&
        Math.abs(physicsTelemetry.reflectedAngleDeg - 45) <= 0.5
      );
    }
    if (id === 'phys_3_archimedes_mystery') {
      return (
        physicsTelemetry.activeLabId === 'density_archimedes' &&
        physicsTelemetry.materialId === 'mystery_x'
      );
    }
    if (id === 'phys_4_ohm_target') {
      return (
        physicsTelemetry.activeLabId === 'ohm_circuit' &&
        physicsTelemetry.circuitSwitchClosed &&
        Math.abs(physicsTelemetry.circuitCurrentA - 0.6) <= 0.05 &&
        !physicsTelemetry.circuitOvercurrent
      );
    }
    return false;
  }, [
    activeArenaChallenge,
    selectedIds,
    reactionResult,
    litmusActive,
    detectiveVerified,
    burnerOn,
    physicsTelemetry,
  ]);

  const launchArenaChallenge = (room: ArenaRoom, alias: string, idx: number) => {
    const ch = room.challenges[idx];
    if (!ch) return;
    setArenaRoom(room);
    setArenaAlias(alias);
    setArenaChallengeIdx(idx);
    setArenaActive(true);
    setArenaSafetyErrors(0);
    setArenaWrongAttempts(0);
    setDetectiveVerified(false);
    setMysteryVerified(false);
    lastOverLimitRef.current = false;

    if (ch.subject === 'chemistry') {
      setSubjectMode('chemistry');
      setActiveTab('free');
      setSelectedIds([]);
      setBurnerOn(false);
      setLitmusActive(ch.id === 'chem_3_detective_ph');
      if (ch.id === 'chem_4_silver_mirror') {
        setStagedIds(['c6h12o6_aq', 'tollens_aq', 'agno3_aq']);
      } else if (ch.id === 'chem_3_detective_ph') {
        setStagedIds(['hcl_aq', 'naoh_aq', 'nacl_s']);
      } else if (ch.id === 'chem_2_everyday_co2') {
        setStagedIds(['baking_soda_s', 'vinegar_aq', 'coca_cola']);
      } else {
        setStagedIds(['cuso4_aq', 'naoh_aq', 'hcl_aq']);
      }
    } else {
      setSubjectMode('physics');
      const targetLab = (ch.physicsLabId as PhysicsLabId | undefined) ?? 'spring_dynamometer';
      setActivePhysicsLabId(targetLab);
    }
  };

  const activeChemicals = useMemo(
    () =>
      selectedIds
        .map((id) => catalog.find((c) => c.id === id))
        .filter((c): c is Chemical => Boolean(c)),
    [selectedIds, catalog]
  );

  const stagedChemicals = useMemo(
    () =>
      stagedIds
        .map((id) => catalog.find((c) => c.id === id))
        .filter((c): c is Chemical => Boolean(c)),
    [stagedIds, catalog]
  );

  const realWorldMatch = useMemo(
    () => resolveRealWorldMatch(selectedIds, activeChemicals, reactionResult),
    [selectedIds, activeChemicals, reactionResult]
  );

  const stageChemicalOnBench = (chemicalId: string) => {
    if (chemicalId === 'litmus_paper') return;
    setStagedIds((prev) => {
      if (prev.includes(chemicalId)) return prev;
      return [...prev.slice(-2), chemicalId];
    });
    const chem = catalog.find((c) => c.id === chemicalId);
    if (chem) {
      setBenchSelection({ kind: 'bottle', chemical: chem });
      showToast(`✋ Đã đặt lọ 3D ${chem.nameVi} (${chem.formula}) lên kệ — kéo vào cốc hoặc chạm cốc để rót ngay!`);
    }
  };

  const unstageChemicalFromBench = (chemicalId: string) => {
    setStagedIds((prev) => prev.filter((id) => id !== chemicalId));
    setBenchSelection((sel) =>
      sel && sel.kind === 'bottle' && sel.chemical.id === chemicalId ? null : sel
    );
    const chem = catalog.find((c) => c.id === chemicalId);
    if (chem) {
      showToast(`📦 Đã cất lọ ${chem.formula} về tủ hóa chất`);
    }
  };

  const addChemicalToBeaker = (chemicalId: string, toastPrefix?: string) => {
    setActiveDemoId(null);
    setAiExplanation(null);
    setSaveStatus(null);

    // Đặt luôn khuôn lọ 3D của chất vừa chọn lên khay bàn thí nghiệm để học sinh thấy trực quan
    if (chemicalId !== 'litmus_paper') {
      setStagedIds((prev) =>
        prev.includes(chemicalId) ? prev : [...prev.slice(-2), chemicalId]
      );
    }

    setSelectedIds((prev) => {
      if (prev.includes(chemicalId)) {
        return prev.filter((id) => id !== chemicalId);
      }
      // Cho phép tối đa 3 chất nếu có phenolphthalein làm chất chỉ thị (vd: NaOH + Phenolphthalein + HCl)
      const maxSlots =
        prev.includes('phenolphthalein_aq') || chemicalId === 'phenolphthalein_aq' ? 3 : 2;
      if (prev.length >= maxSlots) {
        return [...prev.slice(-(maxSlots - 1)), chemicalId];
      }
      return [...prev, chemicalId];
    });

    if (activeTab === 'sgk_fsm') {
      setFsmState((prev) =>
        advanceExperimentFsm(activeExperiment, prev, {
          action: 'add_chemical',
          chemicalId,
        })
      );
    }

    if (toastPrefix) {
      showToast(toastPrefix);
    }
  };

  const handleSelectExperiment = (expId: string) => {
    const exp = experiments.find((e) => e.id === expId) ?? experiments[0] ?? ALL_EXPERIMENTS[0];
    setActiveExpId(exp.id);
    setSelectedIds([]);
    setBurnerOn(false);
    setLitmusActive(false);
    setAiExplanation(null);
    setSaveStatus(null);
    setFsmState(createInitialFsmState(exp));
    // Tự đặt sẵn tối đa 3 lọ hóa chất liên quan đến bài thực hành lên bàn 3D!
    const stepChems = exp.steps
      .map((s) => s.targetChemicalId)
      .filter((id): id is string => Boolean(id && id !== 'litmus_paper'));
    if (stepChems.length > 0) {
      setStagedIds(Array.from(new Set(stepChems)).slice(0, 3));
    }
    sessionStartRef.current = Date.now();
    showToast(`📚 Đã mở bài thực hành KHTN ${exp.grade}: ${exp.titleVi}`);
  };

  const handleSelectDemo = (demo: DemoScenario) => {
    setActiveDemoId(demo.id);
    setSelectedIds(demo.chemicalIds);
    setStagedIds(demo.chemicalIds.slice(0, 3));
    const needsHeat = Boolean(demo.burnerOn);
    setBurnerOn(needsHeat);
    setVesselOnTripod(needsHeat);
    if (needsHeat) setLiveTempC(78);
    setLitmusActive(true);
    setAiExplanation(null);
    setSaveStatus(null);
    showToast(`Đã nạp kịch bản chuẩn: ${demo.titleVi}`);
  };

  const handleReset = () => {
    setSelectedIds([]);
    setActiveDemoId(null);
    setBurnerOn(false);
    setVesselOnTripod(false);
    setTongsInFlame(false);
    setThermometerDipped(false);
    setBenchSelection(null);
    setLiveTempC(25.0);
    setLitmusActive(false);
    setAiExplanation(null);
    setSaveStatus(null);
    setFsmState(createInitialFsmState(activeExperiment));
    sessionStartRef.current = Date.now();
    showToast('Đã rửa sạch bình và đặt lại toàn bộ bàn thí nghiệm');
  };

  const handleIgniteBurner = () => {
    setBurnerOn(true);
    setBenchSelection({ kind: 'burner' });
    if (activeTab === 'sgk_fsm') {
      setFsmState((fsm) =>
        advanceExperimentFsm(activeExperiment, fsm, { action: 'toggle_burner' })
      );
    }
    showToast(
      vesselOnTripod
        ? '🔥 Đã châm lửa đèn cồn — đang đun nóng bình trên kiềng 3 chân!'
        : '🔥 Đã châm lửa đèn cồn — đặt bình lên kiềng 3 chân hoặc đưa panh kẹp vào lửa!'
    );
  };

  const handleSnuffBurner = () => {
    setBurnerOn(false);
    setTongsInFlame(false);
    showToast('🛡️ Đã đậy nắp tắt đèn cồn an toàn — Quy tắc KHTN: Tắt đèn cồn bằng nắp đậy, không dùng miệng thổi!');
  };

  const handleToggleBurner = () => {
    if (burnerOn) {
      handleSnuffBurner();
    } else {
      handleIgniteBurner();
    }
  };

  const handleMoveVesselToTripod = (onTripod: boolean) => {
    setVesselOnTripod(onTripod);
    if (onTripod) {
      showToast(
        burnerOn
          ? '🔥 Đã đặt bình lên kiềng 3 chân — nhiệt độ đang tăng nhanh!'
          : '🟠 Đã đặt bình lên kiềng 3 chân — bấm "Châm lửa" hoặc kéo que diêm để đun nóng!'
      );
    } else {
      showToast('🔵 Đã hạ bình xuống thảm chịu nhiệt — bình đang nguội dần');
    }
  };

  const handleWashVessel = () => {
    setSelectedIds([]);
    setActiveDemoId(null);
    setVesselOnTripod(false);
    setLiveTempC(25.0);
    setAiExplanation(null);
    showToast('💧 Đã rửa sạch bình và đặt lại trên thảm pha chế');
  };

  const handleSelectVessel = (nextVessel: VesselType) => {
    setVesselType(nextVessel);
    setBenchSelection({ kind: 'vessel' });
    showToast(`🧪 Đã đổi bình chứa trên bàn sang: ${nextVessel === 'evaporating_dish' ? 'Bát sứ chịu nhiệt' : nextVessel === 'erlenmeyer' ? 'Bình tam giác' : nextVessel === 'test_tube_clamp' ? 'Ống nghiệm (kẹp gỗ)' : nextVessel === 'filter_funnel' ? 'Phễu lọc & giấy lọc' : 'Cốc thủy tinh 250 mL'}`);
  };

  const handleSetTongsInFlame = (inFlame: boolean) => {
    if (inFlame && !burnerOn) {
      showToast('Hãy châm lửa đèn cồn trước khi đưa panh kẹp mẫu kim loại vào đốt.');
      return;
    }
    setTongsInFlame(inFlame);
    if (inFlame) {
      const spec = BURN_METAL_SPECS[tongsMetal];
      showToast(`Đang đốt ${spec.nameVi}: ${spec.phenomenonVi}`);
    } else {
      showToast('Đã hạ panh kẹp kim loại xuống khỏi ngọn lửa');
    }
  };

  const handleDropMetalIntoVessel = (metalId: BurnMetalId) => {
    setTongsInFlame(false);
    const spec = BURN_METAL_SPECS[metalId];
    addChemicalToBeaker(metalId, `🧪 Đã dùng panh thả mẫu ${spec.nameVi} vào bình phản ứng!`);
  };

  const handleToggleLitmus = () => {
    setLitmusActive((prev) => {
      const next = !prev;
      if (next && activeTab === 'sgk_fsm') {
        setFsmState((fsm) =>
          advanceExperimentFsm(activeExperiment, fsm, {
            action: 'dip_litmus',
            chemicalId: 'litmus_paper',
          })
        );
      }
      showToast(
        next
          ? `Đã thử giấy quỳ tím (pH = ${reactionResult.targetVisual.pH ?? '—'})`
          : 'Đã nhấc giấy quỳ tím về trạng thái ban đầu'
      );
      return next;
    });
  };

  const handleStir = () => {
    setStirTrigger((n) => n + 1);
    setAnimatedProgress(100);
    if (activeTab === 'sgk_fsm') {
      setFsmState((fsm) =>
        advanceExperimentFsm(activeExperiment, fsm, { action: 'stir' })
      );
    }
    showToast('🌀 Đã khuấy đều dung dịch trong cốc bằng đũa thủy tinh');
  };

  const handleUseDropper = () => {
    setLitmusActive(true);
    showToast(
      `💧 Ống nhỏ giọt đã lấy mẫu nhỏ lên giấy quỳ (pH = ${
        reactionResult.targetVisual.pH ?? '—'
      })`
    );
  };

  const handlePickTube = (chemicalId: string, label: string) => {
    addChemicalToBeaker(chemicalId, `🧪 Đã rót từ ${label} vào cốc`);
  };

  const handlePourStagedChemical = (chem: Chemical) => {
    addChemicalToBeaker(chem.id, `🧪 Đã rót ${chem.nameVi} (${chem.formula}) từ lọ 3D vào cốc`);
  };

  const handlePourNextTube = () => {
    const cid = TUBE_CYCLE[tubeCycleIdx % TUBE_CYCLE.length];
    setTubeCycleIdx((i) => i + 1);
    const chem = catalog.find((c) => c.id === cid);
    addChemicalToBeaker(cid, `🧪 Đã rót ${chem?.nameVi ?? cid} từ ống nghiệm vào cốc`);
  };

  const handleMeasureTemp = () => {
    showToast(
      `🌡️ Nhiệt kế điện tử đo được: ${liveTempC.toFixed(1)} °C`
    );
  };

  const handleAskAi = async () => {
    setAiLoading(true);
    try {
      const res = await requestAiExplanation(
        selectedIds,
        burnerOn,
        'Giải thích hiện tượng thí nghiệm này theo SGK KHTN GDPT 2018.',
        reactionResult
      );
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
    try {
      const res = await submitExperimentSession({
        class_code: `KHTN${activeExperiment.grade}_DEMO`,
        student_alias: 'HS_GUEST_01',
        experiment_id: activeExperiment.id,
        safety_violation_count: fsmState.safetyViolations.length,
        fsm_score: fsmState.score,
        quiz_score: 100,
        duration_seconds: durationSeconds,
      });
      setSaveStatus(`Đã lưu phiên thành công (${res.storage}) • ${durationSeconds}s`);
    } catch {
      setSaveStatus('Backend chưa chạy trên port 8000 — dữ liệu giữ tạm tại trình duyệt');
    }
  };

  const triggerPrintReport = (
    draft: Omit<PrintableReportData, 'snapshotDataUrl' | 'generatedAt'>
  ) => {
    let snapshotDataUrl: string | null = null;
    try {
      const canvas = document.querySelector('canvas');
      if (canvas) {
        snapshotDataUrl = canvas.toDataURL('image/png');
      }
    } catch {
      snapshotDataUrl = null;
    }

    setPrintReport({
      ...draft,
      snapshotDataUrl,
      generatedAt: new Date().toLocaleString('vi-VN'),
    });
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        window.print();
      }, 120);
    });
  };

  const handleExportChemistryPdf = () => {
    const thermalLabel =
      reactionResult.thermalStatus === 'exothermic'
        ? 'Tỏa nhiệt'
        : reactionResult.thermalStatus === 'endothermic'
          ? 'Thu nhiệt'
          : 'Không đổi';
    const names = activeChemicals
      .map((c) => c.nameVi.replace(/\s+\([^)]*\)\s*$/, '').trim())
      .join(' + ');

    triggerPrintReport({
      subject: 'chemistry',
      titleVi: names || 'Thí nghiệm Hóa học 3D (Tự do)',
      subtitleVi: `Kiểm chứng: ${
        reactionResult.tier === 'tier1_sgk_verified'
          ? 'Tầng 1 • Chuẩn SGK'
          : reactionResult.tier === 'tier2_rule_inferred'
            ? 'Tầng 2 • Luật ion'
            : 'Tầng 3 • Ngoài phạm vi'
      }`,
      sgkRef: reactionResult.sgkRef,
      formulaMode: reactionResult.equationLatex ? 'chem' : 'none',
      formulaLatex: reactionResult.equationLatex,
      metrics: [
        { label: 'Nhiệt độ', value: `${reactionResult.targetVisual.temperatureC.toFixed(1)} °C` },
        {
          label: 'Độ pH',
          value:
            reactionResult.targetVisual.pH !== null
              ? reactionResult.targetVisual.pH.toFixed(1)
              : '—',
        },
        { label: 'Nhiệt phản ứng', value: thermalLabel },
      ],
      phenomenonVi: reactionResult.phenomenonVi,
      safetyAlertVi: reactionResult.safetyAlertVi,
      aiExplanationVi: aiExplanation?.explanation_vi,
      aiCitations: aiExplanation?.sgk_citations,
    });
  };

  const handleChangeTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    if (tab === 'ai_tutor' && !aiExplanation) {
      void handleAskAi();
    }
  };

  const hintText =
    hoverLabel ||
    actionToast ||
    'Gợi ý: Bấm "Đặt 3D" hoặc chọn chất rồi kéo rót vào cốc trung tâm!';

  // Cập nhật báo cáo in mặc định khi học sinh nhấn Ctrl+P trực tiếp từ trình duyệt
  const defaultPrintReport: PrintableReportData = useMemo(() => {
    if (printReport) return printReport;
    return {
      subject: subjectMode === 'physics' ? 'physics' : 'chemistry',
      titleVi:
        activeChemicals
          .map((c) => c.nameVi.replace(/\s+\([^)]*\)\s*$/, '').trim())
          .join(' + ') || 'Phiếu Thực Hành Khoa Học Tự Nhiên 3D',
      sgkRef: reactionResult.sgkRef ?? 'SGK KHTN 6–9 (GDPT 2018)',
      snapshotDataUrl: null,
      formulaMode: reactionResult.equationLatex ? 'chem' : 'none',
      formulaLatex: reactionResult.equationLatex,
      metrics: [
        { label: 'Nhiệt độ', value: `${reactionResult.targetVisual.temperatureC.toFixed(1)} °C` },
        {
          label: 'Độ pH',
          value:
            reactionResult.targetVisual.pH !== null
              ? reactionResult.targetVisual.pH.toFixed(1)
              : '—',
        },
        {
          label: 'Nhiệt phản ứng',
          value:
            reactionResult.thermalStatus === 'exothermic'
              ? 'Tỏa nhiệt'
              : reactionResult.thermalStatus === 'endothermic'
                ? 'Thu nhiệt'
                : 'Không đổi',
        },
      ],
      phenomenonVi: reactionResult.phenomenonVi,
      safetyAlertVi: reactionResult.safetyAlertVi,
      aiExplanationVi: aiExplanation?.explanation_vi,
      aiCitations: aiExplanation?.sgk_citations,
      generatedAt: new Date().toLocaleString('vi-VN'),
    };
  }, [printReport, subjectMode, activeChemicals, reactionResult, aiExplanation]);

  return (
    <>
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#F6F8FB] text-slate-900 print:hidden">
      <TopBar
        subjectMode={subjectMode}
        onChangeSubjectMode={(next) => {
          if (next === 'real_world' && (subjectMode === 'chemistry' || subjectMode === 'physics')) {
            setRealWorldSource(subjectMode);
          }
          setSubjectMode(next);
        }}
        graphicsMode={graphicsMode}
        onToggleGraphicsMode={() =>
          setGraphicsMode((prev) => (prev === 'high' ? 'low' : 'high'))
        }
        catalogSource={catalogSource}
        activeTab={activeTab}
        onChangeTab={handleChangeTab}
        activePhysicsLabId={activePhysicsLabId}
        onSelectPhysicsLab={setActivePhysicsLabId}
        activeArenaRoomCode={arenaRoom?.room_code ?? null}
        onOpenAdmin={() => setAdminOpen(true)}
      />

      {subjectMode === 'real_world' ? (
        <RealWorldHub
          sourceSubject={realWorldSource}
          match={realWorldMatch}
          hasActiveLabMixture={selectedIds.length > 0}
          activePhysicsLabId={activePhysicsLabId}
          dynamicLessons={dynamicRealWorldLessons}
          onTrySuggestedPair={(chemicalIds) => {
            setSelectedIds(chemicalIds);
            setStagedIds(chemicalIds.slice(0, 3));
            setActiveDemoId(null);
            setAiExplanation(null);
          }}
          onBackToLab={() => setSubjectMode(realWorldSource)}
        />
      ) : subjectMode === 'arena' ? (
        <ArenaPanel
          activeRoom={arenaRoom}
          playerAlias={arenaAlias}
          onRoomCreated={(room) => setArenaRoom(room)}
          onStartStudentChallenge={launchArenaChallenge}
        />
      ) : subjectMode === 'physics' ? (
        <div className="relative flex min-h-0 flex-1 flex-col">
          <PhysicsWorkspace
            activeLabId={activePhysicsLabId}
            onSelectLab={setActivePhysicsLabId}
            graphicsMode={graphicsMode}
            onTelemetryChange={setPhysicsTelemetry}
            onOpenRealWorld={() => {
              setRealWorldSource('physics');
              setSubjectMode('real_world');
            }}
            onExportReport={triggerPrintReport}
          />
          {arenaActive && arenaRoom && (
            <ArenaHud
              room={arenaRoom}
              playerAlias={arenaAlias}
              challengeIndex={arenaChallengeIdx}
              targetAchieved={arenaTargetAchieved}
              safetyErrors={arenaSafetyErrors}
              wrongAttempts={arenaWrongAttempts}
              detectiveVerified={detectiveVerified}
              onDetectiveVerified={() => setDetectiveVerified(true)}
              mysteryVerified={mysteryVerified}
              onMysteryVerified={() => setMysteryVerified(true)}
              onIncrementWrongAttempt={() => setArenaWrongAttempts((n) => n + 1)}
              onNextChallenge={() =>
                launchArenaChallenge(arenaRoom, arenaAlias, arenaChallengeIdx + 1)
              }
              onOpenLeaderboard={() => {
                setArenaActive(false);
                setSubjectMode('arena');
              }}
              onExitArena={() => setArenaActive(false)}
            />
          )}
        </div>
      ) : (
      <main className="relative min-h-0 flex-1 overflow-hidden bg-[#dde8f4]">
        <LabScene
          ref={sceneRef}
          visualState={reactionResult.targetVisual}
          animatedProgress={animatedProgress}
          graphicsMode={graphicsMode}
          vesselType={vesselType}
          vesselOnTripod={vesselOnTripod}
          tongsVisible={tongsVisible}
          tongsMetal={tongsMetal}
          tongsInFlame={tongsInFlame}
          thermometerDipped={thermometerDipped}
          litmusActive={litmusActive}
          stirTrigger={stirTrigger}
          paused={paused}
          speedMultiplier={speedMultiplier}
          stagedChemicals={stagedChemicals}
          benchSelection={benchSelection}
          onIgniteBurner={handleIgniteBurner}
          onSnuffBurner={handleSnuffBurner}
          onToggleLitmus={handleToggleLitmus}
          onUseDropper={handleUseDropper}
          onStir={handleStir}
          onMoveVesselToTripod={handleMoveVesselToTripod}
          onWashVessel={handleWashVessel}
          onSetThermometerDipped={setThermometerDipped}
          onSetTongsInFlame={handleSetTongsInFlame}
          onDropMetalIntoVessel={handleDropMetalIntoVessel}
          onPickTube={handlePickTube}
          onPourStagedChemical={handlePourStagedChemical}
          onMeasureTemp={handleMeasureTemp}
          onSelectBenchItem={setBenchSelection}
          onHoverChange={setHoverLabel}
        />

        {/* Guided 8 KHTN 6-9 FSM Experiment Panel */}
        {arenaActive && arenaRoom ? (
          <ArenaHud
            room={arenaRoom}
            playerAlias={arenaAlias}
            challengeIndex={arenaChallengeIdx}
            targetAchieved={arenaTargetAchieved}
            safetyErrors={arenaSafetyErrors}
            wrongAttempts={arenaWrongAttempts}
            detectiveVerified={detectiveVerified}
            onDetectiveVerified={() => setDetectiveVerified(true)}
            mysteryVerified={mysteryVerified}
            onMysteryVerified={() => setMysteryVerified(true)}
            onIncrementWrongAttempt={() => setArenaWrongAttempts((n) => n + 1)}
            onNextChallenge={() =>
              launchArenaChallenge(arenaRoom, arenaAlias, arenaChallengeIdx + 1)
            }
            onOpenLeaderboard={() => {
              setArenaActive(false);
              setSubjectMode('arena');
            }}
            onExitArena={() => setArenaActive(false)}
          />
        ) : activeTab === 'sgk_fsm' && (
          <div className="absolute left-1/2 top-3 z-30 w-[410px] max-w-[90vw] -translate-x-1/2 rounded-2xl border border-slate-200 bg-white/95 p-3.5 text-slate-900 shadow-lg backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-blue-700">
              <span>Thực hành SGK ({experiments.length} bài KHTN 6–9)</span>
              <div className="flex items-center gap-1.5">
                {activeExpSgkFigure && (
                  <button
                    type="button"
                    data-testid="chem-sgk-figure-btn"
                    onClick={() => setSgkModalFigure(activeExpSgkFigure)}
                    className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10.5px] font-bold text-blue-800 hover:bg-blue-100 cursor-pointer"
                  >
                    <BookOpen className="h-3 w-3 text-blue-600" />
                    <span>Xem hình SGK (tr. {activeExpSgkFigure.printed_page})</span>
                  </button>
                )}
                <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-emerald-700">
                  {fsmState.score} điểm
                </span>
              </div>
            </div>

            {/* Custom bounded dropdown: stays 100% inside panel width, never overlaps Camera buttons */}
            <div ref={sgkDropdownRef} className="relative mt-2 w-full">
              <button
                type="button"
                data-testid="sgk-exp-dropdown-trigger"
                aria-haspopup="listbox"
                aria-expanded={sgkDropdownOpen}
                onClick={() => setSgkDropdownOpen((o) => !o)}
                className="flex w-full items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-left text-xs font-semibold text-slate-900 transition-colors hover:border-blue-400 hover:bg-white focus:border-blue-500 focus:outline-none cursor-pointer"
              >
                <span className="min-w-0 flex-1 whitespace-normal leading-snug">
                  <span className="mr-1.5 inline-block rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">
                    KHTN {activeExperiment.grade}
                  </span>
                  {activeExperiment.titleVi}
                </span>
                <ChevronDown
                  className={`mt-0.5 h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                    sgkDropdownOpen ? 'rotate-180 text-blue-600' : ''
                  }`}
                />
              </button>

              {sgkDropdownOpen && (
                <div
                  role="listbox"
                  data-testid="sgk-exp-dropdown-menu"
                  className="absolute left-0 right-0 top-full z-40 mt-1 max-h-[290px] w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
                >
                  {experiments.map((exp) => {
                    const isSelected = exp.id === activeExperiment.id;
                    return (
                      <button
                        key={exp.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          handleSelectExperiment(exp.id);
                          setSgkDropdownOpen(false);
                        }}
                        className={`flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-blue-50 font-semibold text-blue-900'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            isSelected
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          Lớp {exp.grade}
                        </span>
                        <span className="min-w-0 flex-1 whitespace-normal leading-snug">
                          <span className="block">{exp.titleVi}</span>
                          <span className="mt-0.5 block text-[10.5px] font-normal text-slate-500">
                            {exp.sgkRef}
                          </span>
                        </span>
                        {isSelected && (
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-2 space-y-1">
              {activeExperiment.steps.map((step) => {
                const done = fsmState.currentStepIndex > step.stepIndex;
                const current = fsmState.currentStepIndex === step.stepIndex;
                return (
                  <div
                    key={step.stepIndex}
                    className={`flex items-center gap-2 rounded-lg px-2 py-1 text-[11px] ${
                      done
                        ? 'bg-emerald-50 text-emerald-800'
                        : current
                          ? 'bg-blue-50 font-semibold text-blue-900'
                          : 'text-slate-500'
                    }`}
                  >
                    <CheckCircle2
                      className={`h-3.5 w-3.5 shrink-0 ${
                        done ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    />
                    <span>{step.instructionVi}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Left Floating Card: 42-Chemical Catalog + 6-Apparatus Cabinet */}
        <ChemicalSidebar
          chemicals={catalog}
          selectedIds={selectedIds}
          stagedIds={stagedIds}
          vesselType={vesselType}
          vesselOnTripod={vesselOnTripod}
          tongsVisible={tongsVisible}
          tongsMetal={tongsMetal}
          burnerOn={burnerOn}
          litmusActive={litmusActive}
          onAddChemical={(id) => addChemicalToBeaker(id)}
          onStageChemical={stageChemicalOnBench}
          onUnstageChemical={unstageChemicalFromBench}
          onSelectVessel={handleSelectVessel}
          onMoveVesselToTripod={handleMoveVesselToTripod}
          onToggleTongs={() => {
            setTongsVisible((v) => {
              const next = !v;
              if (!next) setTongsInFlame(false);
              else setBenchSelection({ kind: 'tongs' });
              return next;
            });
          }}
          onSelectTongsMetal={(m) => {
            setTongsMetal(m);
            showToast(`🔧 Đã kẹp mẫu ${BURN_METAL_SPECS[m].nameVi} vào panh kim loại`);
          }}
          onPourNextTube={handlePourNextTube}
          onToggleBurner={handleToggleBurner}
          onToggleLitmus={handleToggleLitmus}
          onReset={handleReset}
        />

        {/* Floating 1-Click Quick Action Bar for selected 3D apparatus */}
        <QuickActionBar
          selection={benchSelection}
          vesselType={vesselType}
          vesselOnTripod={vesselOnTripod}
          burnerOn={burnerOn}
          thermometerDipped={thermometerDipped}
          litmusActive={litmusActive}
          tongsMetal={tongsMetal}
          tongsInFlame={tongsInFlame}
          selectedBottle={
            benchSelection?.kind === 'bottle' ? benchSelection.chemical : null
          }
          onMoveVesselToTripod={handleMoveVesselToTripod}
          onStir={handleStir}
          onWashVessel={handleWashVessel}
          onIgniteBurner={handleIgniteBurner}
          onSnuffBurner={handleSnuffBurner}
          onSetThermometerDipped={(d) => {
            setThermometerDipped(d);
            if (d) handleMeasureTemp();
          }}
          onToggleLitmus={handleToggleLitmus}
          onSelectTongsMetal={(m) => setTongsMetal(m)}
          onSetTongsInFlame={handleSetTongsInFlame}
          onDropMetalIntoVessel={handleDropMetalIntoVessel}
          onPourBottle={(chem) => {
            if (stagedIds.includes(chem.id)) {
              sceneRef.current?.triggerBottlePour(chem.id);
            } else {
              handlePourStagedChemical(chem);
            }
            setBenchSelection(null);
          }}
          onUnstageBottle={unstageChemicalFromBench}
          onClose={() => setBenchSelection(null)}
        />

        {/* Floating 3D Camera Control Pill (Daylight frosted pill) */}
        <div
          className={`absolute z-20 hidden flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-white/92 p-1.5 shadow-md backdrop-blur-md xl:flex ${
            rightPanelCollapsed ? 'right-3 top-14' : 'right-[332px] top-5'
          }`}
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-xl text-blue-600" title="Kéo chuột để xoay 360°">
            <Compass className="h-4 w-4" />
          </div>
          <button
            type="button"
            onClick={() => sceneRef.current?.zoomIn()}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 cursor-pointer"
            title="Phóng to"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => sceneRef.current?.zoomOut()}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 cursor-pointer"
            title="Thu nhỏ"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => sceneRef.current?.resetCamera()}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 cursor-pointer"
            title="Đặt lại góc nhìn 3D"
          >
            <RotateCw className="h-4 w-4" />
          </button>
        </div>

        {/* Right Floating Card: Reaction Panel + Hybrid RAG SGK Citations */}
        <ReactionPanel
          result={reactionResult}
          activeChemicals={activeChemicals}
          animatedProgress={animatedProgress}
          aiExplanation={aiExplanation}
          aiLoading={aiLoading}
          onAskAi={handleAskAi}
          onOpenRealWorld={() => {
            setRealWorldSource('chemistry');
            setSubjectMode('real_world');
          }}
          onSaveSession={handleSaveSession}
          onExportPdf={handleExportChemistryPdf}
          onCollapsedChange={setRightPanelCollapsed}
          saveStatus={saveStatus}
        />

        {/* Bottom Controls */}
        <BottomControls
          hintText={hintText}
          paused={paused}
          progress={animatedProgress}
          speedMultiplier={speedMultiplier}
          scenarios={DEMO_SCENARIOS}
          activeDemoId={activeDemoId}
          showDemosDrawer={activeTab === 'demos'}
          onTogglePause={() => setPaused((p) => !p)}
          onScrubProgress={(val) => setAnimatedProgress(val)}
          onChangeSpeed={(s) => setSpeedMultiplier(s)}
          onReset={handleReset}
          onSelectDemo={handleSelectDemo}
        />
      </main>
      )}
    </div>
    <PrintableLabReport report={defaultPrintReport} />
    <SgkReferenceModal
      figure={sgkModalFigure}
      onClose={() => setSgkModalFigure(null)}
    />
    <AdminCmsModal
      open={adminOpen}
      chemicals={catalog}
      rules={rules}
      experiments={experiments}
      realworldLessons={dynamicRealWorldLessons}
      onClose={() => setAdminOpen(false)}
      onDataChanged={() => refreshCatalogFromServer(true)}
    />
    </>
  );
}

export default App;
