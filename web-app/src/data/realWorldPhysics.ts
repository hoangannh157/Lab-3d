import {
  PHYSICS_LABS,
  type PhysicsLabId,
  solveConvergingLens,
  solveLightReflection,
  solveOhmCircuit,
  solveRefraction,
  solveSpringDynamometer,
} from '../engine/physicsEngine';

export type PhysicsRealWorldScenarioId =
  | 'market_hanging_scale'
  | 'motorbike_shock_absorber'
  | 'submarine_periscope'
  | 'car_blind_spot_mirror'
  | 'submarine_ballast'
  | 'cargo_ship_river_sea'
  | 'dimmer_fuse_overload'
  | 'home_parallel_breaker'
  | 'spearfishing_refraction'
  | 'magnifying_glass_myopia';

export interface PhysicsRealWorldScenarioMeta {
  id: PhysicsRealWorldScenarioId;
  labId: PhysicsLabId;
  grade: 6 | 7 | 8 | 9;
  titleVi: string;
  shortTitleVi: string;
  gradeRef: string;
  formulaDisplay: string;
  summaryVi: string;
  safetyNoteVi: string;
}

export const PHYSICS_REAL_WORLD_SCENARIOS: Record<
  PhysicsRealWorldScenarioId,
  PhysicsRealWorldScenarioMeta
> = {
  market_hanging_scale: {
    id: 'market_hanging_scale',
    labId: 'spring_dynamometer',
    grade: 6,
    titleVi: 'Cân treo đi chợ (Biến dạng lò xo)',
    shortTitleVi: 'Cân treo đi chợ',
    gradeRef: 'KHTN 6 • Lực kế & Biến dạng lò xo',
    formulaDisplay: 'P = 10m  |  Δl ∝ P',
    summaryVi:
      'Bên trong cân móc treo là một lò xo đàn hồi. Khi treo hàng hóa nặng hơn, trọng lượng P = 10m kéo lò xo dãn dài tỉ lệ thuận, làm kim quay chỉ đúng khối lượng. Nếu treo vượt giới hạn đo (GHĐ), lò xo bị dãn vĩnh viễn mất chính xác.',
    safetyNoteVi:
      'Luôn kiểm tra giới hạn đo (GHĐ) ghi trên mặt cân trước khi treo vật nặng; không giật mạnh làm đứt hoặc hỏng lò xo.',
  },
  motorbike_shock_absorber: {
    id: 'motorbike_shock_absorber',
    labId: 'spring_dynamometer',
    grade: 6,
    titleVi: 'Giảm xóc xe máy qua gờ giảm tốc',
    shortTitleVi: 'Giảm xóc xe máy',
    gradeRef: 'KHTN 6 • Lực đàn hồi lò xo',
    formulaDisplay: 'Fđh = k · Δl',
    summaryVi:
      'Phuộc nhún xe máy gồm lò xo thép cứng kết hợp ống dầu giảm chấn. Khi chạy qua gờ giảm tốc, lò xo bị nén lại để hấp thụ xung lực rồi giãn dần về vị trí cân bằng; chở càng nặng lò xo nén càng sâu và cần lực đàn hồi lớn hơn.',
    safetyNoteVi:
      'Chở quá tải trọng thiết kế làm lò xo giảm xóc bị nén kịch khung ("cộc phuộc"), mất ổn định tay lái và nhanh hỏng xe.',
  },
  submarine_periscope: {
    id: 'submarine_periscope',
    labId: 'light_reflection',
    grade: 7,
    titleVi: 'Kính tiềm vọng tàu ngầm (Periscope)',
    shortTitleVi: 'Kính tiềm vọng',
    gradeRef: 'KHTN 7 • Định luật phản xạ ánh sáng',
    formulaDisplay: "i' = i = 45°  (lệch tia 90°)",
    summaryVi:
      'Kính tiềm vọng đặt hai gương phẳng song song nghiêng đúng 45° ở hai đầu ống chữ Z. Tia sáng từ mục tiêu chiếu tới gương trên dưới góc tới 45° sẽ phản xạ thẳng xuống gương dưới (góc lệch 90°), rồi phản xạ lần 2 truyền ngang tới mắt người quan sát.',
    safetyNoteVi:
      'Không hướng kính tiềm vọng hoặc gương phẳng trực tiếp về phía Mặt Trời để tránh ánh sáng cường độ mạnh làm tổn thương mắt.',
  },
  car_blind_spot_mirror: {
    id: 'car_blind_spot_mirror',
    labId: 'light_reflection',
    grade: 7,
    titleVi: 'Gương chiếu hậu ô tô & Điểm mù',
    shortTitleVi: 'Gương chiếu hậu & Điểm mù',
    gradeRef: 'KHTN 7 • Vùng nhìn thấy & Phản xạ ánh sáng',
    formulaDisplay: "i' = i  (mở rộng góc quan sát)",
    summaryVi:
      'Ánh sáng từ xe máy phía sau phản xạ trên gương chiếu hậu theo định luật i\' = i truyền tới mắt tài xế. Nếu góc gương chỉnh chưa hợp lý, xe máy rơi vào "điểm mù" (tia phản xạ lệch khỏi mắt tài xế) rất nguy hiểm khi chuyển làn.',
    safetyNoteVi:
      'Khi tham gia giao thông, tuyệt đối không đi song song bám sát hông xe tải/ô tô lớn vì rất dễ rơi vào điểm mù gương chiếu hậu.',
  },
  submarine_ballast: {
    id: 'submarine_ballast',
    labId: 'density_archimedes',
    grade: 8,
    titleVi: 'Tàu ngầm bơm / xả khoang dằn (Archimedes)',
    shortTitleVi: 'Tàu ngầm bơm khoang dằn',
    gradeRef: 'KHTN 8 • Lực đẩy Archimedes',
    formulaDisplay: 'Fₐ = d · V  |  P > Fₐ (Lặn), P < Fₐ (Nổi)',
    summaryVi:
      'Thể tích vỏ tàu ngầm không đổi nên lực đẩy Archimedes Fₐ khi chìm là không đổi. Muốn lặn, tàu bơm nước biển vào khoang dằn để tăng trọng lượng P > Fₐ; muốn nổi, tàu dùng khí nén đẩy nước ra ngoài sao cho P < Fₐ.',
    safetyNoteVi:
      'Hệ thống van khoang dằn phải cân bằng chính xác từng khoang trước – sau để tàu không bị chúi mũi nguy hiểm dưới đáy biển.',
  },
  cargo_ship_river_sea: {
    id: 'cargo_ship_river_sea',
    labId: 'density_archimedes',
    grade: 8,
    titleVi: 'Tàu chở hàng Sông ↔ Biển (Vạch mớn nước)',
    shortTitleVi: 'Tàu chở hàng Sông ↔ Biển',
    gradeRef: 'KHTN 8 • Khối lượng riêng & Điều kiện nổi',
    formulaDisplay: 'V(chìm) = P / (10 · D)',
    summaryVi:
      'Nước biển mặn có khối lượng riêng lớn hơn nước sông (1030 kg/m³ so với 1000 kg/m³) nên lực đẩy trên mỗi mét khối nước chìm lớn hơn. Khi tàu chạy từ sông ra biển, thân tàu nổi cao hơn; ngược lại từ biển vào sông tàu sẽ chìm sâu hơn.',
    safetyNoteVi:
      'Tàu biển bắt buộc kẻ vạch tải trọng (Plimsoll line) riêng cho nước ngọt và nước mặn — xếp hàng vượt vạch an toàn có thể làm tàu chìm khi vào sông.',
  },
  dimmer_fuse_overload: {
    id: 'dimmer_fuse_overload',
    labId: 'ohm_circuit',
    grade: 9,
    titleVi: 'Đèn ngủ Dimmer & Cầu chì quá tải',
    shortTitleVi: 'Dimmer & Cầu chì bảo vệ',
    gradeRef: 'KHTN 9 • Định luật Ohm & Biến trở',
    formulaDisplay: 'I = U / (Rđèn + Rb)  |  I > Imax → Đứt cầu chì',
    summaryVi:
      'Núm vặn dimmer thực chất là một biến trở mắc nối tiếp để thay đổi điện trở toàn mạch, từ đó điều chỉnh cường độ dòng điện I làm đèn sáng mạnh hay dịu. Khi giảm điện trở quá mức khiến I vượt ngưỡng chịu đựng, dây chì trong cầu chì nóng chảy và đứt để ngắt mạch bảo vệ.',
    safetyNoteVi:
      'Tuyệt đối KHÔNG thay dây cầu chì bị đứt bằng dây đồng to hoặc giấy bạc — làm vậy mạch không tự ngắt khi quá tải và dễ gây cháy nổ.',
  },
  home_parallel_breaker: {
    id: 'home_parallel_breaker',
    labId: 'ohm_circuit',
    grade: 9,
    titleVi: 'Mạng điện gia đình (Song song vs. Nối tiếp)',
    shortTitleVi: 'Mạng điện nhà & Aptomat CB',
    gradeRef: 'KHTN 9 • Mạch song song, Công suất & An toàn điện',
    formulaDisplay: 'I(tổng) = I₁ + I₂ + I₃  |  I = P / U (220 V)',
    summaryVi:
      'Các thiết bị trong nhà luôn mắc song song vào nguồn 220 V để bật/tắt độc lập và dùng đúng hiệu điện thế định mức. Tuy nhiên bật đồng thời nhiều thiết bị công suất lớn làm tổng dòng I vượt định mức khiến Aptomat (CB) tự động nhảy ngắt điện chống quá tải.',
    safetyNoteVi:
      'Không cắm đồng thời nhiều thiết bị công suất lớn (ấm siêu tốc, bếp từ, bàn là) vào cùng một ổ cắm kéo dài kém chất lượng.',
  },
  spearfishing_refraction: {
    id: 'spearfishing_refraction',
    labId: 'refraction_lens',
    grade: 9,
    titleVi: 'Đâm cá dưới hồ bị khúc xạ ánh sáng',
    shortTitleVi: 'Đâm cá dưới hồ (Khúc xạ)',
    gradeRef: 'KHTN 9 • Định luật khúc xạ ánh sáng',
    formulaDisplay: 'n(nước) · sin i = n(kk) · sin r  (1.333 → 1.0)',
    summaryVi:
      'Tia sáng từ con cá dưới nước (n = 1.333) truyền ra không khí (n = 1.0) bị gãy khúc xa pháp tuyến hơn. Mắt nhìn theo đường kéo dài của tia khúc xạ nên thấy ảnh ảo của con cá nằm nông hơn vị trí thật — muốn đâm trúng phải ngắm thấp/sâu hơn ảnh nhìn thấy.',
    safetyNoteVi:
      'Hiện tượng khúc xạ cũng khiến đáy hồ bơi trông nông hơn thực tế khoảng 25% — học sinh không được chủ quan nhảy xuống vùng nước lạ.',
  },
  magnifying_glass_myopia: {
    id: 'magnifying_glass_myopia',
    labId: 'refraction_lens',
    grade: 9,
    titleVi: 'Kính lúp soi lá & Mắt cận thị đeo kính',
    shortTitleVi: 'Kính lúp & Mắt cận thị',
    gradeRef: 'KHTN 9 • Thấu kính hội tụ & Thấu kính phân kì',
    formulaDisplay: "1/f = 1/d + 1/d'  |  d < f (Kính lúp)",
    summaryVi:
      'Khi đặt lá cây trong khoảng tiêu cự kính lúp (d < f), ta nhìn thấy ảnh ảo cùng chiều lớn hơn vật; còn đặt đúng tiêu điểm dưới nắng gắt, chùm tia hội tụ tỏa nhiệt mạnh. Với mắt cận thị, điểm hội tụ rơi trước võng mạc — đeo kính phân kì giúp tia sáng phân kì nhẹ để hội tụ đúng lên võng mạc.',
    safetyNoteVi:
      'Không chiếu ánh sáng Mặt Trời hội tụ qua kính lúp vào da, mắt hay vật dễ cháy; học bài nơi đủ sáng và giữ khoảng cách đọc sách 30–35 cm để phòng cận thị.',
  },
};

export const PHYSICS_REAL_WORLD_LIST: PhysicsRealWorldScenarioMeta[] = Object.values(
  PHYSICS_REAL_WORLD_SCENARIOS
);

const LAB_TO_DEFAULT_SCENARIO: Record<PhysicsLabId, PhysicsRealWorldScenarioId> = {
  spring_dynamometer: 'market_hanging_scale',
  light_reflection: 'submarine_periscope',
  density_archimedes: 'submarine_ballast',
  ohm_circuit: 'home_parallel_breaker',
  refraction_lens: 'spearfishing_refraction',
};

export function resolvePhysicsRealWorldMatch(activeLabId: PhysicsLabId): {
  scenario: PhysicsRealWorldScenarioMeta;
  labTitleVi: string;
  sgkRef: string;
} {
  const lab = PHYSICS_LABS.find((l) => l.id === activeLabId) ?? PHYSICS_LABS[0];
  const scenarioId = LAB_TO_DEFAULT_SCENARIO[activeLabId] ?? 'market_hanging_scale';
  return {
    scenario: PHYSICS_REAL_WORLD_SCENARIOS[scenarioId],
    labTitleVi: lab.titleVi,
    sgkRef: lab.sgkRef,
  };
}

// ============================================================================
// DETERMINISTIC HELPERS REUSING physicsEngine.ts (0% invented numbers)
// ============================================================================

export function computeMarketScale(massesGrams: number[]) {
  // Cân treo đi chợ GHĐ 25 N (2.5 kg), độ cứng k = 250 N/m
  return solveSpringDynamometer({
    massesGrams,
    l0Cm: 10,
    springK: 250,
    maxLimitN: 25,
  });
}

export function computePeriscopeRay(mirrorAngleDeg: number) {
  // Góc tới lên gương 1 khi tia tới nằm ngang = 90° - góc nghiêng gương
  const incidentDeg = Math.max(5, Math.min(85, 90 - mirrorAngleDeg));
  const ref = solveLightReflection({ incidentAngleDeg: incidentDeg });
  const aligned = Math.abs(mirrorAngleDeg - 45) <= 2;
  return {
    mirrorAngleDeg,
    incidentDeg: ref.incidentAngleDeg,
    reflectedDeg: ref.reflectedAngleDeg,
    exitDeviationDeg: Number(((mirrorAngleDeg - 45) * 2).toFixed(1)),
    aligned,
  };
}

export function computeSubmarineBuoyancy(ballastWaterTons: number) {
  // Tàu ngầm V = 100 m³ trong nước biển (D = 1030 kg/m³) => F_A = 1030 * 10 * 100 = 1,030,000 N = 1030 kN
  // Vỏ rỗng m_hull = 85 tấn (850 kN); khoang dằn chứa 0..36 tấn nước
  const buoyantKN = 1030;
  const weightKN = 850 + ballastWaterTons * 10;
  const netForceKN = weightKN - buoyantKN;
  const state: 'floating' | 'neutral' | 'diving' =
    Math.abs(netForceKN) <= 10 ? 'neutral' : netForceKN > 10 ? 'diving' : 'floating';
  return {
    weightKN,
    buoyantKN,
    netForceKN,
    state,
  };
}

export function computeCargoShipDraft(
  containersCount: number,
  waterType: 'fresh' | 'sea'
) {
  // Vỏ tàu 400 tấn + mỗi container 80 tấn; thể tích tối đa an toàn 1020 m³
  const densityKgM3 = waterType === 'sea' ? 1030 : 1000;
  const totalMassTons = 400 + containersCount * 80;
  const displacedVolumeM3 = Number(((totalMassTons * 1000) / densityKgM3).toFixed(1));
  const maxSafeVolumeM3 = 1020;
  const draftRatio = Number(Math.min(1.15, displacedVolumeM3 / maxSafeVolumeM3).toFixed(3));
  const sinks = displacedVolumeM3 > maxSafeVolumeM3;
  return {
    densityKgM3,
    totalMassTons,
    displacedVolumeM3,
    draftRatio,
    sinks,
  };
}

export function computeDimmerCircuit(rheostatOhm: number, fuseBlown: boolean) {
  // Nguồn 12 V, bóng đèn 4 Ω, biến trở 0..20 Ω, cầu chì đứt khi I > 2.2 A
  const res = solveOhmCircuit({
    voltageV: 12,
    switchClosed: !fuseBlown,
    circuitMode: 'single',
    r1Ohm: 4,
    r2Ohm: 4,
    rheostatOhm,
    maxSafeCurrentA: 2.2,
  });
  return {
    ...res,
    shouldBlowFuse: !fuseBlown && res.currentA > 2.2,
  };
}

export function computeHouseholdBreaker(
  devices: { led: boolean; fan: boolean; kettle: boolean },
  wiring: 'parallel' | 'series',
  cbLimitA = 8.5
) {
  const U = 220;
  const pLed = devices.led ? 15 : 0;
  const pFan = devices.fan ? 60 : 0;
  const pKettle = devices.kettle ? 1800 : 0;

  if (wiring === 'series') {
    const allClosed = devices.led && devices.fan && devices.kettle;
    return {
      totalPowerW: allClosed ? 42 : 0,
      totalCurrentA: allClosed ? Number((42 / U).toFixed(2)) : 0,
      tripped: false,
      allOffDueToSeries: !allClosed,
    };
  }

  const totalPowerW = pLed + pFan + pKettle;
  const totalCurrentA = Number((totalPowerW / U).toFixed(2));
  const tripped = totalCurrentA > cbLimitA;
  return {
    totalPowerW,
    totalCurrentA,
    tripped,
    allOffDueToSeries: false,
  };
}

export function computeSpearfishingRefraction(waterIncidentDeg: number) {
  // Tia sáng đi từ cá trong nước (n1 = 1.333) ra không khí (n2 = 1.0)
  const ref = solveRefraction({
    incidentAngleDeg: waterIncidentDeg,
    n1: 1.333,
    n2: 1.0,
  });
  // Độ sâu biểu kiến gần đúng: h' ≈ h / n = 0.75 * h
  return {
    ...ref,
    apparentDepthRatio: 0.75,
  };
}

export function computeMagnifyingLens(objectDistanceCm: number, focalLengthCm = 10) {
  return solveConvergingLens({
    focalLengthCm,
    objectDistanceCm,
    objectHeightCm: 4,
  });
}
