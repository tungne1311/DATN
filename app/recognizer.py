"""Nạp 3 mô hình từ gói demo và nhận diện các vùng ảnh (đã cắt quanh đồ vật)."""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from torchvision.transforms.v2 import functional as TF

from .nets import EfcilNet, MahalanobisClassifier

MODEL_KEYS = ("Mô hình 1", "Mô hình 2 (paper)", "Mô hình 3 (fine-tune)")


def _load(path: Path) -> dict:
    return torch.load(path, map_location="cpu", weights_only=True)


@dataclass
class Prediction:
    """Kết quả của một mô hình trên N vùng ảnh."""
    classes: np.ndarray   # (C,) nhãn gốc theo thứ tự cột của probs
    probs: np.ndarray     # (N, C) độ tin cậy đã hiệu chỉnh

    @property
    def labels(self) -> np.ndarray:
        return self.classes[self.probs.argmax(1)]

    def prob_of(self, labels: np.ndarray) -> np.ndarray:
        """Độ tin cậy của nhãn cho trước ở từng dòng (0 nếu mô hình không biết nhãn đó)."""
        col = {int(c): i for i, c in enumerate(self.classes)}
        idx = np.array([col.get(int(v), -1) for v in labels])
        out = self.probs[np.arange(len(labels)), np.clip(idx, 0, None)]
        return np.where(idx >= 0, out, 0.0)


class Recognizer:
    """Ba mô hình của demo: mô hình 1 (120 đồ cũ), mô hình 2 (paper, 200 đồ), mô hình 3 (fine-tune, 200 đồ)."""

    def __init__(self, bundle_dir: str | Path, device: str | None = None, batch_size: int = 64):
        self.bundle = Path(bundle_dir)
        self.meta = json.loads((self.bundle / "meta.json").read_text(encoding="utf-8"))
        self.device = torch.device(device or ("cuda" if torch.cuda.is_available() else "cpu"))
        self.batch_size = batch_size
        self.names = {int(k): v for k, v in self.meta["names"].items()}
        self.old_classes = set(self.meta["old_classes"])
        self.img_size = int(self.meta["img_size"])
        self.crop_size = int(self.meta.get("crop_size", 256))
        self.temperatures = self.meta["temperatures"]
        latent, gamma = int(self.meta["latent_dim"]), float(self.meta["gamma"])
        models = self.bundle / "models"

        def net(file: str) -> tuple[EfcilNet, dict]:
            ckpt = _load(models / file)
            model = EfcilNet(latent)
            model.load_state_dict(ckpt["model"])
            return model.to(self.device).eval(), ckpt

        self.net1, _ = net("model1.pt")
        self.net2, _ = net("model2_stage1.pt")
        self.net3, ckpt3 = net("model3_finetune.pt")
        self.head3 = torch.nn.Linear(latent, ckpt3["head"]["weight"].shape[0])
        self.head3.load_state_dict(ckpt3["head"])
        self.head3.to(self.device).eval()
        self.clf1 = MahalanobisClassifier(_load(models / "stats_model1.pt"), gamma, self.device)
        self.clf2 = MahalanobisClassifier(_load(models / "stats_model2.pt"), gamma, self.device)

    # ------------------------------------------------------------------ cắt vùng
    def crop(self, frame: np.ndarray, box: tuple[float, float, float, float] | None) -> np.ndarray:
        """Cửa sổ crop_size×crop_size quanh tâm hộp bao, cắt theo mép ảnh như bản cropped của iCWT."""
        h, w = frame.shape[:2]
        if box is None:
            cx, cy = w / 2, h / 2
        else:
            cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
        half = self.crop_size / 2
        x0, y0 = int(round(max(0, cx - half))), int(round(max(0, cy - half)))
        x1, y1 = int(round(min(w, cx + half))), int(round(min(h, cy + half)))
        return frame[y0:y1, x0:x1]

    def crop_window(self, frame_shape, box) -> tuple[int, int, int, int]:
        h, w = frame_shape[:2]
        cx, cy = ((box[0] + box[2]) / 2, (box[1] + box[3]) / 2) if box is not None else (w / 2, h / 2)
        half = self.crop_size / 2
        return (int(max(0, cx - half)), int(max(0, cy - half)), int(min(w, cx + half)), int(min(h, cy + half)))

    # ------------------------------------------------------------------ dự đoán
    def _batch(self, crops: list[np.ndarray]) -> torch.Tensor:
        """Giống transform lúc test: Resize((s, s)) trên ảnh uint8."""
        size = [self.img_size, self.img_size]
        out = [TF.resize(torch.from_numpy(np.ascontiguousarray(c)).permute(2, 0, 1), size, antialias=True)
               for c in crops]
        return torch.stack(out)

    @torch.no_grad()
    def predict(self, crops: list[np.ndarray]) -> dict[str, Prediction]:
        """Độ tin cậy đã hiệu chỉnh của 3 mô hình cho từng vùng ảnh (RGB uint8)."""
        scores = {k: [] for k in MODEL_KEYS}
        for start in range(0, len(crops), self.batch_size):
            x = self._batch(crops[start:start + self.batch_size]).to(self.device)
            scores[MODEL_KEYS[0]].append(-self.clf1.distances(self.net1(x)))
            scores[MODEL_KEYS[1]].append(-self.clf2.distances(self.net2(x)))
            scores[MODEL_KEYS[2]].append(self.head3(self.net3(x)).float().cpu())
        classes = {MODEL_KEYS[0]: self.clf1.classes, MODEL_KEYS[1]: self.clf2.classes,
                   MODEL_KEYS[2]: torch.arange(self.head3.out_features)}
        result = {}
        for k in MODEL_KEYS:
            s = torch.cat(scores[k]) / float(self.temperatures[k])
            result[k] = Prediction(classes[k].numpy(), F.softmax(s, dim=1).numpy())
        return result

    def top_k(self, pred: Prediction, row: int = 0, k: int = 5) -> dict[str, float]:
        order = np.argsort(-pred.probs[row])[:k]
        return {self.label_name(int(pred.classes[i])): float(pred.probs[row, i]) for i in order}

    def label_name(self, label: int) -> str:
        tag = "cũ" if label in self.old_classes else "mới"
        return f"{self.names.get(label, str(label))} ({tag})"
