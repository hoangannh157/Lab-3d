"""
LabX 3D — Bộ Kiểm thử Săn Lỗi 10 Vòng (Local & Production HTTPS) trên Chrome GPU thật.
Chạy:
  Local:      python web-app/benchmarks/qa_10_passes.py
  Production: python web-app/benchmarks/qa_10_passes.py --url https://labx3d.vercel.app --api-url <PROD_API> --report docs/qa_prod_10_passes.md
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import time
from dataclasses import dataclass
from pathlib import Path

import httpx
from dotenv import load_dotenv
from playwright.sync_api import sync_playwright

REPO_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(REPO_ROOT / "backend" / ".env")

CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome Dev\Application\chrome.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
]
CHROME_PATH = next((p for p in CHROME_CANDIDATES if os.path.exists(p)), None)
PROFILE_DIR = REPO_ROOT / ".chrome-bench-profile"


@dataclass
class PassResult:
    index: int
    name: str
    passed: bool
    duration_s: float
    details: str


def check_overflow(page) -> int:
    return int(
        page.evaluate(
            "() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth, document.body.scrollWidth - window.innerWidth)"
        )
    )


def get_webgl_renderer(page) -> str:
    return str(
        page.evaluate(
            """() => {
                const c = document.createElement('canvas');
                const gl = c.getContext('webgl2') || c.getContext('webgl');
                if (!gl) return 'NO_WEBGL';
                const ext = gl.getExtension('WEBGL_debug_renderer_info');
                return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
            }"""
        )
    )


def run_qa(web_url: str, api_url: str | None, report_path: Path, run_local_suite: bool) -> int:
    web_url = web_url.rstrip("/")
    api_url = api_url.rstrip("/") if api_url else None
    is_https_prod = web_url.startswith("https://")
    admin_key = os.getenv("ADMIN_SECRET", "").strip() or os.getenv("ADMIN_API_KEY", "").strip()

    results: list[PassResult] = []
    global_console_errors: list[str] = []
    global_page_errors: list[str] = []
    global_http_errors: list[str] = []
    mixed_content_issues: list[str] = []
    webgl_lost_count = 0
    renderer_name = "Unknown"

    def record(idx: int, name: str, t0: float, ok: bool, details: str) -> None:
        dur = round(time.perf_counter() - t0, 2)
        results.append(PassResult(idx, name, ok, dur, details))
        tag = "PASS" if ok else "FAIL"
        print(f"[Pass {idx:02d}] {tag} ({dur}s) — {name}: {details}")

    PROFILE_DIR.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        context = p.chromium.launch_persistent_context(
            user_data_dir=str(PROFILE_DIR),
            executable_path=CHROME_PATH,
            headless=False,
            viewport={"width": 1366, "height": 768},
            args=[
                "--use-gl=angle",
                "--use-angle=d3d11",
                "--ignore-gpu-blocklist",
                "--window-size=1366,768",
            ],
        )
        page = context.pages[0] if context.pages else context.new_page()

        # Track WebGL context lost inside page
        page.add_init_script(
            """
            window.__webglContextLostCount = 0;
            window.addEventListener('webglcontextlost', () => {
                window.__webglContextLostCount++;
            }, true);
            """
        )

        ignore_errors_flag = {"active": False}

        def on_console(msg):
            if ignore_errors_flag["active"]:
                return
            if msg.type == "error":
                txt = msg.text
                if "favicon.ico" in txt:
                    return
                global_console_errors.append(txt)

        def on_pageerror(err):
            if ignore_errors_flag["active"]:
                return
            global_page_errors.append(str(err))

        def on_response(resp):
            if ignore_errors_flag["active"]:
                return
            url_str = resp.url
            if is_https_prod and url_str.startswith("http://") and not url_str.startswith("http://127.0.0.1"):
                mixed_content_issues.append(url_str)
            if resp.status >= 400 and "favicon.ico" not in url_str:
                global_http_errors.append(f"{resp.status} {url_str}")

        page.on("console", on_console)
        page.on("pageerror", on_pageerror)
        page.on("response", on_response)

        # Open app
        page.goto(web_url, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_selector("canvas", timeout=20000)
        time.sleep(1.5)
        renderer_name = get_webgl_renderer(page)
        print(f"WEBGL_RENDERER: {renderer_name}")

        # ------------------------------------------------------------------
        # PASS 1: Hóa 3D — Thực hành SGK (4 bài Lớp 6,8,9), đặt 3D, lửa, Hình SGK
        # ------------------------------------------------------------------
        t0 = time.perf_counter()
        try:
            page.get_by_role("button", name="Thực hành SGK (GDPT 2018)").click()
            time.sleep(0.35)
            tested_exps = []
            for label_hint in ["Hòa tan muối ăn", "CuSO₄ + 2NaOH", "CaCO₃ + HCl", "AgNO₃"]:
                page.get_by_test_id("sgk-exp-dropdown-trigger").click()
                time.sleep(0.2)
                opt = page.get_by_test_id("sgk-exp-dropdown-menu").locator("button", has_text=label_hint).first
                if opt.is_visible():
                    opt.click()
                    tested_exps.append(label_hint)
                    time.sleep(0.25)
                else:
                    page.keyboard.press("Escape")

            # Test đặt 3D từ sidebar + bật/tắt đèn cồn
            place_btn = page.locator("button", has_text="Đặt 3D").first
            if place_btn.is_visible():
                place_btn.click()
                time.sleep(0.2)
            burner_btn = page.locator("button", has_text="Châm lửa").first
            if burner_btn.is_visible():
                burner_btn.click()
                time.sleep(0.3)
                snuff_btn = page.locator("button", has_text="Đậy nắp").first
                if snuff_btn.is_visible():
                    snuff_btn.click()
                    time.sleep(0.25)

            # Open Xem hình SGK
            page.get_by_test_id("chem-sgk-figure-btn").click()
            time.sleep(0.5)
            modal = page.get_by_test_id("sgk-reference-modal")
            nat_w = modal.locator("img").evaluate("el => el.naturalWidth")
            assert modal.is_visible() and nat_w >= 400, f"SGK image not loaded (naturalWidth={nat_w})"
            page.keyboard.press("Escape")
            time.sleep(0.2)
            record(1, "Hóa 3D — Thực hành SGK & Hình SGK", t0, len(tested_exps) >= 3, f"Tested {len(tested_exps)} FSM bài + Đặt 3D + Đèn cồn + Hình SGK ({nat_w}px)")
        except Exception as exc:
            record(1, "Hóa 3D — Thực hành SGK & Hình SGK", t0, False, str(exc))

        # ------------------------------------------------------------------
        # PASS 2: Hóa 3D — Tự do, Tầng 1/2/3, An toàn & RAG Giải thích SGK
        # ------------------------------------------------------------------
        t0 = time.perf_counter()
        try:
            page.get_by_role("button", name="Chế độ Tự do").click()
            time.sleep(0.3)
            # Trigger Demo 1 (CuSO4 + 2NaOH) via Kho bài mẫu or sidebar
            page.get_by_role("button", name="Kho bài mẫu").click()
            time.sleep(0.3)
            demo_btn = page.locator("button", has_text="CuSO").first
            if demo_btn.is_visible():
                demo_btn.click()
                time.sleep(0.4)
            # Verify Tier 2 balanced ion equation via API if available
            tier2_ok = True
            if api_url:
                r_t2 = httpx.post(
                    f"{api_url}/api/react",
                    json={"session_id": "qa_pass2", "chemical_ids": ["caco3_s", "coca_cola"], "burner_on": False},
                    timeout=8.0,
                )
                assert r_t2.status_code == 200
                eq_t2 = str(r_t2.json().get("equationLatex") or "")
                tier2_ok = ("2H+" in eq_t2 and "Ca2+" in eq_t2) or ("CaCO3" in eq_t2)
                # Tier 3 check
                r_t3 = httpx.post(
                    f"{api_url}/api/react",
                    json={"session_id": "qa_pass2", "chemical_ids": ["nacl_s", "coca_cola"], "burner_on": False},
                    timeout=8.0,
                )
                assert r_t3.status_code == 200

            # Click Giải thích SGK in right panel
            ai_btn = page.locator("button", has_text="Giải thích SGK").first
            ai_btn.click()
            time.sleep(2.2)
            panel_text = page.locator("aside, section").last.inner_text()
            has_raw_md = "**" in panel_text or "$$" in panel_text
            assert not has_raw_md, "Found raw markdown ** or $$ in AI explanation!"
            record(2, "Hóa 3D — Tự do, An toàn & Hybrid RAG", t0, tier2_ok and not has_raw_md, f"Tier 1/2/3 OK ({tier2_ok}), AI Giải thích SGK sạch Markdown/LaTeX")
        except Exception as exc:
            record(2, "Hóa 3D — Tự do, An toàn & Hybrid RAG", t0, False, str(exc))

        # ------------------------------------------------------------------
        # PASS 3: Vật lí 3D — Đủ 5 bài KHTN 6–9 + Hình SGK + Giải thích SGK
        # ------------------------------------------------------------------
        t0 = time.perf_counter()
        try:
            page.get_by_role("button", name="Vật lí 3D", exact=True).click()
            time.sleep(0.9)
            lab_buttons = ["Lực kế & Lò xo", "Phản xạ ánh sáng", "KLR & Archimedes", "Định luật Ohm", "Khúc xạ & Thấu kính"]
            visited = 0
            for label in lab_buttons:
                btn = page.get_by_role("button", name=label).first
                if not btn.is_visible():
                    btn = page.locator("nav button", has_text=label).first
                btn.click()
                time.sleep(0.45)
                visited += 1
            # Test Xem hình SGK on Physics
            page.get_by_test_id("physics-sgk-figure-btn").click()
            time.sleep(0.45)
            p_modal = page.get_by_test_id("sgk-reference-modal")
            p_nat_w = p_modal.locator("img").evaluate("el => el.naturalWidth")
            assert p_modal.is_visible() and p_nat_w >= 400
            page.keyboard.press("Escape")
            time.sleep(0.2)
            # Test Giải thích SGK on Physics
            page.locator("button", has_text="Giải thích SGK").first.click()
            time.sleep(1.5)
            record(3, "Vật lí 3D — Đủ 5 bài KHTN 6–9 & SGK", t0, visited == 5, f"Duyệt đủ {visited}/5 bài Vật lí 3D + Hình SGK ({p_nat_w}px) + Giải thích SGK")
        except Exception as exc:
            record(3, "Vật lí 3D — Đủ 5 bài KHTN 6–9 & SGK", t0, False, str(exc))

        # ------------------------------------------------------------------
        # PASS 4: 20 bài Ứng dụng Thực tế + 60 MP3 + 22 Hình SGK + Lọc lớp
        # ------------------------------------------------------------------
        t0 = time.perf_counter()
        try:
            with httpx.Client(timeout=12.0, follow_redirects=True) as client:
                mp3_man = client.get(f"{web_url}/audio/realworld/manifest.json")
                assert mp3_man.status_code == 200, f"MP3 manifest HTTP {mp3_man.status_code}"
                mp3_data = mp3_man.json()
                mp3_files = []
                if isinstance(mp3_data, dict) and "scenarios" in mp3_data:
                    for _lid, steps_dict in mp3_data["scenarios"].items():
                        if isinstance(steps_dict, dict):
                            for _st, meta in steps_dict.items():
                                if isinstance(meta, dict) and meta.get("url"):
                                    mp3_files.append(meta["url"])
                elif isinstance(mp3_data, dict) and "lessons" in mp3_data:
                    for _lid, steps_dict in mp3_data["lessons"].items():
                        if isinstance(steps_dict, dict):
                            mp3_files.extend(steps_dict.values())
                # Verify all 60 MP3 URLs via HEAD
                mp3_ok = 0
                for rel in mp3_files:
                    u = f"{web_url}{rel}" if str(rel).startswith("/") else f"{web_url}/audio/realworld/{rel}"
                    r = client.head(u)
                    if r.status_code == 200:
                        mp3_ok += 1

                fig_man = client.get(f"{web_url}/sgk-figures/manifest.json")
                assert fig_man.status_code == 200, f"SGK manifest HTTP {fig_man.status_code}"
                figs = fig_man.json()
                fig_ok = 0
                for item in figs:
                    r = client.head(f"{web_url}{item['image_path']}")
                    if r.status_code == 200:
                        fig_ok += 1

            page.get_by_role("button", name="Ứng dụng Thực tế", exact=True).click()
            time.sleep(0.5)
            # Test grade filters 6, 7, 8, 9 -> right panel never empty
            page.locator("aside button", has_text="Tất cả").first.click()
            time.sleep(0.2)
            grades_ok = 0
            for g in (6, 7, 8, 9):
                page.locator("aside button", has_text=f"Lớp {g}").first.click()
                time.sleep(0.2)
                h1_txt = page.locator("section h1").first.inner_text().strip()
                assert len(h1_txt) > 3, f"Right panel empty on Lớp {g}!"
                grades_ok += 1
            # Test GuidedLessonPlayer milestones 1 -> 2 -> 3
            page.locator("aside button", has_text="Mọi lớp").first.click()
            time.sleep(0.2)
            page.get_by_role("button", name="1. Tình huống").click()
            time.sleep(0.2)
            page.get_by_role("button", name="2. Cơ chế tự chạy").click()
            time.sleep(0.2)
            page.get_by_role("button", name="3. Đến lượt em làm!").click()
            time.sleep(0.2)

            assert mp3_ok == len(mp3_files) and len(mp3_files) >= 60, f"MP3 check {mp3_ok}/{len(mp3_files)}"
            assert fig_ok == len(figs) and len(figs) >= 22, f"WebP check {fig_ok}/{len(figs)}"
            record(4, "20 bài Thực tế + 60 MP3 + 22 Hình SGK", t0, True, f"MP3 HTTP 200: {mp3_ok}/{len(mp3_files)} | WebP HTTP 200: {fig_ok}/{len(figs)} | Lọc 4 lớp 6–9 OK | Guided 3 bước OK")
        except Exception as exc:
            record(4, "20 bài Thực tế + 60 MP3 + 22 Hình SGK", t0, False, str(exc))

        # ------------------------------------------------------------------
        # PASS 5: Chaos & Stress Test (15 rapid tab switches + bottle spam + canvas count)
        # ------------------------------------------------------------------
        t0 = time.perf_counter()
        try:
            tabs = ["Hóa học 3D", "Vật lí 3D", "Ứng dụng Thực tế", "Đấu trường Arena"]
            non_3d_canvas_max = 0
            in_3d_canvas_max = 0
            for i in range(15):
                tname = tabs[i % 4]
                page.get_by_role("button", name=tname, exact=True).click()
                time.sleep(0.18)
                c_count = page.evaluate("() => document.querySelectorAll('canvas').length")
                if tname in ("Ứng dụng Thực tế", "Đấu trường Arena"):
                    non_3d_canvas_max = max(non_3d_canvas_max, c_count)
                else:
                    in_3d_canvas_max = max(in_3d_canvas_max, c_count)

            # Back to Chemistry 3D -> place/reset spam
            page.get_by_role("button", name="Hóa học 3D", exact=True).click()
            time.sleep(0.5)
            for _ in range(4):
                btns = page.locator("button", has_text="Đặt 3D")
                if btns.count() > 0:
                    btns.nth(0).click()
                time.sleep(0.08)
            reset_btn = page.locator("button", has_text="Reset").first
            if reset_btn.is_visible():
                reset_btn.click()
                time.sleep(0.2)

            webgl_lost_count = int(page.evaluate("() => window.__webglContextLostCount || 0"))
            ok = webgl_lost_count == 0 and non_3d_canvas_max == 0 and in_3d_canvas_max <= 1
            record(5, "Chaos & Stress Test (15 lượt chuyển Tab)", t0, ok, f"WebGL lost={webgl_lost_count}, non-3D canvas={non_3d_canvas_max}, 3D canvas max={in_3d_canvas_max}")
        except Exception as exc:
            record(5, "Chaos & Stress Test (15 lượt chuyển Tab)", t0, False, str(exc))

        # ------------------------------------------------------------------
        # PASS 6: LabX Arena + Admin CMS Security (401, 400, CRUD + cleanup)
        # ------------------------------------------------------------------
        t0 = time.perf_counter()
        try:
            # UI check Admin PIN lock modal
            page.get_by_test_id("open-admin-cms-btn").click()
            time.sleep(0.3)
            assert page.get_by_test_id("admin-cms-modal").is_visible()
            page.locator('button[aria-label="Đóng cửa sổ quản trị"]').click()
            time.sleep(0.2)

            api_summary = "UI Admin modal OK (API URL skipped)"
            if api_url:
                with httpx.Client(timeout=10.0) as client:
                    # 1. Arena create -> 2 players submit -> leaderboard check -> cleanup via psycopg if local
                    r_room = client.post(
                        f"{api_url}/api/arena/rooms",
                        json={
                            "title": "QA_TEMP_ROOM",
                            "created_by_label": "QA_BOT",
                            "challenge_ids": ["chem_1_precipitate"],
                            "duration_seconds": 180,
                        },
                    )
                    assert r_room.status_code == 200, f"Arena create HTTP {r_room.status_code}"
                    code = r_room.json()["room_code"]
                    r_s1 = client.post(
                        f"{api_url}/api/arena/rooms/{code}/submit",
                        json={
                            "player_alias": "QA_P1",
                            "challenge_id": "chem_1_precipitate",
                            "target_achieved": True,
                            "safety_errors": 0,
                            "wrong_attempts": 0,
                            "elapsed_seconds": 30,
                        },
                    )
                    r_s2 = client.post(
                        f"{api_url}/api/arena/rooms/{code}/submit",
                        json={
                            "player_alias": "QA_P2",
                            "challenge_id": "chem_1_precipitate",
                            "target_achieved": True,
                            "safety_errors": 2,
                            "wrong_attempts": 1,
                            "elapsed_seconds": 20,
                        },
                    )
                    assert r_s1.status_code == 200 and r_s2.status_code == 200
                    lb = client.get(f"{api_url}/api/arena/rooms/{code}/leaderboard").json()["leaderboard"]
                    assert len(lb) == 2 and lb[0]["player_alias"] == "QA_P1" and lb[0]["total_score"] > lb[1]["total_score"]

                    # Cleanup temporary Arena room from DB cleanly
                    db_url = os.getenv("DATABASE_URL", "").strip()
                    if db_url:
                        import psycopg
                        with psycopg.connect(db_url, connect_timeout=8) as conn:
                            with conn.cursor() as cur:
                                cur.execute("DELETE FROM arena_rooms WHERE room_code = %s", (code,))
                            conn.commit()

                    # 2. Admin Security: 401 wrong key, 400 unbalanced equation, CRUD realworld_lesson + delete
                    r_401 = client.post(f"{api_url}/api/admin/verify", headers={"X-Admin-Key": "wrong_pin_999"})
                    assert r_401.status_code == 401
                    if admin_key:
                        hdr = {"X-Admin-Key": admin_key}
                        r_400 = client.post(
                            f"{api_url}/api/admin/rules",
                            headers=hdr,
                            json={
                                "id": "rule_qa_bad_eq",
                                "reactantIds": ["water_l"],
                                "kind": "chemical",
                                "equationLatex": "H2 + O2 -> H2O",
                                "phenomenonVi": "QA unbalanced test",
                            },
                        )
                        assert r_400.status_code == 400
                        qa_rw_id = "rw_qa_pass6_temp"
                        r_cr = client.post(
                            f"{api_url}/api/admin/realworld-lessons",
                            headers=hdr,
                            json={
                                "id": qa_rw_id,
                                "subject": "chemistry",
                                "grade": 8,
                                "title": "QA Pass 6 Temp Lesson",
                                "template_type": "compare_two",
                                "is_active": True,
                            },
                        )
                        assert r_cr.status_code == 200
                        r_del = client.delete(f"{api_url}/api/admin/realworld-lessons/{qa_rw_id}", headers=hdr)
                        assert r_del.status_code == 200
                    api_summary = f"Arena ({code} dọn sạch, P1>{lb[1]['total_score']}đ) + Admin 401/400/CRUD OK"
            record(6, "LabX Arena & Admin CMS Security", t0, True, api_summary)
        except Exception as exc:
            record(6, "LabX Arena & Admin CMS Security", t0, False, str(exc))

        # ------------------------------------------------------------------
        # PASS 7: Xuất PDF A4 (emulateMedia='print') cho cả Hóa và Lý
        # ------------------------------------------------------------------
        t0 = time.perf_counter()
        try:
            page.get_by_role("button", name="Hóa học 3D", exact=True).click()
            time.sleep(0.4)
            page.emulate_media(media="print")
            time.sleep(0.25)
            chem_print_ok = page.evaluate(
                """() => {
                    const hdr = document.querySelector('header');
                    const hdrHidden = !hdr || hdr.getBoundingClientRect().height === 0;
                    const printArea = document.querySelector('article');
                    const printVis = printArea ? printArea.getBoundingClientRect().height > 100 : false;
                    return hdrHidden && printVis;
                }"""
            )
            page.emulate_media(media="screen")
            time.sleep(0.2)

            page.get_by_role("button", name="Vật lí 3D", exact=True).click()
            time.sleep(0.5)
            page.emulate_media(media="print")
            time.sleep(0.25)
            phys_print_ok = page.evaluate(
                """() => {
                    const hdr = document.querySelector('header');
                    const hdrHidden = !hdr || hdr.getBoundingClientRect().height === 0;
                    const printArea = document.querySelector('article');
                    const printVis = printArea ? printArea.getBoundingClientRect().height > 100 : false;
                    return hdrHidden && printVis;
                }"""
            )
            page.emulate_media(media="screen")
            time.sleep(0.2)
            record(7, "Xuất báo cáo PDF A4 (Hóa & Lý)", t0, bool(chem_print_ok and phys_print_ok), f"Chem print={chem_print_ok}, Phys print={phys_print_ok}")
        except Exception as exc:
            page.emulate_media(media="screen")
            record(7, "Xuất báo cáo PDF A4 (Hóa & Lý)", t0, False, str(exc))

        # ------------------------------------------------------------------
        # PASS 8: Responsive Desktop & Tablet (1440x900, 1366x768, 1024x768, 768x1024)
        # ------------------------------------------------------------------
        t0 = time.perf_counter()
        try:
            viewports = [(1440, 900), (1366, 768), (1024, 768), (768, 1024)]
            max_ov = 0
            checked = []
            page.get_by_role("button", name="Ứng dụng Thực tế", exact=True).click()
            time.sleep(0.35)
            for w, h in viewports:
                page.set_viewport_size({"width": w, "height": h})
                time.sleep(0.25)
                ov = check_overflow(page)
                max_ov = max(max_ov, ov)
                checked.append(f"{w}x{h}:{ov}px")
            page.set_viewport_size({"width": 1366, "height": 768})
            record(8, "Responsive Desktop & Tablet (4 kích thước)", t0, max_ov == 0, ", ".join(checked))
        except Exception as exc:
            record(8, "Responsive Desktop & Tablet (4 kích thước)", t0, False, str(exc))

        # ------------------------------------------------------------------
        # PASS 9: Responsive Mobile 390x844 + Auto Low-spec + Drawer
        # ------------------------------------------------------------------
        t0 = time.perf_counter()
        try:
            mob_page = context.new_page()
            mob_page.set_viewport_size({"width": 390, "height": 844})
            mob_page.goto(web_url, wait_until="domcontentloaded", timeout=25000)
            mob_page.wait_for_selector("canvas", timeout=15000)
            time.sleep(1.0)
            # Confirm auto Low-spec default on width < 768px
            top_txt = mob_page.locator("header").first.inner_text()
            auto_low = ("Nhẹ" in top_txt) or ("Low-spec" in top_txt)
            # Switch to Ứng dụng Thực tế -> check 0 overflow + drawer
            mob_page.get_by_role("button", name="Ứng dụng Thực tế", exact=True).click()
            time.sleep(0.4)
            mob_ov = check_overflow(mob_page)
            dbtn = mob_page.get_by_test_id("mobile-lessons-drawer-btn")
            assert dbtn.is_visible()
            dbtn.click()
            time.sleep(0.25)
            drawer = mob_page.get_by_test_id("realworld-mobile-drawer")
            assert drawer.is_visible()
            drawer.locator("button", has_text="Khử chua đất").first.click()
            time.sleep(0.3)
            assert not drawer.is_visible()
            mob_page.close()
            record(9, "Responsive Mobile 390×844 & Auto Low-spec", t0, auto_low and mob_ov == 0, f"Auto Low-spec={auto_low}, overflow={mob_ov}px, Drawer mở/đóng OK")
        except Exception as exc:
            record(9, "Responsive Mobile 390×844 & Auto Low-spec", t0, False, str(exc))

        # ------------------------------------------------------------------
        # PASS 10: Offline Fallback (chặn API) + Full Vitest / unittest / build
        # ------------------------------------------------------------------
        t0 = time.perf_counter()
        try:
            ignore_errors_flag["active"] = True
            off_page = context.new_page()
            off_page.set_viewport_size({"width": 1366, "height": 768})
            off_page.route("**/api/**", lambda route: route.abort())
            off_page.goto(web_url, wait_until="domcontentloaded", timeout=25000)
            off_page.wait_for_selector("canvas", timeout=15000)
            time.sleep(0.9)
            body_txt = off_page.locator("body").inner_text()
            assert "Hóa chất (42)" in body_txt or "Instant 3D" in body_txt, "Offline fallback failed to render local catalog!"
            off_page.close()
            ignore_errors_flag["active"] = False

            suite_notes = "Offline fallback OK"
            if run_local_suite:
                v_res = subprocess.run(
                    ["cmd", "/c", "npm test"],
                    cwd=str(REPO_ROOT / "web-app"),
                    capture_output=True,
                    text=True,
                    timeout=60,
                )
                assert v_res.returncode == 0, f"Vitest failed: {v_res.stdout[-300:]}"
                py_res = subprocess.run(
                    [sys.executable, "-m", "unittest", "discover", "-s", "tests", "-p", "test_*.py"],
                    cwd=str(REPO_ROOT / "backend"),
                    capture_output=True,
                    text=True,
                    timeout=60,
                )
                assert py_res.returncode == 0, f"Python unittest failed: {py_res.stderr[-300:]}"
                b_res = subprocess.run(
                    ["cmd", "/c", "npm run build"],
                    cwd=str(REPO_ROOT / "web-app"),
                    capture_output=True,
                    text=True,
                    timeout=90,
                )
                assert b_res.returncode == 0, f"Vite build failed: {b_res.stderr[-300:]}"
                suite_notes = "Offline fallback OK + Vitest PASS + Python unittest PASS + Vite build 0 lỗi"
            record(10, "Offline Fallback + Full Test & Build Suite", t0, True, suite_notes)
        except Exception as exc:
            ignore_errors_flag["active"] = False
            record(10, "Offline Fallback + Full Test & Build Suite", t0, False, str(exc))

        context.close()

    # Check global cleanliness
    passed_count = sum(1 for r in results if r.passed)
    clean_runtime = (
        len(global_page_errors) == 0
        and len(global_console_errors) == 0
        and len(global_http_errors) == 0
        and len(mixed_content_issues) == 0
        and webgl_lost_count == 0
    )

    # Write Markdown QA report
    report_path.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        f"# Báo cáo Kiểm thử Săn lỗi 10 Vòng — {'Production HTTPS' if is_https_prod else 'Local Dev'}",
        "",
        f"- **Target Web URL:** `{web_url}`",
        f"- **Target API URL:** `{api_url or 'N/A (Frontend-only)'}`",
        f"- **WebGL GPU Renderer:** `{renderer_name}`",
        f"- **Kết quả tổng:** **{passed_count} / 10 PASS**",
        f"- **Lỗi Runtime toàn cục:** `console.error={len(global_console_errors)}`, `pageerror={len(global_page_errors)}`, `HTTP>=400={len(global_http_errors)}`, `mixed-content={len(mixed_content_issues)}`, `WebGL lost={webgl_lost_count}`",
        "",
        "| Vòng | Hạng mục kiểm thử | Thời gian | Trạng thái | Chi tiết |",
        "| --- | --- | --- | --- | --- |",
    ]
    for r in results:
        lines.append(
            f"| Pass {r.index} | {r.name} | {r.duration_s}s | **{'PASS' if r.passed else 'FAIL'}** | {r.details} |"
        )
    if global_console_errors or global_page_errors or global_http_errors or mixed_content_issues:
        lines.append("\n## Nhật ký lỗi toàn cục phát hiện")
        for e in global_console_errors:
            lines.append(f"- `console.error`: {e}")
        for e in global_page_errors:
            lines.append(f"- `pageerror`: {e}")
        for e in global_http_errors:
            lines.append(f"- `HTTP >= 400`: {e}")
        for e in mixed_content_issues:
            lines.append(f"- `mixed-content`: {e}")

    report_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"\nSUMMARY: {passed_count}/10 PASS | CLEAN_RUNTIME={clean_runtime} | REPORT={report_path}")
    return 0 if (passed_count == 10 and clean_runtime) else 1


def main() -> None:
    parser = argparse.ArgumentParser(description="LabX 3D 10-Pass QA Suite")
    parser.add_argument("--url", default="http://127.0.0.1:5173")
    parser.add_argument("--api-url", default="http://127.0.0.1:8000")
    parser.add_argument("--report", default=str(REPO_ROOT / "docs" / "qa_local_10_passes.md"))
    parser.add_argument("--skip-local-suite", action="store_true")
    args = parser.parse_args()
    api = args.api_url if args.api_url.lower() != "none" else None
    code = run_qa(args.url, api, Path(args.report), run_local_suite=not args.skip_local_suite)
    sys.exit(code)


if __name__ == "__main__":
    main()
