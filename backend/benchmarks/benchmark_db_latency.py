from __future__ import annotations

import json
import math
import os
import statistics
import sys
import time
from pathlib import Path
from typing import Any, Callable
from urllib.parse import urlparse

import psycopg
from dotenv import load_dotenv
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_ENV = REPO_ROOT / "backend" / ".env"

WARMUP_RUNS = 2
MEASURE_RUNS = 15


def detect_region_label(dsn: str) -> str:
    host = urlparse(dsn).hostname or "unknown"
    if "eu-west-1" in host:
        return "Ireland (eu-west-1)"
    if "ap-southeast-1" in host:
        return "Singapore (ap-southeast-1)"
    if "ap-northeast-2" in host:
        return "Seoul (ap-northeast-2)"
    return host


def percentile(sorted_values: list[float], pct: float) -> float:
    if not sorted_values:
        return 0.0
    k = (len(sorted_values) - 1) * (pct / 100.0)
    f = math.floor(k)
    c = math.ceil(k)
    if f == c:
        return sorted_values[int(k)]
    return sorted_values[f] * (c - k) + sorted_values[c] * (k - f)


def summarize(samples_ms: list[float]) -> dict[str, float]:
    s = sorted(samples_ms)
    return {
        "n": len(s),
        "mean_ms": round(statistics.fmean(s), 2),
        "median_ms": round(statistics.median(s), 2),
        "p95_ms": round(percentile(s, 95), 2),
        "min_ms": round(s[0], 2),
        "max_ms": round(s[-1], 2),
    }


def task_read_catalog(conn: psycopg.Connection[Any]) -> int:
    """Tác vụ 1: Đọc Catalog chuẩn (chemicals + reaction_rules + experiments)."""
    with conn.cursor() as cur:
        cur.execute("SELECT id, name_vi, formula, category, default_color_hex FROM chemicals ORDER BY id")
        c_rows = cur.fetchall()
        cur.execute(
            "SELECT id, reactant_ids, kind, equation_latex FROM reaction_rules WHERE verified_by_teacher = true ORDER BY id"
        )
        r_rows = cur.fetchall()
        cur.execute("SELECT id, grade, title_vi FROM experiments ORDER BY grade, id")
        e_rows = cur.fetchall()
    return len(c_rows) + len(r_rows) + len(e_rows)


def task_reaction_and_cache_probe(conn: psycopg.Connection[Any]) -> int:
    """
    Tác vụ 2: Tra cứu luật phản ứng theo cặp chất + kiểm tra ai_explanations_cache
    (đại diện cho luồng POST /api/react + POST /api/explain không gây rác dữ liệu).
    """
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id, kind, equation_latex, target_visual
            FROM reaction_rules
            WHERE reactant_ids @> ARRAY['cuso4_aq', 'naoh_aq']::text[]
              AND reactant_ids <@ ARRAY['cuso4_aq', 'naoh_aq']::text[]
            LIMIT 1
            """
        )
        rule = cur.fetchone()
        cur.execute(
            "SELECT cache_key, hit_count FROM ai_explanations_cache WHERE cache_key = %s",
            ("__benchmark_probe__",),
        )
        _ = cur.fetchone()
    return 1 if rule else 0


def run_no_pool_benchmark(dsn: str, task_fn: Callable[[psycopg.Connection[Any]], int]) -> dict[str, float]:
    # Warmup (loại bỏ)
    for _ in range(WARMUP_RUNS):
        with psycopg.connect(dsn, row_factory=dict_row, connect_timeout=10) as conn:
            task_fn(conn)

    # Đo thật N = 15
    samples: list[float] = []
    for _ in range(MEASURE_RUNS):
        t0 = time.perf_counter()
        with psycopg.connect(dsn, row_factory=dict_row, connect_timeout=10) as conn:
            task_fn(conn)
        samples.append((time.perf_counter() - t0) * 1000.0)
    return summarize(samples)


def run_pool_benchmark(dsn: str, task_fn: Callable[[psycopg.Connection[Any]], int]) -> dict[str, float]:
    with ConnectionPool(
        conninfo=dsn,
        min_size=1,
        max_size=5,
        timeout=15.0,
        check=ConnectionPool.check_connection,
        kwargs={"row_factory": dict_row, "connect_timeout": 10},
        open=True,
    ) as pool:
        for _ in range(WARMUP_RUNS):
            with pool.connection() as conn:
                task_fn(conn)

        samples: list[float] = []
        for _ in range(MEASURE_RUNS):
            t0 = time.perf_counter()
            with pool.connection() as conn:
                task_fn(conn)
            samples.append((time.perf_counter() - t0) * 1000.0)
    return summarize(samples)


def main() -> int:
    load_dotenv(BACKEND_ENV)
    old_url = os.getenv("OLD_DATABASE_URL") or os.getenv("DATABASE_URL") or ""
    new_url = os.getenv("NEW_DATABASE_URL") or ""

    if not old_url or not new_url:
        print("[ERROR] Cần thiết lập OLD_DATABASE_URL và NEW_DATABASE_URL.")
        return 1

    old_region = detect_region_label(old_url)
    new_region = detect_region_label(new_url)

    configs = [
        ("A", f"{old_region} - Không pool", old_url, False),
        ("B", f"{new_region} - Không pool", new_url, False),
        ("C", f"{new_region} - Có psycopg_pool", new_url, True),
    ]

    tasks = [
        ("task1_catalog_read", "Tác vụ 1: Đọc Catalog (chemicals + reaction_rules + experiments)", task_read_catalog),
        ("task2_react_cache_lookup", "Tác vụ 2: Tra cứu phản ứng + Cache AI lookup", task_reaction_and_cache_probe),
    ]

    results: dict[str, Any] = {
        "warmup_runs": WARMUP_RUNS,
        "measure_runs": MEASURE_RUNS,
        "old_region": old_region,
        "new_region": new_region,
        "benchmarks": {},
    }

    print(f"=== BENCHMARK ĐỘ TRỄ DB KHKT (Warmup={WARMUP_RUNS}, N={MEASURE_RUNS}) ===")
    for task_key, task_title, task_fn in tasks:
        print(f"\n--- {task_title} ---")
        results["benchmarks"][task_key] = {}
        for cfg_id, cfg_label, dsn, use_pool in configs:
            stats = run_pool_benchmark(dsn, task_fn) if use_pool else run_no_pool_benchmark(dsn, task_fn)
            results["benchmarks"][task_key][cfg_id] = {"label": cfg_label, **stats}
            print(
                f"  [{cfg_id}] {cfg_label:36s} | "
                f"Mean={stats['mean_ms']:7.2f} ms | "
                f"P50={stats['median_ms']:7.2f} ms | "
                f"P95={stats['p95_ms']:7.2f} ms | "
                f"Min={stats['min_ms']:6.2f} | Max={stats['max_ms']:7.2f}"
            )

        mean_a = results["benchmarks"][task_key]["A"]["mean_ms"]
        mean_b = results["benchmarks"][task_key]["B"]["mean_ms"]
        mean_c = results["benchmarks"][task_key]["C"]["mean_ms"]
        gain_region = ((mean_a - mean_b) / mean_a * 100.0) if mean_a else 0.0
        gain_total = ((mean_a - mean_c) / mean_a * 100.0) if mean_a else 0.0
        speedup_x = (mean_a / mean_c) if mean_c else 0.0
        results["benchmarks"][task_key]["summary"] = {
            "region_reduction_pct": round(gain_region, 1),
            "total_reduction_pct": round(gain_total, 1),
            "speedup_factor": round(speedup_x, 2),
        }
        print(
            f"  => Giảm độ trễ đổi Region (A->B): {gain_region:+.1f}% | "
            f"Tổng giảm (A->C với Pool): {gain_total:+.1f}% (nhanh gấp {speedup_x:.2f}x)"
        )

    out_path = Path(__file__).resolve().parent / "db_latency_report.json"
    out_path.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\n[SAVED] Báo cáo JSON lưu tại: {out_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
