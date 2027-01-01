"""
Trích xuất chọn lọc ~21 trang minh họa thí nghiệm cốt lõi từ 4 file PDF SGK KHTN 6–9 (KNTT)
trong `data-pipeline/raw_sgk/` -> nén WebP (max width 960px, quality 80, tổng < 2.5 MB)
lưu vào `web-app/public/sgk-figures/` kèm `manifest.json`.
"""
from __future__ import annotations

import json
import unicodedata
from pathlib import Path

import fitz  # PyMuPDF
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[1]
RAW_SGK_DIR = REPO_ROOT / "data-pipeline" / "raw_sgk"
OUT_DIR = REPO_ROOT / "web-app" / "public" / "sgk-figures"

# Cấu hình trích xuất chọn lọc: page_offset = +1 (trang PDF 1-indexed = printed_page + 1)
# crop_box = (x0_frac, y0_frac, x1_frac, y1_frac) để cắt gọn lề trắng, giữ sắc nét sơ đồ & nội dung thí nghiệm
FIGURES_SPEC = [
    # --- HÓA HỌC (8 bài Thực hành SGK + Thực tế) ---
    {
        "id": "khtn6_p58_dissolve",
        "grade": 6,
        "subject": "chemistry",
        "lesson_number": 16,
        "printed_page": 58,
        "caption": "KHTN 6 • Bài 16: Hỗn hợp các chất — Hòa tan muối ăn, đường ăn và bột đá vôi",
        "linked_keys": ["exp_khtn6_dissolve_substances"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn6_p61_separate_filter",
        "grade": 6,
        "subject": "chemistry",
        "lesson_number": 17,
        "printed_page": 61,
        "caption": "KHTN 6 • Bài 17: Tách chất khỏi hỗn hợp — Lọc chất rắn không tan qua giấy lọc",
        "linked_keys": ["exp_khtn6_separate_mixtures"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn6_p62_separate_oil",
        "grade": 6,
        "subject": "chemistry",
        "lesson_number": 17,
        "printed_page": 62,
        "caption": "KHTN 6 • Bài 17: Chiết tách dầu ăn và nước bằng phễu chiết",
        "linked_keys": ["oil_water_filtration"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn8_p33_h2o2_catalyst",
        "grade": 8,
        "subject": "chemistry",
        "lesson_number": 7,
        "printed_page": 33,
        "caption": "KHTN 8 • Bài 7: Tốc độ phản ứng và chất xúc tác (H₂O₂ + MnO₂)",
        "linked_keys": ["exp_khtn8_h2o2_mno2_catalyst", "wound_h2o2_catalase"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn8_p40_acid_base",
        "grade": 8,
        "subject": "chemistry",
        "lesson_number": 9,
        "printed_page": 40,
        "caption": "KHTN 8 • Bài 9: Base. Thang pH — Nhận biết bằng giấy quỳ, phenolphthalein & trung hòa",
        "linked_keys": ["exp_khtn8_acid_base_neutralization"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn8_p42_ph_soil",
        "grade": 8,
        "subject": "chemistry",
        "lesson_number": 9,
        "printed_page": 42,
        "caption": "KHTN 8 • Bài 9: Base. Thang pH — Thang pH và ứng dụng bón vôi cải tạo đất chua",
        "linked_keys": ["soil_liming"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn8_p47_oxide_acid",
        "grade": 8,
        "subject": "chemistry",
        "lesson_number": 10,
        "printed_page": 47,
        "caption": "KHTN 8 • Bài 10: Oxide — Oxide base tác dụng với dung dịch acid (Tẩy gỉ sắt Fe₂O₃ / CuO)",
        "linked_keys": ["rust_removal"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn8_p49_caco3_hcl",
        "grade": 8,
        "subject": "chemistry",
        "lesson_number": 11,
        "printed_page": 49,
        "caption": "KHTN 8 • Bài 11: Muối — Muối tác dụng với dung dịch acid (CaCO₃ + HCl tạo khí CO₂)",
        "linked_keys": ["exp_khtn8_caco3_hcl_co2", "kettle_descaling_acid_rain"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn8_p50_cuso4_naoh",
        "grade": 8,
        "subject": "chemistry",
        "lesson_number": 11,
        "printed_page": 50,
        "caption": "KHTN 8 • Bài 11: Muối — Muối tác dụng với base tạo kết tủa xanh lam Cu(OH)₂",
        "linked_keys": ["exp_khtn8_cuso4_naoh", "bordeaux_fungicide"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn8_p51_carbonate_co2",
        "grade": 8,
        "subject": "chemistry",
        "lesson_number": 11,
        "printed_page": 51,
        "caption": "KHTN 8 • Bài 11: Muối — Phản ứng muối carbonate/hydrogencarbonate sinh khí CO₂",
        "linked_keys": ["baking_fire_extinguisher"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn9_p92_metal_acid",
        "grade": 9,
        "subject": "chemistry",
        "lesson_number": 19,
        "printed_page": 92,
        "caption": "KHTN 9 • Bài 19: Dãy hoạt động hóa học — Kim loại tác dụng với dung dịch acid",
        "linked_keys": ["sour_soup_cookware"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn9_p93_reactivity_series",
        "grade": 9,
        "subject": "chemistry",
        "lesson_number": 19,
        "printed_page": 93,
        "caption": "KHTN 9 • Bài 19: Dãy hoạt động hóa học của kim loại (Cu + AgNO₃)",
        "linked_keys": ["exp_khtn9_reactivity_series"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn9_p133_silver_mirror",
        "grade": 9,
        "subject": "chemistry",
        "lesson_number": 29,
        "printed_page": 133,
        "caption": "KHTN 9 • Bài 29: Carbohydrate. Glucose và saccharose — Phản ứng tráng bạc",
        "linked_keys": ["silver_mirror_thermos"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn9_p136_starch_iodine",
        "grade": 9,
        "subject": "chemistry",
        "lesson_number": 30,
        "printed_page": 136,
        "caption": "KHTN 9 • Bài 30: Tinh bột và cellulose — Nhận biết hồ tinh bột bằng Iodine (I₂)",
        "linked_keys": ["exp_khtn9_starch_iodine", "starch_food_test"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    # --- VẬT LÍ (5 bài Lab 3D + 10 bài Thực tế) ---
    {
        "id": "khtn6_p152_spring_dynamometer",
        "grade": 6,
        "subject": "physics",
        "lesson_number": 42,
        "printed_page": 152,
        "caption": "KHTN 6 • Bài 42: Biến dạng của lò xo & Đo lực bằng lực kế",
        "linked_keys": ["spring_dynamometer", "market_hanging_scale", "motorbike_shock_absorber"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn7_p79_light_reflection",
        "grade": 7,
        "subject": "physics",
        "lesson_number": 16,
        "printed_page": 79,
        "caption": "KHTN 7 • Bài 16: Sự phản xạ ánh sáng — Định luật phản xạ ánh sáng",
        "linked_keys": ["light_reflection", "submarine_periscope", "car_blind_spot_mirror"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn8_p60_density",
        "grade": 8,
        "subject": "physics",
        "lesson_number": 14,
        "printed_page": 60,
        "caption": "KHTN 8 • Bài 14: Thực hành xác định khối lượng riêng (D = m / V)",
        "linked_keys": ["cargo_ship_river_sea"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn8_p74_archimedes",
        "grade": 8,
        "subject": "physics",
        "lesson_number": 17,
        "printed_page": 74,
        "caption": "KHTN 8 • Bài 17: Lực đẩy Archimedes (Fₐ = d · V)",
        "linked_keys": ["density_archimedes", "submarine_ballast"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn9_p54_ohm_law",
        "grade": 9,
        "subject": "physics",
        "lesson_number": 11,
        "printed_page": 54,
        "caption": "KHTN 9 • Bài 11: Điện trở. Định luật Ohm (I = U / R)",
        "linked_keys": ["ohm_circuit", "dimmer_fuse_overload"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn9_p62_parallel_circuit",
        "grade": 9,
        "subject": "physics",
        "lesson_number": 12,
        "printed_page": 62,
        "caption": "KHTN 9 • Bài 12: Đoạn mạch nối tiếp, song song & Mạng điện gia đình",
        "linked_keys": ["home_parallel_breaker"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn9_p26_refraction",
        "grade": 9,
        "subject": "physics",
        "lesson_number": 5,
        "printed_page": 26,
        "caption": "KHTN 9 • Bài 5: Khúc xạ ánh sáng (n₁·sin i = n₂·sin r)",
        "linked_keys": ["refraction_lens", "spearfishing_refraction"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
    {
        "id": "khtn9_p42_converging_lens",
        "grade": 9,
        "subject": "physics",
        "lesson_number": 8,
        "printed_page": 42,
        "caption": "KHTN 9 • Bài 8: Thấu kính — Thấu kính hội tụ, phân kì & ứng dụng kính lúp",
        "linked_keys": ["magnifying_glass_myopia"],
        "crop": (0.04, 0.05, 0.96, 0.94),
    },
]


def find_pdf_for_grade(grade: int) -> Path:
    target = unicodedata.normalize("NFC", f"Khoa học tự nhiên {grade}.pdf")
    for f in RAW_SGK_DIR.iterdir():
        if unicodedata.normalize("NFC", f.name) == target:
            return f
    raise FileNotFoundError(f"Không tìm thấy {target} trong {RAW_SGK_DIR}")


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    docs: dict[int, fitz.Document] = {}
    manifest: list[dict[str, object]] = []
    total_bytes = 0

    try:
        for grade in (6, 7, 8, 9):
            docs[grade] = fitz.open(find_pdf_for_grade(grade))

        for item in FIGURES_SPEC:
            grade = int(item["grade"])
            printed_page = int(item["printed_page"])
            pdf_index = printed_page  # page_offset = +1 => 0-indexed index = (printed_page + 1) - 1 = printed_page
            doc = docs[grade]
            if pdf_index >= len(doc):
                print(f"[SKIP] {item['id']}: pdf_index {pdf_index} out of range")
                continue

            page = doc[pdf_index]
            rect = page.rect
            x0, y0, x1, y1 = item["crop"]
            clip = fitz.Rect(
                rect.width * x0,
                rect.height * y0,
                rect.width * x1,
                rect.height * y1,
            )
            # Render at ~1.6x scale then constrain to max width 960px and WebP quality 80
            pix = page.get_pixmap(matrix=fitz.Matrix(1.65, 1.65), clip=clip, alpha=False)
            img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
            max_w = 960
            if img.width > max_w:
                ratio = max_w / float(img.width)
                img = img.resize((max_w, int(img.height * ratio)), Image.Resampling.LANCZOS)

            out_name = f"{item['id']}.webp"
            out_path = OUT_DIR / out_name
            img.save(out_path, format="WEBP", quality=78, method=6)
            size_bytes = out_path.stat().st_size
            total_bytes += size_bytes

            manifest.append(
                {
                    "id": item["id"],
                    "grade": grade,
                    "subject": item["subject"],
                    "lesson_number": item["lesson_number"],
                    "printed_page": printed_page,
                    "caption": item["caption"],
                    "linked_keys": item["linked_keys"],
                    "image_path": f"/sgk-figures/{out_name}",
                }
            )
    finally:
        for d in docs.values():
            d.close()

    manifest_path = OUT_DIR / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    total_mb = round(total_bytes / (1024 * 1024), 2)
    print(f"EXTRACTED_FIGURES: {len(manifest)}")
    print(f"TOTAL_WEBP_SIZE_MB: {total_mb} MB (target < 2.5 MB)")
    print(f"MANIFEST: {manifest_path}")


if __name__ == "__main__":
    main()
