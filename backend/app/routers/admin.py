"""
LabX 3D Admin CMS Router — Quản trị nội dung không cần Code kết nối trực tiếp Supabase.
Bảo mật bắt buộc: mọi POST / PUT / DELETE /api/admin/* kiểm tra header X-Admin-Key khớp ADMIN_SECRET.
"""
from __future__ import annotations

import asyncio
import hmac
import json
import os
import re
import threading
from pathlib import Path
from typing import Any, Literal

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field

from app.db import repo
from app.engine.equation_validator import validate_chemical_equation

router = APIRouter(prefix="/api", tags=["admin-cms"])

REPO_ROOT = Path(__file__).resolve().parents[3]
AUDIO_ROOT = REPO_ROOT / "web-app" / "public" / "audio" / "realworld"


def _get_expected_admin_secret() -> str:
    return (
        os.getenv("ADMIN_SECRET", "").strip()
        or os.getenv("ADMIN_API_KEY", "").strip()
    )


def require_admin_key(x_admin_key: str | None = Header(default=None, alias="X-Admin-Key")) -> str:
    expected = _get_expected_admin_secret()
    if not expected:
        raise HTTPException(
            status_code=503,
            detail="Máy chủ chưa cấu hình ADMIN_SECRET trong backend/.env.",
        )
    if not x_admin_key or not hmac.compare_digest(x_admin_key.strip(), expected):
        raise HTTPException(
            status_code=401,
            detail="Mã PIN Quản trị không hợp lệ hoặc thiếu header X-Admin-Key.",
        )
    return x_admin_key


def _slugify_id(raw: str, prefix: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_]+", "_", raw.strip().lower()).strip("_")
    if not cleaned:
        raise HTTPException(status_code=400, detail="Mã định danh (id) không hợp lệ.")
    return cleaned if cleaned.startswith(prefix) or "_" in cleaned else f"{prefix}_{cleaned}"


def _try_generate_lesson_audio_async(lesson_id: str, narration_steps: dict[str, Any]) -> None:
    """Sinh audio edge-tts nền khi chạy local (bỏ qua trên Vercel read-only filesystem -> Frontend tự dùng Web Speech API)."""
    if os.getenv("VERCEL") == "1":
        return
    steps = [
        ("step1_intro.mp3", str(narration_steps.get("step1") or narration_steps.get("step1IntroVi") or "").strip()),
        ("step2_mechanism.mp3", str(narration_steps.get("step2") or narration_steps.get("step2MechanismVi") or "").strip()),
        ("step3_challenge.mp3", str(narration_steps.get("step3") or narration_steps.get("step3ChallengeVi") or "").strip()),
    ]
    if not any(text for _, text in steps):
        return

    def _worker() -> None:
        try:
            import edge_tts  # type: ignore[import-untyped]

            async def _synth() -> None:
                target_dir = AUDIO_ROOT / lesson_id
                target_dir.mkdir(parents=True, exist_ok=True)
                for fname, text in steps:
                    if not text:
                        continue
                    comm = edge_tts.Communicate(text, "vi-VN-HoaiMyNeural", rate="-4%")
                    await comm.save(str(target_dir / fname))

            asyncio.run(_synth())
        except Exception:
            # Silent best-effort fallback: browser Web Speech API (vi-VN) takes over automatically
            pass

    threading.Thread(target=_worker, daemon=True).start()


# ============================================================================
# PYDANTIC SCHEMAS
# ============================================================================
class AdminVerifyRequest(BaseModel):
    pin: str | None = None


class EquationValidateRequest(BaseModel):
    equation: str


class ChemicalUpsertPayload(BaseModel):
    id: str = Field(..., min_length=2, max_length=64)
    nameVi: str = Field(..., min_length=1, max_length=160)
    formula: str = Field(..., min_length=1, max_length=64)
    category: Literal["acid", "base", "oxide", "salt", "metal", "nonmetal", "indicator", "everyday"]
    state: Literal["solid", "liquid", "aqueous", "gas"] = "aqueous"
    defaultColorHex: str = Field(default="#e6f4ff", pattern=r"^#[0-9a-fA-F]{6}$")
    defaultOpacity: float = Field(default=0.35, ge=0.0, le=1.0)
    activeIngredients: list[str] = Field(default_factory=list)
    ghsLevel: Literal["safe", "irritant", "corrosive", "flammable", "toxic"] = "safe"
    safetyNoteVi: str = Field(default="Tuân thủ quy tắc an toàn phòng thí nghiệm KHTN.")
    sgkRef: str | None = None
    isEveryday: bool = False
    containerType: str | None = None


class ReactionRuleUpsertPayload(BaseModel):
    id: str = Field(..., min_length=2, max_length=80)
    reactantIds: list[str] = Field(..., min_length=1)
    kind: Literal["chemical", "physical", "no_reaction", "out_of_scope"] = "chemical"
    tier: Literal["tier1_sgk_verified", "tier2_rule_inferred", "tier3_unverified"] = "tier1_sgk_verified"
    equationLatex: str | None = None
    phenomenonVi: str = Field(..., min_length=3)
    thermalStatus: Literal["neutral", "exothermic", "endothermic"] = "neutral"
    ghsLevel: Literal["safe", "irritant", "corrosive", "flammable", "toxic"] = "safe"
    safetyAlertVi: str = Field(default="Đeo kính bảo hộ khi thực hiện thí nghiệm.")
    sgkRef: str | None = None
    requiresHeat: bool = False
    targetVisual: dict[str, Any] = Field(
        default_factory=lambda: {
            "liquidLevel": 0.58,
            "liquidColorHex": "#d8ecff",
            "liquidOpacity": 0.42,
            "bubbleRate": 0.0,
            "bubbleColorHex": "#ffffff",
            "precipitateAmount": 0.0,
            "precipitateColorHex": "#ffffff",
            "smokeLevel": 0.0,
            "temperatureC": 25.0,
            "pH": 7.0,
            "burnerOn": False,
            "progress": 100,
        }
    )
    verifiedByTeacher: bool = True


class ExperimentUpsertPayload(BaseModel):
    id: str = Field(..., min_length=2, max_length=80)
    grade: int = Field(..., ge=6, le=9)
    titleVi: str = Field(..., min_length=3, max_length=240)
    sgkRef: str = Field(..., min_length=2, max_length=120)
    steps: list[dict[str, Any]] = Field(..., min_length=1)
    quizQuestions: list[dict[str, Any]] = Field(default_factory=list)


class RealWorldLessonUpsertPayload(BaseModel):
    id: str = Field(..., min_length=2, max_length=80)
    subject: Literal["chemistry", "physics"] = "chemistry"
    grade: int = Field(..., ge=6, le=9)
    title: str = Field(..., min_length=3, max_length=220)
    subtitle: str = Field(default="", max_length=220)
    formula_badge: str = Field(default="", max_length=200)
    template_type: Literal["compare_two", "slider_step", "quiz_visual"] = "compare_two"
    template_config: dict[str, Any] = Field(default_factory=dict)
    mechanism_text: str = Field(default="")
    safety_text: str = Field(default="")
    narration_steps: dict[str, Any] = Field(default_factory=dict)
    sgk_page_label: str = Field(default="")
    image_url: str = Field(default="")
    linked_rule_ids: list[str] = Field(default_factory=list)
    is_active: bool = True


# ============================================================================
# PUBLIC UNIFIED DYNAMIC CATALOG
# ============================================================================
@router.get("/catalog/all")
def get_unified_catalog(refresh: bool = False) -> dict[str, Any]:
    """Trả về dữ liệu hợp nhất mới nhất từ Supabase (chemicals, rules, experiments, realworld_lessons)."""
    return repo.get_catalog_all(force_refresh=refresh)


# ============================================================================
# ADMIN AUTH VERIFICATION & EQUATION VALIDATOR
# ============================================================================
@router.post("/admin/verify")
def verify_admin_pin(
    payload: AdminVerifyRequest | None = None,
    x_admin_key: str | None = Header(default=None, alias="X-Admin-Key"),
) -> dict[str, Any]:
    expected = _get_expected_admin_secret()
    if not expected:
        raise HTTPException(
            status_code=503,
            detail="Máy chủ chưa cấu hình ADMIN_SECRET trong backend/.env.",
        )
    candidate = (x_admin_key or (payload.pin if payload else None) or "").strip()
    if not candidate or not hmac.compare_digest(candidate, expected):
        raise HTTPException(
            status_code=401,
            detail="Mã PIN Quản trị không chính xác.",
        )
    return {"ok": True, "message": "Xác thực quyền Quản trị thành công."}


@router.post("/admin/validate-equation", dependencies=[Depends(require_admin_key)])
def validate_equation_endpoint(payload: EquationValidateRequest) -> dict[str, Any]:
    ok, message, lhs, rhs = validate_chemical_equation(payload.equation)
    return {"valid": ok, "message": message, "lhs": lhs, "rhs": rhs}


# ============================================================================
# 1. CRUD CHEMICALS
# ============================================================================
@router.post("/admin/chemicals", dependencies=[Depends(require_admin_key)])
def create_chemical(payload: ChemicalUpsertPayload) -> dict[str, Any]:
    return _upsert_chemical(payload)


@router.put("/admin/chemicals/{chem_id}", dependencies=[Depends(require_admin_key)])
def update_chemical(chem_id: str, payload: ChemicalUpsertPayload) -> dict[str, Any]:
    payload.id = chem_id
    return _upsert_chemical(payload)


def _upsert_chemical(payload: ChemicalUpsertPayload) -> dict[str, Any]:
    chem_id = _slugify_id(payload.id, "chem")
    with repo.connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO chemicals (
                    id, name_vi, formula, category, state,
                    default_color_hex, default_opacity, active_ingredients,
                    ghs_level, safety_note_vi, sgk_ref, is_everyday, container_type
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s, %s, %s, %s, %s)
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
                RETURNING id
                """,
                (
                    chem_id,
                    payload.nameVi.strip(),
                    payload.formula.strip(),
                    payload.category,
                    payload.state,
                    payload.defaultColorHex,
                    payload.defaultOpacity,
                    json.dumps(payload.activeIngredients, ensure_ascii=False),
                    payload.ghsLevel,
                    payload.safetyNoteVi.strip(),
                    payload.sgkRef,
                    payload.isEveryday,
                    payload.containerType,
                ),
            )
        conn.commit()
    repo.invalidate_catalog_cache()
    return {"status": "ok", "id": chem_id}


@router.delete("/admin/chemicals/{chem_id}", dependencies=[Depends(require_admin_key)])
def delete_chemical(chem_id: str) -> dict[str, Any]:
    with repo.connection() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM chemicals WHERE id = %s RETURNING id", (chem_id,))
            deleted = cur.fetchone()
        conn.commit()
    if not deleted:
        raise HTTPException(status_code=404, detail=f"Không tìm thấy hóa chất '{chem_id}'.")
    repo.invalidate_catalog_cache()
    return {"status": "deleted", "id": chem_id}


# ============================================================================
# 2. CRUD REACTION RULES (Bắt buộc kiểm tra cân bằng nguyên tử!)
# ============================================================================
@router.post("/admin/rules", dependencies=[Depends(require_admin_key)])
def create_rule(payload: ReactionRuleUpsertPayload) -> dict[str, Any]:
    return _upsert_rule(payload)


@router.put("/admin/rules/{rule_id}", dependencies=[Depends(require_admin_key)])
def update_rule(rule_id: str, payload: ReactionRuleUpsertPayload) -> dict[str, Any]:
    payload.id = rule_id
    return _upsert_rule(payload)


def _upsert_rule(payload: ReactionRuleUpsertPayload) -> dict[str, Any]:
    if payload.kind == "chemical":
        eq = (payload.equationLatex or "").strip()
        if not eq:
            raise HTTPException(
                status_code=400,
                detail="Phản ứng hóa học bắt buộc phải có phương trình hóa học đã cân bằng.",
            )
        ok, msg, lhs, rhs = validate_chemical_equation(eq)
        if not ok:
            raise HTTPException(
                status_code=400,
                detail={
                    "error": "UNBALANCED_EQUATION",
                    "message": msg,
                    "lhs": lhs,
                    "rhs": rhs,
                },
            )

    rule_id = _slugify_id(payload.id, "rule")
    with repo.connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO reaction_rules (
                    id, reactant_ids, kind, tier, equation_latex,
                    phenomenon_vi, thermal_status, ghs_level, safety_alert_vi,
                    sgk_ref, target_visual, verified_by_teacher, requires_heat
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s, %s)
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
                    verified_by_teacher = EXCLUDED.verified_by_teacher,
                    requires_heat = EXCLUDED.requires_heat
                RETURNING id
                """,
                (
                    rule_id,
                    payload.reactantIds,
                    payload.kind,
                    payload.tier,
                    payload.equationLatex,
                    payload.phenomenonVi.strip(),
                    payload.thermalStatus,
                    payload.ghsLevel,
                    payload.safetyAlertVi.strip(),
                    payload.sgkRef,
                    json.dumps(payload.targetVisual, ensure_ascii=False),
                    payload.verifiedByTeacher,
                    payload.requiresHeat,
                ),
            )
        conn.commit()
    repo.invalidate_catalog_cache()
    return {"status": "ok", "id": rule_id}


@router.delete("/admin/rules/{rule_id}", dependencies=[Depends(require_admin_key)])
def delete_rule(rule_id: str) -> dict[str, Any]:
    with repo.connection() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM reaction_rules WHERE id = %s RETURNING id", (rule_id,))
            deleted = cur.fetchone()
        conn.commit()
    if not deleted:
        raise HTTPException(status_code=404, detail=f"Không tìm thấy quy tắc '{rule_id}'.")
    repo.invalidate_catalog_cache()
    return {"status": "deleted", "id": rule_id}


# ============================================================================
# 3. CRUD EXPERIMENTS (Bài Thực hành SGK FSM)
# ============================================================================
@router.post("/admin/experiments", dependencies=[Depends(require_admin_key)])
def create_experiment(payload: ExperimentUpsertPayload) -> dict[str, Any]:
    return _upsert_experiment(payload)


@router.put("/admin/experiments/{exp_id}", dependencies=[Depends(require_admin_key)])
def update_experiment(exp_id: str, payload: ExperimentUpsertPayload) -> dict[str, Any]:
    payload.id = exp_id
    return _upsert_experiment(payload)


def _upsert_experiment(payload: ExperimentUpsertPayload) -> dict[str, Any]:
    exp_id = _slugify_id(payload.id, "exp")
    with repo.connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO experiments (id, grade, title_vi, sgk_ref, steps_fsm, quiz_questions)
                VALUES (%s, %s, %s, %s, %s::jsonb, %s::jsonb)
                ON CONFLICT (id) DO UPDATE SET
                    grade = EXCLUDED.grade,
                    title_vi = EXCLUDED.title_vi,
                    sgk_ref = EXCLUDED.sgk_ref,
                    steps_fsm = EXCLUDED.steps_fsm,
                    quiz_questions = EXCLUDED.quiz_questions
                RETURNING id
                """,
                (
                    exp_id,
                    payload.grade,
                    payload.titleVi.strip(),
                    payload.sgkRef.strip(),
                    json.dumps(payload.steps, ensure_ascii=False),
                    json.dumps(payload.quizQuestions, ensure_ascii=False),
                ),
            )
        conn.commit()
    repo.invalidate_catalog_cache()
    return {"status": "ok", "id": exp_id}


@router.delete("/admin/experiments/{exp_id}", dependencies=[Depends(require_admin_key)])
def delete_experiment(exp_id: str) -> dict[str, Any]:
    with repo.connection() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM experiments WHERE id = %s RETURNING id", (exp_id,))
            deleted = cur.fetchone()
        conn.commit()
    if not deleted:
        raise HTTPException(status_code=404, detail=f"Không tìm thấy bài thực hành '{exp_id}'.")
    repo.invalidate_catalog_cache()
    return {"status": "deleted", "id": exp_id}


# ============================================================================
# 4. CRUD REALWORLD LESSONS (3 khuôn tương tác: compare_two / slider_step / quiz_visual)
# ============================================================================
@router.get("/admin/realworld-lessons", dependencies=[Depends(require_admin_key)])
def list_admin_realworld_lessons() -> dict[str, Any]:
    return {"lessons": repo.get_realworld_lessons(include_inactive=True)}


@router.post("/admin/realworld-lessons", dependencies=[Depends(require_admin_key)])
def create_realworld_lesson(payload: RealWorldLessonUpsertPayload) -> dict[str, Any]:
    return _upsert_realworld_lesson(payload)


@router.put("/admin/realworld-lessons/{lesson_id}", dependencies=[Depends(require_admin_key)])
def update_realworld_lesson(lesson_id: str, payload: RealWorldLessonUpsertPayload) -> dict[str, Any]:
    payload.id = lesson_id
    return _upsert_realworld_lesson(payload)


def _upsert_realworld_lesson(payload: RealWorldLessonUpsertPayload) -> dict[str, Any]:
    lesson_id = _slugify_id(payload.id, "rw")
    with repo.connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO realworld_lessons (
                    id, subject, grade, title, subtitle, formula_badge,
                    template_type, template_config, mechanism_text, safety_text,
                    narration_steps, sgk_page_label, image_url, linked_rule_ids, is_active
                ) VALUES (
                    %s, %s, %s, %s, %s, %s,
                    %s, %s::jsonb, %s, %s,
                    %s::jsonb, %s, %s, %s::jsonb, %s
                )
                ON CONFLICT (id) DO UPDATE SET
                    subject = EXCLUDED.subject,
                    grade = EXCLUDED.grade,
                    title = EXCLUDED.title,
                    subtitle = EXCLUDED.subtitle,
                    formula_badge = EXCLUDED.formula_badge,
                    template_type = EXCLUDED.template_type,
                    template_config = EXCLUDED.template_config,
                    mechanism_text = EXCLUDED.mechanism_text,
                    safety_text = EXCLUDED.safety_text,
                    narration_steps = EXCLUDED.narration_steps,
                    sgk_page_label = EXCLUDED.sgk_page_label,
                    image_url = EXCLUDED.image_url,
                    linked_rule_ids = EXCLUDED.linked_rule_ids,
                    is_active = EXCLUDED.is_active
                RETURNING id
                """,
                (
                    lesson_id,
                    payload.subject,
                    payload.grade,
                    payload.title.strip(),
                    payload.subtitle.strip(),
                    payload.formula_badge.strip(),
                    payload.template_type,
                    json.dumps(payload.template_config, ensure_ascii=False),
                    payload.mechanism_text.strip(),
                    payload.safety_text.strip(),
                    json.dumps(payload.narration_steps, ensure_ascii=False),
                    payload.sgk_page_label.strip(),
                    payload.image_url.strip(),
                    json.dumps(payload.linked_rule_ids, ensure_ascii=False),
                    payload.is_active,
                ),
            )
        conn.commit()
    repo.invalidate_catalog_cache()
    _try_generate_lesson_audio_async(lesson_id, payload.narration_steps)
    return {"status": "ok", "id": lesson_id}


@router.delete("/admin/realworld-lessons/{lesson_id}", dependencies=[Depends(require_admin_key)])
def delete_realworld_lesson(lesson_id: str) -> dict[str, Any]:
    with repo.connection() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM realworld_lessons WHERE id = %s RETURNING id", (lesson_id,))
            deleted = cur.fetchone()
        conn.commit()
    if not deleted:
        raise HTTPException(status_code=404, detail=f"Không tìm thấy bài thực tế '{lesson_id}'.")
    repo.invalidate_catalog_cache()
    return {"status": "deleted", "id": lesson_id}
