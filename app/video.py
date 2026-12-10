"""Đọc video, ghép hộp bao, bỏ phiếu theo thời gian.

Server không vẽ và không xuất video: frontend phát chính file người dùng tải lên và tự vẽ hộp bao.
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

import cv2
import numpy as np

from .recognizer import MODEL_KEYS, Recognizer


# ---------------------------------------------------------------------- hộp bao
def parse_boxes(data: bytes | str | dict | list | None) -> list | None:
    """Đọc nội dung JSON hộp bao ({"boxes": [[x0, y0, x1, y1] hoặc null, ...]} hoặc danh sách trần)."""
    if data is None:
        return None
    if isinstance(data, (bytes, str)):
        data = json.loads(data)
    boxes = data["boxes"] if isinstance(data, dict) else data
    if not isinstance(boxes, list):
        raise ValueError("File hộp bao phải có dạng {\"boxes\": [[x0, y0, x1, y1] hoặc null, ...]}.")
    return boxes


def load_boxes(boxes: list | None, n_frames: int, stride: int = 1) -> list | None:
    """Khớp danh sách hộp bao (theo khung gốc) với các khung đã lấy thưa."""
    if boxes is None:
        return None
    boxes = boxes[::stride][:n_frames]
    # Chú thích iCWT dùng [20, 20, -20, -20] cho khung không có hộp: coi hộp rỗng/đảo là thiếu.
    boxes = [b if b is not None and len(b) == 4 and b[2] > b[0] and b[3] > b[1] else None for b in boxes]
    return boxes + [None] * (n_frames - len(boxes))


def fill_boxes(boxes: list | None, n: int) -> tuple[list, bool]:
    """Khung thiếu hộp bao dùng hộp gần nhất trước đó (hoặc sau đó). Trả về (hộp, có hộp thật không)."""
    if not boxes or all(b is None for b in boxes):
        return [None] * n, False
    out, last = list(boxes), None
    for i, b in enumerate(out):
        last = b if b is not None else last
        out[i] = last
    first = next(b for b in out if b is not None)
    return [b if b is not None else first for b in out], True


# ---------------------------------------------------------------------- đọc video
@dataclass
class VideoCrops:
    """Các vùng đã cắt (đưa vào mô hình) của những khung được phân tích, không giữ khung đầy đủ."""
    crops: list[np.ndarray]
    times: list[float]          # thời điểm (giây) của từng khung đã phân tích trong video gốc
    boxes: list                 # hộp bao đã điền chỗ thiếu (None nếu không có hộp bao)
    windows: list               # cửa sổ thật sự cắt ra (x0, y0, x1, y1)
    has_boxes: bool
    fps: float                  # tốc độ sau khi lấy thưa
    stride: int
    frame_size: tuple[int, int]  # (rộng, cao)


def read_video(recognizer: Recognizer, path: str | Path, boxes: list | None = None,
               max_fps: float = 10.0, max_frames: int = 900) -> VideoCrops:
    """Đọc video, lấy thưa xuống ≤ max_fps khung/giây và cắt vùng quanh hộp bao ngay khi đọc.

    Hộp bao được khớp và điền giống hệt `load_boxes` + `fill_boxes` trên toàn bộ video.
    """
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        raise ValueError("Không mở được video. Hãy dùng file mp4, webm hoặc mov.")
    src_fps = cap.get(cv2.CAP_PROP_FPS)
    if not src_fps or not np.isfinite(src_fps) or src_fps <= 0:
        src_fps = 10.0
    stride = max(1, int(round(src_fps / max_fps)))

    sampled = load_boxes(boxes, len(boxes[::stride]) if boxes else 0, stride) if boxes else None
    filled, has_boxes = fill_boxes(sampled, len(sampled) if sampled else 0)
    if not has_boxes:
        filled = []

    def box_at(j: int):
        if not has_boxes:
            return None
        return filled[j] if j < len(filled) else filled[-1]   # quá cuối file hộp bao: dùng hộp cuối

    out = VideoCrops([], [], [], [], has_boxes, src_fps / stride, stride, (0, 0))
    i = 0
    while len(out.crops) < max_frames:
        ok, frame = cap.read()
        if not ok:
            break
        if i % stride == 0:
            j = len(out.crops)
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            if j == 0:
                out.frame_size = (rgb.shape[1], rgb.shape[0])
            b = box_at(j)
            out.crops.append(np.ascontiguousarray(recognizer.crop(rgb, b)))
            out.windows.append(recognizer.crop_window(rgb.shape, b))
            out.boxes.append(b)
            out.times.append(round(i / src_fps, 4))
        i += 1
    cap.release()
    if not out.crops:
        raise ValueError("Video không có khung nào đọc được.")
    return out


# ---------------------------------------------------------------------- bỏ phiếu theo thời gian
def vote(pred: np.ndarray, window: int) -> np.ndarray:
    h = window // 2
    out = np.empty_like(pred)
    for i in range(len(pred)):
        vals, cnt = np.unique(pred[max(0, i - h): i + h + 1], return_counts=True)
        out[i] = vals[cnt.argmax()]
    return out


def smooth(x: np.ndarray, window: int) -> np.ndarray:
    h = window // 2
    return np.array([x[max(0, i - h): i + h + 1].mean() for i in range(len(x))])


@dataclass
class VideoResult:
    fps: float
    labels: dict = field(default_factory=dict)       # nhãn đã bỏ phiếu theo từng khung
    confidence: dict = field(default_factory=dict)   # độ tin cậy của nhãn đã bỏ phiếu (đã làm mượt)
    raw_labels: dict = field(default_factory=dict)   # nhãn từng khung trước khi bỏ phiếu


def analyze(recognizer: Recognizer, video: VideoCrops) -> VideoResult:
    preds = recognizer.predict(video.crops)
    window = max(1, int(round(video.fps))) | 1          # khoảng 1 giây, số lẻ
    res = VideoResult(video.fps)
    for k, p in preds.items():
        raw = p.labels
        voted = vote(raw, window)
        res.raw_labels[k] = raw
        res.labels[k] = voted
        res.confidence[k] = smooth(p.prob_of(voted), window)
    return res


def majority(labels: np.ndarray) -> tuple[int, float]:
    """(nhãn chiếm đa số, tỉ lệ khung)."""
    vals, cnt = np.unique(labels, return_counts=True)
    return int(vals[cnt.argmax()]), float(cnt.max() / len(labels))


__all__ = ["MODEL_KEYS", "VideoCrops", "VideoResult", "analyze", "fill_boxes", "load_boxes", "majority",
           "parse_boxes", "read_video", "smooth", "vote"]
