import chemicalsJson from '../data/chemicals.json';
import rulesJson from '../data/rules.json';
import type {
  Chemical,
  DemoScenario,
  GhsWarningLevel,
  ReactionResult,
  ReactionRuleRecord,
  VisualState,
} from '../types/lab';

export const CHEMICAL_CATALOG: Chemical[] = chemicalsJson as Chemical[];
export const TIER1_RULES: ReactionRuleRecord[] = rulesJson as ReactionRuleRecord[];

// Dãy hoạt động hóa học chuẩn SGK KHTN 9 (tr. 93)
export const REACTIVITY_SERIES = [
  'K',
  'Na',
  'Ca',
  'Mg',
  'Al',
  'Zn',
  'Fe',
  'Pb',
  'H',
  'Cu',
  'Ag',
  'Au',
] as const;

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'demo_cuso4_naoh',
    badge: 'Demo 1 • Kết tủa',
    titleVi: 'CuSO4 + 2NaOH',
    subtitleVi: 'Kết tủa xanh lam Cu(OH)2, không sủi bọt',
    chemicalIds: ['cuso4_aq', 'naoh_aq'],
  },
  {
    id: 'demo_baking_vinegar',
    badge: 'Demo 2 • Khí CO2',
    titleVi: 'Baking Soda + Giấm ăn',
    subtitleVi: 'Sủi bọt khí CO2 mạnh, thu nhiệt nhẹ',
    chemicalIds: ['baking_soda_s', 'vinegar_aq'],
  },
  {
    id: 'demo_cu_hcl',
    badge: 'Demo 3 • Không PƯ',
    titleVi: 'Cu + HCl',
    subtitleVi: 'Dãy hoạt động hóa học (Cu đứng sau H)',
    chemicalIds: ['cu_s', 'hcl_aq'],
  },
  {
    id: 'demo_coca_mentos',
    badge: 'Demo 4 • Vật lý',
    titleVi: 'Coca-Cola + Mentos',
    subtitleVi: 'Tạo tâm mầm thoát CO2 — không có PTHH',
    chemicalIds: ['coca_cola', 'mentos_s'],
  },
];

export const INITIAL_VISUAL_STATE: VisualState = {
  liquidLevel: 0.0,
  liquidColorHex: '#d8eefc',
  liquidOpacity: 0.2,
  bubbleRate: 0,
  bubbleColorHex: '#ffffff',
  precipitateAmount: 0,
  precipitateColorHex: '#ffffff',
  smokeLevel: 0,
  temperatureC: 25.0,
  pH: null,
  burnerOn: false,
  progress: 0,
};

const CHEMICAL_PH_MAP: Record<string, number | null> = {
  hcl_aq: 1.2,
  h2so4_aq: 1.1,
  hno3_aq: 1.2,
  vinegar_aq: 2.9,
  naoh_aq: 13.0,
  koh_aq: 13.2,
  caoh2_aq: 12.2,
  baoh2_aq: 12.6,
  cuso4_aq: 4.8,
  nacl_s: 7.0,
  caco3_s: 7.4,
  na2co3_aq: 11.2,
  baking_soda_s: 8.3,
  agno3_aq: 5.8,
  tollens_aq: 9.8,
  bacl2_aq: 6.9,
  na2so4_aq: 7.0,
  feso4_aq: 4.6,
  al2so43_aq: 3.8,
  cao_s: 12.4,
  cuo_s: null,
  fe2o3_s: null,
  mgo_s: 9.5,
  mno2_s: null,
  mg_s: null,
  al_s: null,
  zn_s: null,
  fe_s: null,
  cu_s: null,
  c2h5oh_l: 7.0,
  c6h12o6_aq: 7.0,
  starch_aq: 6.8,
  i2_aq: 5.5,
  phenolphthalein_aq: 7.0,
  litmus_paper: null,
  water_l: 7.0,
  h2o2_aq: 6.2,
  cooking_oil_l: 7.0,
  sand_s: null,
  sugar_s: 7.0,
  coca_cola: 2.6,
  mentos_s: 7.0,
};

const GHS_SEVERITY: Record<GhsWarningLevel, number> = {
  safe: 0,
  irritant: 1,
  flammable: 2,
  corrosive: 3,
  toxic: 4,
};

const PASSIVE_INDICATORS = new Set(['litmus_paper', 'phenolphthalein_aq']);

function highestGhs(chemicals: Chemical[]): GhsWarningLevel {
  return chemicals.reduce<GhsWarningLevel>((acc, item) => {
    return GHS_SEVERITY[item.ghsLevel] > GHS_SEVERITY[acc] ? item.ghsLevel : acc;
  }, 'safe');
}

function normalizeReactantIds(ids: string[]): string[] {
  return Array.from(new Set(ids.filter((id) => !PASSIVE_INDICATORS.has(id)))).sort();
}

function applyBurnerEffect(visual: VisualState, burnerOn: boolean, alreadyHeated = false): VisualState {
  if (!burnerOn) {
    return { ...visual, burnerOn: false };
  }
  if (alreadyHeated) {
    return { ...visual, burnerOn: true };
  }
  const hasLiquid = visual.liquidLevel > 0.05;
  return {
    ...visual,
    burnerOn: true,
    temperatureC: Number((visual.temperatureC + (hasLiquid ? 32.5 : 18.0)).toFixed(1)),
    smokeLevel: hasLiquid ? Math.max(visual.smokeLevel, 0.28) : visual.smokeLevel,
  };
}

function applyPhenolphthaleinOverlay(
  result: ReactionResult,
  hasPhenolphthalein: boolean
): ReactionResult {
  if (!hasPhenolphthalein) return result;
  const pH = result.targetVisual.pH;
  if (pH !== null && pH >= 8.3) {
    return {
      ...result,
      phenomenonVi: `${result.phenomenonVi} Dung dịch phenolphthalein chuyển sang màu hồng cánh sen đậm (môi trường base, pH = ${pH.toFixed(1)}).`,
      targetVisual: {
        ...result.targetVisual,
        liquidColorHex: '#ec4899',
        liquidOpacity: Math.max(0.45, result.targetVisual.liquidOpacity),
      },
    };
  }
  return {
    ...result,
    phenomenonVi: `${result.phenomenonVi} Dung dịch phenolphthalein không đổi màu (môi trường trung tính hoặc acid).`,
  };
}

function evaluateSingleChemical(chem: Chemical, burnerOn: boolean): ReactionResult {
  const isSolid = chem.state === 'solid';
  const baseVisual: VisualState = {
    liquidLevel: isSolid ? 0.14 : 0.42,
    liquidColorHex: isSolid ? '#e6f3fc' : chem.defaultColorHex,
    liquidOpacity: isSolid ? 0.18 : chem.defaultOpacity,
    bubbleRate: chem.id === 'coca_cola' ? 0.12 : 0,
    bubbleColorHex: chem.id === 'coca_cola' ? '#e7ccb0' : '#ffffff',
    precipitateAmount: isSolid ? 0.24 : 0,
    precipitateColorHex: isSolid ? chem.defaultColorHex : '#ffffff',
    smokeLevel: 0,
    temperatureC: 25.0,
    pH: CHEMICAL_PH_MAP[chem.id] ?? 7.0,
    burnerOn,
    progress: 35,
  };

  return {
    kind: 'no_reaction',
    tier: 'tier1_sgk_verified',
    phenomenonVi: `Đã cho ${chem.nameVi} vào cốc thủy tinh. Chọn thêm một chất khác hoặc bật đèn cồn / thử chất chỉ thị để quan sát hiện tượng.`,
    thermalStatus: 'neutral',
    ghsLevel: chem.ghsLevel,
    safetyAlertVi: chem.safetyNoteVi,
    sgkRef: chem.sgkRef,
    targetVisual: applyBurnerEffect(baseVisual, burnerOn),
  };
}

function buildHeatRequiredHold(
  reactants: Chemical[],
  rule: ReactionRuleRecord
): ReactionResult {
  const solid = reactants.find((r) => r.state === 'solid');
  const liquid = reactants.find((r) => r.state !== 'solid');
  return {
    kind: 'no_reaction',
    tier: 'tier1_sgk_verified',
    requiresHeat: true,
    phenomenonVi: `Hỗn hợp (${reactants.map((r) => r.nameVi).join(' + ')}) cần đun nóng mới phản ứng rõ rệt. Hãy bật đèn cồn (🔥 Đun nóng) để kích hoạt phản ứng!`,
    thermalStatus: 'neutral',
    ghsLevel: highestGhs(reactants),
    safetyAlertVi: rule.result.safetyAlertVi,
    sgkRef: rule.result.sgkRef,
    targetVisual: {
      liquidLevel: liquid ? 0.48 : 0.14,
      liquidColorHex: liquid ? liquid.defaultColorHex : '#e2e8f0',
      liquidOpacity: liquid ? liquid.defaultOpacity : 0.18,
      bubbleRate: 0,
      bubbleColorHex: '#ffffff',
      precipitateAmount: solid ? 0.24 : 0,
      precipitateColorHex: solid ? solid.defaultColorHex : '#ffffff',
      smokeLevel: 0,
      temperatureC: 25.0,
      pH: liquid ? (CHEMICAL_PH_MAP[liquid.id] ?? 7.0) : null,
      burnerOn: false,
      progress: 25,
    },
  };
}

function extractMetalSymbolFromSalt(formula: string): string | null {
  const match = formula.match(/^(Cu|Ag|Fe|Zn|Al|Mg|Ca|Ba|Na|K)/);
  return match ? match[1] : null;
}

/**
 * Tầng 2: Suy luận tất định theo Bảng tính tan & Dãy hoạt động hóa học KHTN 8–9.
 */
function inferTier2Reaction(
  reactants: Chemical[],
  burnerOn: boolean
): ReactionResult | null {
  if (reactants.length !== 2) return null;

  const hasAcid = reactants.find(
    (c) =>
      c.category === 'acid' ||
      c.activeIngredients?.some((ing) => ing === 'CH3COOH' || ing === 'H3PO4')
  );
  const hasBase = reactants.find((c) => c.category === 'base');
  const hasCarbonate = reactants.find(
    (c) =>
      c.formula.includes('CO3') ||
      c.activeIngredients?.some((ing) => ing.includes('CO3'))
  );
  const hasMetal = reactants.find((c) => c.category === 'metal');
  const hasSalt = reactants.find((c) => c.category === 'salt');
  const hasWater = reactants.find((c) => c.id === 'water_l');

  // 1. Kim loại trung bình/yếu (Mg, Al, Zn, Fe, Cu) + Nước ở nhiệt độ thường -> Không phản ứng
  if (hasMetal && hasWater) {
    return {
      kind: 'no_reaction',
      tier: 'tier2_rule_inferred',
      phenomenonVi: `Suy luận dãy hoạt động hóa học (Tầng 2): Kim loại ${hasMetal.nameVi} (${hasMetal.formula}) không phản ứng với nước ở điều kiện thường.`,
      thermalStatus: 'neutral',
      ghsLevel: highestGhs(reactants),
      safetyAlertVi: hasMetal.safetyNoteVi,
      sgkRef: 'KHTN 9 - KNTT, tr. 93',
      targetVisual: applyBurnerEffect(
        {
          liquidLevel: 0.46,
          liquidColorHex: '#d8f0ff',
          liquidOpacity: 0.2,
          bubbleRate: 0,
          bubbleColorHex: '#ffffff',
          precipitateAmount: 0.16,
          precipitateColorHex: hasMetal.defaultColorHex,
          smokeLevel: 0,
          temperatureC: 25.0,
          pH: 7.0,
          burnerOn: false,
          progress: 100,
        },
        burnerOn
      ),
    };
  }

  // 2. Kim loại + Acid loãng dựa trên Dãy hoạt động hóa học (so vị trí với H)
  if (hasMetal && hasAcid) {
    const metalIdx = REACTIVITY_SERIES.indexOf(
      hasMetal.formula as (typeof REACTIVITY_SERIES)[number]
    );
    const hIdx = REACTIVITY_SERIES.indexOf('H');
    if (metalIdx !== -1 && metalIdx < hIdx) {
      return {
        kind: 'chemical',
        tier: 'tier2_rule_inferred',
        equationLatex: `${hasMetal.formula} + 2H+ -> ${hasMetal.formula}^{2+} + H2 ^`,
        phenomenonVi: `Suy luận dãy hoạt động hóa học (Tầng 2): Kim loại ${hasMetal.nameVi} đứng trước H nên phản ứng với ${hasAcid.nameVi}, giải phóng bọt khí hydrogen (H2) và tỏa nhiệt nhẹ.`,
        thermalStatus: 'exothermic',
        ghsLevel: highestGhs(reactants),
        safetyAlertVi: hasAcid.safetyNoteVi,
        sgkRef: 'KHTN 9 - KNTT, tr. 92–93',
        targetVisual: applyBurnerEffect(
          {
            liquidLevel: 0.54,
            liquidColorHex: hasAcid.defaultColorHex,
            liquidOpacity: Math.max(0.24, hasAcid.defaultOpacity),
            bubbleRate: 0.78,
            bubbleColorHex: '#ffffff',
            precipitateAmount: 0.1,
            precipitateColorHex: hasMetal.defaultColorHex,
            smokeLevel: 0.06,
            temperatureC: 30.8,
            pH: 3.4,
            burnerOn: false,
            progress: 100,
          },
          burnerOn
        ),
      };
    }

    return {
      kind: 'no_reaction',
      tier: 'tier2_rule_inferred',
      phenomenonVi: `Suy luận dãy hoạt động hóa học (Tầng 2): Kim loại ${hasMetal.nameVi} đứng sau hydrogen (H) nên không phản ứng với ${hasAcid.nameVi}.`,
      thermalStatus: 'neutral',
      ghsLevel: highestGhs(reactants),
      safetyAlertVi: hasAcid.safetyNoteVi,
      sgkRef: 'KHTN 9 - KNTT, tr. 92–93',
      targetVisual: applyBurnerEffect(
        {
          liquidLevel: 0.48,
          liquidColorHex: hasAcid.defaultColorHex,
          liquidOpacity: hasAcid.defaultOpacity,
          bubbleRate: 0,
          bubbleColorHex: '#ffffff',
          precipitateAmount: 0.16,
          precipitateColorHex: hasMetal.defaultColorHex,
          smokeLevel: 0,
          temperatureC: 25.0,
          pH: CHEMICAL_PH_MAP[hasAcid.id] ?? 2.8,
          burnerOn: false,
          progress: 100,
        },
        burnerOn
      ),
    };
  }

  // 3. Kim loại mạnh đẩy kim loại yếu hơn khỏi dung dịch muối (trừ K, Na, Ca)
  if (hasMetal && hasSalt && hasSalt.state === 'aqueous') {
    const saltMetal = extractMetalSymbolFromSalt(hasSalt.formula);
    const mIdx = REACTIVITY_SERIES.indexOf(
      hasMetal.formula as (typeof REACTIVITY_SERIES)[number]
    );
    const sIdx = saltMetal
      ? REACTIVITY_SERIES.indexOf(saltMetal as (typeof REACTIVITY_SERIES)[number])
      : -1;
    if (mIdx >= 3 && sIdx !== -1 && mIdx < sIdx) {
      const precipHex =
        saltMetal === 'Cu' ? '#b85d30' : saltMetal === 'Ag' ? '#cbd5e1' : '#64748b';
      return {
        kind: 'chemical',
        tier: 'tier2_rule_inferred',
        equationLatex: `${hasMetal.formula} + ${saltMetal}^{2+} -> ${hasMetal.formula}^{2+} + ${saltMetal} v`,
        phenomenonVi: `Suy luận dãy hoạt động hóa học (Tầng 2): Kim loại ${hasMetal.nameVi} hoạt động mạnh hơn ${saltMetal} nên đẩy ${saltMetal} kết tủa ra khỏi dung dịch ${hasSalt.nameVi}; không có bọt khí.`,
        thermalStatus: 'neutral',
        ghsLevel: highestGhs(reactants),
        safetyAlertVi: hasSalt.safetyNoteVi,
        sgkRef: 'KHTN 9 - KNTT, tr. 92–93',
        targetVisual: applyBurnerEffect(
          {
            liquidLevel: 0.54,
            liquidColorHex: '#cfe8f7',
            liquidOpacity: 0.36,
            bubbleRate: 0,
            bubbleColorHex: '#ffffff',
            precipitateAmount: 0.44,
            precipitateColorHex: precipHex,
            smokeLevel: 0,
            temperatureC: 26.5,
            pH: 5.5,
            burnerOn: false,
            progress: 100,
          },
          burnerOn
        ),
      };
    }
    if (mIdx !== -1 && sIdx !== -1 && mIdx >= sIdx) {
      return {
        kind: 'no_reaction',
        tier: 'tier2_rule_inferred',
        phenomenonVi: `Suy luận dãy hoạt động hóa học (Tầng 2): Kim loại ${hasMetal.nameVi} không mạnh hơn ${saltMetal} nên không đẩy được kim loại ra khỏi muối ${hasSalt.nameVi}.`,
        thermalStatus: 'neutral',
        ghsLevel: highestGhs(reactants),
        safetyAlertVi: hasSalt.safetyNoteVi,
        sgkRef: 'KHTN 9 - KNTT, tr. 92–93',
        targetVisual: applyBurnerEffect(
          {
            liquidLevel: 0.48,
            liquidColorHex: hasSalt.defaultColorHex,
            liquidOpacity: hasSalt.defaultOpacity,
            bubbleRate: 0,
            bubbleColorHex: '#ffffff',
            precipitateAmount: 0.16,
            precipitateColorHex: hasMetal.defaultColorHex,
            smokeLevel: 0,
            temperatureC: 25.0,
            pH: CHEMICAL_PH_MAP[hasSalt.id] ?? 6.5,
            burnerOn: false,
            progress: 100,
          },
          burnerOn
        ),
      };
    }
  }

  // 4. Bảng tính tan: Ba2+ + SO4(2-) -> BaSO4↓ trắng
  const hasBa = reactants.find((c) => c.formula.startsWith('Ba'));
  const hasSO4 = reactants.find((c) => c.formula.includes('SO4'));
  if (hasBa && hasSO4) {
    return {
      kind: 'chemical',
      tier: 'tier2_rule_inferred',
      equationLatex: 'Ba^{2+} + SO4^{2-} -> BaSO4 v',
      phenomenonVi: `Suy luận bảng tính tan (Tầng 2): Ion Ba2+ từ ${hasBa.nameVi} kết hợp ion SO4(2-) từ ${hasSO4.nameVi} tạo kết tủa trắng dày BaSO4 không tan, không có bọt khí.`,
      thermalStatus: 'neutral',
      ghsLevel: highestGhs(reactants),
      safetyAlertVi: hasBa.safetyNoteVi,
      sgkRef: 'KHTN 8 - KNTT, tr. 50',
      targetVisual: applyBurnerEffect(
        {
          liquidLevel: 0.6,
          liquidColorHex: '#f1f5f9',
          liquidOpacity: 0.78,
          bubbleRate: 0,
          bubbleColorHex: '#ffffff',
          precipitateAmount: 0.82,
          precipitateColorHex: '#ffffff',
          smokeLevel: 0,
          temperatureC: 25.5,
          pH: 7.0,
          burnerOn: false,
          progress: 100,
        },
        burnerOn
      ),
    };
  }

  // 5. Bảng tính tan: Ag+ + Cl- -> AgCl↓ trắng
  const hasAg = reactants.find((c) => c.formula === 'AgNO3');
  const hasCl = reactants.find((c) => c.formula.includes('Cl'));
  if (hasAg && hasCl) {
    return {
      kind: 'chemical',
      tier: 'tier2_rule_inferred',
      equationLatex: 'Ag+ + Cl- -> AgCl v',
      phenomenonVi: `Suy luận bảng tính tan (Tầng 2): Ion Ag+ kết hợp ion Cl- từ ${hasCl.nameVi} tạo kết tủa trắng AgCl không tan, không có bọt khí.`,
      thermalStatus: 'neutral',
      ghsLevel: highestGhs(reactants),
      safetyAlertVi: hasAg.safetyNoteVi,
      sgkRef: 'KHTN 8 - KNTT, tr. 50',
      targetVisual: applyBurnerEffect(
        {
          liquidLevel: 0.6,
          liquidColorHex: '#f1f5f9',
          liquidOpacity: 0.74,
          bubbleRate: 0,
          bubbleColorHex: '#ffffff',
          precipitateAmount: 0.76,
          precipitateColorHex: '#f8fafc',
          smokeLevel: 0,
          temperatureC: 25.2,
          pH: 6.5,
          burnerOn: false,
          progress: 100,
        },
        burnerOn
      ),
    };
  }

  // 6. Acid + Carbonate / Hydrogencarbonate -> khí CO2 (phương trình ion cân bằng chuẩn)
  if (hasAcid && hasCarbonate) {
    const acidFormula = hasAcid.activeIngredients?.[0] ?? hasAcid.formula;
    const isBicarbonate = hasCarbonate.formula.includes('HCO3');
    const isSolidCaCO3 = hasCarbonate.formula === 'CaCO3';
    const ionicEq = isBicarbonate
      ? 'HCO3- + H+ -> H2O + CO2 ^'
      : isSolidCaCO3
        ? 'CaCO3 + 2H+ -> Ca^{2+} + H2O + CO2 ^'
        : 'CO3^{2-} + 2H+ -> H2O + CO2 ^';
    return {
      kind: 'chemical',
      tier: 'tier2_rule_inferred',
      equationLatex: ionicEq,
      phenomenonVi: `Suy luận luật ion (Tầng 2): Ion H+ từ ${hasAcid.nameVi} (${acidFormula}) tác dụng với muối ${hasCarbonate.nameVi} giải phóng bọt khí CO2 không màu, không tạo kết tủa.`,
      thermalStatus: 'endothermic',
      ghsLevel: highestGhs(reactants),
      safetyAlertVi: hasAcid.safetyNoteVi,
      sgkRef: 'KHTN 8 - KNTT, tr. 49–51',
      targetVisual: applyBurnerEffect(
        {
          liquidLevel: 0.6,
          liquidColorHex: hasAcid.defaultColorHex,
          liquidOpacity: Math.min(0.85, Math.max(0.28, hasAcid.defaultOpacity)),
          bubbleRate: 0.82,
          bubbleColorHex: '#f8fafc',
          precipitateAmount: 0,
          precipitateColorHex: '#ffffff',
          smokeLevel: 0.1,
          temperatureC: 22.8,
          pH: 5.8,
          burnerOn: false,
          progress: 100,
        },
        burnerOn
      ),
    };
  }

  // 7. Acid + Base -> trung hòa tỏa nhiệt
  if (hasAcid && hasBase) {
    return {
      kind: 'chemical',
      tier: 'tier2_rule_inferred',
      equationLatex: 'H+ + OH- -> H2O',
      phenomenonVi: `Suy luận luật ion (Tầng 2): Phản ứng trung hòa giữa ${hasAcid.nameVi} và ${hasBase.nameVi} tạo muối và nước, tỏa nhiệt nhẹ và không sinh khí.`,
      thermalStatus: 'exothermic',
      ghsLevel: highestGhs(reactants),
      safetyAlertVi: hasBase.safetyNoteVi,
      sgkRef: 'KHTN 8 - KNTT, tr. 40',
      targetVisual: applyBurnerEffect(
        {
          liquidLevel: 0.62,
          liquidColorHex: hasAcid.id === 'coca_cola' ? '#5c3420' : '#eaf5ff',
          liquidOpacity: hasAcid.id === 'coca_cola' ? 0.68 : 0.24,
          bubbleRate: 0,
          bubbleColorHex: '#ffffff',
          precipitateAmount: 0,
          precipitateColorHex: '#ffffff',
          smokeLevel: 0.04,
          temperatureC: 30.2,
          pH: 7.0,
          burnerOn: false,
          progress: 100,
        },
        burnerOn
      ),
    };
  }

  // 8. Muối Cu2+/Fe2+/Al3+ + Base tan -> kết tủa hydroxide
  if (hasBase && hasSalt) {
    if (hasSalt.formula === 'CuSO4') {
      return {
        kind: 'chemical',
        tier: 'tier2_rule_inferred',
        equationLatex: 'Cu^{2+} + 2OH- -> Cu(OH)2 v',
        phenomenonVi: `Suy luận bảng tính tan (Tầng 2): Tạo kết tủa keo xanh lam copper(II) hydroxide Cu(OH)2 không tan, không có bọt khí.`,
        thermalStatus: 'neutral',
        ghsLevel: highestGhs(reactants),
        safetyAlertVi: hasBase.safetyNoteVi,
        sgkRef: 'KHTN 8 - KNTT, tr. 50',
        targetVisual: applyBurnerEffect(
          {
            liquidLevel: 0.62,
            liquidColorHex: '#7ac2fa',
            liquidOpacity: 0.58,
            bubbleRate: 0,
            bubbleColorHex: '#ffffff',
            precipitateAmount: 0.78,
            precipitateColorHex: '#1463e6',
            smokeLevel: 0,
            temperatureC: 26.0,
            pH: 9.2,
            burnerOn: false,
            progress: 100,
          },
          burnerOn
        ),
      };
    }
    if (hasSalt.formula === 'FeSO4' || hasSalt.formula === 'Al2(SO4)3') {
      const isFe = hasSalt.formula === 'FeSO4';
      return {
        kind: 'chemical',
        tier: 'tier2_rule_inferred',
        equationLatex: isFe ? 'Fe^{2+} + 2OH- -> Fe(OH)2 v' : 'Al^{3+} + 3OH- -> Al(OH)3 v',
        phenomenonVi: isFe
          ? 'Suy luận bảng tính tan (Tầng 2): Tạo kết tủa trắng xanh iron(II) hydroxide Fe(OH)2 không tan, không có bọt khí.'
          : 'Suy luận bảng tính tan (Tầng 2): Tạo kết tủa keo trắng aluminium hydroxide Al(OH)3 không tan, không có bọt khí.',
        thermalStatus: 'neutral',
        ghsLevel: highestGhs(reactants),
        safetyAlertVi: hasBase.safetyNoteVi,
        sgkRef: 'KHTN 8 - KNTT, tr. 50',
        targetVisual: applyBurnerEffect(
          {
            liquidLevel: 0.6,
            liquidColorHex: isFe ? '#bbf7d0' : '#f1f5f9',
            liquidOpacity: 0.66,
            bubbleRate: 0,
            bubbleColorHex: '#ffffff',
            precipitateAmount: 0.74,
            precipitateColorHex: isFe ? '#6ee7b7' : '#f8fafc',
            smokeLevel: 0,
            temperatureC: 25.5,
            pH: 9.0,
            burnerOn: false,
            progress: 100,
          },
          burnerOn
        ),
      };
    }
  }

  return null;
}

/**
 * Tầng 3: Ngoài phạm vi kiểm chứng -> khóa hiệu ứng 3D ở trạng thái trung tính.
 */
function buildTier3OutOfScope(
  reactants: Chemical[],
  burnerOn: boolean
): ReactionResult {
  const neutralVisual: VisualState = {
    liquidLevel: reactants.length > 0 ? 0.5 : 0,
    liquidColorHex: '#cbd5e1',
    liquidOpacity: 0.35,
    bubbleRate: 0,
    bubbleColorHex: '#ffffff',
    precipitateAmount: 0,
    precipitateColorHex: '#ffffff',
    smokeLevel: 0,
    temperatureC: 25.0,
    pH: 7.0,
    burnerOn,
    progress: 0,
  };

  const names = reactants.map((r) => r.nameVi).join(' + ');
  return {
    kind: 'out_of_scope',
    tier: 'tier3_unverified',
    phenomenonVi: `Ngoài phạm vi mô phỏng kiểm chứng: Tổ hợp (${names}) chưa có trong ngân hàng phản ứng kiểm chứng KHTN 6–9. Hiệu ứng 3D được khóa ở trạng thái trung tính để tránh sai lệch kiến thức.`,
    thermalStatus: 'neutral',
    ghsLevel: highestGhs(reactants),
    safetyAlertVi:
      'Ngoài phạm vi mô phỏng kiểm chứng — không tự suy diễn hiện tượng. Hãy chọn các cặp chất chuẩn SGK hoặc dùng bài thực hành mẫu.',
    targetVisual: applyBurnerEffect(neutralVisual, burnerOn),
  };
}

export interface EvaluateOptions {
  burnerOn?: boolean;
  catalog?: Chemical[];
  rules?: ReactionRuleRecord[];
}

export function evaluateMixture(
  chemicalIds: string[],
  options: EvaluateOptions = {}
): ReactionResult {
  const burnerOn = options.burnerOn ?? false;
  const catalog = options.catalog ?? CHEMICAL_CATALOG;
  const rules = options.rules ?? TIER1_RULES;

  const hasPhenolphthalein = chemicalIds.includes('phenolphthalein_aq');
  const cleanedIds = normalizeReactantIds(chemicalIds);

  if (cleanedIds.length === 0) {
    if (hasPhenolphthalein) {
      const pp = catalog.find((c) => c.id === 'phenolphthalein_aq');
      if (pp) return evaluateSingleChemical(pp, burnerOn);
    }
    return {
      kind: 'no_reaction',
      tier: 'tier1_sgk_verified',
      phenomenonVi:
        'Cốc thủy tinh đang trống. Hãy chọn hóa chất ở bảng bên trái (hoặc cầm trực tiếp chai lọ/ống nghiệm 3D kéo rót vào cốc) để bắt đầu thí nghiệm.',
      thermalStatus: 'neutral',
      ghsLevel: 'safe',
      safetyAlertVi:
        'Sẵn sàng thí nghiệm trong chế độ Guest Mode. Tuân thủ quy tắc an toàn phòng thí nghiệm KHTN.',
      targetVisual: applyBurnerEffect(INITIAL_VISUAL_STATE, burnerOn),
    };
  }

  const reactants = cleanedIds
    .map((id) => catalog.find((c) => c.id === id))
    .filter((c): c is Chemical => Boolean(c));

  if (reactants.length === 0) {
    return buildTier3OutOfScope([], burnerOn);
  }

  // Tầng 1: Tra cứu chính xác tổ hợp chuẩn SGK trong JSON/DB (bao gồm cả phản ứng 1 chất cần nhiệt như CaCO3)
  const matchedRule = rules.find((rule) => {
    const ruleIds = normalizeReactantIds(rule.reactantIds);
    return (
      ruleIds.length === cleanedIds.length &&
      ruleIds.every((id, index) => id === cleanedIds[index])
    );
  });

  if (matchedRule) {
    const needsHeat = Boolean(matchedRule.requiresHeat ?? matchedRule.result.requiresHeat);
    if (needsHeat && !burnerOn) {
      return applyPhenolphthaleinOverlay(
        buildHeatRequiredHold(reactants, matchedRule),
        hasPhenolphthalein
      );
    }
    const res: ReactionResult = {
      ...matchedRule.result,
      targetVisual: applyBurnerEffect(
        matchedRule.result.targetVisual,
        burnerOn,
        needsHeat && burnerOn
      ),
    };
    return applyPhenolphthaleinOverlay(res, hasPhenolphthalein);
  }

  if (reactants.length === 1) {
    return applyPhenolphthaleinOverlay(
      evaluateSingleChemical(reactants[0], burnerOn),
      hasPhenolphthalein
    );
  }

  // Pha loãng dung dịch bằng nước cất (cho các dung dịch tan không có quy tắc đặc biệt)
  if (reactants.length === 2 && reactants.some((c) => c.id === 'water_l')) {
    const solute = reactants.find((c) => c.id !== 'water_l')!;
    if (solute.state === 'aqueous' || solute.state === 'liquid') {
      const single = evaluateSingleChemical(solute, burnerOn);
      return applyPhenolphthaleinOverlay(
        {
          ...single,
          kind: 'physical',
          tier: 'tier1_sgk_verified',
          phenomenonVi: `Pha loãng ${solute.nameVi} bằng nước cất (H2O). Không xảy ra phản ứng hóa học mới; màu sắc và nồng độ dung dịch nhạt hơn.`,
          targetVisual: {
            ...single.targetVisual,
            liquidLevel: Math.min(0.75, single.targetVisual.liquidLevel + 0.2),
            liquidOpacity: Math.max(
              0.18,
              Number((single.targetVisual.liquidOpacity * 0.72).toFixed(2))
            ),
            progress: 100,
          },
        },
        hasPhenolphthalein
      );
    }
  }

  // Tầng 2: Suy luận tất định theo Bảng tính tan & Dãy hoạt động hóa học
  const tier2 = inferTier2Reaction(reactants, burnerOn);
  if (tier2) {
    return applyPhenolphthaleinOverlay(tier2, hasPhenolphthalein);
  }

  // Tầng 3: Ngoài phạm vi kiểm chứng
  return buildTier3OutOfScope(reactants, burnerOn);
}
