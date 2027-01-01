"""
Migration: Khởi tạo 2 bảng LabX Arena (`arena_rooms`, `arena_submissions`) trên Supabase hiện tại.
Đọc DATABASE_URL từ backend/.env — KHÔNG in mật khẩu ra log.
"""

from __future__ import annotations

import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

DDL = """
CREATE TABLE IF NOT EXISTS arena_rooms (
    room_code TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    created_by_label TEXT NOT NULL DEFAULT 'Giáo viên',
    challenge_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    duration_seconds INT NOT NULL DEFAULT 180 CHECK (duration_seconds BETWEEN 30 AND 1800),
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS arena_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_code TEXT NOT NULL REFERENCES arena_rooms(room_code) ON DELETE CASCADE,
    player_alias TEXT NOT NULL,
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
"""


def main() -> None:
    env_path = Path(__file__).resolve().parents[1] / "backend" / ".env"
    load_dotenv(env_path)
    db_url = os.getenv("DATABASE_URL", "").strip()
    if not db_url:
        raise RuntimeError("Thiếu DATABASE_URL trong backend/.env")

    with psycopg.connect(db_url) as conn:
        with conn.cursor() as cur:
            cur.execute(DDL)
            conn.commit()
            cur.execute(
                """
                SELECT table_name
                FROM information_schema.tables
                WHERE table_schema = 'public'
                  AND table_name IN ('arena_rooms', 'arena_submissions')
                ORDER BY table_name
                """
            )
            tables = [row[0] for row in cur.fetchall()]
            print(f"[ARENA MIGRATION OK] Verified tables: {', '.join(tables)}")


if __name__ == "__main__":
    main()
