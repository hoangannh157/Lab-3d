import type { Chemical, ReactionResult } from '../types/lab';

export type RealWorldScenarioId =
  | 'soil_liming'
  | 'kettle_descaling_acid_rain'
  | 'baking_fire_extinguisher'
  | 'rust_removal'
  | 'bordeaux_fungicide'
  | 'silver_mirror_thermos'
  | 'starch_food_test'
  | 'wound_h2o2_catalase'
  | 'sour_soup_cookware'
  | 'oil_water_filtration';

export type RealWorldFamily =
  | 'neutralization'
  | 'carbonate_acid'
  | 'baking_soda_co2'
  | 'rust_removal'
  | 'bordeaux_fungicide'
  | 'silver_mirror'
  | 'starch_iodine'
  | 'h2o2_catalysis'
  | 'metal_acid_corrosion'
  | 'physical_separation';

export interface RealWorldScenarioMeta {
  id: RealWorldScenarioId;
  family: RealWorldFamily;
  titleVi: string;
  shortTitleVi: string;
  gradeRef: string;
  summaryVi: string;
  principleEquation: string;
  realWorldEquationDisplay: string;
  defaultSafetyNoteVi: string;
  demoChemicalIds: string[];
}

export interface RealWorldSuggestion {
  labelVi: string;
  chemicalIds: string[];
  scenarioId: RealWorldScenarioId;
}

export interface RealWorldMatch {
  isOutOfScope: boolean;
  scenario: RealWorldScenarioMeta | null;
  studentMixtureSummaryVi: string;
  matchTier: 'rule_exact' | 'family_inferred' | 'fallback_catalog' | 'out_of_scope';
  safetyLockBannerVi: string | null;
  outOfScopeMessageVi?: string;
  suggestedPairs?: RealWorldSuggestion[];
}

/**
 * Chuẩn hóa ký tự chỉ số dưới hóa học trong văn bản tiếng Việt / hộp cảnh báo GHS
 * (vd: H2SO4 -> H₂SO₄, CO2 -> CO₂, H2O -> H₂O, Ca(OH)2 -> Ca(OH)₂) mà không làm hỏng mã GHS05 hay 100%.
 */
const FORMULA_SUBSCRIPT_REPLACEMENTS: [RegExp, string][] = [
  [/\bH2SO4\b/g, 'H₂SO₄'],
  [/\bH2O2\b/g, 'H₂O₂'],
  [/\bH2O\b/g, 'H₂O'],
  [/\bCO2\b/g, 'CO₂'],
  [/\bO2\b/g, 'O₂'],
  [/\bH2\b/g, 'H₂'],
  [/\bI2\b/g, 'I₂'],
  [/\bNH3\b/g, 'NH₃'],
  [/\bHNO3\b/g, 'HNO₃'],
  [/\bCuSO4\b/g, 'CuSO₄'],
  [/\bCu\(OH\)2\b/g, 'Cu(OH)₂'],
  [/\bCa\(OH\)2\b/g, 'Ca(OH)₂'],
  [/\bBa\(OH\)2\b/g, 'Ba(OH)₂'],
  [/\bMg\(OH\)2\b/g, 'Mg(OH)₂'],
  [/\bCaCO3\b/g, 'CaCO₃'],
  [/\bNa2CO3\b/g, 'Na₂CO₃'],
  [/\bNaHCO3\b/g, 'NaHCO₃'],
  [/\bNa2SO4\b/g, 'Na₂SO₄'],
  [/\bCaSO4\b/g, 'CaSO₄'],
  [/\bBaSO4\b/g, 'BaSO₄'],
  [/\bBaCl2\b/g, 'BaCl₂'],
  [/\bFeSO4\b/g, 'FeSO₄'],
  [/\bFe2O3\b/g, 'Fe₂O₃'],
  [/\bFe3O4\b/g, 'Fe₃O₄'],
  [/\bAl2\(SO4\)3\b/g, 'Al₂(SO₄)₃'],
  [/\bAl2O3\b/g, 'Al₂O₃'],
  [/\bMnO2\b/g, 'MnO₂'],
  [/\bAgNO3\b/g, 'AgNO₃'],
  [/\bCH3COOH\b/g, 'CH₃COOH'],
  [/\bC6H12O6\b/g, 'C₆H₁₂O₆'],
  [/\bC2H5OH\b/g, 'C₂H₅OH'],
  [/\bH3PO4\b/g, 'H₃PO₄'],
];

export function formatChemicalSubscripts(text: string): string {
  let out = text;
  for (const [pattern, replacement] of FORMULA_SUBSCRIPT_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export const REAL_WORLD_SCENARIOS: Record<RealWorldScenarioId, RealWorldScenarioMeta> = {
  soil_liming: {
    id: 'soil_liming',
    family: 'neutralization',
    titleVi: 'Bón vôi khử chua đất nông nghiệp',
    shortTitleVi: 'Khử chua đất (pH)',
    gradeRef: 'KHTN 8 • Acid – Base – pH',
    summaryVi:
      'Đất phèn/đất chua chứa nhiều ion H⁺ (pH < 5.5) làm rễ lúa khó hút dinh dưỡng. Bón vôi tôi Ca(OH)₂ với liều vừa đủ sẽ trung hòa acid, đưa pH về khoảng 6.5–7.0 để cây phát triển tốt.',
    principleEquation: 'Ca(OH)2 + 2H+ -> Ca^{2+} + 2H2O',
    realWorldEquationDisplay: 'Ca(OH)₂ + acid (đất chua) → Muối + H₂O',
    defaultSafetyNoteVi:
      'Bón vôi phải đúng liều lượng: nếu bón quá tay (pH > 9) đất bị kiềm hóa cũng gây hại cho cây trồng.',
    demoChemicalIds: ['caoh2_aq', 'hcl_aq'],
  },
  kettle_descaling_acid_rain: {
    id: 'kettle_descaling_acid_rain',
    family: 'carbonate_acid',
    titleVi: 'Tẩy cặn ấm đun siêu tốc & Mưa acid ăn mòn đá vôi',
    shortTitleVi: 'Tẩy cặn ấm & Mưa acid',
    gradeRef: 'KHTN 8 • Muối Carbonate + Acid',
    summaryVi:
      'Lớp cặn trắng dưới đáy ấm đun nước lâu ngày chủ yếu là calcium carbonate (CaCO₃). Rót giấm ăn (CH₃COOH) giúp hòa tan cặn thành muối tan và khí CO₂. Ngược lại, mưa acid cũng hòa tan CaCO₃ làm ăn mòn tượng đá vôi ngoài trời.',
    principleEquation: 'CaCO3 + 2CH3COOH -> (CH3COO)2Ca + H2O + CO2 ^',
    realWorldEquationDisplay: 'CaCO₃ + 2CH₃COOH → (CH₃COO)₂Ca + H₂O + CO₂↑',
    defaultSafetyNoteVi:
      'Khi tẩy cặn ấm đun tại nhà, chỉ dùng acid yếu thực phẩm như giấm ăn hoặc nước chanh — không dùng acid mạnh HCl / H₂SO₄.',
    demoChemicalIds: ['caco3_s', 'vinegar_aq'],
  },
  baking_fire_extinguisher: {
    id: 'baking_fire_extinguisher',
    family: 'baking_soda_co2',
    titleVi: 'Nướng bánh bông lan nở & Bình chữa cháy CO₂',
    shortTitleVi: 'Nở bánh & Chữa cháy CO₂',
    gradeRef: 'KHTN 8 • Baking soda (NaHCO₃) sinh khí CO₂',
    summaryVi:
      'Sodium hydrogencarbonate (NaHCO₃ — baking soda) gặp acid thực phẩm hoặc nhiệt độ lò nướng giải phóng hàng triệu bọt khí CO₂ giúp bột bánh nở xốp. Khí CO₂ nặng hơn không khí và không duy trì sự cháy nên được nén trong bình chữa cháy để dập lửa.',
    principleEquation: 'NaHCO3 + CH3COOH -> CH3COONa + H2O + CO2 ^',
    realWorldEquationDisplay: 'NaHCO₃ + acid → Muối + H₂O + CO₂↑',
    defaultSafetyNoteVi:
      'Khi dùng bình chữa cháy CO₂ thật, cầm vào tay cầm cách nhiệt, không chạm trực tiếp vào loa phun vì khí CO₂ giãn nở rất lạnh gây bỏng lạnh.',
    demoChemicalIds: ['baking_soda_s', 'vinegar_aq'],
  },
  rust_removal: {
    id: 'rust_removal',
    family: 'rust_removal',
    titleVi: 'Tẩy gỉ sét cờ-lê cũ (Oxide kim loại + Acid)',
    shortTitleVi: 'Tẩy gỉ sét kim loại',
    gradeRef: 'KHTN 8 • Oxide base tác dụng với Acid',
    summaryVi:
      'Lớp gỉ màu nâu đỏ bám trên dụng cụ sắt thép là iron(III) oxide (Fe₂O₃). Nhúng vào dung dịch acid phù hợp giúp hòa tan lớp oxide thành muối tan màu vàng nâu, trả lại bề mặt kim loại sáng bóng.',
    principleEquation: 'Fe2O3 + 6HCl -> 2FeCl3 + 3H2O',
    realWorldEquationDisplay: 'Fe₂O₃ (gỉ nâu đỏ) + 6HCl → 2FeCl₃ (vàng nâu) + 3H₂O',
    defaultSafetyNoteVi:
      'Không ngâm quá lâu sau khi hết gỉ vì acid sẽ tiếp tục ăn mòn phần kim loại sắt bên trong; sau khi tẩy cần rửa sạch nước và lau khô.',
    demoChemicalIds: ['fe2o3_s', 'hcl_aq'],
  },
  bordeaux_fungicide: {
    id: 'bordeaux_fungicide',
    family: 'bordeaux_fungicide',
    titleVi: 'Pha dung dịch Boóc-đô bảo vệ lá cây',
    shortTitleVi: 'Dung dịch Boóc-đô',
    gradeRef: 'KHTN 8 • Muối Copper(II) sulfate + Vôi tôi',
    summaryVi:
      'Trong nông nghiệp, người ta pha dung dịch Copper(II) sulfate (CuSO₄) với nước vôi tôi Ca(OH)₂ tạo huyền phù kết tủa xanh lam mịn Cu(OH)₂ (dung dịch Boóc-đô) bám đều trên mặt lá giúp ngăn nấm mốc hại cây.',
    principleEquation: 'CuSO4 + Ca(OH)2 -> Cu(OH)2 v + CaSO4',
    realWorldEquationDisplay: 'CuSO₄ + Ca(OH)₂ → Cu(OH)₂↓ (xanh lam) + CaSO₄',
    defaultSafetyNoteVi:
      'Luôn pha đúng tỉ lệ bằng vôi tôi Ca(OH)₂ và đeo khẩu trang, kính bảo hộ khi phun chế phẩm nông nghiệp.',
    demoChemicalIds: ['cuso4_aq', 'caoh2_aq'],
  },
  silver_mirror_thermos: {
    id: 'silver_mirror_thermos',
    family: 'silver_mirror',
    titleVi: 'Tráng ruột phích giữ nhiệt (Phản ứng tráng bạc)',
    shortTitleVi: 'Tráng bạc ruột phích',
    gradeRef: 'KHTN 9 • Glucose + Thuốc thử Tollens',
    summaryVi:
      'Khi đun nhẹ dung dịch glucose với thuốc thử Tollens (AgNO₃ trong NH₃), ion Ag⁺ bị khử thành kim loại bạc (Ag) bám thành lớp gương sáng bóng lên thành thủy tinh ruột phích, phản xạ tia nhiệt giúp giữ nước nóng lâu.',
    principleEquation: 'C6H12O6 + Ag2O ->[NH3, t^o] C6H12O7 + 2Ag v',
    realWorldEquationDisplay: 'Glucose + AgNO₃/NH₃ (đun cách thủy) → Lớp bạc Ag↓ sáng gương',
    defaultSafetyNoteVi:
      'Phản ứng cần đun cách thủy nhẹ nhàng, tránh lắc mạnh ống/bình để lớp bạc kết tinh đều và bóng đẹp.',
    demoChemicalIds: ['c6h12o6_aq', 'tollens_aq'],
  },
  starch_food_test: {
    id: 'starch_food_test',
    family: 'starch_iodine',
    titleVi: 'Thử tinh bột trong thực phẩm bằng Iodine (I₂)',
    shortTitleVi: 'Thử tinh bột (I₂)',
    gradeRef: 'KHTN 9 • Nhận biết Tinh bột',
    summaryVi:
      'Dung dịch iodine (I₂) màu nâu vàng khi nhỏ lên thực phẩm giàu tinh bột (khoai tây, cơm gạo) sẽ tạo phức chất có màu xanh tím đặc trưng; trong khi thực phẩm không chứa tinh bột (dưa leo, thịt nạc) giữ nguyên màu nâu nhạt.',
    principleEquation: 'Tinh bot + I2 -> Phuc xanh tim',
    realWorldEquationDisplay: 'Hồ tinh bột + I₂ (nâu vàng) → Màu xanh tím đậm',
    defaultSafetyNoteVi:
      'Không ăn thử thực phẩm sau khi đã nhỏ hóa chất thí nghiệm iodine.',
    demoChemicalIds: ['starch_aq', 'i2_aq'],
  },
  wound_h2o2_catalase: {
    id: 'wound_h2o2_catalase',
    family: 'h2o2_catalysis',
    titleVi: 'Rửa vết thương bằng oxy già (H₂O₂ + xúc tác)',
    shortTitleVi: 'Oxy già H₂O₂ & Xúc tác',
    gradeRef: 'KHTN 8 • Tốc độ phản ứng & Chất xúc tác',
    summaryVi:
      'Hydrogen peroxide (H₂O₂) tự phân hủy rất chậm trên mặt bàn sạch, nhưng khi nhỏ lên vết xước (có enzyme catalase trong máu/tế bào) hoặc gặp xúc tác MnO₂ trong phòng thí nghiệm sẽ lập tức sủi bọt khí O₂ trắng xóa giúp đẩy bụi bẩn.',
    principleEquation: '2H2O2 ->[Catalase / MnO2] 2H2O + O2 ^',
    realWorldEquationDisplay: '2H₂O₂ → 2H₂O + O₂↑ (xúc tác enzyme catalase / MnO₂)',
    defaultSafetyNoteVi:
      'Ngoài đời chỉ dùng dung dịch oxy già y tế nồng độ loãng 3% theo hướng dẫn nhân viên y tế; không dùng H₂O₂ đặc trong phòng thí nghiệm.',
    demoChemicalIds: ['h2o2_aq', 'mno2_s'],
  },
  sour_soup_cookware: {
    id: 'sour_soup_cookware',
    family: 'metal_acid_corrosion',
    titleVi: 'Chọn nồi nấu canh chua (Dãy hoạt động kim loại)',
    shortTitleVi: 'Chọn nồi nấu canh chua',
    gradeRef: 'KHTN 9 • Dãy hoạt động hóa học của kim loại',
    summaryVi:
      'Các kim loại đứng trước H trong dãy hoạt động (Al, Zn, Fe) bị acid hữu cơ trong canh chua, giấm ăn ăn mòn kèm sủi bọt khí H₂. Trong phòng thí nghiệm, đồng (Cu) đứng sau H nên không đẩy khí H₂ từ acid loãng; tuy nhiên khi nấu canh chua ngoài không khí nóng vẫn nên dùng nồi thủy tinh, gốm sứ hoặc inox 304 để tránh đồng bị oxi hóa chậm sinh ion Cu²⁺ gây hại.',
    principleEquation: 'Fe + 2H+ -> Fe^{2+} + H2 ^',
    realWorldEquationDisplay: 'Al, Fe + acid → Ăn mòn + H₂↑  |  Cu + acid loãng → Không phản ứng',
    defaultSafetyNoteVi:
      'Không nên nấu hoặc để canh chua, dưa muối qua đêm trong nồi nhôm hay chảo sắt không tráng men; hãy dùng nồi thủy tinh, nồi đất hoặc inox 304 chuẩn thực phẩm.',
    demoChemicalIds: ['fe_s', 'hcl_aq'],
  },
  oil_water_filtration: {
    id: 'oil_water_filtration',
    family: 'physical_separation',
    titleVi: 'Tách dầu loang & Cột lọc nước sinh hoạt',
    shortTitleVi: 'Chiết dầu & Lọc nước',
    gradeRef: 'KHTN 6 • Tách chất ra khỏi hỗn hợp',
    summaryVi:
      'Dầu ăn nhẹ hơn và không tan trong nước nên nổi thành lớp riêng — có thể tách bằng phễu chiết (chiết chất lỏng không tan). Nước đục chứa cát, bùn đất không tan có thể làm trong bằng cột lọc nhiều tầng sỏi – cát – than hoạt tính.',
    principleEquation: 'Dau + Nuoc -> Tach lop (Chiet) | Nuoc duc -> Loc -> Nuoc trong',
    realWorldEquationDisplay: 'Biến đổi vật lý: Chiết (không tan, khác khối lượng riêng) & Lọc (rắn không tan)',
    defaultSafetyNoteVi:
      'Nước sau cột lọc cơ học giúp loại cặn bẩn nhưng vẫn cần đun sôi hoặc khử khuẩn trước khi uống.',
    demoChemicalIds: ['cooking_oil_l', 'water_l'],
  },
};

export const REAL_WORLD_SCENARIO_LIST: RealWorldScenarioMeta[] = Object.values(REAL_WORLD_SCENARIOS);

const RULE_ID_TO_SCENARIO: Record<string, RealWorldScenarioId> = {
  rule_naoh_hcl: 'soil_liming',
  rule_koh_hcl: 'soil_liming',
  rule_caoh2_hcl: 'soil_liming',
  rule_naoh_h2so4: 'soil_liming',
  rule_caoh2_h2so4: 'soil_liming',
  rule_naoh_vinegar: 'soil_liming',
  rule_caco3_hcl: 'kettle_descaling_acid_rain',
  rule_caco3_vinegar: 'kettle_descaling_acid_rain',
  rule_caco3_h2so4: 'kettle_descaling_acid_rain',
  rule_na2co3_hcl: 'kettle_descaling_acid_rain',
  rule_baking_soda_vinegar: 'baking_fire_extinguisher',
  rule_nahco3_hcl: 'baking_fire_extinguisher',
  rule_coca_mentos: 'baking_fire_extinguisher',
  rule_fe2o3_hcl: 'rust_removal',
  rule_cuo_hcl: 'rust_removal',
  rule_cuo_h2so4: 'rust_removal',
  rule_mgo_hcl: 'rust_removal',
  rule_cuso4_caoh2: 'bordeaux_fungicide',
  rule_cuso4_naoh: 'bordeaux_fungicide',
  rule_cuso4_koh: 'bordeaux_fungicide',
  rule_cuso4_baoh2: 'bordeaux_fungicide',
  rule_glucose_tollens: 'silver_mirror_thermos',
  rule_starch_i2: 'starch_food_test',
  rule_h2o2_mno2: 'wound_h2o2_catalase',
  rule_fe_hcl: 'sour_soup_cookware',
  rule_zn_hcl: 'sour_soup_cookware',
  rule_mg_hcl: 'sour_soup_cookware',
  rule_al_hcl: 'sour_soup_cookware',
  rule_cu_hcl_no_rxn: 'sour_soup_cookware',
  rule_oil_water: 'oil_water_filtration',
  rule_sand_water: 'oil_water_filtration',
};

const STRONG_CAUSTIC_BASE_IDS = new Set(['naoh_aq', 'koh_aq', 'baoh2_aq']);
const ACID_IDS = new Set(['hcl_aq', 'h2so4_aq', 'hno3_aq', 'ch3cooh_aq', 'vinegar_aq', 'coca_cola']);
const BASE_IDS = new Set(['naoh_aq', 'koh_aq', 'caoh2_aq', 'baoh2_aq']);
const METAL_IDS = new Set(['mg_s', 'al_s', 'zn_s', 'fe_s', 'cu_s']);
const OXIDE_IDS = new Set(['fe2o3_s', 'cuo_s', 'mgo_s', 'cao_s']);
const CARBONATE_IDS = new Set(['caco3_s', 'na2co3_aq', 'na2co3_s']);
const BAKING_IDS = new Set(['baking_soda_s', 'nahco3_s']);
const PHYSICAL_SEP_IDS = new Set(['cooking_oil_l', 'cooking_oil', 'sand_s', 'nacl_s', 'sugar_s', 'water_l', 'h2o_l']);

function buildSafetyLockBanner(
  scenarioId: RealWorldScenarioId,
  selectedIds: string[]
): string | null {
  const hasStrongCaustic = selectedIds.some((id) => STRONG_CAUSTIC_BASE_IDS.has(id));
  if (!hasStrongCaustic) return null;

  if (scenarioId === 'soil_liming') {
    return 'LƯU Ý AN TOÀN THỰC TẾ: NaOH / KOH là kiềm mạnh ăn mòn — TUYỆT ĐỐI KHÔNG uống chữa đau dạ dày hay bón trực tiếp lên ruộng! Ngoài thực tế áp dụng cùng nguyên lý trung hòa nhưng thay bằng vôi tôi Ca(OH)₂ (khử chua đất) hoặc NaHCO₃ / Mg(OH)₂ (y tế).';
  }
  if (scenarioId === 'bordeaux_fungicide') {
    return 'LƯU Ý AN TOÀN THỰC TẾ: NaOH / KOH là kiềm mạnh ăn mòn — TUYỆT ĐỐI KHÔNG phun hỗn hợp chứa NaOH lên cây trồng vì sẽ gây cháy lá! Ngoài thực tế pha dung dịch Boóc-đô theo cùng nguyên lý tạo kết tủa Cu(OH)₂ nhưng BẮT BUỘC thay bằng nước vôi tôi Ca(OH)₂.';
  }
  return null;
}

function summarizeStudentMixture(activeChemicals: Chemical[]): string {
  if (activeChemicals.length === 0) {
    return 'Chưa chọn chất trên bàn — đang hiển thị mô phỏng mẫu';
  }
  return activeChemicals
    .map((c) => {
      const cleanName = c.nameVi.replace(/\s+\([^)]*\)\s*$/, '').trim();
      return `${cleanName} (${formatChemicalSubscripts(c.formula)})`;
    })
    .join(' + ');
}

/**
 * Ánh xạ 2 tầng (Rule cụ thể -> Họ phản ứng tự do) + Khóa an toàn khoa học + Xử lý Tầng 3.
 */
export function resolveRealWorldMatch(
  selectedIds: string[],
  activeChemicals: Chemical[],
  result: ReactionResult,
  matchedRuleId?: string
): RealWorldMatch {
  const summary = summarizeStudentMixture(activeChemicals);

  // Tầng 3 (ngoài phạm vi): KHÔNG bịa ví dụ thực tế -> gợi ý 2 cặp chất có mô phỏng chuẩn để bấm thử ngay
  if (result.kind === 'out_of_scope' || result.tier === 'tier3_unverified') {
    const hasMetal = selectedIds.some((id) => METAL_IDS.has(id));
    const hasAcid = selectedIds.some((id) => ACID_IDS.has(id));
    const suggestedPairs: RealWorldSuggestion[] = hasMetal
      ? [
          {
            labelVi: 'Thử Fe + HCl (Chọn nồi nấu canh chua)',
            chemicalIds: ['fe_s', 'hcl_aq'],
            scenarioId: 'sour_soup_cookware',
          },
          {
            labelVi: 'Thử Cu + HCl (Kim loại đứng sau H không PƯ)',
            chemicalIds: ['cu_s', 'hcl_aq'],
            scenarioId: 'sour_soup_cookware',
          },
        ]
      : hasAcid
        ? [
            {
              labelVi: 'Thử CaCO₃ + Giấm ăn (Tẩy cặn ấm đun)',
              chemicalIds: ['caco3_s', 'vinegar_aq'],
              scenarioId: 'kettle_descaling_acid_rain',
            },
            {
              labelVi: 'Thử Ca(OH)₂ + HCl (Bón vôi khử chua đất)',
              chemicalIds: ['caoh2_aq', 'hcl_aq'],
              scenarioId: 'soil_liming',
            },
          ]
        : [
            {
              labelVi: 'Thử CuSO₄ + Ca(OH)₂ (Pha dung dịch Boóc-đô)',
              chemicalIds: ['cuso4_aq', 'caoh2_aq'],
              scenarioId: 'bordeaux_fungicide',
            },
            {
              labelVi: 'Thử Hồ tinh bột + I₂ (Thử tinh bột thực phẩm)',
              chemicalIds: ['starch_aq', 'i2_aq'],
              scenarioId: 'starch_food_test',
            },
          ];

    return {
      isOutOfScope: true,
      scenario: null,
      studentMixtureSummaryVi: summary,
      matchTier: 'out_of_scope',
      safetyLockBannerVi: null,
      outOfScopeMessageVi:
        'Tổ hợp chất này nằm ngoài phạm vi kiểm chứng KHTN 6–9 nên hệ thống KHÔNG tự suy diễn ứng dụng thực tế. Hãy thử 1 trong 2 thí nghiệm liên quan đã được kiểm chứng dưới đây:',
      suggestedPairs,
    };
  }

  // Tầng A: Khớp theo ruleId cụ thể (nếu có)
  if (matchedRuleId && RULE_ID_TO_SCENARIO[matchedRuleId]) {
    const sid = RULE_ID_TO_SCENARIO[matchedRuleId];
    return {
      isOutOfScope: false,
      scenario: REAL_WORLD_SCENARIOS[sid],
      studentMixtureSummaryVi: summary,
      matchTier: 'rule_exact',
      safetyLockBannerVi: buildSafetyLockBanner(sid, selectedIds),
    };
  }

  // Tầng B: Suy luận động theo họ phản ứng / chất học sinh tự chọn trong Chế độ Tự do
  const has = (id: string) => selectedIds.includes(id);
  const hasAny = (set: Set<string>) => selectedIds.some((id) => set.has(id));
  const hasAcid = hasAny(ACID_IDS) || activeChemicals.some((c) => c.category === 'acid');
  const hasBase = hasAny(BASE_IDS) || activeChemicals.some((c) => c.category === 'base');
  const hasMetal = hasAny(METAL_IDS) || activeChemicals.some((c) => c.category === 'metal');

  let inferredId: RealWorldScenarioId | null = null;

  // 1. Hồ tinh bột / Iodine
  if (has('starch_aq') || has('i2_aq')) {
    inferredId = 'starch_food_test';
  }
  // 2. Oxy già H2O2 + MnO2
  else if (has('h2o2_aq') || has('mno2_s')) {
    inferredId = 'wound_h2o2_catalase';
  }
  // 3. Tráng bạc Glucose + Tollens / AgNO3
  else if (has('c6h12o6_aq') || has('tollens_aq')) {
    inferredId = 'silver_mirror_thermos';
  }
  // 4. Dung dịch Boóc-đô: CuSO4 + Base
  else if (has('cuso4_aq') && hasBase) {
    inferredId = 'bordeaux_fungicide';
  }
  // 5. Baking soda (NaHCO3) + acid hoặc Coca + Mentos sinh CO2
  else if (hasAny(BAKING_IDS) || (has('coca_cola') && has('mentos_s'))) {
    inferredId = 'baking_fire_extinguisher';
  }
  // 6. Muối carbonate (CaCO3 / Na2CO3) + acid
  else if (hasAny(CARBONATE_IDS)) {
    inferredId = 'kettle_descaling_acid_rain';
  }
  // 7. Tẩy gỉ sét: Fe2O3 / CuO / MgO + acid
  else if (hasAny(OXIDE_IDS) && (hasAcid || has('fe2o3_s') || has('cuo_s'))) {
    inferredId = has('cao_s') && !hasAcid ? 'soil_liming' : 'rust_removal';
  }
  // 8. Kim loại + acid (kể cả Cu + HCl không phản ứng!)
  else if (hasMetal && hasAcid) {
    inferredId = 'sour_soup_cookware';
  }
  // 9. Trung hòa Acid + Base
  else if (hasAcid && hasBase) {
    inferredId = 'soil_liming';
  }
  // 10. Tách chất vật lý (Dầu ăn, cát, nước, muối ăn, đường)
  else if (
    has('cooking_oil_l') ||
    has('cooking_oil') ||
    has('sand_s') ||
    (result.kind === 'physical' && hasAny(PHYSICAL_SEP_IDS))
  ) {
    inferredId = 'oil_water_filtration';
  }
  // Đơn chất acid/base -> hướng tới ứng dụng gần nhất
  else if (hasBase || has('cao_s')) {
    inferredId = 'soil_liming';
  } else if (hasMetal) {
    inferredId = 'sour_soup_cookware';
  } else if (hasAcid) {
    inferredId = 'kettle_descaling_acid_rain';
  } else if (has('cuso4_aq')) {
    inferredId = 'bordeaux_fungicide';
  } else if (hasAny(PHYSICAL_SEP_IDS)) {
    inferredId = 'oil_water_filtration';
  }

  if (inferredId) {
    return {
      isOutOfScope: false,
      scenario: REAL_WORLD_SCENARIOS[inferredId],
      studentMixtureSummaryVi: summary,
      matchTier: 'family_inferred',
      safetyLockBannerVi: buildSafetyLockBanner(inferredId, selectedIds),
    };
  }

  // Fallback sạch cho trạng thái bàn trống
  return {
    isOutOfScope: false,
    scenario: REAL_WORLD_SCENARIOS.soil_liming,
    studentMixtureSummaryVi: summary,
    matchTier: 'fallback_catalog',
    safetyLockBannerVi: null,
  };
}
