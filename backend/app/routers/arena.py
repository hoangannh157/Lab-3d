from __future__ import annotations

import secrets
import string
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, HTTPException
from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field

from app.db import repo
from app.engine.arena_scoring import (
    ARENA_CHALLENGES,
    CHALLENGE_BY_ID,
    calculate_arena_score,
)

router = APIRouter(prefix="/api/arena", tags=["LabX Arena"])

# Fallback bộ nhớ khi chạy test không có DATABASE_URL
_MEM_ROOMS: dict[str, dict[str, Any]] = {}
_MEM_SUBMISSIONS: list[dict[str, Any]] = []

_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # Bỏ 0/O/1/I tránh nhìn nhầm khi chiếu lên bảng


def _generate_room_code() -> str:
    return "".join(secrets.choice(_CODE_ALPHABET) for _ in range(6))


class CreateRoomRequest(BaseModel):
    title: str = Field(default="Đấu trường KHTN 6–9", min_length=2, max_length=120)
    created_by_label: str = Field(default="Giáo viên", min_length=1, max_length=60)
    challenge_ids: list[str] = Field(default_factory=lambda: ["chem_1_precipitate"])
    duration_seconds: int = Field(default=180, ge=30, le=1800)


class SubmitArenaRequest(BaseModel):
    player_alias: str = Field(min_length=1, max_length=40)
    challenge_id: str = Field(min_length=2, max_length=64)
    target_achieved: bool = False
    safety_errors: int = Field(default=0, ge=0, le=50)
    wrong_attempts: int = Field(default=0, ge=0, le=100)
    elapsed_seconds: int = Field(default=0, ge=0, le=3600)


def _fetch_room(room_code: str) -> dict[str, Any] | None:
    code = room_code.strip().upper()
    if repo.database_url:
        try:
            with repo.connection() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        SELECT room_code, title, created_by_label, challenge_ids,
                               duration_seconds, status, created_at
                        FROM arena_rooms
                        WHERE room_code = %s
                        """,
                        (code,),
                    )
                    row = cur.fetchone()
                    if row:
                        return {
                            "room_code": row["room_code"],
                            "title": row["title"],
                            "created_by_label": row["created_by_label"],
                            "challenge_ids": list(row["challenge_ids"] or []),
                            "duration_seconds": int(row["duration_seconds"]),
                            "status": row["status"],
                            "created_at": str(row["created_at"]),
                        }
                    return None
        except Exception:
            pass
    return _MEM_ROOMS.get(code)


@router.get("/challenges")
def list_arena_challenges() -> dict[str, Any]:
    return {
        "count": len(ARENA_CHALLENGES),
        "challenges": ARENA_CHALLENGES,
    }


@router.post("/rooms")
def create_arena_room(payload: CreateRoomRequest) -> dict[str, Any]:
    valid_ids = [cid for cid in payload.challenge_ids if cid in CHALLENGE_BY_ID]
    if not valid_ids:
        raise HTTPException(
            status_code=400, detail="Cần chọn ít nhất 1 thử thách hợp lệ trong bộ đề Arena."
        )

    room_code = _generate_room_code()
    created_at = datetime.now(timezone.utc).isoformat()
    storage = "memory_fallback"

    if repo.database_url:
        try:
            with repo.connection() as conn:
                with conn.cursor() as cur:
                    for _ in range(5):
                        cur.execute(
                            "SELECT 1 FROM arena_rooms WHERE room_code = %s",
                            (room_code,),
                        )
                        if not cur.fetchone():
                            break
                        room_code = _generate_room_code()

                    cur.execute(
                        """
                        INSERT INTO arena_rooms (
                            room_code, title, created_by_label, challenge_ids, duration_seconds, status
                        )
                        VALUES (%s, %s, %s, %s, %s, 'open')
                        RETURNING created_at
                        """,
                        (
                            room_code,
                            payload.title.strip(),
                            payload.created_by_label.strip(),
                            Jsonb(valid_ids),
                            payload.duration_seconds,
                        ),
                    )
                    row = cur.fetchone()
                    if row and row.get("created_at"):
                        created_at = str(row["created_at"])
                    conn.commit()
                    storage = "supabase_postgres"
        except Exception as exc:
            raise HTTPException(
                status_code=500, detail=f"Không thể tạo phòng trên Supabase: {exc}"
            ) from exc
    else:
        _MEM_ROOMS[room_code] = {
            "room_code": room_code,
            "title": payload.title.strip(),
            "created_by_label": payload.created_by_label.strip(),
            "challenge_ids": valid_ids,
            "duration_seconds": payload.duration_seconds,
            "status": "open",
            "created_at": created_at,
        }

    return {
        "room_code": room_code,
        "title": payload.title.strip(),
        "created_by_label": payload.created_by_label.strip(),
        "challenge_ids": valid_ids,
        "challenges": [CHALLENGE_BY_ID[cid] for cid in valid_ids],
        "duration_seconds": payload.duration_seconds,
        "status": "open",
        "created_at": created_at,
        "storage": storage,
    }


@router.get("/rooms/{room_code}")
def get_arena_room(room_code: str) -> dict[str, Any]:
    room = _fetch_room(room_code)
    if not room:
        raise HTTPException(status_code=404, detail=f"Không tìm thấy phòng thi đấu '{room_code.upper()}'.")
    cids = [cid for cid in room["challenge_ids"] if cid in CHALLENGE_BY_ID]
    return {
        **room,
        "challenges": [CHALLENGE_BY_ID[cid] for cid in cids],
    }


@router.post("/rooms/{room_code}/submit")
def submit_arena_attempt(room_code: str, payload: SubmitArenaRequest) -> dict[str, Any]:
    code = room_code.strip().upper()
    room = _fetch_room(code)
    if not room:
        raise HTTPException(status_code=404, detail=f"Phòng thi đấu '{code}' không tồn tại.")
    if payload.challenge_id not in CHALLENGE_BY_ID:
        raise HTTPException(status_code=400, detail="Mã thử thách không hợp lệ.")

    alias_clean = " ".join(payload.player_alias.strip().split())[:40]
    breakdown = calculate_arena_score(
        target_achieved=payload.target_achieved,
        safety_errors=payload.safety_errors,
        wrong_attempts=payload.wrong_attempts,
        elapsed_seconds=payload.elapsed_seconds,
        duration_seconds=int(room["duration_seconds"]),
    )

    storage = "memory_fallback"
    if repo.database_url:
        try:
            with repo.connection() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO arena_submissions (
                            room_code, player_alias, challenge_id,
                            target_achieved, safety_errors, wrong_attempts,
                            elapsed_seconds, score
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                        """,
                        (
                            code,
                            alias_clean,
                            payload.challenge_id,
                            payload.target_achieved,
                            payload.safety_errors,
                            payload.wrong_attempts,
                            payload.elapsed_seconds,
                            breakdown["score"],
                        ),
                    )
                    conn.commit()
                    storage = "supabase_postgres"
        except Exception as exc:
            raise HTTPException(
                status_code=500, detail=f"Không thể lưu điểm Arena lên Supabase: {exc}"
            ) from exc
    else:
        _MEM_SUBMISSIONS.append(
            {
                "room_code": code,
                "player_alias": alias_clean,
                "challenge_id": payload.challenge_id,
                "target_achieved": payload.target_achieved,
                "safety_errors": payload.safety_errors,
                "wrong_attempts": payload.wrong_attempts,
                "elapsed_seconds": payload.elapsed_seconds,
                "score": breakdown["score"],
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
        )

    return {
        "room_code": code,
        "player_alias": alias_clean,
        "challenge_id": payload.challenge_id,
        "target_achieved": payload.target_achieved,
        "safety_errors": payload.safety_errors,
        "wrong_attempts": payload.wrong_attempts,
        "elapsed_seconds": payload.elapsed_seconds,
        **breakdown,
        "storage": storage,
    }


@router.get("/rooms/{room_code}/leaderboard")
def get_arena_leaderboard(room_code: str) -> dict[str, Any]:
    code = room_code.strip().upper()
    room = _fetch_room(code)
    if not room:
        raise HTTPException(status_code=404, detail=f"Phòng thi đấu '{code}' không tồn tại.")

    rows: list[dict[str, Any]] = []
    if repo.database_url:
        try:
            with repo.connection() as conn:
                with conn.cursor() as cur:
                    # Lấy thành tích cao nhất cho mỗi (player_alias, challenge_id) rồi cộng tổng điểm phòng
                    cur.execute(
                        """
                        WITH best_per_challenge AS (
                            SELECT DISTINCT ON (player_alias, challenge_id)
                                player_alias, challenge_id, score, elapsed_seconds,
                                target_achieved, safety_errors, wrong_attempts, created_at
                            FROM arena_submissions
                            WHERE room_code = %s
                            ORDER BY player_alias, challenge_id, score DESC, elapsed_seconds ASC
                        )
                        SELECT
                            player_alias,
                            SUM(score)::INT AS total_score,
                            SUM(CASE WHEN target_achieved THEN 1 ELSE 0 END)::INT AS completed_count,
                            SUM(safety_errors)::INT AS total_safety_errors,
                            SUM(elapsed_seconds)::INT AS total_elapsed_seconds,
                            MAX(created_at) AS last_submitted_at
                        FROM best_per_challenge
                        GROUP BY player_alias
                        ORDER BY total_score DESC, total_safety_errors ASC, total_elapsed_seconds ASC
                        LIMIT 10
                        """,
                        (code,),
                    )
                    for idx, r in enumerate(cur.fetchall(), start=1):
                        rows.append(
                            {
                                "rank": idx,
                                "player_alias": r["player_alias"],
                                "total_score": int(r["total_score"]),
                                "completed_count": int(r["completed_count"]),
                                "total_safety_errors": int(r["total_safety_errors"]),
                                "total_elapsed_seconds": int(r["total_elapsed_seconds"]),
                                "last_submitted_at": str(r["last_submitted_at"]),
                            }
                        )
        except Exception as exc:
            raise HTTPException(
                status_code=500, detail=f"Không thể đọc bảng xếp hạng: {exc}"
            ) from exc
    else:
        best: dict[tuple[str, str], dict[str, Any]] = {}
        for sub in _MEM_SUBMISSIONS:
            if sub["room_code"] != code:
                continue
            k = (sub["player_alias"], sub["challenge_id"])
            if k not in best or (sub["score"], -sub["elapsed_seconds"]) > (
                best[k]["score"],
                -best[k]["elapsed_seconds"],
            ):
                best[k] = sub
        agg: dict[str, dict[str, Any]] = {}
        for sub in best.values():
            p = sub["player_alias"]
            if p not in agg:
                agg[p] = {
                    "player_alias": p,
                    "total_score": 0,
                    "completed_count": 0,
                    "total_safety_errors": 0,
                    "total_elapsed_seconds": 0,
                    "last_submitted_at": sub["created_at"],
                }
            agg[p]["total_score"] += int(sub["score"])
            agg[p]["completed_count"] += 1 if sub["target_achieved"] else 0
            agg[p]["total_safety_errors"] += int(sub["safety_errors"])
            agg[p]["total_elapsed_seconds"] += int(sub["elapsed_seconds"])
        sorted_players = sorted(
            agg.values(),
            key=lambda x: (-x["total_score"], x["total_safety_errors"], x["total_elapsed_seconds"]),
        )[:10]
        for idx, item in enumerate(sorted_players, start=1):
            rows.append({"rank": idx, **item})

    return {
        "room_code": code,
        "title": room["title"],
        "total_challenges": len(room["challenge_ids"]),
        "leaderboard": rows,
    }
