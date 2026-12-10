# syntax=docker/dockerfile:1

# ---- Tầng 1: build frontend React (web/dist) ----
FROM node:20 AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

# ---- Tầng 2: server FastAPI + PyTorch bản CPU ----
FROM python:3.11-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PORT=8080 \
    DEMO_BUNDLE=/app/bundle \
    DEMO_DEVICE=cpu
WORKDIR /app

# torch/torchvision bản CPU trước (nhẹ hơn nhiều so với bản CUDA), rồi các gói còn lại.
RUN pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY app/ app/
COPY bundle/ bundle/
COPY --from=web /web/dist web/dist

# Số luồng PyTorch = số CPU của Cloud Run (--cpu 2). Để mặc định, torch thấy toàn bộ CPU của máy chủ
# và chạy quá nhiều luồng trên 2 CPU: đo được chậm gấp ~2,7 lần. Đổi --cpu thì đổi theo.
ENV OMP_NUM_THREADS=2 \
    MKL_NUM_THREADS=2

RUN useradd --create-home --uid 10001 demo
USER demo
EXPOSE 8080
# Cloud Run đặt biến PORT; chạy ở máy thì mặc định 8080 (docker run -p 8080:8080 ...).
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
