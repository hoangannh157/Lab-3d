# Nghiệm thu ECC — Bài giảng Tương tác Tự chạy & Giọng đọc Tiếng Việt (`Ứng dụng Thực tế`)

## 1. Kết quả Kiểm định Kỹ thuật (100% PASS)

| Hạng mục kiểm định | Kết quả thực tế | Trạng thái |
| --- | --- | --- |
| **Gói giọng đọc Tiếng Việt (`edge-tts`)** | `vi-VN-HoaiMyNeural` — **60 file MP3** (`20 bài × 3 bước`) + `manifest.json`, tổng dung lượng **3.81 MB** (`< 10 MB`), HTTP `200` + fallback Web Speech API (`vi-VN`) | PASS |
| **Unit Tests (`Vitest`)** | **89 / 89 tests** xanh (4 test suites: `ruleEngine`, `physicsEngine`, `realWorldChemistry`, `realWorldPhysics`) | PASS |
| **TypeScript & Production Build** | `tsc -b && vite build` — **0 lỗi** (`811 ms`) | PASS |
| **Kiểm định trực quan Chrome GPU thật** | 5 ảnh chụp thật (`1366×768`) xác nhận hết lỗi mâu thuẫn CB, rõ mũi tên chiều sáng `Cá → Mắt`, rõ lực `P`/`Fₐ` tàu ngầm, lọc `Lớp 9` không trống màn hình phải | PASS |

---

## 2. Ảnh chụp Thực tế trên Chrome GPU (`NVIDIA Quadro T2000`)

````carousel
![Tàu ngầm — Bước 2 Cơ chế tự chạy có phụ đề đồng bộ, khoang dằn trong suốt và mũi tên lực P/Fa](C:/Users/Admin/.gemini/antigravity/brain/f2d5d5d9-3f2c-4e5d-a0cf-87996321a62c/screenshots_guided/01_submarine_step2_guided.png)
<!-- slide -->
![Mạng điện gia đình — Đồ vật trực quan (Bóng đèn LED sáng, Quạt điện quay, Ấm siêu tốc, Aptomat CB đang bật ON)](C:/Users/Admin/.gemini/antigravity/brain/f2d5d5d9-3f2c-4e5d-a0cf-87996321a62c/screenshots_guided/02_home_circuit_illustrated.png)
<!-- slide -->
![Mạng điện gia đình — Khi quá tải 8.52 A > 8.5 A: Cần gạt CB sập đỏ, toàn phòng Mất điện, hiện nút Gạt lại Aptomat (Reset CB)](C:/Users/Admin/.gemini/antigravity/brain/f2d5d5d9-3f2c-4e5d-a0cf-87996321a62c/screenshots_guided/02b_home_circuit_cb_tripped.png)
<!-- slide -->
![Đâm cá dưới hồ — Mũi tên đỏ chỉ chiều truyền ánh sáng từ Cá thật → Mặt nước → Mắt + Bước 3 Hoàn thành!](C:/Users/Admin/.gemini/antigravity/brain/f2d5d5d9-3f2c-4e5d-a0cf-87996321a62c/screenshots_guided/03_spearfishing_step3_challenge.png)
<!-- slide -->
![Bộ lọc Lớp 9 — Tự động chọn bài đầu tiên, cả danh sách trái lẫn mô phỏng phải đều hiển thị đầy đủ](C:/Users/Admin/.gemini/antigravity/brain/f2d5d5d9-3f2c-4e5d-a0cf-87996321a62c/screenshots_guided/04_grade9_filter_nonempty.png)
````

---

## 3. Tóm tắt các nâng cấp đã hoàn tất

1. **Bộ giọng đọc Tiếng Việt chuẩn sư phạm (`vi-VN-HoaiMyNeural`):**
   - Sinh tự động bởi [generate_realworld_audio.py](file:///d:/labx-3d/data-pipeline/generate_realworld_audio.py) vào `web-app/public/audio/realworld/<lesson_id>/step1_intro.mp3`, `step2_mechanism.mp3`, `step3_challenge.mp3` kèm [manifest.json](file:///d:/labx-3d/web-app/public/audio/realworld/manifest.json).
   - Tổng 60 file MP3 chỉ **3.81 MB** (trung bình ~63 KB/file), tự fallback sang Web Speech API (`vi-VN`) và luôn kèm thanh phụ đề đồng bộ trên sân khấu.
2. **Trình phát Bài giảng Tự chạy 3 bước → Tự dừng cho Học sinh làm ([GuidedLessonPlayer.tsx](file:///d:/labx-3d/web-app/src/components/ui/GuidedLessonPlayer.tsx)):**
   - Thanh điều khiển thống nhất ở đầu cả 20 bài (10 Hóa + 10 Lý): **`▶ Nghe giảng & Xem minh họa`** / **`⏸ Tạm dừng`**, **`🔊 Giọng đọc: Bật / Tắt`**, và 3 mốc **`1. Tình huống` → `2. Cơ chế tự chạy` → `3. Đến lượt em làm!`**.
   - Bước 1–2 tự chạy hoạt cảnh + phát giọng đọc + hiện phụ đề; Bước 3 tự dừng và bật khung nhiệm vụ tương tác → đổi sang huy hiệu xanh **`Hoàn thành!`** khi học sinh tự thao tác đạt mục tiêu.
3. **Nâng cấp hình vẽ & vá sạch 4 lỗi trực quan ([RealWorldPhysicsSims.tsx](file:///d:/labx-3d/web-app/src/components/ui/RealWorldPhysicsSims.tsx), [RealWorldHub.tsx](file:///d:/labx-3d/web-app/src/components/ui/RealWorldHub.tsx)):**
   - **Mạng điện gia đình & Aptomat CB:** Thay 4 ô xám bằng hình đồ vật thật (Đèn LED tỏa sáng, Quạt điện xoay cánh, Ấm siêu tốc có nước/hơi nước, Aptomat có cần gạt cơ & tia chớp quá tải); tách biệt trạng thái `cbTripped` với công tắc thiết bị + thêm nút **`Gạt lại Aptomat (Reset CB)`**, hết 100% mâu thuẫn `BẬT`/`TẮT`.
   - **Đâm cá dưới hồ (Khúc xạ):** Mũi tên đỏ rõ ràng chỉ chiều truyền ánh sáng từ **Con cá THẬT → mặt nước → Mắt người ngắm** kèm nhãn `Chiều ánh sáng: Cá → Mắt` tách thoáng, cùng hoạt ảnh mũi lao phóng trúng/trượt.
   - **Tàu ngầm bơm khoang dằn:** Mặt cắt khoang dằn có mực nước dâng/hạ, bọt khí nén sủi lên khi nổi, và cặp mũi tên lực `P` (đỏ) vs. `Fₐ` (xanh) tỉ lệ thực.
   - **3 lỗi nhỏ đã dọn sạch:** Lọc `Lớp 6/7/8/9` tự động chọn bài đầu tiên (không bao giờ trống cột phải); đổi `AI Giải thích` → `Giải thích SGK` trong [PhysicsWorkspace.tsx](file:///d:/labx-3d/web-app/src/components/ui/PhysicsWorkspace.tsx); sửa `CO₂` và `i' = 45°` không ngắt dòng trong [ArenaPanel.tsx](file:///d:/labx-3d/web-app/src/components/ui/ArenaPanel.tsx).
