"""Kiểm thử API bằng gói demo giả (scripts/make_fake_bundle.py), không cần gói thật.

    python -m pytest -q
"""
from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import api
from app.main import create_app
from scripts.make_fake_bundle import make_fake_bundle

N_FRAMES = 24          # khung trong mỗi video giả, quay ở 20 khung/giây
VIDEO_FPS = 20.0       # -> lấy thưa bước 2 -> phân tích 10 khung/giây


@pytest.fixture(scope="session")
def bundle(tmp_path_factory) -> Path:
    return make_fake_bundle(tmp_path_factory.mktemp("bundle"), n_frames=N_FRAMES, video_fps=VIDEO_FPS)


@pytest.fixture(scope="session")
def client(bundle, tmp_path_factory):
    dist = tmp_path_factory.mktemp("dist")
    (dist / "index.html").write_text("<!doctype html><title>demo</title>", encoding="utf-8")
    (dist / "assets").mkdir()
    (dist / "assets" / "app.js").write_text("console.log(1)", encoding="utf-8")
    with TestClient(create_app(str(bundle), device="cpu", web_dist=str(dist))) as c:
        yield c


def sample(bundle: Path, sid: str) -> tuple[bytes, dict]:
    meta = json.loads((bundle / "samples" / f"{sid}.json").read_text(encoding="utf-8"))
    return (bundle / "samples" / f"{sid}.mp4").read_bytes(), meta


def post(client, video: bytes, name: str, boxes: bytes | None = None, expected: int | None = None):
    files = {"video": (name, video, "video/mp4")}
    if boxes is not None:
        files["boxes"] = ("boxes.json", boxes, "application/json")
    data = {} if expected is None else {"expected": str(expected)}
    return client.post("/api/analyze", files=files, data=data)


def check_shape(d: dict) -> None:
    n = len(d["frames"])
    assert n > 0
    ts = [f["t"] for f in d["frames"]]
    assert ts[0] == pytest.approx(0.0)
    assert all(b > a for a, b in zip(ts, ts[1:])), "t phải tăng dần"
    assert all(len(f["box"]) == 4 and f["box"][2] > f["box"][0] and f["box"][3] > f["box"][1] for f in d["frames"])
    assert [m["key"] for m in d["models"]] == ["Mô hình 1", "Mô hình 2 (paper)", "Mô hình 3 (fine-tune)"]
    for m in d["models"]:
        assert len(m["labels"]) == len(m["names"]) == len(m["confidence"]) == n
        assert all(0.0 <= c <= 1.0 for c in m["confidence"])
        assert m["title"] and m["subtitle"]
    assert len(d["summary"]) == 3
    for row in d["summary"]:
        assert 0 < row["share"] <= 1 and 0 <= row["mean_conf"] <= 1
    assert d["frame_size"] == [320, 240]
    assert d["elapsed_s"] >= 0


# ------------------------------------------------------------------ health, classes, frontend
def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    d = r.json()
    assert d["status"] == "ok" and d["num_classes"] == 200 and d["max_video_mb"] == 30


def test_classes(client):
    r = client.get("/api/classes")
    assert r.status_code == 200
    rows = r.json()
    assert len(rows) == 200
    assert set(rows[0]) == {"label", "name", "role"}
    assert sum(c["role"] == "cũ" for c in rows) == 120 and sum(c["role"] == "mới" for c in rows) == 80
    assert rows[82] == {"label": 82, "name": "cốc 3", "role": "cũ"}


def test_frontend_served_with_spa_fallback(client):
    assert "<title>demo</title>" in client.get("/").text
    assert "<title>demo</title>" in client.get("/mot/duong/dan/bat/ky").text
    assert client.get("/assets/app.js").text == "console.log(1)"
    assert client.get("/api/khong-co").status_code == 404


# ------------------------------------------------------------------ /api/analyze
def test_analyze_sample_uses_its_boxes_and_label(client, bundle):
    video, meta = sample(bundle, "gia_cu")
    r = post(client, video, "gia_cu.mp4")
    assert r.status_code == 200, r.text
    d = r.json()
    check_shape(d)
    assert d["has_boxes"] is True
    assert d["expected"] == 82 and d["expected_name"] == "cốc 3" and d["expected_role"] == "cũ"
    assert len(d["frames"]) == N_FRAMES // 2                      # 20 khung/giây -> lấy thưa bước 2
    assert d["fps"] == pytest.approx(VIDEO_FPS / 2)
    assert [f["t"] for f in d["frames"]] == pytest.approx([2 * i / VIDEO_FPS for i in range(N_FRAMES // 2)])
    # Khung 0 không có hộp (chú thích [20, 20, -20, -20]) -> lấy hộp thật kế tiếp (khung gốc thứ 2).
    assert d["frames"][0]["box"] == pytest.approx(meta["boxes"][2], abs=0.1)
    assert d["frames"][1]["box"] == pytest.approx(meta["boxes"][2], abs=0.1)
    assert d["frames"][3]["box"] == pytest.approx(meta["boxes"][6], abs=0.1)
    assert all(isinstance(row["correct"], bool) for row in d["summary"])
    assert d["story"].startswith("Video đồ thuộc task cũ: Mô hình 1:")


def test_analyze_with_uploaded_boxes_and_expected(client, bundle):
    video, meta = sample(bundle, "gia_moi")
    boxes = json.dumps({"boxes": meta["boxes"]}).encode()
    r = post(client, video, "video_bat_ky.mp4", boxes=boxes, expected=7)
    assert r.status_code == 200, r.text
    d = r.json()
    check_shape(d)
    assert d["has_boxes"] is True
    assert d["expected"] == 7 and d["expected_role"] == "mới"
    assert d["frames"][5]["box"] == pytest.approx(meta["boxes"][10], abs=0.1)
    for m, row in zip(d["models"], d["summary"]):
        assert row["correct"] == (row["top_label"] == 7)
        assert row["top_label"] in m["labels"]


def test_analyze_without_boxes_uses_center_window(client, bundle):
    video, _ = sample(bundle, "gia_cu")
    r = post(client, video, "khong_trung_ten.mp4")
    assert r.status_code == 200, r.text
    d = r.json()
    check_shape(d)
    assert d["has_boxes"] is False
    assert d["expected"] is None and d["expected_name"] is None
    assert d["story"] == ""
    assert all(row["correct"] is None for row in d["summary"])
    # Khung 320×240 nhỏ hơn cửa sổ 256: cửa sổ giữa khung bị cắt theo mép ảnh.
    assert all(f["box"] == [32.0, 0.0, 288.0, 240.0] for f in d["frames"])


def test_analyze_bare_list_boxes(client, bundle):
    video, meta = sample(bundle, "gia_cu")
    r = post(client, video, "x.mp4", boxes=json.dumps(meta["boxes"]).encode())
    assert r.status_code == 200 and r.json()["has_boxes"] is True


def test_analyze_too_large_rejected_by_content_length(client):
    big = b"\0" * (api.MAX_VIDEO_BYTES + 3 * 1024 * 1024)
    r = post(client, big, "to.mp4")
    assert r.status_code == 413
    assert "30 MB" in r.json()["detail"]


def test_analyze_too_large_rejected_while_reading(client, bundle, monkeypatch):
    """Video vượt giới hạn dù tổng request chưa vượt (kiểm tra lần hai khi đọc file)."""
    video, _ = sample(bundle, "gia_cu")
    monkeypatch.setattr(api, "MAX_VIDEO_BYTES", len(video) - 1)
    r = post(client, video, "gia_cu.mp4")
    assert r.status_code == 413
    assert "30 MB" in r.json()["detail"]


def test_analyze_bad_inputs(client, bundle):
    video, _ = sample(bundle, "gia_cu")
    assert post(client, video, "a.mp4", boxes=b"khong phai json").status_code == 400
    assert post(client, video, "a.mp4", boxes=b'{"x": 1}').status_code == 400
    assert post(client, video, "a.mp4", expected=999).status_code == 400
    assert post(client, b"khong phai video", "a.mp4").status_code == 400
    assert post(client, b"", "a.mp4").status_code == 400
    assert post(client, video, "a.txt").status_code == 415
    assert client.post("/api/analyze").status_code == 422


def test_fake_bundle_never_overwrites(bundle):
    with pytest.raises(FileExistsError):
        make_fake_bundle(bundle)
