from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

import fitz  # PyMuPDF

from gemini_client import GeminiPipelineClient

PIPELINE_DIR = Path(__file__).resolve().parent
RAW_SGK_DIR = PIPELINE_DIR / "raw_sgk"
CACHE_TOC_DIR = PIPELINE_DIR / "cache" / "toc"
OUTPUT_DIR = PIPELINE_DIR / "output"
TOC_OUTPUT_PATH = OUTPUT_DIR / "toc_khtn_6_9.json"

TOC_PROMPT = """Bạn là chuyên gia chương trình Khoa học tự nhiên (KHTN 6–9 GDPT 2018).
Các ảnh đính kèm là các trang đầu (Mục lục) của sách giáo khoa Khoa học tự nhiên lớp {grade}.
Hãy trích xuất ĐẦY ĐỦ danh sách toàn bộ Chương / Chủ đề và từng Bài học xuất hiện trong Mục lục.

Phân loại chính xác trường "subject" cho MỖI bài theo 4 mạch nội dung GDPT 2018:
- "chemistry": Chất và sự biến đổi của chất (Hóa học: nguyên tử, phân tử, bảng tuần hoàn, liên kết hóa học, hóa trị, phản ứng hóa học, mol, nồng độ, dung dịch, acid, base, oxide, muối, pH, kim loại, phi kim, hydrocarbon, ethylic alcohol, acetic acid, lipid, carbohydrate, protein, polymer, hỗn hợp, tách chất...)
- "physics": Năng lượng và sự biến đổi (Vật lí: đo chiều dài/khối lượng/thời gian/nhiệt độ, lực, trọng lực, ma sát, áp suất, lực đẩy Archimedes, khối lượng riêng, tốc độ, âm thanh, ánh sáng, phản xạ, khúc xạ, thấu kính, lăng kính, điện học, mạch điện, định luật Ohm, công suất điện, nam châm, cảm ứng điện từ, công, cơ năng, nhiệt năng, bảo toàn năng lượng...)
- "biology": Vật sống (Sinh học: tế bào, vi khuẩn, thực vật, động vật, cơ thể người, hệ cơ quan, sinh thái, di truyền, tiến hóa...)
- "earth_space": Trái Đất và bầu trời (Thiên văn, chuyển động Mặt Trời/Mặt Trăng, hệ Mặt Trời, Ngân Hà, khai thác tài nguyên từ vỏ Trái Đất nếu thuần địa chất/khí quyển...)
Lưu ý: Bài "Mở đầu" về dụng cụ đo/an toàn phòng thực hành KHTN 6/7/8/9 nếu có dụng cụ đo vật lí & hóa chất cơ bản thì phân loại theo nội dung chính (thường "chemistry" nếu tập trung hóa chất/dụng cụ hóa học hoặc "physics" nếu tập trung phép đo vật lí).

Trả về JSON đúng cấu trúc:
{{
  "book_name": "Tên sách + bộ sách nếu thấy (vd: KHTN 8 - Kết nối tri thức)",
  "toc_pdf_pages": [2, 3],
  "lessons": [
    {{
      "chapter_title": "Tên chương / chủ đề",
      "lesson_number": "Bài 1",
      "lesson_title": "Tên bài học chính xác",
      "subject": "chemistry | physics | biology | earth_space",
      "printed_page": 6
    }}
  ]
}}
Chỉ trả về JSON hợp lệ, không thêm lời bình."""

PAGE_NUMBER_PROMPT = """Đọc đúng số trang in (printed page number) nằm ở góc trên hoặc góc dưới của trang sách giáo khoa này.
Trả về JSON: {"printed_page": <số nguyên hoặc null nếu trang bìa/không có số trang>}."""


def discover_grade_pdfs() -> dict[int, Path]:
    found: dict[int, Path] = {}
    if not RAW_SGK_DIR.exists():
        return found
    for pdf in sorted(RAW_SGK_DIR.glob("*.pdf")):
        match = re.search(r"(?<!\d)([6789])(?!\d)", pdf.stem)
        if match:
            grade = int(match.group(1))
            found[grade] = pdf
    return found


def render_page_png(doc: fitz.Document, pdf_page_1based: int, dpi: int = 150) -> bytes:
    page = doc.load_page(pdf_page_1based - 1)
    pix = page.get_pixmap(dpi=dpi, alpha=False)
    return pix.tobytes("png")


def detect_page_offset(
    doc: fitz.Document,
    client: GeminiPipelineClient,
    grade: int,
    lessons: list[dict[str, Any]],
) -> int:
    """
    Xác định page_offset (pdf_page = printed_page + page_offset) bằng cách đọc số trang in
    trên 3 trang mẫu ở phần thân sách (khoảng 15%, 40%, 65% tổng số trang).
    """
    total = len(doc)
    probe_pdf_pages = sorted(
        {
            max(9, min(total - 2, int(total * 0.15))),
            max(12, min(total - 2, int(total * 0.40))),
            max(15, min(total - 2, int(total * 0.65))),
        }
    )
    offsets: list[int] = []
    for pdf_p in probe_pdf_pages:
        png = render_page_png(doc, pdf_p, dpi=120)
        try:
            res = client.generate_vision_json(PAGE_NUMBER_PROMPT, [png], max_output_tokens=128)
            printed = res.get("printed_page")
            if isinstance(printed, int) and 1 <= printed <= total + 20:
                offsets.append(pdf_p - printed)
        except Exception:
            continue

    if offsets:
        # Chọn offset xuất hiện nhiều nhất (mode)
        offset = max(set(offsets), key=offsets.count)
        print(f"   -> KHTN {grade}: đo page_offset = {offset:+d} (mẫu: {offsets})")
        return offset

    # Fallback an toàn nếu không đọc được số trang mẫu
    first_printed = min((l.get("printed_page", 5) for l in lessons if isinstance(l.get("printed_page"), int)), default=5)
    fallback = max(0, 6 - first_printed)
    print(f"   -> KHTN {grade}: fallback page_offset = {fallback:+d}")
    return fallback


def apply_curriculum_overrides(grade: int, lessons: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """
    Quy tắc hiệu đính cố định sau khi duyệt Mục lục KHTN 6-9:
    - Gộp Chương X KHTN 9 (Bài 33, 34, 35) vào chemistry (đá vôi, silicate, chu trình carbon).
    - Đánh dấu allow_both_inventory=True cho 3 bài mở đầu về dụng cụ/an toàn PTN:
      KHTN 6 Bài 2, KHTN 8 Bài 1, KHTN 9 Bài 1.
    """
    both_lessons = {(6, "Bài 2"), (8, "Bài 1"), (9, "Bài 1")}
    for item in lessons:
        lnum = item.get("lesson_number", "").strip()
        if grade == 9 and lnum in {"Bài 33", "Bài 34", "Bài 35"}:
            item["subject"] = "chemistry"
        item["allow_both_inventory"] = (grade, lnum) in both_lessons
    return lessons


def compute_lesson_ranges(
    grade: int, lessons: list[dict[str, Any]], page_offset: int, total_pdf_pages: int
) -> list[dict[str, Any]]:
    valid = [l for l in lessons if isinstance(l.get("printed_page"), int) and l["printed_page"] > 0]
    valid.sort(key=lambda x: x["printed_page"])

    enriched: list[dict[str, Any]] = []
    max_printed_in_book = max(1, total_pdf_pages - page_offset)

    for idx, item in enumerate(valid):
        start_printed = int(item["printed_page"])
        if idx + 1 < len(valid):
            next_start = int(valid[idx + 1]["printed_page"])
            end_printed = max(start_printed, next_start - 1)
        else:
            # Bài cuối cùng của sách (trừ trang bìa cuối/bảng tra cứu ngắn nếu có)
            end_printed = min(max_printed_in_book, start_printed + 8)

        pdf_start = max(1, min(total_pdf_pages, start_printed + page_offset))
        pdf_end = max(pdf_start, min(total_pdf_pages, end_printed + page_offset))

        subject = str(item.get("subject", "")).strip().lower()
        if subject not in {"chemistry", "physics", "biology", "earth_space"}:
            subject = "biology"

        enriched.append(
            {
                "chapter_title": str(item.get("chapter_title") or "").strip(),
                "lesson_number": str(item.get("lesson_number") or "").strip(),
                "lesson_title": str(item.get("lesson_title") or "").strip(),
                "subject": subject,
                "printed_page_start": start_printed,
                "printed_page_end": end_printed,
                "pdf_page_start": pdf_start,
                "pdf_page_end": pdf_end,
                "page_count": pdf_end - pdf_start + 1,
                "allow_both_inventory": False,
            }
        )
    return apply_curriculum_overrides(grade, enriched)


def scan_single_grade(
    grade: int,
    pdf_path: Path,
    client: GeminiPipelineClient,
    force: bool = False,
) -> dict[str, Any]:
    CACHE_TOC_DIR.mkdir(parents=True, exist_ok=True)
    cache_file = CACHE_TOC_DIR / f"toc_grade_{grade}.json"
    if cache_file.exists() and not force:
        print(f"[CACHE] Đọc Mục lục KHTN {grade} từ {cache_file.name}")
        return json.loads(cache_file.read_text(encoding="utf-8"))

    print(f"[SCAN] KHTN {grade}: {pdf_path.name}")
    doc = fitz.open(pdf_path)
    try:
        total_pages = len(doc)
        scan_end = min(8, total_pages)
        pngs = [render_page_png(doc, p, dpi=150) for p in range(1, scan_end + 1)]

        parsed = client.generate_vision_json(
            TOC_PROMPT.format(grade=grade),
            pngs,
            temperature=0.05,
            max_output_tokens=8192,
        )
        lessons = parsed.get("lessons") or []

        # Nếu 8 trang đầu không có mục lục (một số bản scan đặt Mục lục ở cuối sách), quét thêm 6 trang cuối
        if len(lessons) < 5 and total_pages > 12:
            print(f"   -> Ít bài ở trang 1–8 ({len(lessons)} bài), quét bổ sung 6 trang cuối...")
            tail_pngs = [
                render_page_png(doc, p, dpi=150)
                for p in range(max(9, total_pages - 5), total_pages + 1)
            ]
            parsed = client.generate_vision_json(
                TOC_PROMPT.format(grade=grade),
                tail_pngs,
                temperature=0.05,
                max_output_tokens=8192,
            )
            lessons = parsed.get("lessons") or []

        page_offset = detect_page_offset(doc, client, grade, lessons)
        enriched_lessons = compute_lesson_ranges(grade, lessons, page_offset, total_pages)

        chem_pages = sorted(
            {
                p
                for l in enriched_lessons
                if l["subject"] == "chemistry"
                for p in range(l["pdf_page_start"], l["pdf_page_end"] + 1)
            }
        )
        phys_pages = sorted(
            {
                p
                for l in enriched_lessons
                if l["subject"] == "physics"
                for p in range(l["pdf_page_start"], l["pdf_page_end"] + 1)
            }
        )

        record = {
            "grade": grade,
            "pdf_file": pdf_path.name,
            "book_name": parsed.get("book_name") or f"Khoa học tự nhiên {grade}",
            "total_pdf_pages": total_pages,
            "page_offset": page_offset,
            "lessons": enriched_lessons,
            "ocr_targets": {
                "chemistry_pdf_pages": chem_pages,
                "physics_pdf_pages": phys_pages,
                "chemistry_page_count": len(chem_pages),
                "physics_page_count": len(phys_pages),
                "total_ocr_pages": len(set(chem_pages) | set(phys_pages)),
            },
        }
        cache_file.write_text(json.dumps(record, indent=2, ensure_ascii=False), encoding="utf-8")
        return record
    finally:
        doc.close()


def main() -> int:
    parser = argparse.ArgumentParser(description="Bước 1: Quét Mục lục SGK KHTN 6-9 bằng Gemini Vision.")
    parser.add_argument("--force", action="store_true", help="Bỏ qua cache và quét lại Mục lục.")
    args = parser.parse_args()

    pdfs = discover_grade_pdfs()
    if not pdfs:
        print(
            f"[ERROR] Không tìm thấy file PDF SGK nào trong {RAW_SGK_DIR}.\n"
            "Hãy copy 4 file ('Khoa học tự nhiên 6.pdf', '7.pdf', '8.pdf', '9.pdf') vào thư mục này rồi chạy lại."
        )
        return 1

    client = GeminiPipelineClient()
    print(f"[INIT] Đã nạp {client.key_count} Gemini API keys. Tìm thấy {len(pdfs)} sách PDF: {sorted(pdfs.keys())}")

    books: list[dict[str, Any]] = []
    for grade in sorted(pdfs.keys()):
        books.append(scan_single_grade(grade, pdfs[grade], client, force=args.force))

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    summary_payload = {
        "schema_version": "1.0",
        "books": books,
    }
    TOC_OUTPUT_PATH.write_text(
        json.dumps(summary_payload, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    print("\n================ BẢNG TÓM TẮT SỐ TRANG CẦN OCR (HÓA HỌC vs. VẬT LÍ) ================")
    print(f"{'Lớp':<6} | {'Tổng PDF':<9} | {'Offset':<7} | {'Hóa học (tr)':<13} | {'Vật lí (tr)':<12} | {'Tổng OCR':<9}")
    print("-" * 74)
    tot_chem = 0
    tot_phys = 0
    tot_ocr = 0
    for b in books:
        t = b["ocr_targets"]
        tot_chem += t["chemistry_page_count"]
        tot_phys += t["physics_page_count"]
        tot_ocr += t["total_ocr_pages"]
        print(
            f"KHTN {b['grade']:<1} | {b['total_pdf_pages']:<9} | {b['page_offset']:+7d} | "
            f"{t['chemistry_page_count']:<13} | {t['physics_page_count']:<12} | {t['total_ocr_pages']:<9}"
        )
    print("-" * 74)
    print(f"{'TỔNG':<6} | {'':<9} | {'':<7} | {tot_chem:<13} | {tot_phys:<12} | {tot_ocr:<9}")
    print(f"\n[SAVED] Đã xuất Mục lục chi tiết tại: {TOC_OUTPUT_PATH}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
