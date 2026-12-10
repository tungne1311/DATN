"""Tạo một gói demo GIẢ, đúng định dạng gói thật, để chạy thử khi chưa có demo_bundle.zip.

    python scripts/make_fake_bundle.py                 # tạo ./bundle (bỏ qua nếu đã có bundle/meta.json)
    python scripts/make_fake_bundle.py --out /tmp/b    # tạo ở chỗ khác

Gói giả gồm:
  - 3 checkpoint ResNet-18 khởi tạo ngẫu nhiên (latent_dim nhỏ), lưu float16 cho nhẹ;
  - 2 file thống kê Gaussian (120 lớp cũ, 200 lớp);
  - meta.json với 200 tên đồ vật;
  - 2 video mẫu MP4 ngắn (một hình chữ nhật màu chạy qua khung hình) kèm JSON hộp bao.

Mô hình ngẫu nhiên nên nhãn dự đoán vô nghĩa: gói này chỉ để kiểm thử luồng dữ liệu và giao diện.
KHÔNG bao giờ ghi đè một gói đã có meta.json.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import torch

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.nets import EfcilNet  # noqa: E402
from app.recognizer import MODEL_KEYS  # noqa: E402

CATEGORIES = ["sữa dưỡng thể", "sách", "điện thoại", "hoa", "cốc thủy tinh", "lược", "nước rửa chén",
              "kính", "cốc", "chuột máy tính", "đồ đuổi muỗi", "điều khiển", "dầu gội", "bình xà phòng",
              "kem chống nắng", "bút dạ", "bọt biển", "bàn chải", "hộp", "lọ"]


def _half(state: dict) -> dict:
    return {k: v.half() if v.is_floating_point() else v for k, v in state.items()}


def _stats(classes: list[int], dim: int, gen: torch.Generator) -> dict:
    a = torch.randn(len(classes), dim, dim, generator=gen)
    covs = a @ a.transpose(1, 2) / dim + torch.eye(dim)
    return {"covs": covs, "means": torch.randn(len(classes), dim, generator=gen),
            "classes": torch.tensor(classes, dtype=torch.long)}


def _write_video(path: Path, frames: list[np.ndarray], fps: float) -> None:
    """H.264 (trình duyệt phát được) nếu có imageio-ffmpeg, nếu không thì mp4v của OpenCV."""
    h, w = frames[0].shape[:2]
    try:
        import imageio_ffmpeg
        writer = imageio_ffmpeg.write_frames(str(path), (w, h), fps=fps, codec="libx264", macro_block_size=1,
                                             output_params=["-pix_fmt", "yuv420p", "-movflags", "+faststart"])
        writer.send(None)
        for f in frames:
            writer.send(np.ascontiguousarray(f))
        writer.close()
    except ImportError:
        import cv2
        out = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h))
        for f in frames:
            out.write(cv2.cvtColor(f, cv2.COLOR_RGB2BGR))
        out.release()


def _sample_video(n: int, size: tuple[int, int], color: tuple[int, int, int], seed: int):
    """Một hình chữ nhật màu chạy chéo qua khung. Trả về (khung RGB, hộp bao theo khung)."""
    w, h = size
    rng = np.random.default_rng(seed)
    frames, boxes = [], []
    bw, bh = w // 5, h // 4
    for i in range(n):
        img = np.full((h, w, 3), 70, np.uint8)
        img[:, :, 2] = np.linspace(60, 120, w, dtype=np.uint8)[None, :]
        x0 = int((w - bw) * i / max(1, n - 1))
        y0 = int((h - bh) * (0.3 + 0.4 * np.sin(i / n * np.pi)))
        img[y0:y0 + bh, x0:x0 + bw] = color
        img[y0 + bh // 3: y0 + bh // 3 + 6, x0: x0 + bw] = 255
        frames.append(img)
        jitter = rng.integers(-3, 4, size=4)
        boxes.append([float(v) for v in np.array([x0, y0, x0 + bw, y0 + bh]) + jitter])
    boxes[0] = [20.0, 20.0, -20.0, -20.0]           # giống chú thích iCWT: khung không có hộp
    return frames, boxes


def make_fake_bundle(out: str | Path, latent_dim: int = 8, img_size: int = 64, n_frames: int = 24,
                     video_fps: float = 20.0, frame_size: tuple[int, int] = (320, 240), seed: int = 0) -> Path:
    out = Path(out)
    if (out / "meta.json").exists():
        raise FileExistsError(f"{out / 'meta.json'} đã có: không ghi đè gói demo.")
    (out / "models").mkdir(parents=True, exist_ok=True)
    (out / "samples").mkdir(parents=True, exist_ok=True)
    torch.manual_seed(seed)
    gen = torch.Generator().manual_seed(seed)

    names = {i: f"{CATEGORIES[i // 10]} {i % 10 + 1}" for i in range(200)}
    old = [i for i in range(200) if i % 10 < 6]          # 120 đồ cũ, giống gói thật
    new = [i for i in range(200) if i % 10 >= 6]         # 80 đồ mới

    for name in ("model1.pt", "model2_stage1.pt"):
        torch.save({"model": _half(EfcilNet(latent_dim).state_dict())}, out / "models" / name)
    head = torch.nn.Linear(latent_dim, 200)
    torch.save({"model": _half(EfcilNet(latent_dim).state_dict()), "head": head.state_dict()},
               out / "models" / "model3_finetune.pt")
    torch.save(_stats(old, latent_dim, gen), out / "models" / "stats_model1.pt")
    torch.save(_stats(list(range(200)), latent_dim, gen), out / "models" / "stats_model2.pt")

    samples = []
    for k, (sid, label, role, color) in enumerate([("gia_cu", 82, "cũ", (230, 230, 240)),
                                                    ("gia_moi", 89, "mới", (40, 160, 230))]):
        frames, boxes = _sample_video(n_frames, frame_size, color, seed + k)
        _write_video(out / "samples" / f"{sid}.mp4", frames, video_fps)
        (out / "samples" / f"{sid}.json").write_text(json.dumps(
            {"fps": video_fps, "nhan": label, "ten": names[label], "vai_tro": role, "boxes": boxes},
            ensure_ascii=False), encoding="utf-8")
        samples.append({"id": sid, "title": f"Mẫu giả · đồ {role}: {names[label]}", "video": f"samples/{sid}.mp4",
                        "boxes": f"samples/{sid}.json", "nhan": label, "vai_tro": role, "cap": 1})

    meta = {
        "names": {str(k): v for k, v in names.items()},
        "categories": {str(k): CATEGORIES[k // 10] for k in names},
        "old_classes": old, "new_classes": new,
        "latent_dim": latent_dim, "img_size": img_size, "gamma": 3.0, "crop_size": 256,
        "temperatures": {MODEL_KEYS[0]: 0.15, MODEL_KEYS[1]: 0.15, MODEL_KEYS[2]: 2.5},
        "calibration": "gói giả: không hiệu chỉnh", "vote_window": 9, "video_fps": video_fps,
        "results_table": [], "samples": samples, "credit": "Gói giả do scripts/make_fake_bundle.py tạo.",
    }
    (out / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default=str(ROOT / "bundle"))
    ap.add_argument("--latent-dim", type=int, default=8)
    ap.add_argument("--img-size", type=int, default=64)
    ap.add_argument("--frames", type=int, default=24)
    args = ap.parse_args()
    out = Path(args.out)
    if (out / "meta.json").exists():
        print(f"Đã có {out / 'meta.json'}: giữ nguyên, không tạo gói giả.")
        return
    make_fake_bundle(out, args.latent_dim, args.img_size, args.frames)
    print(f"Đã tạo gói giả ở {out}")


if __name__ == "__main__":
    main()
