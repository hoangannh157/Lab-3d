from __future__ import annotations

import json
import os
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

import httpx
from dotenv import load_dotenv

BACKEND_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_ROOT.parent
WEB_DATA_DIR = REPO_ROOT / "web-app" / "src" / "data"

load_dotenv(BACKEND_ROOT / ".env")

try:
    import psycopg
    from psycopg.rows import dict_row
    from psycopg_pool import ConnectionPool
except ImportError:  # pragma: no cover
    psycopg = None  # type: ignore[assignment]
    dict_row = None  # type: ignore[assignment]
    ConnectionPool = None  # type: ignore[assignment]


def _map_chemical_row(row: dict[str, Any]) -> dict[str, Any]:
    out: dict[str, Any] = {
        "id": row["id"],
        "nameVi": row["name_vi"],
        "formula": row["formula"],
        "category": row["category"],
        "state": row["state"],
        "defaultColorHex": row["default_color_hex"],
        "defaultOpacity": float(row["default_opacity"]),
        "activeIngredients": row.get("active_ingredients") or [],
        "ghsLevel": row["ghs_level"],
        "safetyNoteVi": row["safety_note_vi"],
        "sgkRef": row.get("sgk_ref"),
    }
    if "is_everyday" in row and row["is_everyday"] is not None:
        out["isEveryday"] = bool(row["is_everyday"])
    if row.get("container_type"):
        out["containerType"] = row["container_type"]
    return out


def _map_rule_row(row: dict[str, Any]) -> dict[str, Any]:
    req_heat = bool(row.get("requires_heat", False))
    result: dict[str, Any] = {
        "kind": row["kind"],
        "tier": row["tier"],
        "phenomenonVi": row["phenomenon_vi"],
        "thermalStatus": row["thermal_status"],
        "ghsLevel": row["ghs_level"],
        "safetyAlertVi": row["safety_alert_vi"],
        "targetVisual": row["target_visual"],
    }
    if req_heat:
        result["requiresHeat"] = True
    if row.get("equation_latex"):
        result["equationLatex"] = row["equation_latex"]
    if row.get("sgk_ref"):
        result["sgkRef"] = row["sgk_ref"]
    return {
        "id": row["id"],
        "reactantIds": row["reactant_ids"],
        "requiresHeat": req_heat,
        "result": result,
    }


def _map_experiment_row(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "grade": int(row["grade"]),
        "titleVi": row["title_vi"],
        "sgkRef": row["sgk_ref"],
        "steps": row["steps_fsm"],
        "quizQuestions": row["quiz_questions"],
    }


def _map_realworld_lesson_row(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "subject": row["subject"],
        "grade": int(row["grade"]),
        "title": row["title"],
        "subtitle": row.get("subtitle") or "",
        "formula_badge": row.get("formula_badge") or "",
        "template_type": row["template_type"],
        "template_config": row.get("template_config") or {},
        "mechanism_text": row.get("mechanism_text") or "",
        "safety_text": row.get("safety_text") or "",
        "narration_steps": row.get("narration_steps") or {},
        "sgk_page_label": row.get("sgk_page_label") or "",
        "image_url": row.get("image_url") or "",
        "linked_rule_ids": row.get("linked_rule_ids") or [],
        "is_active": bool(row.get("is_active", True)),
    }


class LabRepository:
    """
    Kho dữ liệu đa chế độ cho LabX 3D:
    1. Ưu tiên PostgreSQL qua psycopg_pool.ConnectionPool (tối ưu Supabase Session Pooler).
    2. Kế tiếp hỗ trợ Supabase REST API (SUPABASE_URL + SUPABASE_SECRET_KEY / SUPABASE_KEY).
    3. Fallback tức thì về JSON cục bộ + bộ nhớ đệm để không bao giờ sập server.
    """

    def __init__(self) -> None:
        self.database_url = os.getenv("DATABASE_URL", "").strip()
        self.supabase_url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
        self.supabase_key = (
            os.getenv("SUPABASE_SECRET_KEY", "").strip()
            or os.getenv("SUPABASE_KEY", "").strip()
        )
        self._local_chemicals: list[dict[str, Any]] = self._load_json("chemicals.json")
        self._local_rules: list[dict[str, Any]] = self._load_json("rules.json")
        self._local_experiments: list[dict[str, Any]] = self._load_json("experiments.json")
        self.experiment_logs: list[dict[str, Any]] = []
        self.ai_cache: dict[str, dict[str, Any]] = {}
        self.unmapped_queries: list[dict[str, Any]] = []
        self.last_db_mode: str = "local_fallback"
        self._catalog_cache: dict[str, Any] | None = None
        self._catalog_cache_ts: float = 0.0
        self._catalog_ttl_seconds: float = 60.0
        self._pool: Any = None

    def open_pool(self) -> None:
        """Mở ConnectionPool trong FastAPI lifespan (tối ưu riêng cho Vercel Serverless + Supabase Transaction Pooler 6543)."""
        if self._pool is not None or not self.database_url or ConnectionPool is None:
            return
        is_vercel = os.getenv("VERCEL") == "1"
        conn_kwargs: dict[str, Any] = {
            "row_factory": dict_row,
            "connect_timeout": 8,
            "prepare_threshold": None,  # Bắt buộc cho Supabase Transaction Pooler (port 6543), chống DuplicatePreparedStatement
        }
        try:
            self._pool = ConnectionPool(
                conninfo=self.database_url,
                min_size=0 if is_vercel else 1,
                max_size=2 if is_vercel else 5,
                timeout=15.0,
                check=ConnectionPool.check_connection,
                kwargs=conn_kwargs,
                open=True,
            )
        except Exception:
            self._pool = None

    def close_pool(self) -> None:
        """Đóng ConnectionPool gọn gàng khi tắt ứng dụng."""
        if self._pool is not None:
            try:
                self._pool.close()
            finally:
                self._pool = None

    @contextmanager
    def _pg_connection(self) -> Iterator[Any]:
        if self._pool is not None:
            with self._pool.connection() as conn:
                yield conn
            return

        if not self.database_url or psycopg is None:
            raise RuntimeError("PostgreSQL is not configured")

        with psycopg.connect(
            self.database_url,
            row_factory=dict_row,
            connect_timeout=8,
            prepare_threshold=None,
        ) as conn:
            yield conn

    def _load_json(self, filename: str) -> list[dict[str, Any]]:
        path = WEB_DATA_DIR / filename
        if not path.exists():
            return []
        return json.loads(path.read_text(encoding="utf-8"))

    def _supabase_headers(self) -> dict[str, str]:
        headers = {
            "apikey": self.supabase_key,
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        }
        if self.supabase_key.startswith("eyJ"):
            headers["Authorization"] = f"Bearer {self.supabase_key}"
        return headers

    def check_db_connected(self) -> bool:
        if self.database_url and psycopg is not None:
            try:
                with self._pg_connection() as conn:
                    with conn.cursor() as cur:
                        cur.execute("SELECT 1 AS ok")
                        row = cur.fetchone()
                        return bool(row)
            except Exception:
                return False
        return False

    def get_status(self) -> dict[str, Any]:
        return {
            "database_url_configured": bool(self.database_url),
            "supabase_url_configured": bool(self.supabase_url and self.supabase_key),
            "pool_active": self._pool is not None,
            "active_mode": self.last_db_mode,
        }

    def get_catalog(self, force_refresh: bool = False) -> dict[str, Any]:
        now = time.monotonic()
        if (
            not force_refresh
            and self._catalog_cache is not None
            and (now - self._catalog_cache_ts) < self._catalog_ttl_seconds
        ):
            return self._catalog_cache

        # 1. PostgreSQL (ưu tiên ConnectionPool)
        if self.database_url and psycopg is not None:
            try:
                with self._pg_connection() as conn:
                    with conn.cursor() as cur:
                        cur.execute("SELECT * FROM chemicals ORDER BY id")
                        chems = [_map_chemical_row(r) for r in cur.fetchall()]
                        cur.execute(
                            "SELECT * FROM reaction_rules WHERE verified_by_teacher = true ORDER BY id"
                        )
                        rules = [_map_rule_row(r) for r in cur.fetchall()]
                        cur.execute("SELECT * FROM experiments ORDER BY grade, id")
                        exps = [_map_experiment_row(r) for r in cur.fetchall()]
                if chems:
                    mode = "postgresql_pool" if self._pool is not None else "postgresql_direct"
                    self.last_db_mode = mode
                    self._catalog_cache = {
                        "chemicals": chems,
                        "rules": rules or self._local_rules,
                        "experiments": exps or self._local_experiments,
                        "source": mode,
                    }
                    self._catalog_cache_ts = now
                    return self._catalog_cache
            except Exception:
                pass

        # 2. Supabase REST API
        if self.supabase_url and self.supabase_key:
            try:
                headers = self._supabase_headers()
                with httpx.Client(timeout=4.0) as client:
                    c_res = client.get(
                        f"{self.supabase_url}/rest/v1/chemicals?select=*", headers=headers
                    )
                    r_res = client.get(
                        f"{self.supabase_url}/rest/v1/reaction_rules?select=*&verified_by_teacher=eq.true",
                        headers=headers,
                    )
                    e_res = client.get(
                        f"{self.supabase_url}/rest/v1/experiments?select=*", headers=headers
                    )
                if c_res.status_code == 200 and c_res.json():
                    chems = [_map_chemical_row(r) for r in c_res.json()]
                    rules = [_map_rule_row(r) for r in r_res.json()] if r_res.status_code == 200 else []
                    exps = [_map_experiment_row(r) for r in e_res.json()] if e_res.status_code == 200 else []
                    self.last_db_mode = "supabase_rest"
                    self._catalog_cache = {
                        "chemicals": chems,
                        "rules": rules or self._local_rules,
                        "experiments": exps or self._local_experiments,
                        "source": "supabase_rest",
                    }
                    self._catalog_cache_ts = now
                    return self._catalog_cache
            except Exception:
                pass

        # 3. Local JSON fallback
        self.last_db_mode = "local_fallback"
        self._catalog_cache = {
            "chemicals": self._local_chemicals,
            "rules": self._local_rules,
            "experiments": self._local_experiments,
            "source": "local_fallback",
        }
        self._catalog_cache_ts = now
        return self._catalog_cache

    def record_unmapped_query(
        self, session_id: str, chemical_ids: list[str], burner_on: bool
    ) -> str:
        sorted_ids = sorted(chemical_ids)
        entry = {
            "session_id": session_id,
            "reactant_ids": sorted_ids,
            "burner_on": burner_on,
        }
        self.unmapped_queries.append(entry)

        if self.database_url and psycopg is not None:
            try:
                with self._pg_connection() as conn:
                    with conn.cursor() as cur:
                        cur.execute(
                            "INSERT INTO unmapped_queries (session_id, reactant_ids, burner_on) VALUES (%s, %s, %s)",
                            (session_id, sorted_ids, burner_on),
                        )
                    conn.commit()
                return "postgresql_pool" if self._pool is not None else "postgresql_direct"
            except Exception:
                pass

        if self.supabase_url and self.supabase_key:
            try:
                with httpx.Client(timeout=4.0) as client:
                    res = client.post(
                        f"{self.supabase_url}/rest/v1/unmapped_queries",
                        headers=self._supabase_headers(),
                        json=entry,
                    )
                    if res.status_code in (200, 201):
                        return "supabase_rest"
            except Exception:
                pass

        return "memory_fallback"

    def save_experiment_log(self, log_entry: dict[str, Any]) -> tuple[dict[str, Any], str]:
        self.experiment_logs.append(log_entry)

        if self.database_url and psycopg is not None:
            try:
                with self._pg_connection() as conn:
                    with conn.cursor() as cur:
                        cur.execute(
                            """
                            INSERT INTO experiment_logs (
                                session_id, class_code, student_alias, experiment_id,
                                safety_violation_count, fsm_score, quiz_score, duration_seconds
                            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                            """,
                            (
                                log_entry["session_id"],
                                log_entry.get("class_code"),
                                log_entry.get("student_alias"),
                                log_entry.get("experiment_id"),
                                log_entry["safety_violation_count"],
                                log_entry["fsm_score"],
                                log_entry["quiz_score"],
                                log_entry["duration_seconds"],
                            ),
                        )
                    conn.commit()
                mode = "postgresql_pool" if self._pool is not None else "postgresql_direct"
                return log_entry, mode
            except Exception:
                pass

        if self.supabase_url and self.supabase_key:
            try:
                with httpx.Client(timeout=4.0) as client:
                    res = client.post(
                        f"{self.supabase_url}/rest/v1/experiment_logs",
                        headers=self._supabase_headers(),
                        json=log_entry,
                    )
                    if res.status_code in (200, 201):
                        return log_entry, "supabase_rest"
            except Exception:
                pass

        return log_entry, "memory_fallback"

    @contextmanager
    def connection(self) -> Iterator[Any]:
        with self._pg_connection() as conn:
            yield conn

    def get_cached_explanation(self, cache_key: str) -> dict[str, Any] | None:
        if cache_key in self.ai_cache:
            entry = self.ai_cache[cache_key]
            entry["hit_count"] += 1
            return entry

        if self.database_url and psycopg is not None:
            try:
                with self._pg_connection() as conn:
                    with conn.cursor() as cur:
                        cur.execute(
                            """
                            UPDATE ai_explanations_cache
                            SET hit_count = hit_count + 1
                            WHERE cache_key = %s
                            RETURNING cache_key, explanation_vi, sgk_citations, hit_count
                            """,
                            (cache_key,),
                        )
                        row = cur.fetchone()
                    conn.commit()
                if row:
                    entry = dict(row)
                    self.ai_cache[cache_key] = entry
                    return entry
            except Exception:
                pass

        return None

    def save_cached_explanation(
        self,
        cache_key: str,
        reactant_ids: list[str],
        question_normalized: str,
        explanation_vi: str,
        sgk_citations: list[str],
    ) -> dict[str, Any]:
        entry = {
            "cache_key": cache_key,
            "explanation_vi": explanation_vi,
            "sgk_citations": sgk_citations,
            "hit_count": 1,
        }
        self.ai_cache[cache_key] = entry

        if self.database_url and psycopg is not None:
            try:
                with self._pg_connection() as conn:
                    with conn.cursor() as cur:
                        cur.execute(
                            """
                            INSERT INTO ai_explanations_cache
                                (cache_key, reactant_ids, question_normalized, explanation_vi, sgk_citations)
                            VALUES (%s, %s, %s, %s, %s::jsonb)
                            ON CONFLICT (cache_key) DO UPDATE SET hit_count = ai_explanations_cache.hit_count + 1
                            """,
                            (
                                cache_key,
                                sorted(reactant_ids),
                                question_normalized,
                                explanation_vi,
                                json.dumps(sgk_citations, ensure_ascii=False),
                            ),
                        )
                    conn.commit()
            except Exception:
                pass

        return entry

    def invalidate_catalog_cache(self) -> None:
        self._catalog_cache = None
        self._catalog_cache_ts = 0.0

    def get_realworld_lessons(self, include_inactive: bool = False) -> list[dict[str, Any]]:
        if self.database_url and psycopg is not None:
            try:
                with self._pg_connection() as conn:
                    with conn.cursor() as cur:
                        if include_inactive:
                            cur.execute(
                                "SELECT * FROM realworld_lessons ORDER BY created_at DESC, id"
                            )
                        else:
                            cur.execute(
                                "SELECT * FROM realworld_lessons WHERE is_active = true ORDER BY created_at DESC, id"
                            )
                        return [_map_realworld_lesson_row(r) for r in cur.fetchall()]
            except Exception:
                pass
        return []

    def get_catalog_all(self, force_refresh: bool = False) -> dict[str, Any]:
        base = self.get_catalog(force_refresh=force_refresh)
        return {
            "chemicals": base.get("chemicals", []),
            "rules": base.get("rules", []),
            "experiments": base.get("experiments", []),
            "realworld_lessons": self.get_realworld_lessons(include_inactive=False),
            "source": base.get("source", "local_fallback"),
        }

    def get_all_experiment_logs(self) -> list[dict[str, Any]]:
        if self.database_url and psycopg is not None:
            try:
                with self._pg_connection() as conn:
                    with conn.cursor() as cur:
                        cur.execute(
                            """
                            SELECT session_id, class_code, student_alias, experiment_id,
                                   safety_violation_count, fsm_score, quiz_score, duration_seconds
                            FROM experiment_logs
                            ORDER BY submitted_at DESC
                            """
                        )
                        return [dict(r) for r in cur.fetchall()]
            except Exception:
                pass
        return self.experiment_logs


repo = LabRepository()
