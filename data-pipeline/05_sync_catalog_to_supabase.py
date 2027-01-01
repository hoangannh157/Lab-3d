from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import psycopg
from dotenv import load_dotenv

PIPELINE_DIR = Path(__file__).resolve().parent
REPO_ROOT = PIPELINE_DIR.parent
WEB_DATA_DIR = REPO_ROOT / "web-app" / "src" / "data"
BACKEND_ENV = REPO_ROOT / "backend" / ".env"


def main() -> int:
    load_dotenv(BACKEND_ENV)
    db_url = os.getenv("DATABASE_URL", "").strip()
    if not db_url:
        print("[ERROR] Thiếu DATABASE_URL trong backend/.env.")
        return 1

    chemicals = json.loads((WEB_DATA_DIR / "chemicals.json").read_text(encoding="utf-8"))
    rules = json.loads((WEB_DATA_DIR / "rules.json").read_text(encoding="utf-8"))
    experiments = json.loads((WEB_DATA_DIR / "experiments.json").read_text(encoding="utf-8"))

    with psycopg.connect(db_url, connect_timeout=15) as conn:
        with conn.cursor() as cur:
            # Mở rộng schema an toàn cho Đợt 1
            cur.execute("ALTER TABLE chemicals ADD COLUMN IF NOT EXISTS is_everyday BOOLEAN DEFAULT false")
            cur.execute("ALTER TABLE chemicals ADD COLUMN IF NOT EXISTS container_type TEXT")
            cur.execute("ALTER TABLE reaction_rules ADD COLUMN IF NOT EXISTS requires_heat BOOLEAN DEFAULT false")

            # Upsert 41 hóa chất / vật phẩm
            for c in chemicals:
                cur.execute(
                    """
                    INSERT INTO chemicals (
                        id, name_vi, formula, category, state, default_color_hex, default_opacity,
                        active_ingredients, ghs_level, safety_note_vi, sgk_ref, is_everyday, container_type
                    ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s::jsonb,%s,%s,%s,%s,%s)
                    ON CONFLICT (id) DO UPDATE SET
                        name_vi = EXCLUDED.name_vi,
                        formula = EXCLUDED.formula,
                        category = EXCLUDED.category,
                        state = EXCLUDED.state,
                        default_color_hex = EXCLUDED.default_color_hex,
                        default_opacity = EXCLUDED.default_opacity,
                        active_ingredients = EXCLUDED.active_ingredients,
                        ghs_level = EXCLUDED.ghs_level,
                        safety_note_vi = EXCLUDED.safety_note_vi,
                        sgk_ref = EXCLUDED.sgk_ref,
                        is_everyday = EXCLUDED.is_everyday,
                        container_type = EXCLUDED.container_type
                    """,
                    (
                        c["id"],
                        c["nameVi"],
                        c["formula"],
                        c["category"],
                        c["state"],
                        c["defaultColorHex"],
                        c["defaultOpacity"],
                        json.dumps(c.get("activeIngredients", []), ensure_ascii=False),
                        c["ghsLevel"],
                        c["safetyNoteVi"],
                        c.get("sgkRef"),
                        bool(c.get("isEveryday", False)),
                        c.get("containerType"),
                    ),
                )

            # Upsert ~40 quy tắc Tầng 1 kiểm chứng
            for r in rules:
                res = r["result"]
                req_heat = bool(r.get("requiresHeat") or res.get("requiresHeat"))
                cur.execute(
                    """
                    INSERT INTO reaction_rules (
                        id, reactant_ids, kind, tier, equation_latex, phenomenon_vi,
                        thermal_status, ghs_level, safety_alert_vi, sgk_ref,
                        target_visual, verified_by_teacher, requires_heat
                    ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb,true,%s)
                    ON CONFLICT (id) DO UPDATE SET
                        reactant_ids = EXCLUDED.reactant_ids,
                        kind = EXCLUDED.kind,
                        tier = EXCLUDED.tier,
                        equation_latex = EXCLUDED.equation_latex,
                        phenomenon_vi = EXCLUDED.phenomenon_vi,
                        thermal_status = EXCLUDED.thermal_status,
                        ghs_level = EXCLUDED.ghs_level,
                        safety_alert_vi = EXCLUDED.safety_alert_vi,
                        sgk_ref = EXCLUDED.sgk_ref,
                        target_visual = EXCLUDED.target_visual,
                        verified_by_teacher = true,
                        requires_heat = EXCLUDED.requires_heat
                    """,
                    (
                        r["id"],
                        r["reactantIds"],
                        res["kind"],
                        res["tier"],
                        res.get("equationLatex"),
                        res["phenomenonVi"],
                        res["thermalStatus"],
                        res["ghsLevel"],
                        res["safetyAlertVi"],
                        res.get("sgkRef"),
                        json.dumps(res["targetVisual"], ensure_ascii=False),
                        req_heat,
                    ),
                )

            # Xóa các rule_id thừa không còn trong rules.json để khớp 100%
            valid_rule_ids = [r["id"] for r in rules]
            cur.execute(
                "DELETE FROM reaction_rules WHERE NOT (id = ANY(%s))",
                (valid_rule_ids,),
            )
            pruned_rules = cur.rowcount

            # Bổ sung & đồng bộ cột is_experiment trên sgk_chunks từ JSONL để Hybrid RAG ưu tiên trang thí nghiệm
            cur.execute("ALTER TABLE sgk_chunks ADD COLUMN IF NOT EXISTS is_experiment BOOLEAN DEFAULT false")
            chunks_jsonl = PIPELINE_DIR / "output" / "sgk_chunks_khtn_6_9.jsonl"
            if chunks_jsonl.exists():
                exp_keys = [
                    json.loads(line)["chunk_key"]
                    for line in chunks_jsonl.read_text(encoding="utf-8").splitlines()
                    if line.strip() and json.loads(line).get("is_experiment")
                ]
                if exp_keys:
                    cur.execute("UPDATE sgk_chunks SET is_experiment = false")
                    cur.execute(
                        "UPDATE sgk_chunks SET is_experiment = true WHERE chunk_key = ANY(%s)",
                        (exp_keys,),
                    )

            # Upsert 8 bài thực hành FSM
            for e in experiments:
                cur.execute(
                    """
                    INSERT INTO experiments (id, grade, title_vi, sgk_ref, steps_fsm, quiz_questions)
                    VALUES (%s,%s,%s,%s,%s::jsonb,%s::jsonb)
                    ON CONFLICT (id) DO UPDATE SET
                        grade = EXCLUDED.grade,
                        title_vi = EXCLUDED.title_vi,
                        sgk_ref = EXCLUDED.sgk_ref,
                        steps_fsm = EXCLUDED.steps_fsm,
                        quiz_questions = EXCLUDED.quiz_questions
                    """,
                    (
                        e["id"],
                        int(e["grade"]),
                        e["titleVi"],
                        e["sgkRef"],
                        json.dumps(e["steps"], ensure_ascii=False),
                        json.dumps(e["quizQuestions"], ensure_ascii=False),
                    ),
                )

            # Xóa sạch cache AI cũ (trước khi có Hybrid RAG v2_sgk_437)
            cur.execute("DELETE FROM ai_explanations_cache")
            cleared_cache = cur.rowcount

            cur.execute("GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role")
            cur.execute(
                "GRANT SELECT ON public.chemicals, public.reaction_rules, public.experiments TO anon, authenticated"
            )
            cur.execute("GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role")

        conn.commit()
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    (SELECT count(*) FROM chemicals),
                    (SELECT count(*) FROM reaction_rules),
                    (SELECT count(*) FROM experiments),
                    (SELECT count(*) FROM sgk_chunks),
                    (SELECT count(*) FROM ai_explanations_cache)
                """
            )
            counts = cur.fetchone()
            print(
                f"[SYNCED] chemicals={counts[0]} | reaction_rules={counts[1]} (pruned={pruned_rules}) | "
                f"experiments={counts[2]} | sgk_chunks={counts[3]} | "
                f"ai_cache_cleared={cleared_cache} (now {counts[4]})"
            )

    return 0


if __name__ == "__main__":
    sys.exit(main())
