-- ============================================================================
-- LABX 3D • PostgreSQL / Supabase Schema (Online-first Architecture)
-- Bao gồm 6 nhóm bảng cốt lõi + pgvector + Full-Text Search (Hybrid RAG) + RLS
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Kho hóa chất & vật phẩm đời thường (Danh pháp IUPAC GDPT 2018)
CREATE TABLE IF NOT EXISTS chemicals (
    id TEXT PRIMARY KEY,
    name_vi TEXT NOT NULL,
    formula TEXT NOT NULL,
    category TEXT NOT NULL CHECK (
        category IN ('acid', 'base', 'oxide', 'salt', 'metal', 'nonmetal', 'indicator', 'everyday')
    ),
    state TEXT NOT NULL CHECK (state IN ('solid', 'liquid', 'aqueous', 'gas')),
    default_color_hex TEXT NOT NULL,
    default_opacity NUMERIC(3, 2) NOT NULL CHECK (default_opacity >= 0 AND default_opacity <= 1),
    active_ingredients JSONB DEFAULT '[]'::jsonb,
    ghs_level TEXT NOT NULL CHECK (
        ghs_level IN ('safe', 'irritant', 'corrosive', 'flammable', 'toxic')
    ),
    safety_note_vi TEXT NOT NULL,
    sgk_ref TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Luật phản ứng chuẩn SGK (Single Source of Truth cho 3D)
CREATE TABLE IF NOT EXISTS reaction_rules (
    id TEXT PRIMARY KEY,
    reactant_ids TEXT[] NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('chemical', 'physical', 'no_reaction', 'out_of_scope')),
    tier TEXT NOT NULL DEFAULT 'tier1_sgk_verified' CHECK (
        tier IN ('tier1_sgk_verified', 'tier2_rule_inferred', 'tier3_unverified')
    ),
    equation_latex TEXT,
    phenomenon_vi TEXT NOT NULL,
    thermal_status TEXT NOT NULL DEFAULT 'neutral' CHECK (
        thermal_status IN ('neutral', 'exothermic', 'endothermic')
    ),
    ghs_level TEXT NOT NULL DEFAULT 'safe' CHECK (
        ghs_level IN ('safe', 'irritant', 'corrosive', 'flammable', 'toxic')
    ),
    safety_alert_vi TEXT NOT NULL,
    sgk_ref TEXT,
    target_visual JSONB NOT NULL,
    verified_by_teacher BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reaction_rules_reactants ON reaction_rules USING GIN (reactant_ids);

-- 3. Bài thực hành SGK theo FSM + Trắc nghiệm
CREATE TABLE IF NOT EXISTS experiments (
    id TEXT PRIMARY KEY,
    grade SMALLINT NOT NULL CHECK (grade BETWEEN 6 AND 9),
    title_vi TEXT NOT NULL,
    sgk_ref TEXT NOT NULL,
    steps_fsm JSONB NOT NULL,
    quiz_questions JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Kho đoạn trích SGK phục vụ Hybrid RAG (tsvector + pgvector)
CREATE TABLE IF NOT EXISTS sgk_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    book_name TEXT NOT NULL,
    grade SMALLINT NOT NULL CHECK (grade BETWEEN 6 AND 9),
    page_number INT NOT NULL,
    content TEXT NOT NULL,
    content_tsv TSVECTOR GENERATED ALWAYS AS (to_tsvector('simple', content)) STORED,
    embedding VECTOR(768),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sgk_chunks_tsv ON sgk_chunks USING GIN (content_tsv);
CREATE INDEX IF NOT EXISTS idx_sgk_chunks_embedding ON sgk_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- 5. Nhật ký & điểm thực hành học sinh (TUYỆT ĐỐI KHÔNG LƯU PII)
CREATE TABLE IF NOT EXISTS experiment_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id TEXT NOT NULL,              -- Guest anonymous_session_id
    class_code TEXT,                       -- vd: "8A1" (tùy chọn khi làm bài lớp)
    student_alias TEXT,                    -- Mã ẩn danh vd: "HS8A1_01", không lưu họ tên thật
    experiment_id TEXT REFERENCES experiments(id) ON DELETE SET NULL,
    safety_violation_count INT NOT NULL DEFAULT 0,
    fsm_score NUMERIC(5, 2) NOT NULL DEFAULT 0,
    quiz_score NUMERIC(5, 2) NOT NULL DEFAULT 0,
    duration_seconds INT NOT NULL DEFAULT 0,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_experiment_logs_session ON experiment_logs (session_id);
CREATE INDEX IF NOT EXISTS idx_experiment_logs_class ON experiment_logs (class_code);

-- 6A. Cache lời giải thích AI (giảm tải quota khi cả lớp 40 HS dùng cùng lúc)
CREATE TABLE IF NOT EXISTS ai_explanations_cache (
    cache_key TEXT PRIMARY KEY,            -- hash(sorted reactant_ids + normalized question)
    reactant_ids TEXT[] NOT NULL,
    question_normalized TEXT NOT NULL,
    explanation_vi TEXT NOT NULL,
    sgk_citations JSONB NOT NULL DEFAULT '[]'::jsonb,
    hit_count INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6B. Ghi nhận các cặp chất Tầng 3 ngoài phạm vi để mở rộng hệ thống
CREATE TABLE IF NOT EXISTS unmapped_queries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id TEXT NOT NULL,
    reactant_ids TEXT[] NOT NULL,
    burner_on BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7A. Đấu trường thực hành LabX Arena: Phòng thi đấu do giáo viên tạo
CREATE TABLE IF NOT EXISTS arena_rooms (
    room_code TEXT PRIMARY KEY,            -- Mã phòng 6 ký tự duy nhất (vd: "AB12CD")
    title TEXT NOT NULL,
    created_by_label TEXT NOT NULL DEFAULT 'Giáo viên',
    challenge_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    duration_seconds INT NOT NULL DEFAULT 180 CHECK (duration_seconds BETWEEN 30 AND 1800),
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7B. Đấu trường LabX Arena: Bài nộp ẩn danh & bảng xếp hạng (KHÔNG LƯU PII)
CREATE TABLE IF NOT EXISTS arena_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_code TEXT NOT NULL REFERENCES arena_rooms(room_code) ON DELETE CASCADE,
    player_alias TEXT NOT NULL,            -- Biệt danh ẩn danh của học sinh
    challenge_id TEXT NOT NULL,
    target_achieved BOOLEAN NOT NULL DEFAULT false,
    safety_errors INT NOT NULL DEFAULT 0,
    wrong_attempts INT NOT NULL DEFAULT 0,
    elapsed_seconds INT NOT NULL DEFAULT 0,
    score INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_arena_submissions_room_rank
    ON arena_submissions (room_code, score DESC, elapsed_seconds ASC);

ALTER TABLE arena_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE arena_submissions ENABLE ROW LEVEL SECURITY;

-- 8. Bài học Ứng dụng Thực tế động (Admin CMS không cần code)
CREATE TABLE IF NOT EXISTS realworld_lessons (
    id TEXT PRIMARY KEY,
    subject TEXT NOT NULL CHECK (subject IN ('chemistry', 'physics')),
    grade SMALLINT NOT NULL CHECK (grade BETWEEN 6 AND 9),
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    formula_badge TEXT NOT NULL DEFAULT '',
    template_type TEXT NOT NULL CHECK (template_type IN ('compare_two', 'slider_step', 'quiz_visual')),
    template_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    mechanism_text TEXT NOT NULL DEFAULT '',
    safety_text TEXT NOT NULL DEFAULT '',
    narration_steps JSONB NOT NULL DEFAULT '{}'::jsonb,
    sgk_page_label TEXT DEFAULT '',
    image_url TEXT DEFAULT '',
    linked_rule_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_realworld_lessons_subject_grade
    ON realworld_lessons (subject, grade) WHERE is_active = true;

ALTER TABLE realworld_lessons ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.realworld_lessons TO anon, authenticated;
CREATE POLICY "Public read active realworld lessons"
    ON realworld_lessons FOR SELECT USING (is_active = true);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — Bảo vệ dữ liệu học sinh & khóa quyền ghi
-- ============================================================================
ALTER TABLE chemicals ENABLE ROW LEVEL SECURITY;
ALTER TABLE reaction_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE experiments ENABLE ROW LEVEL SECURITY;
ALTER TABLE sgk_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE experiment_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_explanations_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE unmapped_queries ENABLE ROW LEVEL SECURITY;

-- Cho phép Guest (role anon) đọc catalog đã kiểm chứng
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.chemicals, public.reaction_rules, public.experiments TO anon, authenticated;

CREATE POLICY "Public read chemicals" ON chemicals FOR SELECT USING (true);
CREATE POLICY "Public read verified rules" ON reaction_rules FOR SELECT USING (verified_by_teacher = true);
CREATE POLICY "Public read experiments" ON experiments FOR SELECT USING (true);

-- Các bảng logs / cache / unmapped_queries chỉ truy cập qua Backend Service Role (chặn anon đọc trực tiếp)

-- ============================================================================
-- SEED DATA: 10 hóa chất chuẩn IUPAC GDPT 2018 + 4 kịch bản demo kiểm chứng
-- ============================================================================
INSERT INTO chemicals (id, name_vi, formula, category, state, default_color_hex, default_opacity, active_ingredients, ghs_level, safety_note_vi, sgk_ref)
VALUES
  ('cuso4_aq', 'Copper(II) sulfate', 'CuSO4', 'salt', 'aqueous', '#1d8fe1', 0.56, '[]', 'irritant', 'Dung dịch muối đồng có thể gây kích ứng da và mắt; tránh nuốt phải và rửa tay sau thí nghiệm.', 'KHTN 8 - KNTT, tr. 53'),
  ('naoh_aq', 'Sodium hydroxide', 'NaOH', 'base', 'aqueous', '#e6f4ff', 0.22, '[]', 'corrosive', 'Base mạnh gây ăn mòn da và bỏng mắt; luôn đeo kính bảo hộ và tránh để dung dịch dính lên da.', 'KHTN 8 - KNTT, tr. 44'),
  ('hcl_aq', 'Hydrochloric acid', 'HCl', 'acid', 'aqueous', '#eaf6ff', 0.20, '[]', 'corrosive', 'Acid mạnh có tính ăn mòn, hơi HCl gây kích ứng đường hô hấp; thao tác cẩn thận trong khu vực thoáng khí.', 'KHTN 8 - KNTT, tr. 39'),
  ('vinegar_aq', 'Giấm ăn (Acetic acid loãng)', 'CH3COOH', 'everyday', 'aqueous', '#f4e6b8', 0.28, '["CH3COOH", "H2O"]', 'safe', 'Dung dịch acetic acid khoảng 2%–5% an toàn trong thực nghiệm; tránh bắn trực tiếp vào mắt.', 'KHTN 8 - KNTT, tr. 40'),
  ('baking_soda_s', 'Baking Soda (Sodium hydrogencarbonate)', 'NaHCO3', 'everyday', 'solid', '#f8fafc', 0.92, '["NaHCO3"]', 'safe', 'Muối dạng bột trắng an toàn; khi trộn với acid sẽ giải phóng khí CO2 gây trào bọt nếu dùng lượng lớn.', 'KHTN 8 - KNTT, tr. 51'),
  ('coca_cola', 'Coca-Cola (Nước giải khát có gas)', 'CO2 + H3PO4', 'everyday', 'liquid', '#33170b', 0.86, '["H3PO4", "CO2", "H2O"]', 'safe', 'Chứa khí CO2 hòa tan dưới áp suất và phosphoric acid loãng; chú ý tránh bọt trào mạnh khi thả vật rắn xốp.', 'KHTN 8 - Mở rộng hiện tượng vật lý'),
  ('mentos_s', 'Kẹo Mentos (Bề mặt vi lỗ)', 'C12H22O11', 'everyday', 'solid', '#ffffff', 0.95, '["nucleation_sites"]', 'safe', 'Vật phẩm đời thường an toàn; bề mặt có hàng nghìn vi lỗ tạo tâm mầm thoát khí vật lý.', 'KHTN 8 - Phân biệt biến đổi vật lý & hóa học'),
  ('caoh2_aq', 'Nước vôi trong (Calcium hydroxide)', 'Ca(OH)2', 'base', 'aqueous', '#e9f5f8', 0.24, '[]', 'irritant', 'Dung dịch base có tính kiềm, có thể gây kích ứng da và mắt khi tiếp xúc trực tiếp.', 'KHTN 8 - KNTT, tr. 45'),
  ('cu_s', 'Copper (Đồng kim loại)', 'Cu', 'metal', 'solid', '#c86d3b', 0.98, '[]', 'safe', 'Kim loại màu đỏ cam, đứng sau hydrogen trong dãy hoạt động hóa học; an toàn khi cầm bằng kẹp.', 'KHTN 9 - KNTT, tr. 84'),
  ('litmus_paper', 'Giấy quỳ tím (Chất chỉ thị pH)', 'Litmus', 'indicator', 'solid', '#8b6bd6', 0.95, '[]', 'safe', 'Giấy chỉ thị an toàn dùng để nhận biết môi trường acid (hóa đỏ) và base (hóa xanh).', 'KHTN 8 - KNTT, tr. 41')
ON CONFLICT (id) DO NOTHING;

INSERT INTO reaction_rules (id, reactant_ids, kind, tier, equation_latex, phenomenon_vi, thermal_status, ghs_level, safety_alert_vi, sgk_ref, target_visual, verified_by_teacher)
VALUES
  (
    'rule_cuso4_naoh',
    ARRAY['cuso4_aq', 'naoh_aq'],
    'chemical',
    'tier1_sgk_verified',
    'CuSO4 + 2NaOH -> Cu(OH)2 v + Na2SO4',
    'Xuất hiện kết tủa keo màu xanh lam không tan của copper(II) hydroxide lắng dần xuống đáy cốc; màu xanh của dung dịch nhạt dần và hoàn toàn không có bọt khí thoát ra.',
    'neutral',
    'corrosive',
    'Sodium hydroxide là base mạnh có tính ăn mòn. Đeo kính bảo hộ, không chạm tay trực tiếp vào hỗn hợp và thu gom kết tủa muối đồng đúng quy định.',
    'KHTN 8 - KNTT, tr. 53',
    '{"liquidLevel":0.62,"liquidColorHex":"#7ac2fa","liquidOpacity":0.58,"bubbleRate":0,"bubbleColorHex":"#ffffff","precipitateAmount":0.82,"precipitateColorHex":"#1463e6","smokeLevel":0,"temperatureC":26.2,"pH":9.8,"burnerOn":false,"progress":100}'::jsonb,
    true
  ),
  (
    'rule_baking_soda_vinegar',
    ARRAY['baking_soda_s', 'vinegar_aq'],
    'chemical',
    'tier1_sgk_verified',
    'NaHCO3 + CH3COOH -> CH3COONa + H2O + CO2 ^',
    'Bột sodium hydrogencarbonate tan nhanh, sủi bọt khí không màu (carbon dioxide) mạnh khắp dung dịch, không tạo kết tủa và nhiệt độ dung dịch giảm nhẹ (phản ứng thu nhiệt).',
    'endothermic',
    'safe',
    'Phản ứng an toàn với vật phẩm đời thường. Chỉ cho lượng vừa phải vào cốc để tránh bọt khí CO2 trào ra ngoài mặt bàn.',
    'KHTN 8 - KNTT, tr. 51',
    '{"liquidLevel":0.58,"liquidColorHex":"#f5eccb","liquidOpacity":0.34,"bubbleRate":0.86,"bubbleColorHex":"#f8fafc","precipitateAmount":0,"precipitateColorHex":"#ffffff","smokeLevel":0.08,"temperatureC":21.6,"pH":6.2,"burnerOn":false,"progress":100}'::jsonb,
    true
  ),
  (
    'rule_cu_hcl',
    ARRAY['cu_s', 'hcl_aq'],
    'no_reaction',
    'tier1_sgk_verified',
    NULL,
    'Không có phản ứng hóa học xảy ra. Mảnh đồng (Cu) giữ nguyên màu đỏ cam ở đáy cốc, dung dịch hydrochloric acid vẫn trong suốt và không có bọt khí vì Cu đứng sau H trong dãy hoạt động hóa học của kim loại.',
    'neutral',
    'corrosive',
    'Dù không xảy ra phản ứng, dung dịch hydrochloric acid vẫn có tính ăn mòn cao. Không đổ trực tiếp ra tay và rửa dụng cụ cẩn thận.',
    'KHTN 9 - KNTT, tr. 84',
    '{"liquidLevel":0.46,"liquidColorHex":"#e6f4ff","liquidOpacity":0.22,"bubbleRate":0,"bubbleColorHex":"#ffffff","precipitateAmount":0.16,"precipitateColorHex":"#c86d3b","smokeLevel":0,"temperatureC":25.0,"pH":1.4,"burnerOn":false,"progress":100}'::jsonb,
    true
  ),
  (
    'rule_coca_mentos',
    ARRAY['coca_cola', 'mentos_s'],
    'physical',
    'tier1_sgk_verified',
    NULL,
    'Biến đổi vật lý (không có phương trình hóa học): Hàng nghìn vi lỗ trên vỏ kẹo Mentos tạo tâm mầm (nucleation sites) khiến khí CO2 hòa tan sẵn trong Coca-Cola thoát ra đột ngột, sủi bọt cực mạnh.',
    'neutral',
    'safe',
    'An toàn về mặt hóa chất nhưng cột bọt khí CO2 phun trào rất nhanh. Không ghé sát mặt lên miệng cốc khi thả viên kẹo.',
    'KHTN 8 - KNTT, Bài Biến đổi vật lý và biến đổi hóa học',
    '{"liquidLevel":0.72,"liquidColorHex":"#3b1c0e","liquidOpacity":0.85,"bubbleRate":1.0,"bubbleColorHex":"#e7ccb0","precipitateAmount":0,"precipitateColorHex":"#ffffff","smokeLevel":0.34,"temperatureC":24.4,"pH":2.8,"burnerOn":false,"progress":100}'::jsonb,
    true
  )
ON CONFLICT (id) DO NOTHING;
