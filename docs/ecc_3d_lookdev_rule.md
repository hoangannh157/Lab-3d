# ECC 3D Look-Dev Rule — Tiêu Chuẩn Thẩm Mỹ & Kỹ Thuật LabX 3D (KHTN 6–9)

Tài liệu khóa cứng 5 tiêu chuẩn Look-Dev bắt buộc theo tinh thần **Spec-first + Verification Loop + Visual Inspection** cho toàn bộ cảnh 3D (Hóa học & Vật lí) và giao diện LabX 3D.

---

## 1. Ánh sáng & Chiều sâu Studio (mục tiêu 60 FPS trên GPU thật)
- Bật `THREE.ACESFilmicToneMapping` trên `<Canvas>` ở cả phòng Lab Hóa học và Vật lí.
- Bổ sung `<ContactShadows>` mềm ngay sát mặt bàn (`y ≈ 0.002`) ở chế độ `high` để mọi dụng cụ bám chắc xuống mặt gỗ, không bị cảm giác lơ lửng.
- Hệ đèn 3 điểm chuẩn Studio:
  - **Key Light** ấm nhẹ (`#fff8eb`) tạo khối chính và bóng đổ mềm.
  - **Fill Light** mát nhẹ (`#dbeafe`) làm dịu vùng tối.
  - **Rim Light** chiếu ngược từ phía sau-trên (`#e0f2fe`) tạo đường viền sáng tách thủy tinh và kim loại khỏi phông nền.
- Phông nền phòng thí nghiệm có chiều sâu thực (tường gạch, kệ tủ/dụng cụ nền, sương mờ nhẹ `fog`), tránh mảng nền phẳng đơn điệu.

## 2. Vật liệu PBR sắc nét (Chống mờ đục như nhựa xám)
- **Thủy tinh (cốc, ống nghiệm, bình chia độ):** Trong sáng với `roughness: 0.04–0.06`, `ior: 1.48–1.52`, điểm phản xạ môi trường sắc nét (từ procedural `<Lightformer>`), viền miệng ly rõ và mặt thoáng chất lỏng có vòng **meniscus** nhẹ.
- **Kết tủa đáy cốc:** Không dùng một khối tròn lì đơn điệu; kết hợp lớp lắng hữu cơ/gợn bề mặt và cụm hạt tinh thể `InstancedMesh` bám đáy tự nhiên.
- **Kim loại (giá đỡ, quả nặng, cọc nối, khóa K):** `metalness: 0.75–0.9`, `roughness: 0.20–0.28`.
- **Phần tử phát sáng (lửa đèn cồn, bóng đèn Ohm, tia laser):** Có lõi dây tóc/tia phát sáng mạnh (`emissiveIntensity`) kèm quầng sáng halo mềm.

## 3. Hình khối vát cạnh & Chi tiết cơ khí
- Thay thế các khối hộp cạnh sắc cho thiết bị đo (`Cân điện tử`, `Nguồn DC`, `Ampe kế`, `Vôn kế`, `Lực kế`) bằng `RoundedBox` (từ `@react-three/drei`, `radius >= 0.03`, `smoothness: 4`).
- Bổ sung viền bezel mặt đồng hồ/LCD, núm vặn điều chỉnh, cọc cắm dây màu đỏ (`+`) / đen (`-`).
- Dây nối mạch điện **bắt buộc uốn cong mềm** bằng `THREE.TubeGeometry` theo `THREE.CatmullRomCurve3` (cấm dựng dây mạch bằng thanh hộp thẳng cứng).

## 4. Cấm giao cắt vật thể & Cấm ký tự thô
- Vị trí đặt chai lọ 3D (`ReagentContainers`) phải có khoảng đệm rõ ràng, tuyệt đối **KHÔNG** đè hoặc giao cắt với khay giấy quỳ tím, nhiệt kế điện tử, giá ống nghiệm hay cạnh ngoài của sidebar 2D.
- Mọi nhãn trên **UI 2D lẫn CanvasTexture 3D** tuyệt đối **KHÔNG** hiển thị dấu gạch dưới thô (`R_b`, `F_A`, `i_th`); phải dùng chỉ số chuẩn (`R<sub>b</sub>`, `Fₐ`, `iₜₕ`).
- Mọi màn hình LCD 3D (`Cân điện tử`, `Lực kế`, `Nguồn DC`) phải căn lề an toàn bên trong bezel, không cắt chữ ở biên trên/dưới.

## 5. Tối ưu GPU theo Tab & Kiểm định bằng chứng thật
- Khi chuyển sang tab **`Đấu trường Arena`**, phải **UNMOUNT hoàn toàn `<Canvas>` 3D**, dừng vòng `requestAnimationFrame` đếm FPS và ẩn badge FPS trên TopBar.
- Không cấp phát `new THREE.*` trong `useFrame`.
- **Quy tắc ECC Verification Loop:** Mọi đợt chỉnh sửa UI/3D chỉ được báo **PASS** sau khi vượt qua `npm test`, `npm run build` (0 lỗi TypeScript) và kiểm định bằng ảnh chụp thực tế xác nhận không còn lỗi hiển thị.
