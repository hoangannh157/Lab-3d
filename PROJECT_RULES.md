# QUY TẮC BẮT BUỘC DỰ ÁN LABX 3D (KHTN 6–9 GDPT 2018)

## 1. Phạm vi & Ngôn ngữ hóa học
- Chỉ triển khai mạch "Chất và sự biến đổi của chất" (Hóa học KHTN 6–9).
- BẮT BUỘC dùng danh pháp IUPAC theo GDPT 2018: acid, base, oxide, copper(II) sulfate, sodium hydroxide... Cấm dùng "axit", "bazơ", "oxit", "đồng sunfat".
- Hiển thị công thức hóa học bằng KaTeX + mhchem (`\ce{...}`), không viết chỉ số dưới bằng chữ thường sai định dạng.

## 2. Kiến trúc Online-first & Phân lớp 3 khối độc lập
- **Frontend (`web-app/`):** React + Vite + TypeScript + React Three Fiber + Tailwind CSS, triển khai công khai (Vercel). Mở thẳng **Guest Mode** bằng `anonymous_session_id` (không ép đăng nhập ở màn hình đầu).
- **Backend API (`backend/`):** Python FastAPI chịu trách nhiệm chạy Deterministic Rule Engine 3 tầng, Hybrid RAG tra cứu SGK, giấu API Key AI, Rate Limiting và ghi nhận dữ liệu thực nghiệm.
- **Database (`database/schema.sql`):** PostgreSQL + `pgvector` (Supabase) gồm 6 nhóm bảng cốt lõi (`chemicals`, `reaction_rules`, `experiments`, `sgk_chunks`, `experiment_logs`, `ai_explanations_cache` & `unmapped_queries`).
- **Phòng thủ độ trễ & Cold-start:** Frontend tải sẵn gói catalog (`GET /api/catalog` kèm fallback cục bộ) để hiệu ứng 3D phản hồi tức thì (~0 ms), không khựng chờ mạng; việc ghi log, chấm điểm FSM và gọi AI giải thích chạy bất đồng bộ qua Backend.
- **Bảo mật & Quyền riêng tư học sinh THCS:** Tuyệt đối không lưu PII (họ tên thật, email, ngày sinh). Chỉ dùng mã ẩn danh (vd: `HS8A1_01`). Khóa API AI tuyệt đối ở Backend, bật Rate Limiting, AI response cache (`ai_explanations_cache`), Row Level Security (RLS) và xác thực quyền giáo viên/admin cho `/api/analytics/export`.

## 3. Kiến trúc chống bịa hóa học (Cực kỳ quan trọng)
- TUYỆT ĐỐI KHÔNG gọi LLM/AI để tính kết quả phản ứng hay sinh tham số hiệu ứng 3D trực tiếp.
- Mọi hiện tượng 3D (màu dung dịch, bọt khí, kết tủa, nhiệt độ) PHẢI đến từ Deterministic Rule Engine (Tầng 1: JSON/DB chuẩn SGK, Tầng 2: Luật ion tổng quát).
- Tầng 3 (ngoài phạm vi): Khóa hiệu ứng 3D ở trạng thái trung tính, hiện cảnh báo "Ngoài phạm vi mô phỏng kiểm chứng" và ghi nhận vào `unmapped_queries`.
- Các hiện tượng vật lý (như Coca-Cola + Mentos) phải gắn `kind = "physical"`, không sinh phương trình hóa học.

## 4. Tối ưu đồ họa 3D cho máy học sinh (WebGL / React Three Fiber)
- TUYỆT ĐỐI KHÔNG khởi tạo `new THREE.Vector3()`, `Geometry`, `Material`, `Matrix4`, `Object3D` bên trong `useFrame`. Khởi tạo ngoài vòng lặp và tái sử dụng.
- Bọt khí và hạt kết tủa BẮT BUỘC dùng `THREE.InstancedMesh` (tối đa 1 Draw Call cho mỗi loại hạt).
- Cốc thủy tinh và ống nghiệm dựng bằng `THREE.LatheGeometry` đồng trục với lớp chất lỏng bên trong để điều khiển mực nước và kết tủa mượt.
- Hỗ trợ 2 chế độ đồ họa: `high` (kính truyền sáng PBR + Environment map nhẹ) và `low` (MeshStandardMaterial/MeshPhysicalMaterial tối giản, tắt shadows mềm) để chạy mượt trên máy không có GPU rời.

## 5. Hợp đồng dữ liệu & Kiểm thử
- Mọi module 3D, UI và Engine phải import kiểu từ `src/types/lab.ts`. Không tự ý đổi tên trường dữ liệu.
- Mọi thay đổi trong `web-app/src/engine/` phải chạy qua bộ unit test `Vitest` xanh 100%, và mọi thay đổi trong `backend/app/engine/` phải đạt 100% kiểm thử tự động.
