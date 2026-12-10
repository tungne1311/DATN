"""Mạng và bộ phân loại của paper, bản chỉ dùng để suy luận.

Giống hệt `efcil/model.py` và `efcil/gaussian.py` trong notebook bước 2, để nạp đúng checkpoint.
"""
from __future__ import annotations

import torch
import torch.nn as nn
import torch.nn.functional as F
import torchvision

IMAGENET_MEAN = (0.485, 0.456, 0.406)
IMAGENET_STD = (0.229, 0.224, 0.225)


class EfcilNet(nn.Module):
    """Backbone ResNet-18 (h, 512 chiều) + projector affine z = h Pᵀ + b (S chiều)."""

    backbone_dim = 512

    def __init__(self, latent_dim: int = 64):
        super().__init__()
        self.backbone = torchvision.models.resnet18(weights=None)
        self.backbone.fc = nn.Identity()
        self.projector = nn.Linear(self.backbone_dim, latent_dim)
        self.register_buffer("pixel_mean", torch.tensor(IMAGENET_MEAN).view(1, 3, 1, 1))
        self.register_buffer("pixel_std", torch.tensor(IMAGENET_STD).view(1, 3, 1, 1))

    def forward(self, images: torch.Tensor) -> torch.Tensor:
        """Ảnh uint8 (N, 3, H, W) -> z (N, S)."""
        x = (images.float() / 255.0 - self.pixel_mean) / self.pixel_std
        return self.projector(self.backbone(x))


class MahalanobisClassifier:
    """PT 15–17: Σ̃ = Σ + γ·tr(Σ)/S·I, R = D^-1/2 Σ̃ D^-1/2, z và μ chuẩn hóa L2."""

    def __init__(self, stats: dict, gamma: float = 3.0, device: torch.device | str = "cpu"):
        self.device = torch.device(device)
        covs = stats["covs"].float()
        eye = torch.eye(covs.shape[-1])
        v_bar = covs.diagonal(dim1=-2, dim2=-1).mean(-1)
        shrunk = covs + gamma * v_bar[:, None, None] * eye
        std = shrunk.diagonal(dim1=-2, dim2=-1).sqrt()
        corr = shrunk / (std[:, :, None] * std[:, None, :])
        self.precisions = torch.linalg.inv(corr).to(self.device)
        self.centers = F.normalize(stats["means"].float(), dim=-1).to(self.device)
        self.classes = stats["classes"].long()

    @torch.no_grad()
    def distances(self, z: torch.Tensor, chunk: int = 512) -> torch.Tensor:
        """(N, S) -> (N, C) khoảng cách Mahalanobis tới từng lớp."""
        out = []
        for part in F.normalize(z.float(), dim=-1).split(chunk):
            delta = part.to(self.device)[:, None, :] - self.centers[None]
            out.append((torch.einsum("ncs,cst->nct", delta, self.precisions) * delta).sum(-1).cpu())
        return torch.cat(out)
