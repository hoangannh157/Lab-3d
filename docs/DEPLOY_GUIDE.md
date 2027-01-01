# Hướng dẫn Deploy Công khai LabX 3D (Vercel + Render + Supabase)

> **Trạng thái tự động đã kiểm định trước khi Deploy:**
> - **Giai đoạn 1 (Local QA 10 vòng):** Đạt **10/10 PASS**, `0` lỗi runtime (`console.error=0`, `pageerror=0`, `HTTP>=400=0`, `WebGL lost=0`) — xem [qa_local_10_passes.md](./qa_local_10_passes.md).
> - **Bảo mật `.gitignore`:** Đã khóa chặt `backend/.env`, `web-app/.env.local`, `data-pipeline/raw_sgk/*.pdf` (145 MB), `data-pipeline/cache/`, `.chrome-bench-profile/`.
> - **Cấu hình chuẩn Production đã tạo sẵn:**
>   - `render.yaml` (Backend Python FastAPI, Singapore, `--workers 1`, healthcheck `/health`).
>   - `backend/app/main.py` (CORS cho `https://labx3d.vercel.app`, `https://*.vercel.app`, `https://localhost`, `capacitor://localhost`, `http://localhost`).
>   - `web-app/vercel.json` (SPA rewrite + cache `immutable` 1 năm cho 60 file MP3 & 22 hình SGK `.webp`).
>   - `web-app/public/manifest.webmanifest` + `web-app/public/favicon.svg` (PWA sẵn sàng cài lên điện thoại).
>   - **Vercel MCP (`hoangannh157`):** Đã kết nối xác thực thành công tới dự án **`labx3d`** (`prj_PuCDMOAImPk9vTkhaWp37vPwguVf`, domain `https://labx3d.vercel.app`).

---

## Bước 1 — Đẩy mã nguồn sạch lên GitHub (nếu chưa tạo repo)

Mở PowerShell tại `d:\labx-3d`:

```powershell
cd d:\labx-3d
git init
git branch -M main
git status
```

> **Kiểm tra bắt buộc trước khi commit:** Đảm bảo trong `git status` **KHÔNG** xuất hiện `backend/.env`, `web-app/.env.local`, `data-pipeline/raw_sgk/*.pdf` hay `.chrome-bench-profile/`.

Sau đó tạo 1 repo mới trên GitHub (ví dụ `https://github.com/hoangannh157/labx-3d.git`) rồi đẩy lên:

```powershell
git add .
git commit -m "Release LabX 3D v1.0 (KHTN 6-9, 360 Lab, Hybrid RAG, 20 RealWorld, Admin CMS)"
git remote add origin https://github.com/hoangannh157/labx-3d.git
git push -u origin main
```

---

## Bước 2 — Deploy Backend FastAPI lên Render (Singapore, Free Tier)

1. Đăng nhập [Render Dashboard](https://dashboard.render.com) → chọn **New +** → **Blueprint** (hoặc **Web Service**).
2. Kết nối repo `hoangannh157/labx-3d` — Render sẽ tự đọc file `render.yaml` ở thư mục gốc (`rootDir: backend`, `region: singapore`, `--workers 1`, `healthCheckPath: /health`).
3. Điền các biến môi trường bí mật (`sync: false`) copy từ `d:\labx-3d\backend\.env` của bạn:
   - `DATABASE_URL` *(Supabase Session Pooler port `5432`)*
   - `SUPABASE_URL`
   - `SUPABASE_KEY`
   - `SUPABASE_SECRET_KEY`
   - `GEMINI_API_KEYS` *(chuỗi 3 key cách nhau dấu phẩy)*
   - `ADMIN_SECRET` *(mã PIN đăng nhập trang Quản trị Admin CMS)*
   - `ADMIN_API_KEY` *(khóa xuất CSV analytics)*
   - `CORS_ORIGINS` = `https://labx3d.vercel.app,https://localhost,capacitor://localhost,http://localhost,http://localhost:5173`
4. Sau khi Deploy xong, mở thử `https://<ten-service-render>.onrender.com/health` xác nhận trả về `"status": "ok"`.

---

## Bước 3 — Deploy Frontend lên Vercel (`https://labx3d.vercel.app`)

Chọn 1 trong 2 cách:

### Cách A (Khuyên dùng — Auto-deploy qua GitHub trên Vercel Dashboard)
1. Mở project **`labx3d`** trên [Vercel Dashboard (team `hoangannh157`)](https://vercel.com/hoangannh157/labx3d/settings).
2. Kết nối Git Repository `hoangannh157/labx-3d`, đặt **Root Directory** = `web-app`, Framework = `Vite`.
3. Vào **Settings → Environment Variables** thêm:
   - `VITE_API_BASE_URL` = `https://<ten-service-render>.onrender.com`
4. Bấm **Deploy** → ứng dụng sẽ chạy công khai tại **`https://labx3d.vercel.app`**.

### Cách B (Deploy trực tiếp bằng Vercel CLI từ máy)
```powershell
vercel login
cd d:\labx-3d\web-app
vercel link --project labx3d --scope hoangannh157
vercel env add VITE_API_BASE_URL production
vercel --prod
```

---

## Bước 4 — Bàn giao URL để chạy tiếp Giai đoạn 3 & Giai đoạn 4

Sau khi có URL Backend Render thật (và/hoặc đã `vercel login`), hãy gửi lại cho tôi:
1. `PROD_WEB_URL` (mặc định `https://labx3d.vercel.app`)
2. `PROD_BACKEND_URL` (ví dụ `https://labx-3d-backend.onrender.com`)

Tôi sẽ lập tức chạy tiếp:
- **Giai đoạn 3:** Kiểm thử 10 vòng trên Production HTTPS (`docs/qa_prod_10_passes.md`).
- **Giai đoạn 4:** Build file `releases/LabX3D-debug.apk` (Capacitor + Gradle CLI) trỏ thẳng `PROD_BACKEND_URL`, chạy kiểm thử thật bằng Android CLI (`adb` / `emulator`) và chụp 4 ảnh màn hình Android.
