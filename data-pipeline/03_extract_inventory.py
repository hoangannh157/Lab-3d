from __future__ import annotations

import argparse
import json
import re
import sys
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

from gemini_client import GeminiPipelineClient

PIPELINE_DIR = Path(__file__).resolve().parent
CACHE_INV_DIR = PIPELINE_DIR / "cache" / "inventory"
OUTPUT_DIR = PIPELINE_DIR / "output"
CHUNKS_PATH = OUTPUT_DIR / "sgk_chunks_khtn_6_9.jsonl"

CHEM_INV_PATH = OUTPUT_DIR / "chemistry_inventory.json"
PHYS_INV_PATH = OUTPUT_DIR / "physics_inventory.json"
AUDIT_REPORT_PATH = OUTPUT_DIR / "khtn_6_9_audit_report.md"

CHEM_SYNONYMS: dict[str, tuple[str, str]] = {
    "nước vôi trong": ("Ca(OH)2", "Calcium hydroxide (Nước vôi trong)"),
    "calcium hydroxide": ("Ca(OH)2", "Calcium hydroxide (Nước vôi trong)"),
    "ca(oh)2": ("Ca(OH)2", "Calcium hydroxide (Nước vôi trong)"),
    "đá vôi": ("CaCO3", "Calcium carbonate (Đá vôi)"),
    "calcium carbonate": ("CaCO3", "Calcium carbonate (Đá vôi)"),
    "caco3": ("CaCO3", "Calcium carbonate (Đá vôi)"),
    "giấm ăn": ("CH3COOH", "Acetic acid / Giấm ăn"),
    "acetic acid": ("CH3COOH", "Acetic acid / Giấm ăn"),
    "ethanoic acid": ("CH3COOH", "Acetic acid / Giấm ăn"),
    "ch3cooh": ("CH3COOH", "Acetic acid / Giấm ăn"),
    "muối ăn": ("NaCl", "Sodium chloride (Muối ăn)"),
    "sodium chloride": ("NaCl", "Sodium chloride (Muối ăn)"),
    "nacl": ("NaCl", "Sodium chloride (Muối ăn)"),
    "baking soda": ("NaHCO3", "Sodium hydrogencarbonate (Baking Soda)"),
    "sodium hydrogencarbonate": ("NaHCO3", "Sodium hydrogencarbonate (Baking Soda)"),
    "nahco3": ("NaHCO3", "Sodium hydrogencarbonate (Baking Soda)"),
    "xút": ("NaOH", "Sodium hydroxide"),
    "xút ăn da": ("NaOH", "Sodium hydroxide"),
    "sodium hydroxide": ("NaOH", "Sodium hydroxide"),
    "naoh": ("NaOH", "Sodium hydroxide"),
    "đồng(ii) sunfat": ("CuSO4", "Copper(II) sulfate"),
    "copper(ii) sulfate": ("CuSO4", "Copper(II) sulfate"),
    "cuso4": ("CuSO4", "Copper(II) sulfate"),
    "axit clohidric": ("HCl", "Hydrochloric acid"),
    "hydrochloric acid": ("HCl", "Hydrochloric acid"),
    "hcl": ("HCl", "Hydrochloric acid"),
    "axit sunfuric": ("H2SO4", "Sulfuric acid"),
    "sulfuric acid": ("H2SO4", "Sulfuric acid"),
    "h2so4": ("H2SO4", "Sulfuric acid"),
    "nước cất": ("H2O", "Nước cất (H2O)"),
    "nước": ("H2O", "Nước (H2O)"),
    "h2o": ("H2O", "Nước (H2O)"),
    "quỳ tím": ("Litmus", "Giấy quỳ tím"),
    "giấy quỳ tím": ("Litmus", "Giấy quỳ tím"),
    "phenolphthalein": ("Phenolphthalein", "Dung dịch phenolphthalein"),
    "bạc nitrat": ("AgNO3", "Silver nitrate"),
    "silver nitrate": ("AgNO3", "Silver nitrate"),
    "agno3": ("AgNO3", "Silver nitrate"),
    "oxygen": ("O2", "Oxygen (O2)"),
    "khí oxygen": ("O2", "Oxygen (O2)"),
    "o2": ("O2", "Oxygen (O2)"),
    "carbon dioxide": ("CO2", "Carbon dioxide (CO2)"),
    "co2": ("CO2", "Carbon dioxide (CO2)"),
    "hydrogen": ("H2", "Hydrogen (H2)"),
    "h2": ("H2", "Hydrogen (H2)"),
    "đồng": ("Cu", "Copper (Cu)"),
    "copper": ("Cu", "Copper (Cu)"),
    "cu": ("Cu", "Copper (Cu)"),
    "sắt": ("Fe", "Iron (Fe)"),
    "iron": ("Fe", "Iron (Fe)"),
    "fe": ("Fe", "Iron (Fe)"),
    "kẽm": ("Zn", "Zinc (Zn)"),
    "zinc": ("Zn", "Zinc (Zn)"),
    "zn": ("Zn", "Zinc (Zn)"),
    "nhôm": ("Al", "Aluminium (Al)"),
    "aluminium": ("Al", "Aluminium (Al)"),
    "al": ("Al", "Aluminium (Al)"),
    "magnesium": ("Mg", "Magnesium (Mg)"),
    "mg": ("Mg", "Magnesium (Mg)"),
    "natri": ("Na", "Sodium (Na)"),
    "sodium": ("Na", "Sodium (Na)"),
    "na": ("Na", "Sodium (Na)"),
    "ethylic alcohol": ("C2H5OH", "Ethylic alcohol (C2H5OH)"),
    "ethanol": ("C2H5OH", "Ethylic alcohol (C2H5OH)"),
    "c2h5oh": ("C2H5OH", "Ethylic alcohol (C2H5OH)"),
    "glucose": ("C6H12O6", "Glucose (C6H12O6)"),
    "saccharose": ("C12H22O11", "Saccharose (C12H22O11)"),
    "tinh bột": ("(C6H10O5)n", "Tinh bột"),
    "iodine": ("I2", "Dung dịch iodine (I2)"),
}

APPARATUS_SYNONYMS: dict[str, str] = {
    "ống đong": "Bình chia độ",
    "ống đong chia độ": "Bình chia độ",
    "bình chia độ": "Bình chia độ",
    "cốc thủy tinh": "Cốc thủy tinh (Beaker)",
    "cốc thuỷ tinh": "Cốc thủy tinh (Beaker)",
    "cốc đong": "Cốc thủy tinh (Beaker)",
    "cốc đốt": "Cốc thủy tinh (Beaker)",
    "ống nghiệm": "Ống nghiệm",
    "giá ống nghiệm": "Giá đựng ống nghiệm",
    "giá để ống nghiệm": "Giá đựng ống nghiệm",
    "kẹp ống nghiệm": "Kẹp ống nghiệm / Kẹp gỗ",
    "kẹp gỗ": "Kẹp ống nghiệm / Kẹp gỗ",
    "đèn cồn": "Đèn cồn",
    "bình tam giác": "Bình tam giác (Erlenmeyer)",
    "bình cầu": "Bình cầu",
    "phễu lọc": "Phễu lọc & Giấy lọc",
    "phễu thủy tinh": "Phễu lọc & Giấy lọc",
    "giấy lọc": "Phễu lọc & Giấy lọc",
    "ống hút nhỏ giọt": "Ống nhỏ giọt (Pipette)",
    "ống nhỏ giọt": "Ống nhỏ giọt (Pipette)",
    "đũa thủy tinh": "Đũa thủy tinh",
    "đũa thuỷ tinh": "Đũa thủy tinh",
    "lực kế lò xo": "Lực kế",
    "lực kế": "Lực kế",
    "nhiệt kế rượu": "Nhiệt kế",
    "nhiệt kế thủy ngân": "Nhiệt kế",
    "nhiệt kế thuỷ ngân": "Nhiệt kế",
    "nhiệt kế y tế": "Nhiệt kế",
    "nhiệt kế điện tử": "Nhiệt kế",
    "nhiệt kế": "Nhiệt kế",
    "ampe kế": "Ampe kế",
    "vôn kế": "Vôn kế",
    "biến trở": "Biến trở",
    "nguồn điện": "Nguồn điện / Pin",
    "pin": "Nguồn điện / Pin",
    "bóng đèn": "Bóng đèn",
    "công tắc": "Công tắc (Khóa K)",
    "khoá k": "Công tắc (Khóa K)",
    "khóa k": "Công tắc (Khóa K)",
    "dây nối": "Dây dẫn điện",
    "dây dẫn": "Dây dẫn điện",
    "điện trở": "Điện trở",
    "thấu kính hội tụ": "Thấu kính hội tụ",
    "thấu kính phân kì": "Thấu kính phân kì",
    "gương phẳng": "Gương phẳng",
    "lăng kính": "Lăng kính",
    "nguồn sáng": "Nguồn sáng / Đèn chiếu tia",
    "đèn laser": "Nguồn sáng / Đèn chiếu tia",
    "bản bán trụ": "Bản bán trụ thủy tinh",
    "nam châm thẳng": "Nam châm",
    "nam châm chữ u": "Nam châm",
    "nam châm": "Nam châm",
    "kim nam châm": "La bàn / Kim nam châm",
    "la bàn": "La bàn / Kim nam châm",
    "nam châm điện": "Nam châm điện",
    "cân điện tử": "Cân (Điện tử / Đòn)",
    "cân đồng hồ": "Cân (Điện tử / Đòn)",
    "cân": "Cân (Điện tử / Đòn)",
    "thước kẻ": "Thước đo chiều dài",
    "thước đo": "Thước đo chiều dài",
    "thước thẳng": "Thước đo chiều dài",
    "đồng hồ bấm giây": "Đồng hồ đo thời gian / Cổng quang điện",
    "đồng hồ đo thời gian hiện số": "Đồng hồ đo thời gian / Cổng quang điện",
    "cổng quang điện": "Đồng hồ đo thời gian / Cổng quang điện",
    "bình tràn": "Bình tràn",
    "quả nặng": "Quả nặng / Gia trọng",
    "lò xo": "Lò xo",
    "âm thoa": "Âm thoa & Búa cao su",
    "joulemeter": "Joulemeter (Oát kế / Nhiệt lượng kế)",
    "nhiệt lượng kế": "Joulemeter (Oát kế / Nhiệt lượng kế)",
}

CHEM_EXTRACT_PROMPT = """Trích xuất danh mục HÓA HỌC từ nội dung SGK KHTN lớp {grade} (trang {pages}) dưới đây.
Bắt buộc chuẩn hóa danh pháp IUPAC GDPT 2018 (acid, base, oxide, copper(II) sulfate...).
Chỉ trích xuất những chất, dụng cụ, phản ứng, thí nghiệm THẬT SỰ có trong đoạn văn bản.
Trả về JSON:
{{
  "chemicals": [{{"name": "Copper(II) sulfate", "formula": "CuSO4", "is_everyday": false}}],
  "apparatus": ["Ống nghiệm", "Cốc thủy tinh"],
  "reactions": [{{"equation": "CuSO4 + 2NaOH -> Cu(OH)2↓ + Na2SO4", "phenomenon": "Kết tủa xanh lam"}}],
  "experiments": [{{"title": "Tên bài thực hành/thí nghiệm", "page": 42}}]
}}
Nội dung SGK:
{text}"""

PHYS_EXTRACT_PROMPT = """Trích xuất danh mục VẬT LÍ từ nội dung SGK KHTN lớp {grade} (trang {pages}) dưới đây.
Phân loại cụm mô phỏng "cluster" thuộc đúng 1 trong 6 nhóm:
"mechanics" | "thermal" | "optics" | "electricity" | "magnetism" | "acoustics"
Chỉ trích xuất những dụng cụ đo/thí nghiệm, đại lượng, công thức, thí nghiệm THẬT SỰ có trong đoạn văn bản.
Trả về JSON:
{{
  "instruments": [{{"name": "Lực kế", "cluster": "mechanics"}}],
  "quantities": [{{"name": "Khối lượng riêng", "symbol": "D", "unit": "kg/m³", "cluster": "mechanics"}}],
  "formulas": [{{"formula": "D = m / V", "meaning": "Khối lượng riêng", "cluster": "mechanics"}}],
  "experiments": [{{"title": "Đo khối lượng riêng của vật rắn", "cluster": "mechanics", "page": 56}}]
}}
Nội dung SGK:
{text}"""


def normalize_chem(name: str, formula: str) -> tuple[str, str]:
    n_low = name.strip().lower()
    f_low = formula.strip().lower()
    if n_low in CHEM_SYNONYMS:
        return CHEM_SYNONYMS[n_low]
    if f_low in CHEM_SYNONYMS:
        return CHEM_SYNONYMS[f_low]
    clean_formula = formula.strip() or name.strip()
    clean_name = name.strip() or clean_formula
    return clean_formula, clean_name


def normalize_apparatus(name: str) -> str:
    low = name.strip().lower()
    return APPARATUS_SYNONYMS.get(low, name.strip())


def register_occurrence(
    bucket: dict[str, dict[str, Any]],
    key: str,
    base_fields: dict[str, Any],
    grade: int,
    pages: list[int],
) -> None:
    if not key:
        return
    if key not in bucket:
        bucket[key] = {
            **base_fields,
            "grades": set(),
            "pages_by_grade": defaultdict(set),
            "occurrences": 0,
        }
    entry = bucket[key]
    entry["grades"].add(grade)
    for p in pages:
        entry["pages_by_grade"][grade].add(p)
    entry["occurrences"] += 1


def finalize_bucket(bucket: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for entry in bucket.values():
        out.append(
            {
                **{k: v for k, v in entry.items() if k not in ("grades", "pages_by_grade")},
                "grades": sorted(entry["grades"]),
                "pages_by_grade": {
                    str(g): sorted(ps) for g, ps in sorted(entry["pages_by_grade"].items())
                },
            }
        )
    out.sort(
        key=lambda x: (
            -x["occurrences"],
            x.get("name") or x.get("equation") or x.get("formula") or x.get("title") or "",
        )
    )
    return out


def build_extraction_jobs(chunks: list[dict[str, Any]]) -> list[dict[str, Any]]:
    grouped: dict[tuple[int, str, str, str], list[dict[str, Any]]] = {}
    for ch in chunks:
        key = (
            int(ch["grade"]),
            ch["subject"],
            ch.get("lesson_number", ""),
            ch.get("lesson_title", ""),
        )
        grouped.setdefault(key, []).append(ch)

    jobs: list[dict[str, Any]] = []
    for (grade, subject, lesson_num, lesson_title), items in sorted(grouped.items()):
        allow_both = any(bool(it.get("allow_both_inventory", False)) for it in items)
        pages = sorted({int(p) for it in items for p in it.get("printed_pages", [it["page_number"]])})
        text = "\n\n---\n\n".join(it["content"] for it in items)
        lesson_slug = re.sub(r"[^0-9]+", "", lesson_num) or re.sub(r"[^a-zA-Z0-9]+", "_", lesson_title)[:20]

        extract_modes = ["chemistry", "physics"] if allow_both else [subject]
        for mode in extract_modes:
            jobs.append(
                {
                    "job_id": f"g{grade}_b{lesson_slug}_{mode}",
                    "grade": grade,
                    "subject": mode,
                    "source_subject": subject,
                    "allow_both_inventory": allow_both,
                    "lesson_number": lesson_num,
                    "lesson_title": lesson_title,
                    "pages": pages,
                    "text": text[:15000],
                }
            )
    return jobs


def run_job_with_cache(
    job: dict[str, Any], client: GeminiPipelineClient, force: bool = False
) -> dict[str, Any]:
    CACHE_INV_DIR.mkdir(parents=True, exist_ok=True)
    cp = CACHE_INV_DIR / f"{job['job_id']}.json"
    if cp.exists() and not force:
        return json.loads(cp.read_text(encoding="utf-8"))

    template = CHEM_EXTRACT_PROMPT if job["subject"] == "chemistry" else PHYS_EXTRACT_PROMPT
    prompt = template.format(
        grade=job["grade"],
        pages=", ".join(str(p) for p in job["pages"]),
        text=job["text"],
    )
    extracted = client.generate_text_json(prompt, temperature=0.05, max_output_tokens=4096)
    cp.write_text(json.dumps(extracted, indent=2, ensure_ascii=False), encoding="utf-8")
    return extracted


def build_audit_report(
    chem_inv: dict[str, Any],
    phys_inv: dict[str, Any],
    chunks: list[dict[str, Any]],
) -> str:
    chunk_stats: dict[tuple[str, int], int] = defaultdict(int)
    for c in chunks:
        chunk_stats[(c["subject"], int(c["grade"]))] += 1

    # Đếm theo từng lớp 6-9
    def count_in_grade(items: list[dict[str, Any]], grade: int) -> int:
        return sum(1 for x in items if grade in x.get("grades", []))

    chem_everyday = [c for c in chem_inv["chemicals"] if c.get("is_everyday")]
    chem_lab = [c for c in chem_inv["chemicals"] if not c.get("is_everyday")]

    chem_tier1 = [c for c in chem_inv["chemicals"] if c["occurrences"] >= 3]
    chem_tier2 = [c for c in chem_inv["chemicals"] if c["occurrences"] < 3]

    app_tier1 = [a for a in chem_inv["apparatus"] if a["occurrences"] >= 3]
    phys_tier1 = [i for i in phys_inv["instruments"] if i["occurrences"] >= 2]
    phys_tier2 = [i for i in phys_inv["instruments"] if i["occurrences"] < 2]

    lines: list[str] = [
        "# BÁO CÁO KIỂM KÊ TOÀN DIỆN SGK KHTN 6–9 (KNTT — GDPT 2018)",
        "",
        "## 1. Thống kê số lượng thật theo từng lớp (6–9)",
        "",
        "| Lớp | Chunks Hóa | Chunks Lý | Hóa chất/Vật phẩm | Dụng cụ Hóa | PƯ Hóa học | TN Hóa | Dụng cụ Lý | Công thức Lý | TN Lý |",
        "| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |",
    ]
    for g in (6, 7, 8, 9):
        lines.append(
            f"| **KHTN {g}** | {chunk_stats[('chemistry', g)]} | {chunk_stats[('physics', g)]} | "
            f"{count_in_grade(chem_inv['chemicals'], g)} | {count_in_grade(chem_inv['apparatus'], g)} | "
            f"{count_in_grade(chem_inv['reactions'], g)} | {count_in_grade(chem_inv['experiments'], g)} | "
            f"{count_in_grade(phys_inv['instruments'], g)} | {count_in_grade(phys_inv['formulas'], g)} | "
            f"{count_in_grade(phys_inv['experiments'], g)} |"
        )

    tot_chem_chunks = sum(chunk_stats[("chemistry", g)] for g in (6, 7, 8, 9))
    tot_phys_chunks = sum(chunk_stats[("physics", g)] for g in (6, 7, 8, 9))
    lines.append(
        f"| **TỔNG (Unique 6–9)** | **{tot_chem_chunks}** | **{tot_phys_chunks}** | "
        f"**{len(chem_inv['chemicals'])}** *(PTN: {len(chem_lab)}, Đời thường: {len(chem_everyday)})* | "
        f"**{len(chem_inv['apparatus'])}** | **{len(chem_inv['reactions'])}** | **{len(chem_inv['experiments'])}** | "
        f"**{len(phys_inv['instruments'])}** | **{len(phys_inv['formulas'])}** | **{len(phys_inv['experiments'])}** |"
    )

    lines.extend(
        [
            "",
            "## 2. Phân bố Vật lí theo 6 cụm cơ chế mô phỏng 3D",
            "",
            "| Cụm cơ chế (`cluster`) | Số dụng cụ | Số đại lượng | Số công thức | Số thí nghiệm | Dụng cụ tiêu biểu |",
            "| :--- | :---: | :---: | :---: | :---: | :--- |",
        ]
    )
    for cluster in ("mechanics", "thermal", "optics", "electricity", "magnetism", "acoustics"):
        insts = [x for x in phys_inv["instruments"] if x.get("cluster") == cluster]
        qtys = [x for x in phys_inv["quantities"] if x.get("cluster") == cluster]
        forms = [x for x in phys_inv["formulas"] if x.get("cluster") == cluster]
        exps = [x for x in phys_inv["experiments"] if x.get("cluster") == cluster]
        top_names = ", ".join(f"{x['name']} ({x['occurrences']})" for x in insts[:6]) or "—"
        lines.append(
            f"| `{cluster}` | {len(insts)} | {len(qtys)} | {len(forms)} | {len(exps)} | {top_names} |"
        )

    lines.extend(
        [
            "",
            "## 3. Đề xuất phân tầng triển khai 3D (Mức 1 Lõi vs. Mức 2 Bổ sung)",
            "",
            f"### Mức 1 — Lõi bắt buộc (Độ phủ cao trên nhiều bài/lớp)",
            f"- **Top Hóa chất lõi ({len(chem_tier1)} chất xuất hiện ≥ 3 bài):**",
        ]
    )
    for c in chem_tier1[:25]:
        tag = "Đời thường" if c.get("is_everyday") else "PTN"
        lines.append(
            f"  - **{c['name']}** (`{c['formula']}`) — {c['occurrences']} bài (Lớp {', '.join(map(str, c['grades']))}) [{tag}]"
        )

    lines.append(f"- **Top Dụng cụ Hóa học lõi ({len(app_tier1)} dụng cụ xuất hiện ≥ 3 bài):**")
    for a in app_tier1[:15]:
        lines.append(
            f"  - **{a['name']}** — {a['occurrences']} bài (Lớp {', '.join(map(str, a['grades']))})"
        )

    lines.append(f"- **Top Dụng cụ Vật lí lõi ({len(phys_tier1)} dụng cụ xuất hiện ≥ 2 bài):**")
    for i in phys_tier1[:25]:
        lines.append(
            f"  - **{i['name']}** [`{i['cluster']}`] — {i['occurrences']} bài (Lớp {', '.join(map(str, i['grades']))})"
        )

    lines.extend(
        [
            "",
            "### Mức 2 — Bổ sung tính sau (Tần suất thấp hơn hoặc cơ chế 3D phức tạp)",
            f"- **Hóa chất bổ sung:** {len(chem_tier2)} chất xuất hiện 1–2 bài (chi tiết trong `chemistry_inventory.json`).",
            f"- **Dụng cụ Vật lí bổ sung:** {len(phys_tier2)} dụng cụ xuất hiện 1 bài (chi tiết trong `physics_inventory.json`).",
            "",
            "> Ghi chú: Đã quét **cả Hóa học lẫn Vật lí** cho 3 bài mở đầu liên môn (`KHTN 6 Bài 2`, `KHTN 8 Bài 1`, `KHTN 9 Bài 1`) và đã gộp **Chương X KHTN 9 (Bài 33–35)** vào mạch Hóa học.",
            "",
        ]
    )
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="Bước 3: Kiểm kê toàn bộ Hóa học & Vật lí KHTN 6-9.")
    parser.add_argument("--workers", type=int, default=3, help="Số luồng song song (khớp 3 Gemini keys).")
    parser.add_argument("--force", action="store_true", help="Chạy lại trích xuất, bỏ qua cache.")
    args = parser.parse_args()

    if not CHUNKS_PATH.exists():
        print(f"[ERROR] Chưa tìm thấy {CHUNKS_PATH}. Hãy chạy 02_ocr_and_chunk.py toàn bộ trước.")
        return 1

    chunks = [
        json.loads(line)
        for line in CHUNKS_PATH.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    jobs = build_extraction_jobs(chunks)
    client = GeminiPipelineClient()
    workers = max(1, min(args.workers, client.key_count))
    print(f"[START] Kiểm kê {len(chunks)} chunks ({len(jobs)} tác vụ trích xuất, workers={workers})...", flush=True)

    results_by_job: list[tuple[dict[str, Any], dict[str, Any]]] = []
    done_cnt = 0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        fmap = {pool.submit(run_job_with_cache, job, client, args.force): job for job in jobs}
        for fut in as_completed(fmap):
            job = fmap[fut]
            done_cnt += 1
            data = fut.result()
            results_by_job.append((job, data))
            print(
                f"  [{done_cnt:3d}/{len(jobs)}] KHTN {job['grade']} | {job['subject']:9s} | "
                f"{job['lesson_number']}: {job['lesson_title'][:40]}",
                flush=True,
            )

    chem_substances: dict[str, dict[str, Any]] = {}
    chem_apparatus: dict[str, dict[str, Any]] = {}
    chem_reactions: dict[str, dict[str, Any]] = {}
    chem_experiments: dict[str, dict[str, Any]] = {}

    phys_instruments: dict[str, dict[str, Any]] = {}
    phys_quantities: dict[str, dict[str, Any]] = {}
    phys_formulas: dict[str, dict[str, Any]] = {}
    phys_experiments: dict[str, dict[str, Any]] = {}

    valid_clusters = {"mechanics", "thermal", "optics", "electricity", "magnetism", "acoustics"}

    for job, data in results_by_job:
        g = job["grade"]
        pages = job["pages"]
        if job["subject"] == "chemistry":
            for item in data.get("chemicals") or []:
                formula, name = normalize_chem(str(item.get("name", "")), str(item.get("formula", "")))
                register_occurrence(
                    chem_substances,
                    formula.lower(),
                    {"formula": formula, "name": name, "is_everyday": bool(item.get("is_everyday", False))},
                    g,
                    pages,
                )
            for app_name in data.get("apparatus") or []:
                norm = normalize_apparatus(str(app_name))
                register_occurrence(chem_apparatus, norm.lower(), {"name": norm}, g, pages)
            for rxn in data.get("reactions") or []:
                eq = str(rxn.get("equation", "")).strip()
                if eq:
                    register_occurrence(
                        chem_reactions,
                        re.sub(r"\s+", "", eq.lower()),
                        {"equation": eq, "phenomenon": str(rxn.get("phenomenon", "")).strip()},
                        g,
                        pages,
                    )
            for exp in data.get("experiments") or []:
                title = str(exp.get("title", "")).strip()
                if title:
                    p = [int(exp["page"])] if isinstance(exp.get("page"), int) else pages
                    register_occurrence(chem_experiments, title.lower(), {"title": title}, g, p)
        else:
            for inst in data.get("instruments") or []:
                norm = normalize_apparatus(str(inst.get("name", "")))
                cluster = str(inst.get("cluster", "mechanics")).lower()
                if cluster not in valid_clusters:
                    cluster = "mechanics"
                register_occurrence(
                    phys_instruments, norm.lower(), {"name": norm, "cluster": cluster}, g, pages
                )
            for qty in data.get("quantities") or []:
                qname = str(qty.get("name", "")).strip()
                if qname:
                    cluster = str(qty.get("cluster", "mechanics")).lower()
                    if cluster not in valid_clusters:
                        cluster = "mechanics"
                    register_occurrence(
                        phys_quantities,
                        qname.lower(),
                        {
                            "name": qname,
                            "symbol": str(qty.get("symbol", "")).strip(),
                            "unit": str(qty.get("unit", "")).strip(),
                            "cluster": cluster,
                        },
                        g,
                        pages,
                    )
            for fm in data.get("formulas") or []:
                ftxt = str(fm.get("formula", "")).strip()
                if ftxt:
                    cluster = str(fm.get("cluster", "mechanics")).lower()
                    if cluster not in valid_clusters:
                        cluster = "mechanics"
                    register_occurrence(
                        phys_formulas,
                        re.sub(r"\s+", "", ftxt.lower()),
                        {
                            "formula": ftxt,
                            "meaning": str(fm.get("meaning", "")).strip(),
                            "cluster": cluster,
                        },
                        g,
                        pages,
                    )
            for exp in data.get("experiments") or []:
                title = str(exp.get("title", "")).strip()
                if title:
                    cluster = str(exp.get("cluster", "mechanics")).lower()
                    if cluster not in valid_clusters:
                        cluster = "mechanics"
                    p = [int(exp["page"])] if isinstance(exp.get("page"), int) else pages
                    register_occurrence(
                        phys_experiments, title.lower(), {"title": title, "cluster": cluster}, g, p
                    )

    chem_inv = {
        "chemicals": finalize_bucket(chem_substances),
        "apparatus": finalize_bucket(chem_apparatus),
        "reactions": finalize_bucket(chem_reactions),
        "experiments": finalize_bucket(chem_experiments),
    }
    phys_inv = {
        "instruments": finalize_bucket(phys_instruments),
        "quantities": finalize_bucket(phys_quantities),
        "formulas": finalize_bucket(phys_formulas),
        "experiments": finalize_bucket(phys_experiments),
    }

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    CHEM_INV_PATH.write_text(json.dumps(chem_inv, indent=2, ensure_ascii=False), encoding="utf-8")
    PHYS_INV_PATH.write_text(json.dumps(phys_inv, indent=2, ensure_ascii=False), encoding="utf-8")

    report_md = build_audit_report(chem_inv, phys_inv, chunks)
    AUDIT_REPORT_PATH.write_text(report_md, encoding="utf-8")

    print(f"\n[SAVED] {CHEM_INV_PATH}", flush=True)
    print(f"[SAVED] {PHYS_INV_PATH}", flush=True)
    print(f"[SAVED] {AUDIT_REPORT_PATH}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
