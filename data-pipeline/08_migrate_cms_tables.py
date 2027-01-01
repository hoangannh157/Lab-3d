"""
Migration bổ sung bảng `realworld_lessons` (và đảm bảo cột mở rộng trên chemicals/reaction_rules)
cho Admin CMS trên Supabase (đọc DATABASE_URL từ backend/.env, không in mật khẩu).
"""
from __future__ import annotations

import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

REPO_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(REPO_ROOT / "backend" / ".env")

DDL_STATEMENTS = [
    """
    ALTER TABLE chemicals
        ADD COLUMN IF NOT EXISTS is_everyday BOOLEAN NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS container_type TEXT;
    """,
    """
    ALTER TABLE reaction_rules
        ADD COLUMN IF NOT EXISTS requires_heat BOOLEAN NOT NULL DEFAULT false;
    """,
    """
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
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_realworld_lessons_subject_grade
        ON realworld_lessons (subject, grade) WHERE is_active = true;
    """,
    """
    ALTER TABLE realworld_lessons ENABLE ROW LEVEL SECURITY;
    """,
    """
    GRANT SELECT ON public.realworld_lessons TO anon, authenticated;
    """,
    """
    DO $$
    BEGIN
        IF NOT EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'public'
              AND tablename = 'realworld_lessons'
              AND policyname = 'Public read active realworld lessons'
        ) THEN
            CREATE POLICY "Public read active realworld lessons"
                ON realworld_lessons FOR SELECT USING (is_active = true);
        END IF;
    END $$;
    """,
]


def main() -> None:
    db_url = os.getenv("DATABASE_URL", "").strip()
    if not db_url:
        raise RuntimeError("Thiếu DATABASE_URL trong backend/.env")

    with psycopg.connect(db_url, connect_timeout=10) as conn:
        with conn.cursor() as cur:
            for sql in DDL_STATEMENTS:
                cur.execute(sql)
            conn.commit()
            cur.execute(
                """
                SELECT table_name,
                       (SELECT count(*) FROM information_schema.columns c
                        WHERE c.table_schema = 'public' AND c.table_name = t.table_name) AS col_count
                FROM information_schema.tables t
                WHERE table_schema = 'public'
                  AND table_name IN ('chemicals', 'reaction_rules', 'experiments', 'realworld_lessons')
                ORDER BY table_name;
                """
            )
            rows = cur.fetchall()
            print("CMS_TABLES_READY:")
            for tbl, cnt in rows:
                print(f"  - {tbl}: {cnt} columns")


if __name__ == "__main__":
    main()
