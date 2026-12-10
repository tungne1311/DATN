"""Kiểm thử giao diện bằng trình duyệt thật (Playwright).

Cần server đang chạy (python -m app.main) và frontend đã build. Ví dụ:

    python scripts/e2e_check.py --video bundle/samples/cap1_cu.mp4
    python scripts/e2e_check.py --headed            # mở cửa sổ trình duyệt để xem

Kiểm tra:
  1. tải video lên, chờ kết quả;
  2. canvas của cả 3 khung có vẽ hộp bao;
  3. ba video phát đồng bộ (lệch nhau < 0,1 giây);
  4. bấm vào dải lịch sử nhãn thì tua tới đúng khung; phím → tiến một khung;
  5. chụp màn hình ở 1920×1080 và 1366×768 (lưu ở screenshots/);
  6. video không có hộp bao: hiện ghi chú và vẫn vẽ hộp (nét đứt).

Bản Chromium đi kèm Playwright không giải mã H.264, nên mặc định dùng Microsoft Edge (--channel msedge)
hoặc Google Chrome (--channel chrome).
"""
from __future__ import annotations

import argparse
import shutil
import sys
import tempfile
import time
from pathlib import Path

import httpx
from playwright.sync_api import Page, expect, sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def check(cond: bool, msg: str) -> None:
    print(("  ✓ " if cond else "  ✗ ") + msg)
    if not cond:
        raise SystemExit(f"THẤT BẠI: {msg}")


def video_times(page: Page) -> list[float]:
    return page.eval_on_selector_all("video", "vs => vs.map(v => v.currentTime)")


def canvas_ink(page: Page) -> list[int]:
    """Số pixel đã vẽ (alpha > 0) trên mỗi canvas."""
    return page.eval_on_selector_all("canvas[data-overlay]", """cs => cs.map(c => {
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; })""")


def upload_and_wait(page: Page, video: Path, timeout_s: float = 180) -> None:
    page.set_input_files("#video-input", str(video))
    page.get_by_role("button", name="Phân tích", exact=True).click()
    # Chờ kết quả CỦA FILE NÀY (lần tải thứ hai thì [data-results] của lần trước vẫn còn trên trang).
    page.wait_for_function("name => document.querySelector('[data-results]')?.innerText.includes(name)",
                           arg=video.name, timeout=timeout_s * 1000)
    page.wait_for_function("() => [...document.querySelectorAll('video')].length === 3 && "
                           "[...document.querySelectorAll('video')].every(v => v.readyState >= 2)", timeout=30_000)
    page.wait_for_timeout(300)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--url", default="http://127.0.0.1:8000")
    ap.add_argument("--video", default=str(ROOT / "bundle" / "samples" / "cap1_cu.mp4"))
    ap.add_argument("--out", default=str(ROOT / "screenshots"))
    ap.add_argument("--channel", default="msedge", help="msedge, chrome hoặc chromium")
    ap.add_argument("--headed", action="store_true")
    args = ap.parse_args()
    video, out = Path(args.video), Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    # Kết quả API để đối chiếu thời điểm từng khung.
    with video.open("rb") as f:
        api = httpx.post(f"{args.url}/api/analyze", files={"video": (video.name, f, "video/mp4")}, timeout=300).json()
    frames = api["frames"]
    n = len(frames)
    print(f"API: {n} khung, has_boxes={api['has_boxes']}, đồ vật thật={api['expected_name']}")

    with sync_playwright() as p:
        browser = p.chromium.launch(channel=None if args.channel == "chromium" else args.channel,
                                    headless=not args.headed,
                                    # cửa sổ bị che (vd. bởi cửa sổ khác) thì Chromium tạm dừng requestAnimationFrame
                                    args=["--disable-backgrounding-occluded-windows",
                                          "--disable-renderer-backgrounding"])
        page = browser.new_page(viewport={"width": 1920, "height": 1080})
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)

        print("1. Tải video lên")
        page.goto(args.url)
        expect(page.get_by_role("heading", level=1)).to_contain_text("Robot học thêm đồ vật mới")
        t0 = time.time()
        upload_and_wait(page, video)
        check(True, f"có kết quả sau {time.time() - t0:.1f} giây")
        check(page.locator("[data-story]").count() == (1 if api["story"] else 0), "thẻ tóm tắt hiện câu chuyện")

        print("2. Canvas vẽ hộp bao")
        page.wait_for_timeout(300)
        ink = canvas_ink(page)
        check(len(ink) == 3 and all(v > 500 for v in ink), f"cả 3 canvas có vẽ (số pixel: {ink})")

        print("3. Phát đồng bộ")
        page.locator("[data-play]").click()
        spreads = []
        for _ in range(12):
            page.wait_for_timeout(250)
            ts = video_times(page)
            spreads.append(max(ts) - min(ts))
        t_play = video_times(page)
        check(min(t_play) > 1.0, f"video đang chạy (t = {[round(t, 2) for t in t_play]})")
        check(max(spreads) < 0.1, f"lệch tối đa giữa 3 video: {max(spreads) * 1000:.0f} ms (< 100 ms)")
        page.screenshot(path=str(out / "1920x1080_dang_phat.png"))
        page.locator("[data-play]").click()                                   # dừng
        page.wait_for_timeout(200)
        ts = video_times(page)
        check(max(ts) - min(ts) < 0.01 and all(v.evaluate("v => v.paused") for v in page.locator("video").all()),
              "dừng: cả 3 video dừng cùng một thời điểm")

        print("4. Tua bằng dải lịch sử nhãn và phím →")
        strip = page.locator("[data-strip]").nth(1)
        box = strip.bounding_box()
        target = int(n * 0.7)
        strip.click(position={"x": (target + 0.5) / n * box["width"], "y": box["height"] / 2})
        page.wait_for_timeout(400)
        ts = video_times(page)
        dt = 1 / api["fps"]
        check(all(frames[target]["t"] - 1e-3 <= t < frames[target]["t"] + dt for t in ts),
              f"bấm ô {target + 1}/{n} -> t = {ts[0]:.3f} s (khung bắt đầu ở {frames[target]['t']:.3f} s)")
        check(strip.get_attribute("aria-valuenow") == str(target + 1), "con trỏ dải lịch sử ở đúng ô")
        page.mouse.move(box["x"] + 10, box["y"] + box["height"] + 200)        # rời dải để focus không ở đó
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(400)
        check(strip.get_attribute("aria-valuenow") == str(target + 2), "phím → tiến đúng một khung")
        strip.hover(position={"x": 0.2 * box["width"], "y": box["height"] / 2})
        check(page.get_by_role("tooltip").first.is_visible(), "di chuột vào ô hiện tooltip")
        page.screenshot(path=str(out / "1920x1080_tooltip.png"))
        page.mouse.move(5, 5)

        print("5. Ảnh chụp màn hình")
        seek_mid = frames[n // 3]["t"] + 0.002
        page.evaluate(f"() => document.querySelectorAll('video').forEach(v => v.currentTime = {seek_mid})")
        page.wait_for_timeout(500)
        page.screenshot(path=str(out / "1920x1080.png"))
        page.screenshot(path=str(out / "1920x1080_ca_trang.png"), full_page=True)
        page.set_viewport_size({"width": 1366, "height": 768})
        page.wait_for_timeout(500)
        page.screenshot(path=str(out / "1366x768.png"))
        page.screenshot(path=str(out / "1366x768_ca_trang.png"), full_page=True)
        page.evaluate("() => document.querySelector('[data-results]').scrollIntoView({block: 'start'})")
        page.wait_for_timeout(300)
        page.screenshot(path=str(out / "1366x768_ket_qua.png"))
        ink = canvas_ink(page)
        check(all(v > 200 for v in ink), "ở 1366 px canvas vẫn vẽ hộp bao")

        print("6. Video không có hộp bao")
        page.set_viewport_size({"width": 1920, "height": 1080})
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:   # trình duyệt còn giữ file
            copy = Path(tmp) / "video_khong_hop_bao.mp4"
            shutil.copy(video, copy)
            upload_and_wait(page, copy)
        expect(page.get_by_text("Không có hộp bao: mô hình nhìn vùng giữa khung hình").first).to_be_visible()
        ink = canvas_ink(page)
        check(all(v > 200 for v in ink), f"vẫn vẽ cửa sổ giữa khung (nét đứt), số pixel: {ink}")
        page.evaluate("() => document.querySelector('[data-results]').scrollIntoView({block: 'start'})")
        page.wait_for_timeout(300)
        page.screenshot(path=str(out / "1920x1080_khong_hop_bao.png"))

        real_errors = [e for e in errors if "favicon" not in e]
        check(not real_errors, f"không có lỗi JavaScript trên trang {real_errors[:3]}")
        browser.close()
    print(f"\nTẤT CẢ ĐỀU QUA. Ảnh chụp ở {out}")


if __name__ == "__main__":
    sys.exit(main())
