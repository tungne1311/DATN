"""Lớp dịch vụ của API: nhận video, chạy 3 mô hình, trả về nhãn và hộp bao theo từng khung."""
from __future__ import annotations

import threading
import time
from pathlib import Path

from .recognizer import MODEL_KEYS, Recognizer
from .video import VideoResult, analyze, majority, parse_boxes, read_video

# Tên hiển thị của từng mô hình trên giao diện.
MODEL_INFO = {
    MODEL_KEYS[0]: ("Mô hình 1", "trước khi học đồ mới"),
    MODEL_KEYS[1]: ("Mô hình 2", "phương pháp của nhóm"),
    MODEL_KEYS[2]: ("Mô hình 3", "fine-tune thông thường"),
}


class DemoService:
    def __init__(self, bundle_dir: str | Path, device: str | None = None):
        self.bundle = Path(bundle_dir)
        self.recognizer = Recognizer(self.bundle, device=device)
        meta = self.recognizer.meta
        self.samples = {s["id"]: s for s in meta.get("samples", [])}
        # Mỗi lần chỉ phân tích một video: CPU của Cloud Run ít, chạy song song chỉ làm cả hai chậm đi.
        self._lock = threading.Lock()

    # ------------------------------------------------------------------ thông tin
    def classes(self) -> list[dict]:
        r = self.recognizer
        return [{"label": k, "name": v, "role": "cũ" if k in r.old_classes else "mới"}
                for k, v in sorted(r.names.items())]

    def find_sample_by_filename(self, filename: str | None) -> dict | None:
        if not filename:
            return None
        stem = Path(filename).stem
        return next((s for s in self.samples.values() if Path(s["video"]).stem == stem), None)

    def role_of(self, label: int | None) -> str | None:
        if label is None:
            return None
        return "cũ" if label in self.recognizer.old_classes else "mới"

    # ------------------------------------------------------------------ video
    def analyze_video(self, video_path: str | Path, boxes: list | None = None, expected: int | None = None,
                      filename: str | None = None) -> dict:
        """Chạy 3 mô hình trên video. `filename` là tên file gốc, dùng để nhận ra video mẫu."""
        t0 = time.time()
        r = self.recognizer
        if expected is not None and expected not in r.names:
            raise ValueError(f"Nhãn {expected} không có trong 200 đồ vật.")
        sample = self.find_sample_by_filename(filename)
        if sample is not None:
            if boxes is None:                           # video mẫu: tự lấy hộp bao đi kèm
                boxes = parse_boxes((self.bundle / sample["boxes"]).read_bytes())
            if expected is None:
                expected = int(sample["nhan"])
        role = self.role_of(expected)

        with self._lock:
            video = read_video(r, video_path, boxes)
            res = analyze(r, video)

        frames = [{"t": t, "box": [round(float(v), 1) for v in (b if video.has_boxes else w)]}
                  for t, b, w in zip(video.times, video.boxes, video.windows)]
        models, summary = [], []
        for k in MODEL_KEYS:
            title, subtitle = MODEL_INFO[k]
            labels = [int(v) for v in res.labels[k]]
            conf = [round(float(v), 4) for v in res.confidence[k]]
            models.append({"key": k, "title": title, "subtitle": subtitle, "labels": labels,
                           "names": [r.names.get(v, str(v)) for v in labels], "confidence": conf})
            top, share = majority(res.labels[k])
            mean_conf = float(res.confidence[k][res.labels[k] == top].mean())
            summary.append({"model": title, "subtitle": subtitle, "top_label": top,
                            "top_name": r.names.get(top, str(top)), "top_role": self.role_of(top),
                            "share": round(share, 4), "mean_conf": round(mean_conf, 4),
                            "correct": None if expected is None else top == expected})
        return {
            "fps": round(video.fps, 4),
            "frame_size": list(video.frame_size),
            "has_boxes": video.has_boxes,
            "expected": expected,
            "expected_name": None if expected is None else r.names.get(expected),
            "expected_role": role,
            "frames": frames,
            "models": models,
            "summary": summary,
            "story": self.story(res, expected, role),
            "elapsed_s": round(time.time() - t0, 2),
        }

    def story(self, res: VideoResult, expected: int | None, role: str | None) -> str:
        """Một dòng tóm tắt: mỗi mô hình gọi đồ vật là gì, có khớp câu chuyện demo không."""
        if expected is None:
            return ""
        parts = []
        for k in MODEL_KEYS:
            top, _ = majority(res.labels[k])
            ok = top == expected
            note = ""
            if role == "cũ" and k == MODEL_KEYS[2] and not ok:
                note = " (đã quên đồ thuộc task cũ)"
            elif role == "mới" and k == MODEL_KEYS[0] and not ok:
                note = " (chưa từng học đồ này)"
            parts.append(f"{MODEL_INFO[k][0]}: {self.recognizer.names.get(top, top)} {'✓' if ok else '✗'}{note}")
        head = ("Video đồ thuộc task cũ: " if role == "cũ" else f"Video đồ {role}: ") if role else "Video: "
        return head + " · ".join(parts)
