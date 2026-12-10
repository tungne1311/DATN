"""Server demo: API ở /api (tài liệu ở /docs), giao diện React đã build (web/dist) ở /.

    python -m app.main                       # máy cá nhân: mở http://127.0.0.1:8000
    uvicorn app.main:app --port 8000         # cách Docker/Cloud Run chạy

Biến môi trường: PORT (mặc định 8000), DEMO_BUNDLE (mặc định "bundle"), DEMO_DEVICE (cpu/cuda),
DEMO_WEB_DIST (mặc định "web/dist").
"""
from __future__ import annotations

import argparse
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse

from . import api
from .service import DemoService

ROOT = Path(__file__).resolve().parent.parent


def create_app(bundle_dir: str | None = None, device: str | None = None, web_dist: str | None = None) -> FastAPI:
    """Tạo app. Mô hình được nạp lúc khởi động (lifespan), không phải lúc import."""

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        bundle = bundle_dir or os.environ.get("DEMO_BUNDLE", "bundle")
        app.state.service = DemoService(bundle, device or os.environ.get("DEMO_DEVICE") or None)
        yield

    app = FastAPI(title="Demo EFCIL trên iCubWorld Transformations",
                  description="3 mô hình: trước khi học thêm, phương pháp của nhóm, fine-tune thông thường.",
                  lifespan=lifespan)

    @app.middleware("http")
    async def limit_upload_size(request: Request, call_next):
        """Chặn request quá cỡ trước khi đọc phần thân (Cloud Run giới hạn 32 MiB)."""
        if request.method == "POST" and request.url.path.startswith("/api/"):
            length = request.headers.get("content-length")
            if length and length.isdigit() and int(length) > api.MAX_REQUEST_BYTES:
                return JSONResponse({"detail": api.TOO_LARGE_MSG}, status_code=413)
        return await call_next(request)

    app.include_router(api.router)

    dist = Path(web_dist or os.environ.get("DEMO_WEB_DIST", ROOT / "web" / "dist")).resolve()
    index = dist / "index.html"

    @app.get("/{path:path}", include_in_schema=False)
    def frontend(path: str):
        """Phục vụ frontend đã build; đường dẫn không phải file thì trả về index.html (SPA)."""
        if path.startswith("api/"):
            return JSONResponse({"detail": "Không có endpoint này."}, status_code=404)
        target = (dist / path).resolve()
        if path and target.is_file() and target.is_relative_to(dist):
            return FileResponse(target)
        if index.is_file():
            return FileResponse(index, headers={"Cache-Control": "no-cache"})
        return JSONResponse({"detail": "Chưa build frontend: chạy `npm run build` trong thư mục web/."},
                            status_code=503)

    return app


app = create_app()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--bundle", default=os.environ.get("DEMO_BUNDLE", "bundle"), help="thư mục gói demo")
    parser.add_argument("--host", default=os.environ.get("HOST", "0.0.0.0"))
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8000")))
    parser.add_argument("--device", default=None, help="cpu hoặc cuda (mặc định: tự chọn)")
    args = parser.parse_args()

    import uvicorn
    print(f"Giao diện: http://127.0.0.1:{args.port}/   ·   API: http://127.0.0.1:{args.port}/docs")
    uvicorn.run(create_app(args.bundle, args.device), host=args.host, port=args.port)


if __name__ == "__main__":
    main()
