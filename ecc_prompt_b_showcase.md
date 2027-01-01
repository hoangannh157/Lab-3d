# Nghiệm thu ECC — Prompt B (Hình đối chiếu SGK, Admin CMS Supabase & Tinh chỉnh Mobile)

## 1. Kết quả Kiểm định Kỹ thuật (100% PASS)

| Hạng mục kiểm định | Kết quả thực tế | Trạng thái |
| --- | --- | --- |
| **Gói hình đối chiếu SGK (`07_extract_sgk_figures.py`)** | Trích xuất **22 trang thí nghiệm cốt lõi** từ 4 file PDF KHTN 6–9 (KNTT) sang `.webp` (`max 960px`, `quality 78`), tổng dung lượng **1.77 MB** (`< 2.5 MB`) + `manifest.json` | PASS |
| **Modal đối chiếu SGK (`SgkReferenceModal.tsx`)** | Gắn tại Hóa học (`Thực hành SGK`), Vật lí 3D (5 bài) và `Ứng dụng Thực tế` (20 bài); zoom `100%–225%` + dòng ghi nguồn NXB Giáo dục Việt Nam đầy đủ | PASS |
| **Admin CMS Backend & Supabase (`admin.py`, `08_migrate_cms_tables.py`)** | Bảng `realworld_lessons` (16 cột + RLS) sẵn sàng trên Supabase; khóa `401 Unauthorized` theo header `X-Admin-Key` (`ADMIN_SECRET`); chặn `400 UNBALANCED_EQUATION` khi phương trình mất cân bằng; `GET /api/catalog/all` đồng bộ động | PASS |
| **Unit Tests (`Vitest` & Python `unittest`)** | `Vitest`: **89 / 89 tests** xanh; Python `unittest` (`test_admin_cms.py` + `test_engine.py` + `test_physics_engine.py` + `test_arena.py`): **12 / 12 tests** xanh (gồm test 401, test 400 `H2 + O2 -> H2O`, và CRUD Supabase + tự dọn sạch) | PASS |
| **TypeScript Build & Chrome GPU (`NVIDIA Quadro T2000`)** | `tsc -b && vite build`: **0 lỗi** (`920 ms`); Phòng Lab Vật lí 3D 360° đạt **60 FPS**; Mobile `390×844` đạt **0 px** tràn ngang, hết dính chữ pH & hết khoảng trống thừa SVG | PASS |

---

## 2. Ảnh chụp Thực tế trên Chrome GPU (`1366×768` & Mobile `390×844`)

````carousel
![Modal Đối chiếu SGK gốc — KHTN 8 trang 50 (.webp 960px sắc nét, hỗ trợ Zoom và ghi nguồn NXB Giáo dục Việt Nam)](C:/Users/Admin/.gemini/antigravity/brain/f2d5d5d9-3f2c-4e5d-a0cf-87996321a62c/screenshots_prompt_b/01_sgk_figure_modal.png)
<!-- slide -->
![Phòng Lab Vật lí 3D 360° (Bài Archimedes) — Tường gạch sáng, cân điện tử + bình chia độ + lực kế hiển thị đủ, nút Xem hình SGK (tr. 74), giữ cứng 60 FPS](C:/Users/Admin/.gemini/antigravity/brain/f2d5d5d9-3f2c-4e5d-a0cf-87996321a62c/screenshots_prompt_b/02_physics_room_360_diagonal.png)
<!-- slide -->
![Admin CMS Daylight — Tab 4 Quản lý Bài Ứng dụng Thực tế (3 khuôn tương tác, chọn 22 hình SGK / tải ảnh, lời giảng 3 bước có giọng đọc)](C:/Users/Admin/.gemini/antigravity/brain/f2d5d5d9-3f2c-4e5d-a0cf-87996321a62c/screenshots_prompt_b/03_admin_cms_realworld.png)
<!-- slide -->
![Admin CMS Daylight — Tab 2 Quy tắc Phản ứng với nút Kiểm tra cân bằng nguyên tử trực tiếp (Cu=1, H=2, Na=2, O=6, S=1)](C:/Users/Admin/.gemini/antigravity/brain/f2d5d5d9-3f2c-4e5d-a0cf-87996321a62c/screenshots_prompt_b/03b_admin_cms_rules_validator.png)
<!-- slide -->
![Mobile 390×844 — Bài Bón vôi khử chua đất: SVG vừa khít không còn khoảng trống thừa, 3 nhãn pH 4.0 (Chua) / 6.5–7.5 (Tốt) / > 9 (Kiềm) tách thoáng, 0 px tràn ngang](C:/Users/Admin/.gemini/antigravity/brain/f2d5d5d9-3f2c-4e5d-a0cf-87996321a62c/screenshots_prompt_b/04_mobile_390_soil_liming.png)
````
