/**
 * DETERMINISTIC PHYSICS ENGINE (KHTN 6–9 GDPT 2018)
 * Tuyệt đối không dùng AI tính số liệu vật lí — 100% công thức chính xác, đồng bộ với Python backend.
 */

export type PhysicsLabId =
  | 'spring_dynamometer'
  | 'light_reflection'
  | 'density_archimedes'
  | 'ohm_circuit'
  | 'refraction_lens';

export interface PhysicsLabMeta {
  id: PhysicsLabId;
  grade: 6 | 7 | 8 | 9;
  cluster: 'mechanics' | 'optics' | 'electricity';
  titleVi: string;
  shortTitle: string;
  sgkRef: string;
  formulaLatex: string;
}

export const PHYSICS_LABS: PhysicsLabMeta[] = [
  {
    id: 'spring_dynamometer',
    grade: 6,
    cluster: 'mechanics',
    titleVi: 'Bài 1: Đo lực kế & Biến dạng lò xo',
    shortTitle: 'Lực kế & Lò xo',
    sgkRef: 'KHTN 6 - KNTT, tr. 148, 152, 155',
    formulaLatex: 'P = 10m \\quad ; \\quad \\Delta l = l - l_0 = \\frac{P}{k}',
  },
  {
    id: 'light_reflection',
    grade: 7,
    cluster: 'optics',
    titleVi: 'Bài 2: Định luật phản xạ ánh sáng',
    shortTitle: 'Phản xạ ánh sáng',
    sgkRef: 'KHTN 7 - KNTT, tr. 79, 82',
    formulaLatex: "i' = i",
  },
  {
    id: 'density_archimedes',
    grade: 8,
    cluster: 'mechanics',
    titleVi: 'Bài 3: Khối lượng riêng & Lực đẩy Archimedes',
    shortTitle: 'KLR & Archimedes',
    sgkRef: 'KHTN 8 - KNTT, tr. 59–61, 74',
    formulaLatex: 'D = \\frac{m}{V} \\quad ; \\quad F_A = P - F_1 = d \\cdot V_{\\text{chìm}}',
  },
  {
    id: 'ohm_circuit',
    grade: 9,
    cluster: 'electricity',
    titleVi: 'Bài 4: Định luật Ohm & Mạch nối tiếp / song song',
    shortTitle: 'Định luật Ohm',
    sgkRef: 'KHTN 9 - KNTT, tr. 54, 60, 62',
    formulaLatex: 'I = \\frac{U}{R_{\\text{tđ}}} \\quad ; \\quad P = U \\cdot I',
  },
  {
    id: 'refraction_lens',
    grade: 9,
    cluster: 'optics',
    titleVi: 'Bài 5: Khúc xạ ánh sáng & Thấu kính hội tụ',
    shortTitle: 'Khúc xạ & Thấu kính',
    sgkRef: 'KHTN 9 - KNTT, tr. 26, 45, 47',
    formulaLatex: "n_1 \\sin i = n_2 \\sin r \\quad ; \\quad \\frac{1}{f} = \\frac{1}{d} + \\frac{1}{d'}",
  },
];

function r4(val: number): number {
  return Math.round(val * 10000) / 10000;
}

// ============================================================================
// LAB 1 (KHTN 6): ĐO LỰC KẾ & BIẾN DẠNG LÒ XO
// ============================================================================
export interface SpringInput {
  massesGrams: number[]; // vd: [50, 100, 200]
  l0Cm?: number;         // Mặc định 10.0 cm
  springK?: number;      // Độ cứng k (N/m), mặc định 50 N/m (1 N giãn 2 cm)
  maxLimitN?: number;    // GHĐ lực kế, mặc định 5.0 N
}

export interface SpringResult {
  totalMassG: number;
  totalMassKg: number;
  weightN: number;
  deltaLCm: number;
  lengthCm: number;
  overLimit: boolean;
}

export function solveSpringDynamometer(input: SpringInput): SpringResult {
  const l0 = input.l0Cm ?? 10.0;
  const k = input.springK ?? 50.0;
  const maxLimit = input.maxLimitN ?? 5.0;
  const totalMassG = input.massesGrams.reduce((a, b) => a + Math.max(0, b), 0);
  const totalMassKg = r4(totalMassG / 1000);
  const weightN = r4(10 * totalMassKg);
  const overLimit = weightN > maxLimit;
  const effectiveForce = Math.min(weightN, maxLimit * 1.18);
  const deltaLCm = r4((effectiveForce / k) * 100);
  const lengthCm = r4(l0 + deltaLCm);
  return { totalMassG, totalMassKg, weightN, deltaLCm, lengthCm, overLimit };
}

// ============================================================================
// LAB 2 (KHTN 7): ĐỊNH LUẬT PHẢN XẠ ÁNH SÁNG
// ============================================================================
export interface ReflectionInput {
  incidentAngleDeg: number; // 0..85°
}

export interface ReflectionResult {
  incidentAngleDeg: number;
  reflectedAngleDeg: number;
  angleBetweenRaysDeg: number;
  grazingAngleDeg: number;
}

export function solveLightReflection(input: ReflectionInput): ReflectionResult {
  const i = Math.max(0, Math.min(85, input.incidentAngleDeg));
  return {
    incidentAngleDeg: r4(i),
    reflectedAngleDeg: r4(i),
    angleBetweenRaysDeg: r4(2 * i),
    grazingAngleDeg: r4(90 - i),
  };
}

// ============================================================================
// LAB 3 (KHTN 8): KHỐI LƯỢNG RIÊNG & LỰC ĐẨY ARCHIMEDES
// ============================================================================
export type MaterialId = 'wood' | 'aluminum' | 'iron' | 'copper' | 'mystery_x';
export type LiquidId = 'water' | 'salt_water';

export interface MaterialSpec {
  id: MaterialId;
  nameVi: string;
  densityKgM3: number;
  volumeCm3: number;
  colorHex: string;
}

export const MATERIALS: Record<MaterialId, MaterialSpec> = {
  wood: { id: 'wood', nameVi: 'Khối Gỗ', densityKgM3: 600, volumeCm3: 100, colorHex: '#b47b45' },
  aluminum: { id: 'aluminum', nameVi: 'Khối Nhôm (Al)', densityKgM3: 2700, volumeCm3: 50, colorHex: '#cbd5e1' },
  iron: { id: 'iron', nameVi: 'Khối Sắt (Fe)', densityKgM3: 7800, volumeCm3: 25, colorHex: '#64748b' },
  copper: { id: 'copper', nameVi: 'Khối Đồng (Cu)', densityKgM3: 8900, volumeCm3: 20, colorHex: '#c86d3b' },
  mystery_x: { id: 'mystery_x', nameVi: 'Vật bí ẩn X', densityKgM3: 1900, volumeCm3: 80, colorHex: '#6366f1' },
};

export const LIQUIDS: Record<LiquidId, { nameVi: string; densityKgM3: number; colorHex: string }> = {
  water: { nameVi: 'Nước tinh khiết', densityKgM3: 1000, colorHex: '#38bdf8' },
  salt_water: { nameVi: 'Nước muối bão hòa', densityKgM3: 1200, colorHex: '#22d3ee' },
};

export interface ArchimedesInput {
  materialId: MaterialId;
  liquidId: LiquidId;
  baseWaterVolumeCm3?: number; // V1 ban đầu, mặc định 200 cm³
}

export interface ArchimedesResult {
  massG: number;
  massKg: number;
  volumeCm3: number;
  densityKgM3: number;
  weightN: number;
  liquidDensityKgM3: number;
  floats: boolean;
  submergedFraction: number;
  submergedVolumeCm3: number;
  waterLevelCm3: number;
  buoyantForceN: number;
  springScaleReadingN: number;
}

export function solveDensityArchimedes(input: ArchimedesInput): ArchimedesResult {
  const mat = MATERIALS[input.materialId];
  const liq = LIQUIDS[input.liquidId];
  const v1 = input.baseWaterVolumeCm3 ?? 200;

  const volM3 = mat.volumeCm3 * 1e-6;
  const massKg = r4(mat.densityKgM3 * volM3);
  const massG = r4(massKg * 1000);
  const weightN = r4(10 * massKg);
  const floats = mat.densityKgM3 < liq.densityKgM3;
  const submergedFraction = r4(Math.min(1, mat.densityKgM3 / liq.densityKgM3));
  const submergedVolumeCm3 = r4(mat.volumeCm3 * submergedFraction);
  const waterLevelCm3 = r4(v1 + submergedVolumeCm3);
  const dLiquid = liq.densityKgM3 * 10; // N/m³
  const buoyantForceN = r4(dLiquid * (submergedVolumeCm3 * 1e-6));
  const springScaleReadingN = r4(Math.max(0, weightN - buoyantForceN));

  return {
    massG,
    massKg,
    volumeCm3: mat.volumeCm3,
    densityKgM3: mat.densityKgM3,
    weightN,
    liquidDensityKgM3: liq.densityKgM3,
    floats,
    submergedFraction,
    submergedVolumeCm3,
    waterLevelCm3,
    buoyantForceN,
    springScaleReadingN,
  };
}

// ============================================================================
// LAB 4 (KHTN 9): ĐỊNH LUẬT OHM & MẠCH NỐI TIẾP / SONG SONG
// ============================================================================
export type CircuitMode = 'single' | 'series' | 'parallel';

export interface CircuitInput {
  voltageV: number;          // 0..12 V
  switchClosed: boolean;
  circuitMode: CircuitMode;
  r1Ohm: number;             // >= 1 Ω
  r2Ohm: number;             // >= 1 Ω
  rheostatOhm: number;       // 0..30 Ω
  maxSafeCurrentA?: number;  // Mặc định 2.5 A
}

export interface CircuitResult {
  rLoadOhm: number;
  rTotalOhm: number;
  currentA: number;
  uLoadV: number;
  u1V: number;
  u2V: number;
  i1A: number;
  i2A: number;
  powerW: number;
  bulbBrightness: number; // 0..1
  overcurrentWarning: boolean;
}

export function solveOhmCircuit(input: CircuitInput): CircuitResult {
  const U = Math.max(0, Math.min(12, input.voltageV));
  const r1 = Math.max(0.5, input.r1Ohm);
  const r2 = Math.max(0.5, input.r2Ohm);
  const rb = Math.max(0, input.rheostatOhm);
  const maxSafe = input.maxSafeCurrentA ?? 2.5;

  let rLoad: number;
  if (input.circuitMode === 'single') {
    rLoad = r1;
  } else if (input.circuitMode === 'series') {
    rLoad = r1 + r2;
  } else {
    rLoad = (r1 * r2) / (r1 + r2);
  }
  const rTotal = rLoad + rb;

  if (!input.switchClosed || U === 0) {
    return {
      rLoadOhm: r4(rLoad),
      rTotalOhm: r4(rTotal),
      currentA: 0,
      uLoadV: 0,
      u1V: 0,
      u2V: 0,
      i1A: 0,
      i2A: 0,
      powerW: 0,
      bulbBrightness: 0,
      overcurrentWarning: false,
    };
  }

  const I = U / rTotal;
  const uLoad = I * rLoad;

  let u1 = 0;
  let u2 = 0;
  let i1 = 0;
  let i2 = 0;
  if (input.circuitMode === 'single') {
    u1 = uLoad;
    i1 = I;
  } else if (input.circuitMode === 'series') {
    i1 = I;
    i2 = I;
    u1 = I * r1;
    u2 = I * r2;
  } else {
    u1 = uLoad;
    u2 = uLoad;
    i1 = uLoad / r1;
    i2 = uLoad / r2;
  }

  const powerW = U * I;
  const bulbBrightness = Math.min(1, powerW / 18);

  return {
    rLoadOhm: r4(rLoad),
    rTotalOhm: r4(rTotal),
    currentA: r4(I),
    uLoadV: r4(uLoad),
    u1V: r4(u1),
    u2V: r4(u2),
    i1A: r4(i1),
    i2A: r4(i2),
    powerW: r4(powerW),
    bulbBrightness: r4(bulbBrightness),
    overcurrentWarning: I > maxSafe,
  };
}

// ============================================================================
// LAB 5 (KHTN 9): KHÚC XẠ ÁNH SÁNG & THẤU KÍNH HỘI TỤ
// ============================================================================
export interface RefractionInput {
  incidentAngleDeg: number; // 0..85°
  n1: number;               // Chiết suất môi trường tới (1.0, 1.333, 1.5)
  n2: number;               // Chiết suất môi trường khúc xạ
}

export interface RefractionResult {
  incidentAngleDeg: number;
  refractedAngleDeg: number | null;
  criticalAngleDeg: number | null;
  totalInternalReflection: boolean;
}

export function solveRefraction(input: RefractionInput): RefractionResult {
  const iDeg = Math.max(0, Math.min(85, input.incidentAngleDeg));
  const iRad = (iDeg * Math.PI) / 180;
  const criticalAngleDeg =
    input.n1 > input.n2 ? r4((Math.asin(input.n2 / input.n1) * 180) / Math.PI) : null;

  const sinR = (input.n1 / input.n2) * Math.sin(iRad);
  if (sinR >= 1) {
    return {
      incidentAngleDeg: r4(iDeg),
      refractedAngleDeg: null,
      criticalAngleDeg,
      totalInternalReflection: true,
    };
  }
  const rDeg = (Math.asin(sinR) * 180) / Math.PI;
  return {
    incidentAngleDeg: r4(iDeg),
    refractedAngleDeg: r4(rDeg),
    criticalAngleDeg,
    totalInternalReflection: false,
  };
}

export interface LensInput {
  focalLengthCm: number;   // f > 0 (thấu kính hội tụ)
  objectDistanceCm: number; // d > 0
  objectHeightCm?: number; // h, mặc định 4 cm
}

export interface LensResult {
  focalLengthCm: number;
  objectDistanceCm: number;
  imageDistanceCm: number | null;
  magnification: number | null;
  imageHeightCm: number | null;
  imageType: 'real_inverted' | 'virtual_upright' | 'at_infinity';
}

export function solveConvergingLens(input: LensInput): LensResult {
  const f = Math.max(1, input.focalLengthCm);
  const d = Math.max(0.5, input.objectDistanceCm);
  const h = input.objectHeightCm ?? 4.0;

  if (Math.abs(d - f) < 1e-6) {
    return {
      focalLengthCm: r4(f),
      objectDistanceCm: r4(d),
      imageDistanceCm: null,
      magnification: null,
      imageHeightCm: null,
      imageType: 'at_infinity',
    };
  }

  const dPrime = (d * f) / (d - f);
  const k = Math.abs(dPrime / d);
  const imageHeightCm = r4(h * k);

  return {
    focalLengthCm: r4(f),
    objectDistanceCm: r4(d),
    imageDistanceCm: r4(dPrime),
    magnification: r4(k),
    imageHeightCm,
    imageType: d > f ? 'real_inverted' : 'virtual_upright',
  };
}
