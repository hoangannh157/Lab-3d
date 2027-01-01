from __future__ import annotations

import csv
import io
import os
import time
from collections import defaultdict
from typing import Any

from fastapi import APIRouter, Header, HTTPException, Response
from pydantic import BaseModel, Field

from app.db import repo
from app.engine.rule_engine import evaluate_mixture
from app.rag.retriever import explain_verified_reaction

router = APIRouter(prefix="/api", tags=["labx3d"])

# Rate limit cho /api/explain (mỗi session tối đa 10 yêu cầu/phút)
_EXPLAIN_RATE_BUCKET: dict[str, list[float]] = defaultdict(list)
EXPLAIN_LIMIT_PER_MIN = 10


class ReactRequest(BaseModel):
    session_id: str = Field(default="guest_anonymous")
    chemical_ids: list[str]
    burner_on: bool = False


class ExplainRequest(BaseModel):
    session_id: str = Field(default="guest_anonymous")
    chemical_ids: list[str] = Field(default_factory=list)
    burner_on: bool = False
    subject: str = Field(default="chemistry")
    grade: int | None = None
    question: str = Field(default="Giải thích hiện tượng thí nghiệm này theo SGK KHTN.")
    physics_context: dict[str, Any] | None = None


class SessionSubmitRequest(BaseModel):
    session_id: str
    class_code: str | None = None
    student_alias: str | None = None  # Chỉ mã ẩn danh (vd: HS8A1_01), KHÔNG lưu PII
    experiment_id: str | None = None
    safety_violation_count: int = Field(default=0, ge=0)
    fsm_score: float = Field(default=100, ge=0, le=100)
    quiz_score: float = Field(default=100, ge=0, le=100)
    duration_seconds: int = Field(default=0, ge=0)


@router.get("/catalog")
def get_catalog() -> dict[str, Any]:
    return repo.get_catalog()


@router.post("/react")
def react(payload: ReactRequest) -> dict[str, Any]:
    result = evaluate_mixture(payload.chemical_ids, burner_on=payload.burner_on)
    if result["tier"] == "tier3_unverified":
        storage = repo.record_unmapped_query(
            payload.session_id, payload.chemical_ids, payload.burner_on
        )
        result["unmapped_logged_to"] = storage
    return result


@router.post("/explain")
def explain(payload: ExplainRequest) -> dict[str, Any]:
    now = time.time()
    recent = [ts for ts in _EXPLAIN_RATE_BUCKET[payload.session_id] if now - ts < 60]
    if len(recent) >= EXPLAIN_LIMIT_PER_MIN:
        raise HTTPException(
            status_code=429,
            detail="Bạn đã vượt quá giới hạn hỏi AI trong 1 phút. Vui lòng thử lại sau ít giây.",
        )
    recent.append(now)
    _EXPLAIN_RATE_BUCKET[payload.session_id] = recent

    verified = (
        {}
        if payload.subject == "physics"
        else evaluate_mixture(payload.chemical_ids, burner_on=payload.burner_on)
    )
    return explain_verified_reaction(
        payload.chemical_ids,
        verified,
        payload.question,
        subject=payload.subject,
        grade=payload.grade,
        physics_context=payload.physics_context,
    )


@router.post("/sessions/submit")
def submit_session(payload: SessionSubmitRequest) -> dict[str, Any]:
    saved, storage = repo.save_experiment_log(payload.model_dump())
    return {"status": "ok", "storage": storage, "log": saved}


@router.get("/analytics/export")
def export_analytics(
    format: str = "csv",
    x_admin_token: str | None = Header(default=None),
    x_admin_api_key: str | None = Header(default=None),
) -> Any:
    expected_token = (
        os.getenv("ADMIN_API_KEY")
        or os.getenv("ADMIN_EXPORT_TOKEN")
        or "labx3d-teacher-secret-2026"
    )
    provided = x_admin_api_key or x_admin_token
    if provided != expected_token:
        raise HTTPException(
            status_code=403,
            detail="Cần quyền giáo viên/admin (header X-Admin-Api-Key) để xuất dữ liệu thực nghiệm.",
        )

    logs = repo.get_all_experiment_logs()

    if format == "json":
        return {
            "total_submissions": len(logs),
            "unmapped_queries_count": len(repo.unmapped_queries),
            "logs": logs,
        }

    buf = io.StringIO()
    fieldnames = [
        "session_id",
        "class_code",
        "student_alias",
        "experiment_id",
        "safety_violation_count",
        "fsm_score",
        "quiz_score",
        "duration_seconds",
    ]
    writer = csv.DictWriter(buf, fieldnames=fieldnames)
    writer.writeheader()
    for row in logs:
        writer.writerow({k: row.get(k, "") for k in fieldnames})

    return Response(
        content=buf.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=labx3d_experiment_logs.csv"},
    )
