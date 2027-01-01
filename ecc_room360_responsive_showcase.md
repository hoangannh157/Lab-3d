# Nghiệm thu ECC — Phòng Lab 3D 360°, Responsive Mobile/Tablet & Đồ họa Thực tế

## 1. Kết quả Kiểm định Kỹ thuật trên Chrome GPU thật (`NVIDIA Quadro T2000`)

| Hạng mục kiểm định | Kết quả thực tế | Trạng thái |
| --- | --- | --- |
| **Phòng Lab 3D 360° khép kín (`LabRoom3D.tsx`)** | Khép kín 4 tường + sàn gạch + trần LED + cửa sổ sáng + tủ kính + Bảng tuần hoàn + Nội quy an toàn; khóa góc `OrbitControls` (`minPolarAngle=0.22`, `maxPolarAngle=π/2-0.06`, `dist 2.2–6.6`, `enablePan=false`); giữ cứng **60 FPS** | PASS |
| **Custom Dropdown `Thực hành SGK` (`App.tsx`)** | Khoảng cách tới cụm nút Camera bên phải: **122 px** (0 chồng lấn), chữ tự ngắt dòng gọn, chuẩn hóa đủ chỉ số dưới (`CuSO₄`, `CaCO₃`, `CO₂`, `H₂O₂`, `MnO₂`, `AgNO₃`, `I₂`) | PASS |
| **Responsive `RealWorldHub.tsx`** | Tràn ngang: Desktop `1366×768` = **0 px**, Tablet `768×1024` = **0 px**, Mobile `390×844` = **0 px**; Mobile/Tablet dùng Drawer trượt mở từ nút **`☰ Danh sách 20 bài (Lọc)`** và tự đóng sau khi chọn bài | PASS |
| **Đồ họa mới `Oxy già H₂O₂` & `Tráng bạc ruột phích`** | Cẳng tay có vết trầy + bông y tế + chai `H₂O₂ 3%` nhỏ bọt `O₂` trắng vs mặt bàn gạch men sáng; ruột phích 2 lớp thủy tinh chân không ngâm khay nước nóng `68 °C` phủ gương bạc sáng bóng | PASS |
| **Unit Tests & Build** | `Vitest`: **89 / 89 tests** xanh (`285 ms`); `tsc -b && vite build`: **0 lỗi** (`829 ms`) | PASS |

---

## 2. Ảnh chụp Thực tế trên Chrome GPU (`1366×768` & Mobile `390×844`)

````carousel
![Góc xoay chéo Phòng Lab 3D 360° — Tường gạch sáng, kệ kính, sàn lát gạch, bàn vững chắc, giữ cứng 60 FPS](C:/Users/Admin/.gemini/antigravity/brain/f2d5d5d9-3f2c-4e5d-a0cf-87996321a62c/screenshots_room_responsive/01_lab_room_360_diagonal.png)
<!-- slide -->
![Custom Dropdown Thực hành SGK mở ra gọn trong hộp chứa (cách cụm Camera 122 px), thấy Bảng tuần hoàn & Biển nội quy sau tường](C:/Users/Admin/.gemini/antigravity/brain/f2d5d5d9-3f2c-4e5d-a0cf-87996321a62c/screenshots_room_responsive/02_sgk_dropdown_no_overlap.png)
<!-- slide -->
![Bài #8 Oxy già H₂O₂ & Xúc tác — Cẳng tay vết trầy + chai H₂O₂ 3% sủi bọt trắng O₂ (Enzyme Catalase) vs mặt bàn gạch men sáng](C:/Users/Admin/.gemini/antigravity/brain/f2d5d5d9-3f2c-4e5d-a0cf-87996321a62c/screenshots_room_responsive/03_h2o2_wound_illustrated.png)
<!-- slide -->
![Bài #6 Tráng bạc ruột phích — Bình phích 2 lớp thủy tinh ngâm khay nước nóng 68 °C, phủ gương bạc phản xạ nhiệt](C:/Users/Admin/.gemini/antigravity/brain/f2d5d5d9-3f2c-4e5d-a0cf-87996321a62c/screenshots_room_responsive/03b_silver_mirror_illustrated.png)
<!-- slide -->
![Mobile 390×844 — Ứng dụng Thực tế hiển thị trọn vẹn bài giảng 100% bề rộng, nút Danh sách 20 bài (Lọc), 0 px tràn ngang](C:/Users/Admin/.gemini/antigravity/brain/f2d5d5d9-3f2c-4e5d-a0cf-87996321a62c/screenshots_room_responsive/04_mobile_390_realworld.png)
````
