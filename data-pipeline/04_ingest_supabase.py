from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

import psycopg
from dotenv import load_dotenv
from psycopg.rows import dict_row

from gemini_client import GeminiPipelineClient

PIPELINE_DIR = Path(__file__).resolve().parent
REPO_ROOT = PIPELINE_DIR.parent
BACKEND_ENV = REPO_ROOT / "backend" / ".env"
CACHE_EMB_DIR = PIPELINE_DIR / "cache" / "embeddings"
CHUNKS_PATH = PIPELINE_DIR / "output" / "sgk_chunks_khtn_6_9.jsonl"


def detect_embedding_dim(conn: psycopg.Connection[Any]) -> int:
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT format_type(a.atttypid, a.atttypmod) AS col_type
            FROM pg_attribute a
            JOIN pg_class c ON a.attrelid = c.oid
            JOIN pg_namespace n ON c.relnamespace = n.oid
            WHERE n.nspname = 'public'
              AND c.relname = 'sgk_chunks'
              AND a.attname = 'embedding'
              AND NOT a.attisdropped
            """
        )
        row = cur.fetchone()
        if not row:
            raise RuntimeError("Không tìm thấy cột 'embedding' trong bảng sgk_chunks trên Supabase.")
        col_type = str(row["col_type"])
        m = re.search(r"vector\((\d+)\)", col_type)
        if not m:
            raise RuntimeError(f"Cột embedding có kiểu '{col_type}' chưa rõ số chiều vector.")
        return int(m.group(1))


def ensure_sgk_chunks_columns(conn: psycopg.Connection[Any]) -> None:
    with conn.cursor() as cur:
        cur.execute("ALTER TABLE sgk_chunks ADD COLUMN IF NOT EXISTS subject TEXT")
        cur.execute("ALTER TABLE sgk_chunks ADD COLUMN IF NOT EXISTS lesson_title TEXT")
        cur.execute("ALTER TABLE sgk_chunks ADD COLUMN IF NOT EXISTS section_title TEXT")
        cur.execute("ALTER TABLE sgk_chunks ADD COLUMN IF NOT EXISTS chunk_key TEXT")
        cur.execute(
            "CREATE UNIQUE INDEX IF NOT EXISTS idx_sgk_chunks_chunk_key ON sgk_chunks (chunk_key)"
        )
        cur.execute(
            "CREATE INDEX IF NOT EXISTS idx_sgk_chunks_subject_grade ON sgk_chunks (subject, grade)"
        )
    conn.commit()


def get_embedding_cached(
    text: str, dim: int, client: GeminiPipelineClient
) -> list[float]:
    CACHE_EMB_DIR.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256(f"{dim}::{text}".encode("utf-8")).hexdigest()[:24]
    cp = CACHE_EMB_DIR / f"emb_{dim}_{digest}.json"
    if cp.exists():
        return json.loads(cp.read_text(encoding="utf-8"))
    vec = client.embed_text(text, output_dim=dim)
    cp.write_text(json.dumps(vec), encoding="utf-8")
    return vec


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Bước 4: Tạo embedding & nạp toàn bộ sgk_chunks (Hóa + Lý) lên Supabase."
    )
    parser.add_argument("--input", type=Path, default=CHUNKS_PATH)
    parser.add_argument("--workers", type=int, default=3, help="Số luồng tạo embedding song song.")
    args = parser.parse_args()

    if not args.input.exists():
        print(f"[ERROR] Không tìm thấy file chunks: {args.input}")
        return 1

    load_dotenv(BACKEND_ENV)
    db_url = os.getenv("DATABASE_URL", "").strip()
    if not db_url:
        print("[ERROR] Thiếu DATABASE_URL trong backend/.env.")
        return 1

    chunks = [
        json.loads(line)
        for line in args.input.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    if not chunks:
        print("[ERROR] File JSONL rỗng.")
        return 1

    client = GeminiPipelineClient()
    workers = max(1, min(args.workers, client.key_count))

    with psycopg.connect(db_url, row_factory=dict_row, connect_timeout=15) as conn:
        dim = detect_embedding_dim(conn)
        print(f"[DB] Cột sgk_chunks.embedding có số chiều: vector({dim})", flush=True)
        ensure_sgk_chunks_columns(conn)
        print("[DB] Đã đảm bảo cột subject, lesson_title, section_title, chunk_key.", flush=True)

        # Tạo embedding song song (có cache cục bộ) trước khi batch upsert lên Supabase
        print(f"[EMBED] Tạo/đọc embedding {dim}-dim cho {len(chunks)} chunks (workers={workers})...", flush=True)
        embeddings: dict[str, str] = {}

        def embed_one(ch: dict[str, Any]) -> tuple[str, str]:
            embed_input = (
                f"KHTN {ch['grade']} ({ch['subject']}) — {ch.get('lesson_title', '')} — "
                f"{ch.get('section_title', '')}\n{ch['content']}"
            )
            vec = get_embedding_cached(embed_input, dim, client)
            return ch["chunk_key"], "[" + ",".join(f"{v:.6f}" for v in vec) + "]"

        done = 0
        with ThreadPoolExecutor(max_workers=workers) as pool:
            futs = [pool.submit(embed_one, ch) for ch in chunks]
            for fut in as_completed(futs):
                ck, vec_str = fut.result()
                embeddings[ck] = vec_str
                done += 1
                if done % 50 == 0 or done == len(chunks):
                    print(f"  [EMBED] {done}/{len(chunks)} vectors sẵn sàng.", flush=True)

        print(f"[UPSERT] Nạp {len(chunks)} chunks lên Supabase PostgreSQL...", flush=True)
        with conn.cursor() as cur:
            for idx, ch in enumerate(chunks, start=1):
                cur.execute(
                    """
                    INSERT INTO sgk_chunks (
                        chunk_key, book_name, grade, subject, lesson_title, section_title,
                        page_number, content, embedding
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s::vector)
                    ON CONFLICT (chunk_key) DO UPDATE SET
                        book_name = EXCLUDED.book_name,
                        grade = EXCLUDED.grade,
                        subject = EXCLUDED.subject,
                        lesson_title = EXCLUDED.lesson_title,
                        section_title = EXCLUDED.section_title,
                        page_number = EXCLUDED.page_number,
                        content = EXCLUDED.content,
                        embedding = EXCLUDED.embedding
                    """,
                    (
                        ch["chunk_key"],
                        ch["book_name"],
                        int(ch["grade"]),
                        ch["subject"],
                        ch.get("lesson_title", ""),
                        ch.get("section_title", ""),
                        int(ch["page_number"]),
                        ch["content"],
                        embeddings[ch["chunk_key"]],
                    ),
                )
                if idx % 40 == 0 or idx == len(chunks):
                    conn.commit()
                    print(f"  [INGEST] {idx}/{len(chunks)} chunks đã lưu.", flush=True)

        print("\n=== XÁC NHẬN DỮ LIỆU TRÊN SUPABASE (SELECT subject, grade, count(*)) ===", flush=True)
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT subject, grade, count(*) AS total_chunks
                FROM sgk_chunks
                GROUP BY subject, grade
                ORDER BY subject, grade
                """
            )
            rows = cur.fetchall()
            total = 0
            for r in rows:
                total += int(r["total_chunks"])
                print(
                    f"  - {str(r['subject']):10s} | Lớp {r['grade']} | {r['total_chunks']:4d} chunks",
                    flush=True,
                )
            print(f"  => TỔNG CỘNG TRÊN SUPABASE: {total} chunks", flush=True)

    return 0


if __name__ == "__main__":
    sys.exit(main())
