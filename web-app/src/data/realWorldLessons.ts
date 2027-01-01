export type GuidedStep = 0 | 1 | 2 | 3;

export interface GuidedLessonScript {
  scenarioId: string;
  step1IntroVi: string;
  step2MechanismVi: string;
  step3ChallengeVi: string;
  successVi: string;
}

export function getLessonAudioUrl(
  scenarioId: string,
  step: 1 | 2 | 3
): string {
  const key =
    step === 1 ? 'step1_intro' : step === 2 ? 'step2_mechanism' : 'step3_challenge';
  return `/audio/realworld/${scenarioId}/${key}.mp3`;
}

export const REAL_WORLD_LESSON_SCRIPTS: Record<string, GuidedLessonScript> = {
  // ==================== 10 HÓA HỌC ====================
  soil_liming: {
    scenarioId: 'soil_liming',
    step1IntroVi:
      'Đất ruộng bị chua (pH ≈ 4.0) khiến rễ lúa khó hút dinh dưỡng, lá vàng rũ xuống.',
    step2MechanismVi:
      'Rắc vôi tôi Ca(OH)₂ tạo phản ứng trung hòa acid, đưa pH đất lên mức lý tưởng 6.8 để lúa vươn xanh trổ bông.',
    step3ChallengeVi:
      'Hãy bấm "+ Rắc 1 liều vôi Ca(OH)₂" vừa đủ để đưa pH đất vào vùng xanh lý tưởng (6.0 – 7.8)!',
    successVi: 'Chính xác! Em đã cân bằng pH đất ở ngưỡng trung tính lý tưởng cho cây lúa phát triển.',
  },
  kettle_descaling_acid_rain: {
    scenarioId: 'kettle_descaling_acid_rain',
    step1IntroVi:
      'Đáy ấm siêu tốc lâu ngày bám cặn đá vôi CaCO₃ làm tốn điện; tượng đá ngoài trời lại dễ bị mưa acid ăn mòn.',
    step2MechanismVi:
      'Giấm ăn (CH₃COOH) hòa tan cặn CaCO₃ thành muối tan và sủi bọt khí CO₂, trả lại đáy ấm sáng bóng.',
    step3ChallengeVi:
      'Hãy bấm "Rót giấm ăn (CH₃COOH)" nhiều lần cho đến khi tẩy sạch 100% cặn vôi trong ấm!',
    successVi: 'Tuyệt vời! Cặn vôi CaCO₃ đã tan sạch nhờ phản ứng với acid yếu trong giấm ăn.',
  },
  baking_fire_extinguisher: {
    scenarioId: 'baking_fire_extinguisher',
    step1IntroVi:
      'Vì sao bánh bông lan nở xốp mềm trong lò và bình CO₂ dập tắt đám cháy nhanh chóng?',
    step2MechanismVi:
      'Baking soda (NaHCO₃) sinh nhiều bọt khí CO₂ đẩy bột bánh nở phồng; khí CO₂ nặng hơn không khí nên dập tắt lửa.',
    step3ChallengeVi:
      'Hãy tăng nhiệt nướng bánh đạt độ nở tối đa (+105%) hoặc chuyển tab dập tắt hoàn toàn đám cháy bằng CO₂!',
    successVi: 'Xuất sắc! Em đã chứng minh ứng dụng sinh khí CO₂ trong ẩm thực và phòng cháy chữa cháy.',
  },
  rust_removal: {
    scenarioId: 'rust_removal',
    step1IntroVi:
      'Cờ-lê sắt để lâu ngoài không khí ẩm bị phủ lớp gỉ nâu đỏ Fe₂O₃.',
    step2MechanismVi:
      'Nhúng vào bể acid, lớp gỉ Fe₂O₃ tan tạo dung dịch muối FeCl₃ vàng nâu, trả lại bề mặt kim loại sáng bóng.',
    step3ChallengeVi:
      'Hãy nhúng cờ-lê gỉ vào bể tẩy rồi bấm "Nhấc cờ-lê lên & rửa sạch" để hoàn thành!',
    successVi: 'Hoàn thành! Lớp gỉ iron(III) oxide đã được hòa tan hoàn toàn.',
  },
  bordeaux_fungicide: {
    scenarioId: 'bordeaux_fungicide',
    step1IntroVi:
      'Lá cây trồng hay bị nấm mốc mùa mưa ẩm — nông dân dùng dung dịch Boóc-đô để bảo vệ lá.',
    step2MechanismVi:
      'Pha CuSO₄ với nước vôi tôi Ca(OH)₂ tạo kết tủa xanh lam mịn Cu(OH)₂ phủ đều bảo vệ lá (tuyệt đối không dùng NaOH).',
    step3ChallengeVi:
      'Hãy pha hỗn hợp CuSO₄ + Ca(OH)₂ rồi bấm "Phun lên lá bảo vệ cây"!',
    successVi: 'Chuẩn xác! Màng kết tủa Cu(OH)₂ từ vôi tôi đã bảo vệ lá cây an toàn.',
  },
  silver_mirror_thermos: {
    scenarioId: 'silver_mirror_thermos',
    step1IntroVi:
      'Ruột phích nước có lớp tráng sáng như gương giúp phản xạ nhiệt, giữ nước nóng nhiều giờ.',
    step2MechanismVi:
      'Đun cách thủy Glucose với thuốc thử Tollens (AgNO₃/NH₃) tạo kim loại bạc (Ag) bám sáng đều thành thủy tinh.',
    step3ChallengeVi:
      'Hãy bấm "Đun cách thủy" cho đến khi lớp gương bạc phủ kín 100% ruột phích!',
    successVi: 'Hoàn thành! Ruột phích đã được tráng kín lớp gương bạc sáng bóng.',
  },
  starch_food_test: {
    scenarioId: 'starch_food_test',
    step1IntroVi:
      'Làm sao nhận biết nhanh loại thực phẩm nào trong bữa ăn hằng ngày chứa nhiều tinh bột?',
    step2MechanismVi:
      'Nhỏ dung dịch Iodine (I₂) màu nâu vàng: thực phẩm giàu tinh bột (khoai tây, cơm) lập tức hóa xanh tím đậm.',
    step3ChallengeVi:
      'Hãy chọn một mẫu thực phẩm giàu tinh bột và bấm "Nhỏ giọt Iodine (I₂)" để kiểm chứng!',
    successVi: 'Chính xác! Phức chất tinh bột – iodine tạo màu xanh tím đậm đặc trưng.',
  },
  wound_h2o2_catalase: {
    scenarioId: 'wound_h2o2_catalase',
    step1IntroVi:
      'Nhỏ oxy già H₂O₂ lên vết trầy xước sủi bọt trắng cực mạnh, còn trên mặt bàn sạch thì gần như không sủi.',
    step2MechanismVi:
      'Enzyme catalase trong tế bào vết thương làm chất xúc tác đẩy nhanh quá trình phân hủy H₂O₂ thành H₂O và khí O₂.',
    step3ChallengeVi:
      'Hãy bấm "Nhỏ oxy già H₂O₂ (3%) lên cả 2 bên" để trực tiếp so sánh tác dụng của chất xúc tác!',
    successVi: 'Tuyệt vời! Em đã thấy rõ vai trò chất xúc tác làm tăng vọt tốc độ phân hủy H₂O₂.',
  },
  sour_soup_cookware: {
    scenarioId: 'sour_soup_cookware',
    step1IntroVi:
      'Khi nấu canh chua hay món có giấm, chọn sai chất liệu nồi dễ làm nồi bị ăn mòn và ảnh hưởng sức khỏe.',
    step2MechanismVi:
      'Nhôm (Al) và sắt (Fe) đứng trước H nên bị acid ăn mòn sủi bọt H₂; nồi thủy tinh / gốm sứ trơ với acid giữ trọn vị ngon.',
    step3ChallengeVi:
      'Hãy bấm "Đổ canh chua / giấm ăn vào cả 3 đồ nấu" để quan sát sự khác biệt giữa 3 chất liệu!',
    successVi: 'Chính xác! Nồi thủy tinh / gốm sứ không bị acid ăn mòn khi nấu đồ chua.',
  },
  oil_water_filtration: {
    scenarioId: 'oil_water_filtration',
    step1IntroVi:
      'Dầu ăn không tan nổi trên nước, còn nước sông đục chứa cát và bùn đất lơ lửng.',
    step2MechanismVi:
      'Dùng phễu chiết tách hai chất lỏng không tan khác khối lượng riêng, và dùng cột lọc sỏi–cát–than thu nước trong.',
    step3ChallengeVi:
      'Hãy mở van phễu chiết tách riêng lớp nước hoặc đổ nước đục qua cột lọc để thu nước trong!',
    successVi: 'Hoàn thành! Em đã vận dụng đúng phương pháp chiết và lọc tách chất KHTN 6.',
  },

  // ==================== 10 VẬT LÍ ====================
  market_hanging_scale: {
    scenarioId: 'market_hanging_scale',
    step1IntroVi:
      'Chiếc cân móc treo đi chợ đo được khối lượng hàng nhờ độ giãn đàn hồi của lò xo bên trong.',
    step2MechanismVi:
      'Trọng lượng P = 10m kéo lò xo dãn tỉ lệ thuận làm kim quay chỉ vạch; treo vượt giới hạn đo 2.5 kg sẽ làm hỏng lò xo.',
    step3ChallengeVi:
      'Hãy treo thêm món hàng sao cho tổng khối lượng lớn hơn 1.0 kg mà KHÔNG vượt giới hạn đo 2.5 kg!',
    successVi: 'Tuyệt vời! Em đã cân đúng trong vùng an toàn của lò xo (1.0 – 2.5 kg).',
  },
  motorbike_shock_absorber: {
    scenarioId: 'motorbike_shock_absorber',
    step1IntroVi:
      'Khi xe máy chạy qua gờ giảm tốc, phuộc lò xo giảm xóc giúp giảm rung lắc mạnh truyền lên tay lái.',
    step2MechanismVi:
      'Gờ giảm tốc ép lò xo nén lại hấp thụ xung lực rồi đàn hồi trở về; chở càng nặng lò xo nén càng sâu.',
    step3ChallengeVi:
      'Hãy chọn tải trọng "Chở hàng nặng (195 kg)" rồi bấm "Chạy qua gờ giảm tốc" để quan sát hiện tượng kịch khung!',
    successVi: 'Chính xác! Chở quá tải làm lò xo bị nén sâu kịch khung, rất dễ hư phuộc.',
  },
  submarine_periscope: {
    scenarioId: 'submarine_periscope',
    step1IntroVi:
      'Tàu ngầm ẩn dưới mặt nước vẫn quan sát được tàu phía trên nhờ kính tiềm vọng hình chữ Z.',
    step2MechanismVi:
      'Hai gương phẳng đặt song song nghiêng đúng 45° phản xạ tia sáng đỏ hai lần theo định luật i\' = i truyền thẳng vào mắt.',
    step3ChallengeVi:
      'Hãy kéo thanh trượt chỉnh góc 2 gương về đúng 45° để tia sáng đỏ đi trọn tới mắt quan sát!',
    successVi: 'Chính xác! Ở góc 45°, tia sáng phản xạ vuông góc 2 lần truyền trọn tới mắt.',
  },
  car_blind_spot_mirror: {
    scenarioId: 'car_blind_spot_mirror',
    step1IntroVi:
      'Nhiều tai nạn chuyển làn xảy ra khi xe máy chạy vào vùng điểm mù của gương chiếu hậu ô tô.',
    step2MechanismVi:
      'Tia sáng từ xe máy phản xạ trên gương chiếu hậu theo i\' = i. Nếu góc gương lệch, tia phản xạ không tới mắt tài xế.',
    step3ChallengeVi:
      'Hãy xoay thanh trượt góc gương chiếu hậu sao cho tia đỏ chiếu trúng mắt tài xế và nhìn thấy xe máy!',
    successVi: 'Hoàn thành! Chỉnh đúng góc gương giúp xóa điểm mù và lái xe an toàn.',
  },
  submarine_ballast: {
    scenarioId: 'submarine_ballast',
    step1IntroVi:
      'Tàu ngầm vỏ thép nặng hàng trăm tấn làm sao để tự do lặn sâu xuống đáy biển rồi lại nổi lên?',
    step2MechanismVi:
      'Bơm nước vào khoang dằn làm P > Fₐ nên tàu lặn; đẩy khí nén xả nước làm P < Fₐ nên tàu nổi lên mặt nước.',
    step3ChallengeVi:
      'Hãy chỉnh khoang dằn để tàu ngầm giữ trạng thái LƠ LỬNG giữa biển (P = Fₐ = 1030 kN)!',
    successVi: 'Xuất sắc! Khi P = Fₐ = 1030 kN, tàu ngầm cân bằng lơ lửng hoàn hảo ở độ sâu 18 m.',
  },
  cargo_ship_river_sea: {
    scenarioId: 'cargo_ship_river_sea',
    step1IntroVi:
      'Cùng một con tàu chở hàng, vì sao chạy từ sông nước ngọt ra biển nước mặn thân tàu lại nổi cao hơn?',
    step2MechanismVi:
      'Nước biển mặn (1030 kg/m³) đặc hơn nước ngọt (1000 kg/m³) nên lực đẩy Archimedes lớn hơn, tàu nổi cao hơn.',
    step3ChallengeVi:
      'Hãy chất lên ít nhất 6 container rồi đổi thử sang "Nước ngọt sông" để xem vạch mớn nước thay đổi!',
    successVi: 'Chuẩn xác! Em đã quan sát rõ sự thay đổi vạch mớn nước giữa nước biển và nước sông.',
  },
  dimmer_fuse_overload: {
    scenarioId: 'dimmer_fuse_overload',
    step1IntroVi:
      'Đèn ngủ có núm vặn dimmer chỉnh độ sáng và ống cầu chì nhỏ bảo vệ mạch điện khỏi quá tải.',
    step2MechanismVi:
      'Giảm biến trở làm dòng I tăng; khi I vượt 2.2 A, dây cầu chì nóng chảy đứt ngay để ngắt dòng về 0 A bảo vệ đèn.',
    step3ChallengeVi:
      'Hãy kéo giảm điện trở xuống 0 Ω cho cầu chì đứt, rồi bấm "Thay cầu chì mới" để khôi phục mạch an toàn!',
    successVi: 'Hoàn thành! Em đã thực hành đúng quy trình cầu chì ngắt bảo vệ và thay cầu chì chuẩn.',
  },
  home_parallel_breaker: {
    scenarioId: 'home_parallel_breaker',
    step1IntroVi:
      'Trong nhà, Đèn LED, Quạt điện và Ấm siêu tốc được mắc song song qua hộp Aptomat (CB) bảo vệ 8.5 A.',
    step2MechanismVi:
      'Bật đồng thời cả 3 thiết bị tạo dòng 8.52 A > 8.5 A làm Aptomat (CB) nhảy ngắt điện toàn phòng để chống cháy dây.',
    step3ChallengeVi:
      'Hãy tắt bớt Ấm siêu tốc (1800W) rồi bấm "Gạt lại Aptomat (Reset CB)" để cấp điện an toàn (< 8.5 A)!',
    successVi: 'Tuyệt vời! Tổng dòng chỉ còn 0.34 A (< 8.5 A), Aptomat đã cấp điện trở lại an toàn cho cả phòng.',
  },
  spearfishing_refraction: {
    scenarioId: 'spearfishing_refraction',
    step1IntroVi:
      'Nhìn xuống hồ nước trong, ta thấy con cá ở gần mặt nước nhưng đâm thẳng vào đó lại luôn bị trượt lên trên.',
    step2MechanismVi:
      'Ánh sáng từ CON CÁ THẬT truyền qua mặt nước tới MẮT bị khúc xạ xa pháp tuyến, tạo ảnh ảo nằm nông hơn vị trí thật.',
    step3ChallengeVi:
      'Hãy chọn "2. Ngắm sâu hơn vị trí nhìn thấy" rồi bấm "Thả lao kiểm chứng" để đâm trúng con cá thật!',
    successVi: 'Trúng đích! Ngắm sâu hơn ảnh ảo giúp bù đúng độ lệch do khúc xạ ánh sáng.',
  },
  magnifying_glass_myopia: {
    scenarioId: 'magnifying_glass_myopia',
    step1IntroVi:
      'Kính lúp giúp phóng to gân lá nhỏ, còn kính cận giúp học sinh cận thị nhìn rõ chữ trên bảng.',
    step2MechanismVi:
      'Đặt vật trong tiêu cự (d < f) cho ảnh ảo phóng đại. Mắt cận hội tụ trước võng mạc nên cần kính phân kì kéo ảnh về võng mạc.',
    step3ChallengeVi:
      'Hãy chuyển sang tab "2. Mắt cận thị & Kính phân kì" và bấm "Đeo kính phân kì chữa cận thị"!',
    successVi: 'Chính xác! Kính phân kì đã kéo điểm hội tụ lùi đúng về võng mạc cho ảnh sắc nét.',
  },
};
