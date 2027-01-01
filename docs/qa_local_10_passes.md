# Báo cáo Kiểm thử Săn lỗi 10 Vòng — Local Dev

- **Target Web URL:** `http://127.0.0.1:5173`
- **Target API URL:** `http://127.0.0.1:8000`
- **WebGL GPU Renderer:** `ANGLE (NVIDIA, NVIDIA Quadro T2000 with Max-Q Design (0x00001FB8) Direct3D11 vs_5_0 ps_5_0, D3D11)`
- **Kết quả tổng:** **10 / 10 PASS**
- **Lỗi Runtime toàn cục:** `console.error=0`, `pageerror=0`, `HTTP>=400=0`, `mixed-content=0`, `WebGL lost=0`

| Vòng | Hạng mục kiểm thử | Thời gian | Trạng thái | Chi tiết |
| --- | --- | --- | --- | --- |
| Pass 1 | Hóa 3D — Thực hành SGK & Hình SGK | 5.75s | **PASS** | Tested 4 FSM bài + Đặt 3D + Đèn cồn + Hình SGK (960px) |
| Pass 2 | Hóa 3D — Tự do, An toàn & Hybrid RAG | 5.14s | **PASS** | Tier 1/2/3 OK (True), AI Giải thích SGK sạch Markdown/LaTeX |
| Pass 3 | Vật lí 3D — Đủ 5 bài KHTN 6–9 & SGK | 6.59s | **PASS** | Duyệt đủ 5/5 bài Vật lí 3D + Hình SGK (960px) + Giải thích SGK |
| Pass 4 | 20 bài Thực tế + 60 MP3 + 22 Hình SGK | 3.7s | **PASS** | MP3 HTTP 200: 60/60 | WebP HTTP 200: 22/22 | Lọc 4 lớp 6–9 OK | Guided 3 bước OK |
| Pass 5 | Chaos & Stress Test (15 lượt chuyển Tab) | 7.29s | **PASS** | WebGL lost=0, non-3D canvas=0, 3D canvas max=1 |
| Pass 6 | LabX Arena & Admin CMS Security | 5.78s | **PASS** | Arena (GLQBPT dọn sạch, P1>55đ) + Admin 401/400/CRUD OK |
| Pass 7 | Xuất báo cáo PDF A4 (Hóa & Lý) | 2.0s | **PASS** | Chem print=True, Phys print=True |
| Pass 8 | Responsive Desktop & Tablet (4 kích thước) | 1.56s | **PASS** | 1440x900:0px, 1366x768:0px, 1024x768:0px, 768x1024:0px |
| Pass 9 | Responsive Mobile 390×844 & Auto Low-spec | 2.96s | **PASS** | Auto Low-spec=True, overflow=0px, Drawer mở/đóng OK |
| Pass 10 | Offline Fallback + Full Test & Build Suite | 15.77s | **PASS** | Offline fallback OK + Vitest PASS + Python unittest PASS + Vite build 0 lỗi |
