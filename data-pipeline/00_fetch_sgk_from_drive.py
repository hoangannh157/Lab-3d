from __future__ import annotations

import json
import shutil
import subprocess
import sys
import unicodedata
from pathlib import Path
from typing import Any

import fitz  # PyMuPDF

ROOT_FOLDER_ID = "1ziRKswZDangGFCXEl39vouV0vWpBk_A9"
TARGET_FOLDERS = {
    6: ("Lop_6", "Khoa học tự nhiên 6.pdf"),
    7: ("Lop_7", "Khoa học tự nhiên 7.pdf"),
    8: ("Lop_8", "Khoa học tự nhiên 8.pdf"),
    9: ("Lop_9", "Khoa học tự nhiên 9.pdf"),
}

PIPELINE_DIR = Path(__file__).resolve().parent
RAW_SGK_DIR = PIPELINE_DIR / "raw_sgk"


def nfc(text: str) -> str:
    return unicodedata.normalize("NFC", text).strip()


def run_gdrive_json(args: list[str]) -> Any:
    gdrive_bin = shutil.which("gdrive") or "gdrive"
    proc = subprocess.run(
        [gdrive_bin, *args, "--json"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    return json.loads(proc.stdout)


def validate_existing_only() -> bool:
    """Kiểm tra nhanh nếu cả 4 file PDF đã có sẵn & hợp lệ trong raw_sgk."""
    for _grade, (_sub, fname) in TARGET_FOLDERS.items():
        p = RAW_SGK_DIR / nfc(fname)
        if not p.exists():
            return False
        ok, _, _, _ = validate_pdf(p)
        if not ok:
            return False
    return True


def validate_pdf(path: Path) -> tuple[bool, int, float, str]:
    size_mb = path.stat().st_size / (1024 * 1024)
    # Kiểm tra chữ ký đầu file PDF (chặn trang HTML báo lỗi của Drive)
    with path.open("rb") as fh:
        header = fh.read(8)
    if not header.startswith(b"%PDF-"):
        return False, 0, size_mb, f"Không phải file PDF hợp lệ (header={header!r})"
    try:
        doc = fitz.open(path)
        page_count = len(doc)
        doc.close()
        if page_count < 50:
            return False, page_count, size_mb, f"Số trang bất thường ({page_count})"
        return True, page_count, size_mb, "OK"
    except Exception as exc:
        return False, 0, size_mb, f"Lỗi mở bằng PyMuPDF: {type(exc).__name__}"


def main() -> int:
    RAW_SGK_DIR.mkdir(parents=True, exist_ok=True)
    folder_map: dict[str, str] = {}
    if not validate_existing_only():
        print(f"[DRIVE] Đọc danh sách thư mục con từ folder gốc {ROOT_FOLDER_ID}...")
        root_items = run_gdrive_json(["readonly", "ls", ROOT_FOLDER_ID])
        folder_map = {
            nfc(item["name"]): item["id"]
            for item in root_items
            if item.get("mimeType") == "application/vnd.google-apps.folder"
        }

    summary: list[dict[str, Any]] = []
    all_ok = True

    for grade, (subfolder_name, target_filename_raw) in TARGET_FOLDERS.items():
        target_filename = nfc(target_filename_raw)
        dest_path = RAW_SGK_DIR / target_filename

        # Nếu file đã tồn tại và hợp lệ thì bỏ qua tải lại
        if dest_path.exists():
            ok, pages, size_mb, msg = validate_pdf(dest_path)
            if ok:
                print(f"[SKIP] KHTN {grade}: đã có sẵn & hợp lệ ({pages} trang, {size_mb:.2f} MB) -> {dest_path.name}")
                summary.append({"grade": grade, "file": dest_path.name, "pages": pages, "size_mb": round(size_mb, 2), "status": "OK"})
                continue

        folder_id = folder_map.get(nfc(subfolder_name))
        if not folder_id:
            print(f"[ERROR] Không tìm thấy thư mục con '{subfolder_name}' trong Drive gốc.")
            all_ok = False
            continue

        print(f"[LIST] Quét riêng thư mục {subfolder_name} ({folder_id})...")
        sub_items = run_gdrive_json(["readonly", "ls", folder_id])

        # So khớp chính xác sau khi chuẩn hóa NFC
        matched = None
        for item in sub_items:
            name_nfc = nfc(item.get("name", ""))
            if name_nfc.lower() == target_filename.lower():
                matched = item
                break
        if matched is None:
            # Fallback so khớp chứa "khoa học tự nhiên" + số lớp + ".pdf"
            for item in sub_items:
                name_nfc = nfc(item.get("name", "")).lower()
                if "khoa học tự nhiên" in name_nfc and str(grade) in name_nfc and name_nfc.endswith(".pdf"):
                    matched = item
                    break

        if not matched:
            print(f"[ERROR] Không tìm thấy '{target_filename}' trong {subfolder_name}.")
            all_ok = False
            continue

        file_id = matched["id"]
        print(f"[DOWNLOAD] {subfolder_name}/{nfc(matched['name'])} (id={file_id}) -> {dest_path.name}")
        subprocess.run(
            ["gdrive", "readonly", "download", file_id, "--out", str(dest_path)],
            check=True,
        )

        ok, pages, size_mb, msg = validate_pdf(dest_path)
        if not ok:
            print(f"[FAIL] {dest_path.name}: {msg}")
            all_ok = False
        else:
            print(f"[VERIFIED] KHTN {grade}: {pages} trang | {size_mb:.2f} MB | {msg}")
        summary.append(
            {
                "grade": grade,
                "file": dest_path.name,
                "pages": pages,
                "size_mb": round(size_mb, 2),
                "status": "OK" if ok else msg,
            }
        )

    print("\n=== TỔNG HỢP KIỂM ĐỊNH 4 FILE PDF SGK KHTN 6–9 ===")
    for row in summary:
        print(
            f"  - KHTN {row['grade']}: {row['file']:<26s} | {row['pages']:3d} trang | "
            f"{row['size_mb']:6.2f} MB | [{row['status']}]"
        )
    return 0 if all_ok and len(summary) == 4 else 1


if __name__ == "__main__":
    sys.exit(main())
