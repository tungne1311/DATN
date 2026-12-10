"""API REST (FastAPI). Tài liệu tự sinh ở /docs."""
from __future__ import annotations

import json
import tempfile
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool

from .service import DemoService
from .video import parse_boxes

router = APIRouter(prefix="/api", tags=["demo"])

# Cloud Run giới hạn một request HTTP/1 ở 32 MiB, nên video tối đa 30 MiB.
MAX_VIDEO_BYTES = 30 * 1024 * 1024
MAX_REQUEST_BYTES = MAX_VIDEO_BYTES + 2 * 1024 * 1024   # chừa chỗ cho file hộp bao và phần đầu multipart
TOO_LARGE_MSG = "Video quá lớn: tối đa 30 MB. Hãy cắt ngắn hoặc nén video rồi thử lại."
ALLOWED_SUFFIXES = {".mp4", ".webm", ".mov", ".m4v", ".mkv", ".avi"}


def _service(request: Request) -> DemoService:
    return request.app.state.service


@router.get("/health")
def health(request: Request):
    s = _service(request)
    return {"status": "ok", "device": str(s.recognizer.device), "num_classes": len(s.recognizer.names),
            "temperatures": s.recognizer.temperatures, "max_video_mb": MAX_VIDEO_BYTES // (1024 * 1024)}


@router.get("/classes")
def classes(request: Request):
    """200 đồ vật: nhãn, tên, cũ (đợt 1) hay mới (đợt 2). Dùng cho ô chọn "đồ vật thật"."""
    return _service(request).classes()


@router.post("/analyze")
async def analyze(request: Request, video: UploadFile = File(..., description="Video mp4/webm/mov, tối đa 30 MB"),
                  boxes: UploadFile | None = File(None, description='JSON {"boxes": [[x0, y0, x1, y1] | null, ...]}'),
                  expected: int | None = Form(None, description="Nhãn thật của đồ vật trong video")):
    """Chạy 3 mô hình trên từng khung (đã lấy thưa ≤ 10 khung/giây). Không vẽ, không trả video."""
    s = _service(request)
    filename = Path(video.filename or "video.mp4").name
    suffix = Path(filename).suffix.lower() or ".mp4"
    if suffix not in ALLOWED_SUFFIXES:
        raise HTTPException(415, f"Định dạng {suffix} chưa hỗ trợ. Hãy dùng mp4, webm hoặc mov.")
    if video.size is not None and video.size > MAX_VIDEO_BYTES:
        raise HTTPException(413, TOO_LARGE_MSG)

    box_list = None
    if boxes is not None and (boxes.filename or boxes.size):
        try:
            box_list = parse_boxes(await boxes.read())
        except (ValueError, KeyError, TypeError, json.JSONDecodeError):
            raise HTTPException(400, 'File hộp bao không đúng định dạng {"boxes": [[x0, y0, x1, y1] hoặc null, ...]}.')

    with tempfile.TemporaryDirectory() as tmp:
        vpath = Path(tmp) / f"video{suffix}"
        size = 0
        with vpath.open("wb") as f:
            while chunk := await video.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_VIDEO_BYTES:
                    raise HTTPException(413, TOO_LARGE_MSG)
                f.write(chunk)
        if size == 0:
            raise HTTPException(400, "File video rỗng.")
        try:
            return await run_in_threadpool(s.analyze_video, vpath, box_list, expected, filename)
        except ValueError as e:
            raise HTTPException(400, str(e))
