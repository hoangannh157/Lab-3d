"""
LabX 3D • Hardware GPU FPS Benchmark & ECC Visual Verification Runner
Sử dụng trực tiếp Chrome Dev / Chrome thật trên Windows ở chế độ headed (GPU phần cứng)
với profile tách biệt `.chrome-bench-profile` (không đụng profile cá nhân).
"""

from __future__ import annotations

import argparse
import csv
import os
import statistics
import time
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, sync_playwright

CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome Dev\Application\chrome.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
]


def detect_chrome_executable() -> str:
    env_path = os.getenv("CHROME_PATH", "").strip()
    if env_path and Path(env_path).exists():
        return env_path
    for candidate in CHROME_CANDIDATES:
        if Path(candidate).exists():
            return candidate
    raise FileNotFoundError(
        "Không tìm thấy chrome.exe. Hãy cài Chrome/Chrome Dev hoặc truyền biến CHROME_PATH."
    )


def get_webgl_renderer(page: Page) -> str:
    return page.evaluate(
        """() => {
            const canvas = document.querySelector('canvas');
            let gl = null;
            if (canvas) {
                try { gl = canvas.getContext('webgl2') || canvas.getContext('webgl'); } catch {}
            }
            if (!gl) {
                const probe = document.createElement('canvas');
                gl = probe.getContext('webgl2') || probe.getContext('webgl');
            }
            if (!gl) return 'NO_WEBGL';
            const dbg = gl.getExtension('WEBGL_debug_renderer_info');
            if (dbg) {
                return gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || String(gl.getParameter(gl.RENDERER));
            }
            return String(gl.getParameter(gl.RENDERER));
        }"""
    )


def measure_raf_fps(page: Page, warmup_ms: int = 2000, sample_ms: int = 8000) -> dict[str, float]:
    """Đo chính xác từng frame time qua requestAnimationFrame: 2s warmup + 8s ghi mẫu."""
    deltas: list[float] = page.evaluate(
        """([warmupMs, sampleMs]) => new Promise((resolve) => {
            const start = performance.now();
            let last = start;
            const samples = [];
            function step(now) {
                const elapsed = now - start;
                const dt = now - last;
                last = now;
                if (elapsed >= warmupMs && dt > 0 && dt < 2000) {
                    samples.push(dt);
                }
                if (elapsed < warmupMs + sampleMs) {
                    requestAnimationFrame(step);
                } else {
                    resolve(samples);
                }
            }
            requestAnimationFrame(step);
        })""",
        [warmup_ms, sample_ms],
    )

    if not deltas:
        return {
            "mean_fps": 0.0,
            "median_fps": 0.0,
            "one_pct_low_fps": 0.0,
            "avg_frame_ms": 0.0,
            "frames": 0,
        }

    fps_vals = [1000.0 / dt for dt in deltas if dt > 0]
    avg_ms = sum(deltas) / len(deltas)
    mean_fps = 1000.0 / avg_ms if avg_ms > 0 else 0.0
    median_fps = statistics.median(fps_vals)

    # 1% Low FPS: trung bình FPS của 1% khung hình chậm nhất (frame time dài nhất)
    sorted_desc = sorted(deltas, reverse=True)
    worst_count = max(1, int(len(sorted_desc) * 0.01))
    worst_avg_ms = sum(sorted_desc[:worst_count]) / worst_count
    one_pct_low_fps = 1000.0 / worst_avg_ms if worst_avg_ms > 0 else 0.0

    return {
        "mean_fps": round(mean_fps, 1),
        "median_fps": round(median_fps, 1),
        "one_pct_low_fps": round(one_pct_low_fps, 1),
        "avg_frame_ms": round(avg_ms, 2),
        "frames": len(deltas),
    }


def set_graphics_mode(page: Page, target_mode: str) -> None:
    """Chuyển đúng giữa 'Đồ họa Cao' và 'Low-spec' qua nút trên TopBar."""
    btn = page.locator("header button").filter(has_text="FPS").first
    btn.wait_for(state="visible", timeout=10000)
    txt = btn.inner_text()
    want_high = target_mode == "Đồ họa Cao"
    is_high = "Cao" in txt
    if want_high != is_high:
        btn.click()
        time.sleep(0.6)


def switch_scene(page: Page, scene_key: str) -> None:
    if scene_key == "chem":
        page.locator("header button", has_text="Hóa học 3D").first.click()
        time.sleep(0.9)
    elif scene_key == "phys_spring":
        page.locator("header button", has_text="Vật lí 3D").first.click()
        time.sleep(0.5)
        page.locator("header nav button", has_text="Lực kế & Lò xo").first.click()
        time.sleep(0.8)
    elif scene_key == "phys_archimedes":
        page.locator("header button", has_text="Vật lí 3D").first.click()
        time.sleep(0.5)
        page.locator("header nav button", has_text="KLR & Archimedes").first.click()
        time.sleep(0.8)
    elif scene_key == "phys_ohm":
        page.locator("header button", has_text="Vật lí 3D").first.click()
        time.sleep(0.5)
        page.locator("header nav button", has_text="Định luật Ohm").first.click()
        time.sleep(0.8)


def run_benchmark(
    url: str,
    csv_out: Path,
    warmup_ms: int,
    sample_ms: int,
    capture_dir: Path | None,
) -> None:
    chrome_exe = detect_chrome_executable()
    profile_dir = Path(__file__).resolve().parents[2] / ".chrome-bench-profile"
    profile_dir.mkdir(parents=True, exist_ok=True)

    print(f"[CHROME] Using executable: {chrome_exe}")
    print(f"[PROFILE] Isolated temp profile: {profile_dir}")

    scenes = [
        ("chem", "Hóa học 3D (CuSO4 + 2NaOH)"),
        ("phys_spring", "Vật lí 3D — Bài 1 (Lò xo & Lực kế)"),
        ("phys_archimedes", "Vật lí 3D — Bài 3 (Archimedes)"),
        ("phys_ohm", "Vật lí 3D — Bài 4 (Định luật Ohm)"),
    ]
    modes = ["Đồ họa Cao", "Low-spec"]
    results: list[dict[str, Any]] = []

    with sync_playwright() as p:
        context = p.chromium.launch_persistent_context(
            user_data_dir=str(profile_dir),
            executable_path=chrome_exe,
            headless=False,
            viewport={"width": 1366, "height": 768},
            args=[
                "--use-gl=angle",
                "--use-angle=d3d11",
                "--ignore-gpu-blocklist",
                "--enable-webgl",
                "--window-size=1366,768",
                "--no-first-run",
                "--no-default-browser-check",
            ],
        )
        page = context.pages[0] if context.pages else context.new_page()
        page.bring_to_front()
        page.goto(url, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_selector("canvas", timeout=20000)
        time.sleep(2.0)

        renderer = get_webgl_renderer(page)
        print(f"[WEBGL RENDERER] {renderer}")
        if "swiftshader" in renderer.lower():
            print("[WARNING] Phát hiện SwiftShader (CPU software rendering) — KHÔNG gộp nhầm là GPU phần cứng!")

        for mode in modes:
            for key, label in scenes:
                switch_scene(page, key)
                set_graphics_mode(page, mode)
                metrics = measure_raf_fps(page, warmup_ms=warmup_ms, sample_ms=sample_ms)
                row = {
                    "scene": label,
                    "graphics_mode": mode,
                    "webgl_renderer": renderer,
                    "mean_fps": metrics["mean_fps"],
                    "median_fps": metrics["median_fps"],
                    "one_pct_low_fps": metrics["one_pct_low_fps"],
                    "avg_frame_ms": metrics["avg_frame_ms"],
                    "frames_sampled": metrics["frames"],
                }
                results.append(row)
                print(
                    f"  -> {label} | {mode:10s} | Mean={metrics['mean_fps']} FPS | "
                    f"Median={metrics['median_fps']} | 1%Low={metrics['one_pct_low_fps']} | "
                    f"Avg={metrics['avg_frame_ms']} ms"
                )

                # Chụp ảnh kiểm chứng chất lượng 3D thật trên GPU Chrome (nếu bật --capture-ecc-shots)
                if capture_dir is not None and key in ("chem", "phys_archimedes"):
                    capture_dir.mkdir(parents=True, exist_ok=True)
                    tag = "high" if mode == "Đồ họa Cao" else "low"
                    page.screenshot(path=str(capture_dir / f"gpu_{key}_{tag}.png"))

        # Kiểm chứng Tab Đấu trường Arena: canvas count === 0
        page.locator("header button", has_text="Đấu trường Arena").first.click()
        time.sleep(0.8)
        arena_canvas_count = page.evaluate("() => document.querySelectorAll('canvas').length")
        print(f"[ARENA GPU CHECK] canvas.length = {arena_canvas_count} (expected 0)")

        # Chụp ảnh ECC Batch 2: Print A4 + 3 Viewports (1440x900, 1024x768, 390x844)
        if capture_dir is not None:
            capture_dir.mkdir(parents=True, exist_ok=True)

            # 1) Print A4 clean report preview (emulateMedia print) từ Hóa học 3D
            page.set_viewport_size({"width": 1440, "height": 900})
            switch_scene(page, "chem")
            set_graphics_mode(page, "Đồ họa Cao")
            time.sleep(1.2)
            # Trigger canvas snapshot capture inside React by clicking "Xuất báo cáo thực hành (PDF)" with window.print stubbed
            page.evaluate("() => { window.__origPrint = window.print; window.print = () => {}; }")
            page.locator("button", has_text="Xuất báo cáo thực hành (PDF)").first.click()
            time.sleep(0.5)
            page.emulate_media(media="print")
            time.sleep(0.4)
            page.screenshot(path=str(capture_dir / "ecc_print_a4_chem.png"), full_page=True)
            page.emulate_media(media="screen")
            time.sleep(0.4)

            # 2) Desktop 1440x900 Chemistry + Collapsed Full-3D check
            page.screenshot(path=str(capture_dir / "ecc_desktop_1440.png"))

            # 3) Tablet 1024x768 Physics Archimedes
            page.set_viewport_size({"width": 1024, "height": 768})
            switch_scene(page, "phys_archimedes")
            time.sleep(1.0)
            page.screenshot(path=str(capture_dir / "ecc_tablet_1024.png"))

            # 4) Mobile 390x844 Chemistry (auto-collapsed drawers, zero horizontal overflow)
            page.set_viewport_size({"width": 390, "height": 844})
            page.reload(wait_until="domcontentloaded")
            page.wait_for_selector("header", timeout=15000)
            time.sleep(2.0)
            overflow_x = page.evaluate(
                "() => document.documentElement.scrollWidth - document.documentElement.clientWidth"
            )
            print(f"[MOBILE 390x844] horizontal_overflow_px = {overflow_x}")
            page.screenshot(path=str(capture_dir / "ecc_mobile_390.png"))

        context.close()

    # Ghi CSV chuẩn cho báo cáo KHKT
    csv_out.parent.mkdir(parents=True, exist_ok=True)
    with csv_out.open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=[
                "scene",
                "graphics_mode",
                "webgl_renderer",
                "mean_fps",
                "median_fps",
                "one_pct_low_fps",
                "avg_frame_ms",
                "frames_sampled",
            ],
        )
        writer.writeheader()
        writer.writerows(results)

    print(f"\n[SAVED CSV] {csv_out}")
    print("\n| Cảnh 3D | Chế độ đồ họa | WebGL Renderer | Mean FPS | Median FPS | 1% Low FPS | Avg Frame Time (ms) |")
    print("| --- | --- | --- | ---: | ---: | ---: | ---: |")
    for r in results:
        print(
            f"| {r['scene']} | {r['graphics_mode']} | {r['webgl_renderer']} | "
            f"{r['mean_fps']} | {r['median_fps']} | {r['one_pct_low_fps']} | {r['avg_frame_ms']} |"
        )


def main() -> None:
    parser = argparse.ArgumentParser(description="LabX 3D Hardware GPU FPS Benchmark")
    parser.add_argument("--url", default="http://127.0.0.1:5173")
    parser.add_argument(
        "--csv",
        default=str(Path(__file__).resolve().parent / "gpu_fps_report.csv"),
    )
    parser.add_argument("--warmup-ms", type=int, default=2000)
    parser.add_argument("--sample-ms", type=int, default=8000)
    parser.add_argument("--capture-ecc-shots", default="")
    args = parser.parse_args()

    capture_dir = Path(args.capture_ecc_shots) if args.capture_ecc_shots else None
    run_benchmark(
        url=args.url,
        csv_out=Path(args.csv),
        warmup_ms=args.warmup_ms,
        sample_ms=args.sample_ms,
        capture_dir=capture_dir,
    )


if __name__ == "__main__":
    main()
