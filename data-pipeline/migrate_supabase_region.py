from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import psycopg
from dotenv import load_dotenv
from psycopg import sql
from psycopg.rows import dict_row

REPO_ROOT = Path(__file__).resolve().parents[1]
BACKEND_ENV = REPO_ROOT / "backend" / ".env"

CORE_TABLES = ["chemicals", "reaction_rules", "experiments", "sgk_chunks"]
SKIPPED_TABLES = ["experiment_logs", "unmapped_queries", "ai_explanations_cache"]


def mask_db_host(dsn: str) -> str:
    parsed = urlparse(dsn)
    return f"{parsed.hostname}:{parsed.port or 5432}/{parsed.path.lstrip('/')}"


def verify_target_schema(conn: psycopg.Connection[Any]) -> tuple[bool, list[str]]:
    errors: list[str] = []
    with conn.cursor() as cur:
        cur.execute("SELECT extname FROM pg_extension WHERE extname = 'vector'")
        if not cur.fetchone():
            errors.append("Thiếu extension 'vector' (pgvector) trên DB mới.")

        cur.execute(
            """
            SELECT table_name
            FROM information_schema.tables
            WHERE table_schema = 'public'
            """
        )
        existing_tables = {row["table_name"] for row in cur.fetchall()}

        missing = [t for t in CORE_TABLES if t not in existing_tables]
        if missing:
            errors.append(
                f"DB mới thiếu các bảng bắt buộc: {', '.join(missing)}. "
                "Hãy chạy database/schema.sql trên Supabase SQL Editor trước."
            )
    return len(errors) == 0, errors


def get_writable_columns(
    conn: psycopg.Connection[Any], table: str
) -> tuple[list[dict[str, Any]], list[str]]:
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT column_name, data_type, udt_name, is_generated
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = %s
            ORDER BY ordinal_position
            """,
            (table,),
        )
        all_cols = list(cur.fetchall())

        cur.execute(
            """
            SELECT kcu.column_name
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu
              ON tc.constraint_name = kcu.constraint_name
             AND tc.table_schema = kcu.table_schema
            WHERE tc.table_schema = 'public'
              AND tc.table_name = %s
              AND tc.constraint_type = 'PRIMARY KEY'
            ORDER BY kcu.ordinal_position
            """,
            (table,),
        )
        pk_cols = [row["column_name"] for row in cur.fetchall()]

    writable = [col for col in all_cols if col["is_generated"] == "NEVER"]
    skipped_gen = [col["column_name"] for col in all_cols if col["is_generated"] != "NEVER"]
    if skipped_gen:
        print(f"   -> Bỏ qua cột GENERATED ALWAYS ở '{table}': {', '.join(skipped_gen)}")
    return writable, pk_cols


def adapt_value(val: Any, col: dict[str, Any]) -> Any:
    if val is None:
        return None
    if col["udt_name"] == "jsonb" or col["data_type"] == "jsonb":
        return json.dumps(val, ensure_ascii=False)
    return val


def migrate_table(
    old_conn: psycopg.Connection[Any],
    new_conn: psycopg.Connection[Any],
    table: str,
) -> int:
    writable_cols, pk_cols = get_writable_columns(new_conn, table)
    col_names = [c["column_name"] for c in writable_cols]

    # Chỉ đọc (SELECT) từ DB cũ — tuyệt đối không ghi/sửa DB cũ
    select_query = sql.SQL("SELECT {cols} FROM {tbl}").format(
        cols=sql.SQL(", ").join(sql.Identifier(c) for c in col_names),
        tbl=sql.Identifier(table),
    )
    with old_conn.cursor() as old_cur:
        old_cur.execute(select_query)
        rows = list(old_cur.fetchall())

    if not rows:
        print(f"   -> Bảng '{table}': 0 dòng ở DB cũ (bỏ qua ghi).")
        return 0

    placeholders: list[sql.Composable] = []
    for col in writable_cols:
        if col["udt_name"] == "jsonb":
            placeholders.append(sql.SQL("%s::jsonb"))
        elif col["udt_name"] == "vector":
            placeholders.append(sql.SQL("%s::vector"))
        else:
            placeholders.append(sql.SQL("%s"))

    non_pk_cols = [c for c in col_names if c not in pk_cols]
    if pk_cols and non_pk_cols:
        update_assignments = sql.SQL(", ").join(
            sql.SQL("{c} = EXCLUDED.{c}").format(c=sql.Identifier(c))
            for c in non_pk_cols
        )
        upsert_query = sql.SQL(
            "INSERT INTO {tbl} ({cols}) VALUES ({vals}) "
            "ON CONFLICT ({pks}) DO UPDATE SET {updates}"
        ).format(
            tbl=sql.Identifier(table),
            cols=sql.SQL(", ").join(sql.Identifier(c) for c in col_names),
            vals=sql.SQL(", ").join(placeholders),
            pks=sql.SQL(", ").join(sql.Identifier(pk) for pk in pk_cols),
            updates=update_assignments,
        )
    elif pk_cols:
        upsert_query = sql.SQL(
            "INSERT INTO {tbl} ({cols}) VALUES ({vals}) ON CONFLICT ({pks}) DO NOTHING"
        ).format(
            tbl=sql.Identifier(table),
            cols=sql.SQL(", ").join(sql.Identifier(c) for c in col_names),
            vals=sql.SQL(", ").join(placeholders),
            pks=sql.SQL(", ").join(sql.Identifier(pk) for pk in pk_cols),
        )
    else:
        upsert_query = sql.SQL("INSERT INTO {tbl} ({cols}) VALUES ({vals})").format(
            tbl=sql.Identifier(table),
            cols=sql.SQL(", ").join(sql.Identifier(c) for c in col_names),
            vals=sql.SQL(", ").join(placeholders),
        )

    with new_conn.cursor() as new_cur:
        for row in rows:
            values = [adapt_value(row[c["column_name"]], c) for c in writable_cols]
            new_cur.execute(upsert_query, values)
    new_conn.commit()
    return len(rows)


def verify_counts_and_pgvector(
    old_conn: psycopg.Connection[Any], new_conn: psycopg.Connection[Any]
) -> bool:
    print("\n=== ĐỐI CHIẾU SỐ LƯỢNG DÒNG (OLD vs. NEW) ===")
    all_match = True
    for table in CORE_TABLES:
        with old_conn.cursor() as oc, new_conn.cursor() as nc:
            oc.execute(sql.SQL("SELECT count(*) AS cnt FROM {}").format(sql.Identifier(table)))
            old_cnt = oc.fetchone()["cnt"]
            nc.execute(sql.SQL("SELECT count(*) AS cnt FROM {}").format(sql.Identifier(table)))
            new_cnt = nc.fetchone()["cnt"]
        status = "OK" if new_cnt >= old_cnt else "MISMATCH"
        if status != "OK":
            all_match = False
        print(f"  - {table:16s}: OLD={old_cnt:4d} | NEW={new_cnt:4d} [{status}]")

    print("\n=== KIỂM TRA PGVECTOR (<=>) TRÊN sgk_chunks (DB MỚI) ===")
    zero_vec = "[" + ",".join(["0"] * 768) + "]"
    with new_conn.cursor() as nc:
        nc.execute("SELECT count(*) AS cnt FROM sgk_chunks WHERE embedding IS NOT NULL")
        emb_cnt = nc.fetchone()["cnt"]
        nc.execute(
            """
            SELECT id, book_name, grade, page_number,
                   (embedding <=> %s::vector) AS cosine_distance
            FROM sgk_chunks
            ORDER BY embedding <=> %s::vector
            LIMIT 3
            """,
            (zero_vec, zero_vec),
        )
        sample_rows = list(nc.fetchall())
        # Xác nhận toán tử vector(<=>) hoạt động trực tiếp trên engine
        nc.execute("SELECT ('[1,0,0]'::vector <=> '[0,1,0]'::vector) AS ortho_dist")
        ortho_dist = nc.fetchone()["ortho_dist"]
        print(
            f"  - Truy vấn <=> trên sgk_chunks thành công (số chunk có embedding: {emb_cnt}, "
            f"trả về: {len(sample_rows)} dòng; kiểm định toán tử <=> trực giao = {ortho_dist})."
        )
    return all_match


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Migrate dữ liệu lõi LabX 3D giữa 2 Supabase regions (Read-only DB cũ)."
    )
    parser.add_argument("--check-only", action="store_true", help="Chỉ kiểm tra kết nối & schema.")
    args = parser.parse_args()

    load_dotenv(BACKEND_ENV)
    old_url = os.getenv("OLD_DATABASE_URL") or os.getenv("DATABASE_URL") or ""
    new_url = os.getenv("NEW_DATABASE_URL") or ""

    if not old_url or not new_url:
        print(
            "[ERROR] Cần thiết lập OLD_DATABASE_URL (hoặc backend/.env DATABASE_URL) "
            "và biến môi trường NEW_DATABASE_URL."
        )
        return 1

    print(f"OLD DB (Read-Only): {mask_db_host(old_url)}")
    print(f"NEW DB (Target)   : {mask_db_host(new_url)}")
    print(f"Bảng bỏ qua (sạch): {', '.join(SKIPPED_TABLES)}")

    try:
        old_conn = psycopg.connect(
            old_url,
            row_factory=dict_row,
            connect_timeout=10,
            options="-c default_transaction_read_only=on",
        )
    except Exception as exc:
        print(f"[ERROR] Không thể kết nối DB cũ: {type(exc).__name__}")
        return 1

    try:
        new_conn = psycopg.connect(new_url, row_factory=dict_row, connect_timeout=10)
    except Exception as exc:
        old_conn.close()
        print(f"[ERROR] Không thể kết nối DB mới: {type(exc).__name__}")
        return 1

    try:
        ok, schema_errors = verify_target_schema(new_conn)
        if not ok:
            print("[STOP] DB mới chưa sẵn sàng schema — dừng an toàn:")
            for err in schema_errors:
                print(f"  * {err}")
            return 2

        print("[OK] Kết nối thành công cả 2 DB và xác nhận đủ 4 bảng lõi + extension vector.")
        if args.check_only:
            return 0

        print("\n=== BẮT ĐẦU SAO CHÉP DỮ LIỆU LÕI ===")
        for table in CORE_TABLES:
            copied = migrate_table(old_conn, new_conn, table)
            print(f"  [DONE] {table}: đã đồng bộ {copied} dòng.")

        # Đảm bảo GRANT quyền đọc công khai & quyền service_role trên DB mới
        with new_conn.cursor() as nc:
            nc.execute("GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role")
            nc.execute(
                "GRANT SELECT ON public.chemicals, public.reaction_rules, public.experiments "
                "TO anon, authenticated"
            )
            nc.execute("GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role")
        new_conn.commit()

        matched = verify_counts_and_pgvector(old_conn, new_conn)
        return 0 if matched else 3
    finally:
        old_conn.close()
        new_conn.close()


if __name__ == "__main__":
    sys.exit(main())
