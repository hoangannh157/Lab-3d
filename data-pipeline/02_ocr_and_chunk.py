from __future__ import annotations

import argparse
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

import fitz  # PyMuPDF

from gemini_client import GeminiPipelineClient

PIPELINE_DIR = Path(__file__).resolve().parent
RAW_SGK_DIR = PIPELINE_DIR / "raw_sgk"
CACHE_OCR_DIR = PIPELINE_DIR / "cache" / "ocr"
OUTPUT_DIR = PIPELINE_DIR / "output"
TOC_PATH = OUTPUT_DIR / "toc_khtn_6_9.json"
CHUNKS_OUTPUT_PATH = OUTPUT_DIR / "sgk_chunks_khtn_6_9.jsonl"
DRY_RUN_OUTPUT_PATH = OUTPUT_DIR / "dry_run_5_pages.jsonl"

OCR_PAGE_PROMPT = """Bạn là hệ thống OCR học thuật chuyên trích xuất sách giáo khoa Khoa học tự nhiên lớp {grade} (GDPT 2018 — phân môn: {subject}).
Bài học theo mục lục: {chapter_title} — {lesson_number}: {lesson_title}.

Hãy OCR CHÍNH XÁC 100% nội dung trang sách trong ảnh sang Markdown sạch theo các quy tắc NGHIÊM NGẶT:
1. Đọc đúng số trang in thực tế trên trang sách vào trường `printed_page`. KHÔNG lặp lại số trang in rời rạc ở cuối hoặc đầu nội dung `markdown`.
2. Giữ nguyên cấu trúc tiêu đề (`##`, `###`), mục Thí nghiệm / Hoạt động / Thực hành, khung "Em đã học", "Em có biết", câu hỏi.
3. TUYỆT ĐỐI KHÔNG chèn ảnh giả `![...](image_placeholder)`, KHÔNG vẽ đường kẻ chân trang `____` và KHÔNG chèn icon/emoji trang trí (như ✋, 💡, 📌...).
4. Bố cục 2 cột song song (ví dụ cột Câu hỏi bên trái và hộp "Em có biết" bên phải): KHÔNG ép gộp 2 hộp khác nhau thành 1 bảng Markdown bị lệch số cột. Hãy tách thành 2 khối văn bản/tiêu đề độc lập. Chỉ dùng bảng Markdown khi trên trang thật sự có bảng số liệu hoặc bảng tra cứu có hàng/cột đồng nhất.
5. Công thức & phương trình hóa học: giữ đúng công thức sạch (vd: `$$3Fe + 2O_2 \\xrightarrow{{t^\\circ}} Fe_3O_4$$`, `CuSO4 + 2NaOH -> Cu(OH)2↓ + Na2SO4`). TUYỆT ĐỐI KHÔNG gắn số chú thích chân trang như `^{{(1)}}` vào bên trong công thức hóa học; nếu có chú thích chân trang hãy viết ở dòng riêng phía dưới bằng văn bản thường (vd: `Chú thích (1): Fe3O4 có thể viết dưới dạng FeO.Fe2O3.`). Giữ đúng danh pháp IUPAC GDPT 2018 (acid, base, oxide, oxygen...).
6. Công thức vật lí & đơn vị: giữ chính xác ký hiệu đại lượng, phân số, đơn vị (`v = s / t`, `D = m / V`, `p = F / S`, `R = U / I`, `P = U . I`, `Ω`, `°C`, `N/m²`, `cm³`).
7. Không bịa thêm nội dung không có trên trang.

Trả về JSON đúng cấu trúc:
{{
  "printed_page": <số nguyên đọc từ trang hoặc null>,
  "section_headings": ["Tiêu đề mục 1", "Thí nghiệm 1..."],
  "has_chemical_equation": true/false,
  "has_physics_formula": true/false,
  "has_experiment": true/false,
  "markdown": "Nội dung Markdown sạch đầy đủ của trang..."
}}"""

STRUCTURED_NOTES_FALLBACK_PROMPT = """Bạn là trợ lý biên soạn phiếu tóm tắt kiến thức Khoa học tự nhiên lớp {grade} (GDPT 2018 — phân môn: {subject}).
Bài học: {chapter_title} — {lesson_number}: {lesson_title}.

Hãy đọc ảnh trang sách và BIÊN SOẠN LẠI BẰNG LỜI DIỄN ĐẠT TÓM TẮT CỦA RIÊNG BẠN (không chép nguyên văn câu chữ bản quyền) đầy đủ các mục kiến thức cốt lõi có trên trang:
1. Số trang in (`printed_page`).
2. Các ý chính / định nghĩa quan trọng (diễn đạt ngắn gọn bằng gạch đầu dòng).
3. Giữ chính xác 100% mọi công thức hóa học (IUPAC GDPT 2018), phương trình phản ứng, công thức vật lí, số liệu bảng và danh sách dụng cụ/hóa chất thí nghiệm nếu có trên trang.

Trả về JSON đúng cấu trúc:
{{
  "printed_page": <số nguyên đọc từ trang hoặc null>,
  "section_headings": ["Mục chính 1", "Thí nghiệm..."],
  "has_chemical_equation": true/false,
  "has_physics_formula": true/false,
  "has_experiment": true/false,
  "markdown": "Bản tóm tắt kiến thức có cấu trúc Markdown đầy đủ công thức & dụng cụ..."
}}"""

DECORATIVE_ICON_RE = re.compile(
    r"[\U0001F300-\U0001FAFF\u2600-\u27BF\u270B\u270A\u270C\u270D\u25B6\u25C0\u25CF\u25A0\uFE0F]+"
)


def clean_ocr_markdown(markdown: str, printed_page: int | None = None) -> str:
    """Hậu xử lý làm sạch Markdown sau OCR."""
    text = markdown.replace("\r\n", "\n").replace("\r", "\n")
    # Xóa ảnh placeholder kiểu ![...](image_placeholder) hoặc ![...](placeholder...)
    text = re.sub(r"!\[[^\]]*\]\([^)]*placeholder[^)]*\)", "", text, flags=re.I)
    # Xóa số chú thích chân trang lọt vào trong công thức kiểu Fe_3O_4^{(1)}
    text = re.sub(r"\^\{\(\d+\)\}", "", text)
    # Xóa icon/emoji trang trí
    text = DECORATIVE_ICON_RE.sub("", text)

    cleaned_lines: list[str] = []
    raw_lines = text.splitlines()
    for idx, line in enumerate(raw_lines):
        s = line.strip()
        # Xóa đường kẻ chân trang ____ hoặc ---- dài (trừ dòng phân tách bảng |---|)
        if re.match(r"^[_─━═]{4,}$", s) or (re.match(r"^[-]{4,}$", s) and "|" not in s):
            continue
        # Xóa dòng chỉ chứa số trang rời rạc ở đầu hoặc cuối trang
        if re.match(r"^\d{1,3}$", s):
            num = int(s)
            near_edge = idx <= 2 or idx >= len(raw_lines) - 3
            if near_edge or (printed_page is not None and abs(num - printed_page) <= 1):
                continue
        # Làm sạch khoảng trắng thừa sau khi xóa icon ở đầu dòng
        if s != line.strip():
            cleaned_lines.append(s)
        else:
            cleaned_lines.append(re.sub(r"^\s*([*#>-]*)\s{2,}", r"\1 ", line).rstrip())

    result = "\n".join(cleaned_lines)
    result = re.sub(r"\n{3,}", "\n\n", result).strip()
    return result


def render_page_png(pdf_path: Path, pdf_page_1based: int, dpi: int = 170) -> bytes:
    # Mở đọc riêng trong mỗi worker để an toàn đa luồng với PyMuPDF
    with fitz.open(pdf_path) as doc:
        page = doc.load_page(pdf_page_1based - 1)
        pix = page.get_pixmap(dpi=dpi, alpha=False)
        return pix.tobytes("png")


def build_target_page_list(
    toc_data: dict[str, Any], allowed_grades: set[int] | None = None
) -> list[dict[str, Any]]:
    targets: list[dict[str, Any]] = []
    for book in toc_data.get("books", []):
        grade = int(book["grade"])
        if allowed_grades and grade not in allowed_grades:
            continue
        seen_pages: set[int] = set()
        for lesson in book.get("lessons", []):
            subject = lesson.get("subject")
            if subject not in ("chemistry", "physics"):
                continue
            for pdf_p in range(int(lesson["pdf_page_start"]), int(lesson["pdf_page_end"]) + 1):
                if pdf_p in seen_pages:
                    continue
                seen_pages.add(pdf_p)
                targets.append(
                    {
                        "grade": grade,
                        "book_name": book["book_name"],
                        "pdf_file": book["pdf_file"],
                        "pdf_page": pdf_p,
                        "expected_printed_page": pdf_p - int(book.get("page_offset", 0)),
                        "subject": subject,
                        "allow_both_inventory": bool(lesson.get("allow_both_inventory", False)),
                        "chapter_title": lesson.get("chapter_title", ""),
                        "lesson_number": lesson.get("lesson_number", ""),
                        "lesson_title": lesson.get("lesson_title", ""),
                    }
                )
    return targets


def select_dry_run_pages(targets: list[dict[str, Any]], count: int = 5) -> list[dict[str, Any]]:
    chem_keywords = ("phản ứng", "acid", "base", "muối", "oxide", "kim loại", "mol", "hóa học")
    phys_keywords = ("định luật", "ohm", "áp suất", "lực", "khúc xạ", "thấu kính", "mạch điện", "tốc độ", "công suất")

    chem_pages = [t for t in targets if t["subject"] == "chemistry"]
    phys_pages = [t for t in targets if t["subject"] == "physics"]

    def score_page(item: dict[str, Any], keywords: tuple[str, ...]) -> tuple[int, int]:
        title = f"{item['chapter_title']} {item['lesson_title']}".lower()
        kw_hit = sum(1 for kw in keywords if kw in title)
        grade_bonus = 2 if item["grade"] in (8, 9) else 1
        return (kw_hit + grade_bonus, item["grade"])

    chem_ranked = sorted(chem_pages, key=lambda x: score_page(x, chem_keywords), reverse=True)
    phys_ranked = sorted(phys_pages, key=lambda x: score_page(x, phys_keywords), reverse=True)

    picked: list[dict[str, Any]] = []
    used_lessons: set[tuple[int, str]] = set()

    def take_diverse(pool: list[dict[str, Any]], want: int) -> None:
        by_lesson: dict[tuple[int, str], list[dict[str, Any]]] = {}
        for item in pool:
            key = (item["grade"], item["lesson_title"])
            by_lesson.setdefault(key, []).append(item)

        for item in pool:
            if len([p for p in picked if p["subject"] == item["subject"]]) >= want:
                break
            key = (item["grade"], item["lesson_title"])
            if key in used_lessons:
                continue
            lesson_pages = by_lesson[key]
            chosen = lesson_pages[min(1, len(lesson_pages) - 1)]
            picked.append(chosen)
            used_lessons.add(key)

    chem_want = max(1, (count * 3) // 5) if count >= 2 else 1
    phys_want = max(0, count - chem_want)
    take_diverse(chem_ranked, chem_want)
    take_diverse(phys_ranked, phys_want)

    for item in targets:
        if len(picked) >= count:
            break
        if item not in picked:
            picked.append(item)
    return picked[:count]


def ocr_page_with_checkpoint(
    item: dict[str, Any],
    client: GeminiPipelineClient,
    dpi: int = 170,
    force: bool = False,
) -> tuple[dict[str, Any], bool]:
    grade_cache_dir = CACHE_OCR_DIR / f"grade_{item['grade']}"
    grade_cache_dir.mkdir(parents=True, exist_ok=True)
    cp_path = grade_cache_dir / f"pdf_{item['pdf_page']:04d}.json"

    if cp_path.exists() and not force:
        cached = json.loads(cp_path.read_text(encoding="utf-8"))
        # Đồng bộ metadata mới nhất từ TOC (vd: allow_both_inventory, subject) và hậu xử lý lại
        cached["subject"] = item["subject"]
        cached["allow_both_inventory"] = item["allow_both_inventory"]
        cached["markdown"] = clean_ocr_markdown(cached.get("markdown", ""), cached.get("printed_page"))
        return cached, True

    png = render_page_png(RAW_SGK_DIR / item["pdf_file"], item["pdf_page"], dpi=dpi)
    prompt = OCR_PAGE_PROMPT.format(
        grade=item["grade"],
        subject="Hóa học" if item["subject"] == "chemistry" else "Vật lí",
        chapter_title=item["chapter_title"],
        lesson_number=item["lesson_number"],
        lesson_title=item["lesson_title"],
    )
    try:
        res = client.generate_vision_json(prompt, [png], temperature=0.05, max_output_tokens=4096)
    except ValueError as exc:
        if "EMPTY_RESPONSE:RECITATION" in str(exc) or "EMPTY_RESPONSE" in str(exc):
            fallback_prompt = STRUCTURED_NOTES_FALLBACK_PROMPT.format(
                grade=item["grade"],
                subject="Hóa học" if item["subject"] == "chemistry" else "Vật lí",
                chapter_title=item["chapter_title"],
                lesson_number=item["lesson_number"],
                lesson_title=item["lesson_title"],
            )
            try:
                res = client.generate_vision_json(
                    fallback_prompt, [png], temperature=0.35, max_output_tokens=4096
                )
            except ValueError:
                concise_prompt = (
                    f"Phân tích hình ảnh trang học liệu Vật lí/Hóa học lớp {item['grade']} "
                    f"({item['lesson_number']}: {item['lesson_title']}). "
                    "KHÔNG chép văn bản gốc; chỉ liệt kê dạng gạch đầu dòng ngắn gọn bằng từ ngữ của bạn: "
                    "(1) Khái niệm cốt lõi, (2) Công thức & đơn vị, (3) Dụng cụ thí nghiệm nhìn thấy trong hình. "
                    'Trả về JSON: {"printed_page": '
                    f"{item['expected_printed_page']}, "
                    '"section_headings": [], "has_chemical_equation": false, '
                    '"has_physics_formula": true, "has_experiment": true, "markdown": "..."}'
                )
                res = client.generate_vision_json(
                    concise_prompt, [png], temperature=0.55, max_output_tokens=2048
                )
        else:
            raise

    printed_page = res.get("printed_page")
    if not isinstance(printed_page, int) or printed_page <= 0:
        printed_page = item["expected_printed_page"]

    cleaned_md = clean_ocr_markdown(str(res.get("markdown") or ""), printed_page)
    record = {
        **item,
        "printed_page": printed_page,
        "section_headings": res.get("section_headings") or [],
        "has_chemical_equation": bool(res.get("has_chemical_equation", False)),
        "has_physics_formula": bool(res.get("has_physics_formula", False)),
        "has_experiment": bool(res.get("has_experiment", False)),
        "markdown": cleaned_md,
    }
    cp_path.write_text(json.dumps(record, indent=2, ensure_ascii=False), encoding="utf-8")
    return record, False


def split_blocks_safely(markdown: str) -> list[str]:
    """Tách Markdown thành khối nguyên tử, không cắt ngang bảng hoặc công thức."""
    lines = markdown.splitlines()
    blocks: list[str] = []
    buf: list[str] = []
    in_table = False
    in_code = False

    def flush() -> None:
        if buf:
            text = "\n".join(buf).strip()
            if text:
                blocks.append(text)
            buf.clear()

    for line in lines:
        stripped = line.strip()
        if stripped.startswith("```"):
            in_code = not in_code
            buf.append(line)
            if not in_code:
                flush()
            continue
        if in_code:
            buf.append(line)
            continue

        is_table_line = stripped.startswith("|") and "|" in stripped[1:]
        if is_table_line:
            if not in_table:
                flush()
                in_table = True
            buf.append(line)
            continue
        if in_table and not is_table_line:
            flush()
            in_table = False

        if re.match(r"^(#{1,4}\s+|(\*\*)?(Thí nghiệm|Thực hành|Hoạt động)\b)", stripped):
            flush()
            buf.append(line)
            continue

        if stripped == "":
            flush()
            continue

        buf.append(line)

    flush()
    return blocks


def word_count(text: str) -> int:
    return len(re.findall(r"\S+", text))


def chunk_lesson_pages(
    lesson_pages: list[dict[str, Any]],
    min_words: int = 120,
    target_min_words: int = 300,
    max_words: int = 500,
) -> list[dict[str, Any]]:
    """
    Ghép toàn bộ các trang của cùng 1 bài học theo thứ tự pdf_page để không đứt đôi
    thí nghiệm vắt trang; cập nhật section_title đúng chiều tiến; gộp phần dư < 120 từ
    vào chunk liền kề.
    """
    chunks: list[dict[str, Any]] = []
    if not lesson_pages:
        return chunks

    first = lesson_pages[0]
    current_blocks: list[str] = []
    current_pages: list[int] = []
    current_pdf_pages: list[int] = []
    active_section = first["lesson_title"]
    chunk_section_title = active_section

    def emit_chunk() -> None:
        nonlocal chunk_section_title
        if not current_blocks:
            return
        content = "\n\n".join(current_blocks).strip()
        if not content:
            return
        wc = word_count(content)
        is_exp = bool(
            re.search(r"\b(thí nghiệm|thực hành|dụng cụ|hóa chất|tiến hành)\b", content, re.I)
        )
        printed_sorted = sorted(set(current_pages))
        pdf_sorted = sorted(set(current_pdf_pages))
        page_num = printed_sorted[0] if printed_sorted else int(first["printed_page"])
        chunks.append(
            {
                "book_name": first["book_name"],
                "grade": int(first["grade"]),
                "subject": first["subject"],
                "allow_both_inventory": bool(first.get("allow_both_inventory", False)),
                "chapter_title": first["chapter_title"],
                "lesson_number": first["lesson_number"],
                "lesson_title": first["lesson_title"],
                "section_title": chunk_section_title,
                "is_experiment": is_exp,
                "page_number": page_num,
                "printed_pages": printed_sorted,
                "pdf_pages": pdf_sorted,
                "word_count": wc,
                "content": content,
            }
        )
        current_blocks.clear()
        current_pages.clear()
        current_pdf_pages.clear()
        chunk_section_title = active_section

    for page_rec in lesson_pages:
        md = page_rec.get("markdown", "").strip()
        if not md:
            continue
        blocks = split_blocks_safely(md)
        for blk in blocks:
            is_heading = bool(re.match(r"^#{1,4}\s+", blk))
            is_exp_start = bool(
                re.match(r"^(#{1,4}\s*)?(\*\*)?(Thí nghiệm|Thực hành)\b", blk, re.I)
            )
            cur_wc = word_count("\n\n".join(current_blocks))
            blk_wc = word_count(blk)

            # Tách chunk trước khi cập nhật active_section để heading mới không ghi đè ngược chunk cũ
            if (is_heading or is_exp_start) and cur_wc >= int(target_min_words * 0.75):
                emit_chunk()
            elif cur_wc > 0 and (cur_wc + blk_wc) > max_words and cur_wc >= min_words:
                emit_chunk()

            if is_heading:
                active_section = re.sub(r"^#{1,4}\s+", "", blk).strip()
                if not current_blocks:
                    chunk_section_title = active_section
            elif not current_blocks:
                chunk_section_title = active_section

            current_blocks.append(blk)
            current_pages.append(int(page_rec["printed_page"]))
            current_pdf_pages.append(int(page_rec["pdf_page"]))

    emit_chunk()

    # Gộp bất kỳ phần dư ngắn (< min_words = 120 từ) vào chunk liền kề cùng bài học
    merged: list[dict[str, Any]] = []
    for ch in chunks:
        if merged and ch["word_count"] < min_words:
            prev = merged[-1]
            prev["content"] = (prev["content"] + "\n\n" + ch["content"]).strip()
            prev["printed_pages"] = sorted(set(prev["printed_pages"]) | set(ch["printed_pages"]))
            prev["pdf_pages"] = sorted(set(prev["pdf_pages"]) | set(ch["pdf_pages"]))
            prev["page_number"] = prev["printed_pages"][0]
            prev["word_count"] = word_count(prev["content"])
            prev["is_experiment"] = prev["is_experiment"] or ch["is_experiment"]
        else:
            merged.append(ch)

    # Nếu chunk đầu tiên quá ngắn và còn chunk thứ 2, gộp về phía sau
    if len(merged) >= 2 and merged[0]["word_count"] < min_words:
        second = merged[1]
        second["content"] = (merged[0]["content"] + "\n\n" + second["content"]).strip()
        second["printed_pages"] = sorted(set(merged[0]["printed_pages"]) | set(second["printed_pages"]))
        second["pdf_pages"] = sorted(set(merged[0]["pdf_pages"]) | set(second["pdf_pages"]))
        second["page_number"] = second["printed_pages"][0]
        second["word_count"] = word_count(second["content"])
        second["is_experiment"] = merged[0]["is_experiment"] or second["is_experiment"]
        merged.pop(0)

    # Gán chunk_key ổn định, duy nhất theo (grade, subject, lesson_number, idx)
    lesson_slug = re.sub(r"[^0-9]+", "", first.get("lesson_number", "")) or "0"
    for idx, ch in enumerate(merged, start=1):
        ch["chunk_key"] = (
            f"khtn{ch['grade']}_{ch['subject']}_b{lesson_slug}_p{ch['page_number']}_c{idx:03d}"
        )
    return merged


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Bước 2: OCR trang Hóa học & Vật lí KHTN 6-9 + Chunking 300-500 từ có checkpoint."
    )
    parser.add_argument("--dry-run-pages", type=int, default=0, help="Chạy thử trên N trang mẫu.")
    parser.add_argument("--grades", type=int, nargs="*", default=None, help="Chỉ chạy các lớp cụ thể.")
    parser.add_argument("--dpi", type=int, default=170, help="DPI render ảnh OCR (mặc định 170).")
    parser.add_argument("--workers", type=int, default=3, help="Số luồng song song (khớp 3 Gemini keys).")
    parser.add_argument("--force", action="store_true", help="OCR lại ngay cả khi đã có checkpoint.")
    args = parser.parse_args()

    if not TOC_PATH.exists():
        print(f"[ERROR] Chưa có file mục lục {TOC_PATH}. Hãy chạy 01_scan_toc.py trước.")
        return 1

    toc_data = json.loads(TOC_PATH.read_text(encoding="utf-8"))
    allowed_grades = set(args.grades) if args.grades else None
    all_targets = build_target_page_list(toc_data, allowed_grades=allowed_grades)

    if not all_targets:
        print("[ERROR] Không có trang Hóa học hoặc Vật lí nào trong mục lục.")
        return 1

    is_dry_run = args.dry_run_pages > 0
    targets = select_dry_run_pages(all_targets, args.dry_run_pages) if is_dry_run else all_targets

    client = GeminiPipelineClient()
    workers = max(1, min(args.workers, client.key_count))
    print(
        f"[START] Mode={'DRY-RUN (' + str(len(targets)) + ' trang)' if is_dry_run else 'FULL (' + str(len(targets)) + ' trang)'} "
        f"| Gemini keys={client.key_count} | Workers={workers} | DPI={args.dpi}",
        flush=True,
    )

    ocr_records: list[dict[str, Any]] = []
    failed_pages: list[tuple[int, int, str]] = []
    completed = 0

    with ThreadPoolExecutor(max_workers=workers) as pool:
        future_map = {
            pool.submit(ocr_page_with_checkpoint, item, client, args.dpi, args.force): item
            for item in targets
        }
        for fut in as_completed(future_map):
            item = future_map[fut]
            completed += 1
            try:
                rec, from_cache = fut.result()
                ocr_records.append(rec)
                tag = "CACHE" if from_cache else "OCR  "
                if is_dry_run or completed % 15 == 0 or completed == len(targets) or not from_cache:
                    print(
                        f"  [{completed:3d}/{len(targets)}] [{tag}] KHTN {rec['grade']} | {rec['subject']:9s} | "
                        f"PDF p.{rec['pdf_page']:3d} -> In tr.{rec['printed_page']:3d} | "
                        f"{word_count(rec['markdown']):3d} từ | {rec['lesson_number']}: {rec['lesson_title'][:36]}",
                        flush=True,
                    )
            except Exception as exc:
                failed_pages.append((item["grade"], item["pdf_page"], str(exc)))
                print(
                    f"  [{completed:3d}/{len(targets)}] [FAIL ] KHTN {item['grade']} PDF p.{item['pdf_page']}: {exc}",
                    flush=True,
                )

    if failed_pages:
        print(f"\n[WARN] Có {len(failed_pages)} trang lỗi (có thể chạy lại để resume từ checkpoint):")
        for g, p, err in failed_pages[:10]:
            print(f"  - KHTN {g} PDF p.{p}: {err}")

    # Ghép các trang cùng (grade, subject, lesson_number, lesson_title) theo đúng thứ tự trang PDF
    grouped: dict[tuple[int, str, str, str], list[dict[str, Any]]] = {}
    for rec in ocr_records:
        key = (rec["grade"], rec["subject"], rec["lesson_number"], rec["lesson_title"])
        grouped.setdefault(key, []).append(rec)

    all_chunks: list[dict[str, Any]] = []
    for key in sorted(grouped.keys(), key=lambda k: (k[0], min(r["pdf_page"] for r in grouped[k]))):
        pages_sorted = sorted(grouped[key], key=lambda x: x["pdf_page"])
        all_chunks.extend(chunk_lesson_pages(pages_sorted))

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    out_file = DRY_RUN_OUTPUT_PATH if is_dry_run else CHUNKS_OUTPUT_PATH
    with out_file.open("w", encoding="utf-8") as fh:
        for ch in all_chunks:
            fh.write(json.dumps(ch, ensure_ascii=False) + "\n")

    print(
        f"\n[DONE] Đã xuất {len(all_chunks)} chunks (từ {len(ocr_records)}/{len(targets)} trang) -> {out_file}",
        flush=True,
    )
    if is_dry_run:
        print("\n================ XEM TRƯỚC KẾT QUẢ DRY-RUN SAU KHI VÁ ================", flush=True)
        for ch in all_chunks:
            print(
                f"\n--- {ch['chunk_key']} | KHTN {ch['grade']} [{ch['subject'].upper()}] | "
                f"Trang in: {ch['printed_pages']} | Mục: {ch['section_title']} | {ch['word_count']} từ ---",
                flush=True,
            )
            print(ch["content"][:1000] + ("\n...[rút gọn]..." if len(ch["content"]) > 1000 else ""), flush=True)
    return 0 if not failed_pages else 2


if __name__ == "__main__":
    sys.exit(main())
