from __future__ import annotations

import hashlib
import os
import re
import threading
import time
from typing import Any

import httpx

from app.db import repo

RAG_VERSION = "v2_sgk_437"
EMBED_MODEL = "gemini-embedding-001"
EMBED_DIM = 768
RRF_K = 60


class GeminiKeyRotator:
    """
    Quản lý danh sách GEMINI_API_KEYS và tự động xoay vòng key khi gặp lỗi quota (429)
    hoặc lỗi xác thực/tạm ngắt (401/403/500/503). Hỗ trợ cả LLM lẫn Embedding.
    """

    def __init__(self) -> None:
        raw_list = os.getenv("GEMINI_API_KEYS", "").strip()
        single = os.getenv("GEMINI_API_KEY", "").strip()
        keys = [k.strip() for k in raw_list.split(",") if k.strip()]
        if single and single not in keys:
            keys.append(single)
        self._keys: list[str] = keys
        self._index = 0
        self._lock = threading.Lock()
        self.model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
        self._embed_cache: dict[str, list[float]] = {}

    @property
    def key_count(self) -> int:
        return len(self._keys)

    def _ordered_indices(self) -> list[int]:
        with self._lock:
            n = len(self._keys)
            if n == 0:
                return []
            start = self._index % n
            self._index = (self._index + 1) % n
            return [(start + offset) % n for offset in range(n)]

    def embed_query(self, text: str) -> list[float] | None:
        norm = " ".join(text.strip().split())[:1200]
        if not norm:
            return None
        if norm in self._embed_cache:
            return self._embed_cache[norm]

        indices = self._ordered_indices()
        if not indices:
            return None

        payload = {
            "model": f"models/{EMBED_MODEL}",
            "content": {"parts": [{"text": norm}]},
            "outputDimensionality": EMBED_DIM,
        }

        with httpx.Client(timeout=12.0) as client:
            for key_idx in indices:
                api_key = self._keys[key_idx]
                url = (
                    f"https://generativelanguage.googleapis.com/v1beta/models/"
                    f"{EMBED_MODEL}:embedContent?key={api_key}"
                )
                try:
                    resp = client.post(url, json=payload)
                    if resp.status_code == 200:
                        values = resp.json().get("embedding", {}).get("values")
                        if isinstance(values, list) and len(values) == EMBED_DIM:
                            self._embed_cache[norm] = values
                            return values
                    if resp.status_code in (401, 403, 429, 500, 503):
                        continue
                except Exception:
                    continue
        return None

    def generate_explanation(self, prompt: str) -> tuple[str | None, int | None]:
        indices = self._ordered_indices()
        if not indices:
            return None, None

        payload = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.2,
                "maxOutputTokens": 480,
                "thinkingConfig": {"thinkingBudget": 0},
            },
        }

        with httpx.Client(timeout=15.0) as client:
            for key_idx in indices:
                api_key = self._keys[key_idx]
                url = (
                    f"https://generativelanguage.googleapis.com/v1beta/models/"
                    f"{self.model}:generateContent?key={api_key}"
                )
                try:
                    resp = client.post(url, json=payload)
                    if resp.status_code == 200:
                        data = resp.json()
                        parts = (
                            data.get("candidates", [{}])[0]
                            .get("content", {})
                            .get("parts", [])
                        )
                        text = "".join(
                            p.get("text", "") for p in parts if not p.get("thought")
                        ).strip()
                        if text:
                            return text, key_idx + 1
                    if resp.status_code in (401, 403, 429, 500, 503):
                        continue
                except Exception:
                    continue

        return None, None


rotator = GeminiKeyRotator()


def _clean_text(text: str) -> str:
    cleaned = re.sub(r"\$\$[^$]*\$\$", "", text or "")
    cleaned = cleaned.replace("$$", "").replace("$", "")
    return " ".join(cleaned.split()).strip()


def _short_book_name(raw_book: str, grade: int) -> str:
    low = (raw_book or "").lower()
    if "kết nối" in low or "kntt" in low:
        return f"KHTN {grade} (KNTT)"
    return f"KHTN {grade}"


def _extract_lesson_number(chunk_key: str | None) -> str:
    if not chunk_key:
        return ""
    m = re.search(r"_b(\d+)_", chunk_key)
    return f"Bài {m.group(1)}" if m else ""


def _build_clean_citations(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    grouped: dict[tuple[int, str, str], dict[str, Any]] = {}
    for r in rows:
        grade = int(r["grade"])
        lesson_num = _extract_lesson_number(r.get("chunk_key"))
        lesson_title = _clean_text(str(r.get("lesson_title") or ""))[:90]
        book_name = _short_book_name(str(r.get("book_name") or ""), grade)
        page = int(r["page_number"])

        key = (grade, lesson_num, lesson_title)
        if key not in grouped:
            grouped[key] = {
                "book_name": book_name,
                "grade": grade,
                "lesson_number": lesson_num,
                "lesson_title": lesson_title,
                "printed_pages": {page},
            }
        else:
            grouped[key]["printed_pages"].add(page)

    citations: list[dict[str, Any]] = []
    for item in grouped.values():
        citations.append(
            {
                "book_name": item["book_name"],
                "grade": item["grade"],
                "lesson_number": item["lesson_number"],
                "lesson_title": item["lesson_title"],
                "printed_pages": sorted(item["printed_pages"]),
            }
        )
    return citations[:4]


def format_citation_label(c: dict[str, Any]) -> str:
    pages = c.get("printed_pages") or []
    page_str = (
        f"tr. {pages[0]}"
        if len(pages) == 1
        else f"tr. {pages[0]}–{pages[-1]}"
        if len(pages) > 1
        else ""
    )
    parts = [c.get("book_name", "")]
    if c.get("lesson_number"):
        parts.append(c["lesson_number"])
    if c.get("lesson_title"):
        parts.append(c["lesson_title"])
    if page_str:
        parts.append(page_str)
    return " • ".join(p for p in parts if p)


_VI_STOPWORDS = {
    "giải", "thích", "hiện", "tượng", "thí", "nghiệm", "này", "theo", "sgk",
    "khtn", "gdpt", "2018", "của", "và", "với", "khi", "cho", "tạo", "ra",
    "là", "trong", "các", "một", "số", "từ", "để", "về", "được", "có", "không",
}


def _build_fts_or_query(query: str) -> str:
    """Chuyển câu hỏi/công thức thành tsquery dạng OR có chọn lọc để FTS khớp công thức & từ khóa chính."""
    raw_tokens = re.findall(r"[A-Za-z0-9À-ỹ]+", query or "")
    picked: list[str] = []
    seen: set[str] = set()
    for tok in raw_tokens:
        low = tok.lower()
        if low in seen or low in _VI_STOPWORDS:
            continue
        # Giữ công thức hóa học ngắn (Cu, Fe, Zn, Ag, I2, pH...) hoặc từ >= 3 ký tự
        is_formula = bool(re.match(r"^[A-Z][a-z]?\d*", tok))
        if is_formula or len(low) >= 3:
            seen.add(low)
            picked.append(low)
        if len(picked) >= 14:
            break
    return " | ".join(picked)


def hybrid_search_sgk_chunks(
    query: str,
    subject: str = "chemistry",
    grade: int | None = None,
    top_k: int = 4,
) -> list[dict[str, Any]]:
    """
    Hybrid Search thực tế trên 437 chunks sgk_chunks (Supabase PostgreSQL):
    - Full-Text Search trên content_tsv (lọc theo subject, dùng OR tsquery thông minh)
    - Vector Similarity (<=>) trên embedding vector(768) (lọc theo subject)
    - Gộp hạng bằng Reciprocal Rank Fusion (RRF) + ưu tiên lớp (grade) & trang thí nghiệm (is_experiment).
    """
    if not repo.database_url:
        return []

    query_vec = rotator.embed_query(query)
    vec_str = (
        "[" + ",".join(f"{v:.6f}" for v in query_vec) + "]" if query_vec is not None else None
    )
    fts_expr = _build_fts_or_query(query)

    fts_rows: list[dict[str, Any]] = []
    vec_rows: list[dict[str, Any]] = []

    try:
        with repo.connection() as conn:
            with conn.cursor() as cur:
                # 1. PostgreSQL Full-Text Search (lọc nghiêm ngặt theo subject)
                if fts_expr:
                    cur.execute(
                        """
                        SELECT id, chunk_key, book_name, grade, subject, lesson_title,
                               page_number, content, COALESCE(is_experiment, false) AS is_experiment,
                               ts_rank_cd(content_tsv, to_tsquery('simple', %s)) AS fts_rank
                        FROM sgk_chunks
                        WHERE subject = %s
                          AND content_tsv @@ to_tsquery('simple', %s)
                        ORDER BY fts_rank DESC
                        LIMIT 12
                        """,
                        (fts_expr, subject, fts_expr),
                    )
                    fts_rows = list(cur.fetchall())

                # 2. pgvector Cosine Distance (<=>) (lọc nghiêm ngặt theo subject)
                if vec_str is not None:
                    cur.execute(
                        """
                        SELECT id, chunk_key, book_name, grade, subject, lesson_title,
                               page_number, content, COALESCE(is_experiment, false) AS is_experiment,
                               (embedding <=> %s::vector) AS vec_dist
                        FROM sgk_chunks
                        WHERE subject = %s
                          AND embedding IS NOT NULL
                        ORDER BY embedding <=> %s::vector
                        LIMIT 12
                        """,
                        (vec_str, subject, vec_str),
                    )
                    vec_rows = list(cur.fetchall())
    except Exception:
        return []

    # 3. Reciprocal Rank Fusion (RRF) + ưu tiên grade & trang thí nghiệm (is_experiment)
    by_id: dict[str, dict[str, Any]] = {}
    rrf_scores: dict[str, float] = {}

    for rank, row in enumerate(fts_rows, start=1):
        rid = str(row["id"])
        by_id[rid] = row
        rrf_scores[rid] = rrf_scores.get(rid, 0.0) + (1.0 / (RRF_K + rank))

    for rank, row in enumerate(vec_rows, start=1):
        rid = str(row["id"])
        by_id[rid] = row
        rrf_scores[rid] = rrf_scores.get(rid, 0.0) + (1.0 / (RRF_K + rank))

    for rid, row in by_id.items():
        if grade is not None and int(row["grade"]) == int(grade):
            rrf_scores[rid] = rrf_scores.get(rid, 0.0) + 0.012
        if row.get("is_experiment"):
            rrf_scores[rid] = rrf_scores.get(rid, 0.0) + 0.005

    ranked_ids = sorted(rrf_scores.keys(), key=lambda rid: rrf_scores[rid], reverse=True)
    return [by_id[rid] for rid in ranked_ids[:top_k]]


def build_cache_key(
    chemical_ids: list[str],
    question: str,
    subject: str = "chemistry",
    grade: int | None = None,
) -> str:
    norm_ids = ",".join(sorted(chemical_ids))
    norm_q = " ".join(question.lower().strip().split())
    g_part = str(grade) if grade is not None else "all"
    raw = f"{RAG_VERSION}::{subject}::{g_part}::{norm_ids}::{norm_q}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def explain_verified_reaction(
    chemical_ids: list[str],
    reaction_result: dict[str, Any],
    question: str,
    subject: str = "chemistry",
    grade: int | None = None,
    physics_context: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """
    Hybrid RAG (v2_sgk_437) + Cache AI cho cả Hóa học và Vật lí:
    1. Kiểm tra ai_explanations_cache theo khóa gắn cờ rag_version = v2_sgk_437.
    2. Truy xuất Top-4 đoạn SGK thật từ 437 chunks trên Supabase (FTS + pgvector RRF, lọc subject + boost is_experiment).
    3. Gọi Gemini xoay vòng 3 key bám sát kết quả Engine xác định + trích đoạn SGK thật.
    4. Trả về citations chuẩn hóa sạch + lưu vào ai_explanations_cache.
    """
    started = time.perf_counter()
    norm_q = " ".join(question.lower().strip().split())
    cache_ids = list(chemical_ids)
    if subject == "physics" and physics_context:
        cache_ids = [
            f"phys:{physics_context.get('lab_id', 'general')}",
            f"state:{physics_context.get('summary_key', '')}",
        ]
    key = build_cache_key(cache_ids, norm_q, subject=subject, grade=grade)

    cached = repo.get_cached_explanation(key)
    if cached:
        latency_ms = round((time.perf_counter() - started) * 1000, 1)
        raw_cits = cached.get("sgk_citations") or []
        citations = [c for c in raw_cits if isinstance(c, dict)]
        citation_labels = (
            [format_citation_label(c) for c in citations]
            if citations
            else [str(c) for c in raw_cits]
        )
        return {
            "cache_key": cached["cache_key"],
            "explanation_vi": cached["explanation_vi"],
            "citations": citations,
            "sgk_citations": citation_labels,
            "rag_version": RAG_VERSION,
            "hit_count": cached.get("hit_count", 1),
            "cache_hit": True,
            "source": "ai_explanations_cache",
            "latency_ms": latency_ms,
        }

    if subject == "physics" and physics_context:
        lab_title = str(
            physics_context.get("title")
            or physics_context.get("lab_title")
            or "Thí nghiệm Vật lí"
        )
        formula_str = str(physics_context.get("formula", ""))
        measured_str = str(
            physics_context.get("measured_summary")
            or ", ".join(
                f"{k}={v}"
                for k, v in physics_context.items()
                if k not in {"lab_id", "lab_title", "title", "formula", "sgk_ref", "summary_key"}
            )
        )
        search_query = f"{lab_title} {formula_str} {question}".strip()
        retrieved_rows = hybrid_search_sgk_chunks(
            search_query, subject="physics", grade=grade, top_k=4
        )
        citations = _build_clean_citations(retrieved_rows)
        citation_labels = [format_citation_label(c) for c in citations]
        sgk_context_block = "\n\n".join(
            f"[{_short_book_name(r['book_name'], r['grade'])} • {_extract_lesson_number(r.get('chunk_key'))} • tr. {r['page_number']}]\n"
            f"{r['content'][:900]}"
            for r in retrieved_rows
        )
        sgk_ref_fallback = str(physics_context.get("sgk_ref") or "SGK KHTN 6–9 (KNTT)")
        prompt = (
            "Bạn là trợ lý thí nghiệm Vật lí KHTN 6–9 (GDPT 2018).\n"
            "KHÔNG ĐƯỢC bịa thêm số liệu đo trái với kết quả tính toán xác định từ Physics Engine:\n"
            f"- Bài thí nghiệm: {lab_title}\n"
            f"- Công thức vật lí chuẩn: {formula_str}\n"
            f"- Kết quả đo hiện tại trên bàn 3D: {measured_str}\n\n"
            "Các đoạn trích SGK Vật lí KHTN (KNTT) vừa truy xuất:\n"
            f"{sgk_context_block or sgk_ref_fallback}\n\n"
            f"Câu hỏi của học sinh: {question}\n"
            "Hãy giải thích ngắn gọn (3–5 câu), phân tích đúng số liệu đang đo và bám sát SGK KHTN."
        )
        equation = formula_str
        phenomenon = measured_str
    else:
        catalog_map = {c["id"]: c for c in repo.get_catalog()["chemicals"]}
        chem_terms = " ".join(
            f"{catalog_map[cid]['nameVi']} {catalog_map[cid]['formula']}"
            for cid in chemical_ids
            if cid in catalog_map
        )
        equation = reaction_result.get("equationLatex") or ""
        phenomenon = reaction_result.get("phenomenonVi") or ""
        search_query = f"{chem_terms} {equation} {question}".strip()

        retrieved_rows = hybrid_search_sgk_chunks(
            search_query, subject=subject, grade=grade, top_k=4
        )
        citations = _build_clean_citations(retrieved_rows)
        citation_labels = [format_citation_label(c) for c in citations]

        sgk_context_block = "\n\n".join(
            f"[{_short_book_name(r['book_name'], r['grade'])} • {_extract_lesson_number(r.get('chunk_key'))} • tr. {r['page_number']}]\n"
            f"{r['content'][:900]}"
            for r in retrieved_rows
        )

        sgk_ref_fallback = reaction_result.get("sgkRef") or "SGK KHTN 6–9 (KNTT)"
        kind = reaction_result.get("kind", "no_reaction")

        prompt = (
            "Bạn là trợ lý thí nghiệm KHTN 6–9 (GDPT 2018). BẮT BUỘC dùng danh pháp IUPAC chuẩn "
            "(acid, base, oxide, copper(II) sulfate, sodium hydroxide... tuyệt đối không dùng axit/bazơ/oxit/đồng sunfat).\n"
            "KHÔNG ĐƯỢC bịa thêm hiện tượng hay mâu thuẫn với kết quả kiểm chứng của Rule Engine:\n"
            f"- Loại hiện tượng: {kind}\n"
            f"- Phương trình chuẩn: {equation or 'Không có phương trình hóa học'}\n"
            f"- Hiện tượng chuẩn: {phenomenon}\n\n"
            "Các đoạn trích SGK KHTN (KNTT) liên quan vừa truy xuất:\n"
            f"{sgk_context_block or sgk_ref_fallback}\n\n"
            f"Câu hỏi của học sinh: {question}\n"
            "Hãy giải thích ngắn gọn (3–5 câu), bám sát nội dung SGK trích dẫn ở trên, dễ hiểu cho học sinh THCS."
        )

    llm_text, key_slot = rotator.generate_explanation(prompt)
    if llm_text:
        explanation = llm_text
        source = f"gemini_key_{key_slot}"
    else:
        if equation:
            explanation = (
                f"Theo kết quả kiểm chứng ({citation_labels[0] if citation_labels else sgk_ref_fallback}), "
                f"công thức chuẩn là {equation}. Kết quả đo/hiện tượng: {phenomenon}"
            )
        else:
            explanation = (
                f"Theo dữ liệu kiểm chứng ({citation_labels[0] if citation_labels else sgk_ref_fallback}): {phenomenon}"
            )
        source = "sgk_deterministic_fallback"

    saved = repo.save_cached_explanation(
        cache_key=key,
        reactant_ids=cache_ids,
        question_normalized=norm_q,
        explanation_vi=explanation,
        sgk_citations=citations if citations else [sgk_ref_fallback],
    )
    latency_ms = round((time.perf_counter() - started) * 1000, 1)
    return {
        "cache_key": saved["cache_key"],
        "explanation_vi": explanation,
        "citations": citations,
        "sgk_citations": citation_labels if citation_labels else [sgk_ref_fallback],
        "rag_version": RAG_VERSION,
        "retrieved_chunks_count": len(retrieved_rows),
        "hit_count": saved.get("hit_count", 1),
        "cache_hit": False,
        "source": source,
        "latency_ms": latency_ms,
    }
