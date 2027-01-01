export type ChemicalCategory =
  | 'acid'
  | 'base'
  | 'oxide'
  | 'salt'
  | 'metal'
  | 'nonmetal'
  | 'indicator'
  | 'everyday';

export type ReactionKind = 'chemical' | 'physical' | 'no_reaction' | 'out_of_scope';
export type VerificationTier = 'tier1_sgk_verified' | 'tier2_rule_inferred' | 'tier3_unverified';
export type GhsWarningLevel = 'safe' | 'irritant' | 'corrosive' | 'flammable' | 'toxic';

export type ContainerMoldType =
  | 'amber_dropper'
  | 'clear_bottle'
  | 'plastic_jar'
  | 'metal_dish'
  | 'indicator_dropper'
  | 'everyday_pack';

export interface Chemical {
  id: string;                      // vd: "cuso4_aq", "coca_cola"
  nameVi: string;                  // vd: "Copper(II) sulfate"
  formula: string;                 // vd: "CuSO4" (dùng cho mhchem)
  category: ChemicalCategory;
  state: 'solid' | 'liquid' | 'aqueous' | 'gas';
  defaultColorHex: string;         // vd: "#1d8fe1"
  defaultOpacity: number;          // 0.0 -> 1.0
  activeIngredients?: string[];    // Dùng cho vật phẩm đời thường: vd Coca -> ["H3PO4", "CO2", "H2O"]
  ghsLevel: GhsWarningLevel;
  safetyNoteVi: string;
  sgkRef?: string;                 // vd: "KHTN 8 - KNTT, tr. 42"
  isEveryday?: boolean;
  containerType?: ContainerMoldType;
}

/**
 * GÓI LỆNH ĐIỀU KHIỂN 3D DUY NHẤT
 * Phần 3D chỉ đọc object này để render -> hoàn toàn tách rời khỏi logic Hóa học
 */
export interface VisualState {
  liquidLevel: number;             // 0.0 (rỗng) -> 1.0 (đầy)
  liquidColorHex: string;          // Màu dung dịch hiện tại
  liquidOpacity: number;           // 0.15 (trong suốt) -> 0.95 (đục)
  bubbleRate: number;              // 0 (không có khí) -> 1.0 (sủi cực mạnh)
  bubbleColorHex: string;
  precipitateAmount: number;       // 0 -> 1.0 (độ dày lớp kết tủa đáy cốc)
  precipitateColorHex: string;
  smokeLevel: number;              // 0 -> 1.0
  temperatureC: number;            // Nhiệt độ hiển thị trên nhiệt kế
  pH: number | null;               // Để đổi màu giấy quỳ tím
  burnerOn: boolean;
  progress: number;                // 0 -> 100 (%)
}

export interface ReactionResult {
  kind: ReactionKind;
  tier: VerificationTier;
  equationLatex?: string;          // vd: "CuSO4 + 2NaOH -> Cu(OH)2 v + Na2SO4"
  phenomenonVi: string;            // Hiện tượng chuẩn xác
  thermalStatus: 'neutral' | 'exothermic' | 'endothermic';
  ghsLevel: GhsWarningLevel;
  safetyAlertVi: string;
  sgkRef?: string;
  requiresHeat?: boolean;
  targetVisual: VisualState;       // Trạng thái 3D đích để animate mượt
}

export interface ExperimentStep {
  stepIndex: number;
  instructionVi: string;
  expectedAction: 'add_chemical' | 'toggle_burner' | 'dip_litmus' | 'stir' | 'wait';
  targetChemicalId?: string;
  safetyRuleViolatedIfSkipped?: string;
}

export interface ExperimentFSM {
  id: string;
  grade: 6 | 7 | 8 | 9;
  titleVi: string;
  sgkRef: string;
  steps: ExperimentStep[];
  quizQuestions: {
    questionVi: string;
    options: string[];
    correctIndex: number;
    explanationVi: string;
  }[];
}

export type GraphicsMode = 'high' | 'low';

export interface ReactionRuleRecord {
  id: string;
  reactantIds: string[];
  requiresHeat?: boolean;
  result: ReactionResult;
}

export interface DemoScenario {
  id: string;
  badge: string;
  titleVi: string;
  subtitleVi: string;
  chemicalIds: string[];
  burnerOn?: boolean;
}

export interface SgkCitation {
  book_name: string;
  grade: number;
  lesson_number: string;
  lesson_title: string;
  printed_pages: number[];
}

export type ApparatusId =
  | 'beaker'
  | 'erlenmeyer'
  | 'evaporating_dish'
  | 'test_tube_clamp'
  | 'filter_funnel'
  | 'metal_tongs';

export type DragKind =
  | 'chemical'
  | 'vessel'
  | 'tongs'
  | 'match'
  | 'cap'
  | 'measure'
  | null;

export type BenchSelection =
  | { kind: 'vessel' }
  | { kind: 'burner' }
  | { kind: 'match' }
  | { kind: 'cap' }
  | { kind: 'tongs' }
  | { kind: 'thermometer' }
  | { kind: 'litmus' }
  | { kind: 'bottle'; chemical: Chemical }
  | null;
