# Web demo: robot học thêm đồ vật mới mà không giữ ảnh cũ

Bản demo gồm một server **FastAPI** chạy mô hình, và một giao diện **React** (Vite, TypeScript, Tailwind, shadcn/ui). Cả hai chạy chung một server và một cổng. Server nạp 3 mô hình đã train ở notebook bước 2:

| Mô hình | Là gì |
|---|---|
| Mô hình 1 | Chỉ học 120 đồ cũ (đợt 1) |
| Mô hình 2 | Học thêm 80 đồ mới bằng phương pháp của nhóm, không dùng lại ảnh đồ cũ |
| Mô hình 3 | Học thêm 80 đồ mới bằng fine-tune thông thường |

Giao diện có một màn hình duy nhất. Người dùng tải video lên, server chạy cả 3 mô hình trên từng khung rồi trả về nhãn, độ tin cậy và hộp bao dạng JSON. Trình duyệt phát chính file vừa tải lên trong 3 khung cạnh nhau, đồng bộ với nhau. Hộp bao và nhãn được vẽ đè lên video bằng `<canvas>`:

- **xanh lá** là nhận đúng, **đỏ** là nhận sai;
- **xanh dương** là chưa biết đồ vật thật (không chọn ở ô "Đồ vật thật").

Server không vẽ hình và không trả video về.

## Cấu trúc

```
icwt_demo_web/
├── app/                    # backend
│   ├── nets.py             # mạng + bộ phân loại Mahalanobis (giống notebook bước 2)
│   ├── recognizer.py       # nạp 3 mô hình, cắt vùng 256×256 quanh tâm hộp bao, độ tin cậy đã hiệu chỉnh
│   ├── video.py            # đọc video (≤ 10 khung/giây), ghép hộp bao, bỏ phiếu ~1 giây
│   ├── service.py          # chạy 3 mô hình, dựng JSON kết quả
│   ├── api.py              # /api/health, /api/classes, /api/analyze
│   └── main.py             # app FastAPI + phục vụ web/dist ở /
├── web/                    # frontend React (npm)
│   └── src/
│       ├── App.tsx
│       ├── components/     # UploadPanel, ObjectPicker, Results, VideoPanel, LabelStrip, SummaryCard, ui/ (shadcn)
│       └── lib/            # api.ts, types.ts, format.ts
├── bundle/                 # giải nén demo_bundle.zip vào đây (meta.json, models/, samples/)
├── scripts/
│   ├── make_fake_bundle.py # tạo gói demo GIẢ để chạy thử khi chưa có gói thật
│   └── e2e_check.py        # kiểm thử giao diện bằng Playwright + chụp màn hình
├── tests/test_api.py       # pytest cho API (dùng gói giả)
├── Dockerfile, .dockerignore, .gcloudignore, deploy.sh
├── requirements.txt        # gói Python để chạy server
└── requirements-dev.txt    # thêm gói để kiểm thử
```

## 1. Chuẩn bị gói mô hình

1. Chạy notebook bước 2 `iCWT_buoc2_ba_mo_hinh_demo.ipynb`, rồi notebook bước 3 `iCWT_buoc3_dong_goi_web_demo.ipynb`. Kết quả là file `MyDrive/datn/icwt/demo_bundle.zip`.
2. Giải nén file đó vào `bundle/`. Sau khi giải nén phải có `bundle/meta.json`, `bundle/models/` và `bundle/samples/`.

Nếu chưa có gói thật, có thể tạo một gói giả để thử luồng chạy. Mô hình trong gói giả khởi tạo ngẫu nhiên nên nhãn ra vô nghĩa. Script không ghi đè nếu `bundle/meta.json` đã có.

```bash
python scripts/make_fake_bundle.py
```

## 2. Chạy trên máy khi phát triển

Cần **Python 3.10+** và **Node 20+**.

```bash
# Backend
python -m venv .venv
source .venv/bin/activate                 # Windows: .venv\Scripts\activate
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements-dev.txt
python -m app.main                        # http://127.0.0.1:8000 (API docs: /docs)

# Frontend: mở terminal khác
cd web
npm install
npm run dev                               # http://localhost:5173, /api được chuyển sang cổng 8000
```

`npm run dev` có hot reload, chuyển tiếp mọi request `/api` sang uvicorn ở cổng 8000 (xem `web/vite.config.ts`).

**Chạy như bản thật, không cần Vite.** Build frontend một lần, sau đó chỉ cần chạy `python -m app.main` rồi mở http://127.0.0.1:8000:

```bash
cd web && npm run build && cd ..
```

Tùy chọn khi chạy server:

| Biến môi trường | Tham số | Mặc định |
|---|---|---|
| `PORT` | `--port` | `8000` |
| `DEMO_BUNDLE` | `--bundle` | `bundle` |
| `DEMO_DEVICE` | `--device` | tự chọn (`cuda` nếu có) |
| `DEMO_WEB_DIST` |  | `web/dist` |

## 3. Kiểm thử

```bash
python -m pytest -q                       # API, dùng gói giả tạo trong thư mục tạm

cd web
npm run lint                              # oxlint, không cho phép cảnh báo
npm run build                             # tsc + vite build

# Giao diện bằng trình duyệt thật. Cần server đang chạy với gói thật và frontend đã build.
cd ..
python -m playwright install chromium     # chỉ cần nếu chưa có Edge/Chrome
python scripts/e2e_check.py               # thêm --headed để xem trình duyệt chạy
```

`e2e_check.py` làm lần lượt:

1. tải `bundle/samples/cap1_cu.mp4` lên;
2. kiểm tra canvas đã vẽ hộp bao;
3. kiểm tra 3 video lệch nhau dưới 0,1 giây khi phát;
4. thử tua bằng dải lịch sử nhãn và bằng phím →, rồi trường hợp không có hộp bao;
5. chụp màn hình 1920×1080 và 1366×768 vào `screenshots/`.

Script dùng Edge (`--channel msedge`) vì bản Chromium của Playwright không phát được H.264. Có thể đổi sang `--channel chrome`.

## 4. Build Docker trên máy

```bash
docker build -t icwt-demo .
docker run --rm -p 8080:8080 icwt-demo    # http://127.0.0.1:8080
```

Dockerfile có hai tầng:

- `node:20` build `web/dist`;
- `python:3.11-slim` cài torch/torchvision **bản CPU**, rồi chép `app/`, `bundle/` (bỏ MP4 mẫu) và `web/dist`.

## 5. Deploy lên Cloud Run

Cần cài [gcloud](https://cloud.google.com/sdk/docs/install), đăng nhập (`gcloud auth login`), chọn project (`gcloud config set project <id>`), và project phải bật billing. Sau đó:

```bash
./deploy.sh                 # min-instances 0: không ai dùng thì không tốn tiền, lần mở đầu chờ khởi động ~30–60 giây
./deploy.sh --bao-ve        # ngày bảo vệ: min-instances 1, luôn có một instance chạy sẵn
./deploy.sh --min-instances 0   # sau buổi bảo vệ: trả về 0 để không bị tính tiền instance chạy sẵn
```

Lệnh bên trong:

```bash
gcloud run deploy datn --source . --region asia-southeast1 \
  --memory 4Gi --cpu 4 --execution-environment gen2 --cpu-boost \
  --set-env-vars OMP_NUM_THREADS=4,MKL_NUM_THREADS=4 \
  --max-instances 2 --timeout 300 --allow-unauthenticated
```

Lưu ý:

- `--allow-unauthenticated` nghĩa là **ai có link cũng mở được**.
- `--source .` tải mã nguồn lên Cloud Build để build image. `.gcloudignore` loại `.venv`, `node_modules` và các file MP4 mẫu cho nhẹ.
- 4 vCPU: video mẫu 8 giây phân tích mất khoảng 5–6 giây (2 vCPU mất khoảng 12 giây). Với min-instances 0, chỉ tính tiền khi có người dùng.
- Mạng yếu làm bước `--source .` (tải khoảng 130 MB, chủ yếu là mô hình) dễ bị ngắt giữa chừng. Khi đó tải thủ công rồi build từ Cloud Storage:
  ```bash
  gcloud meta list-files-for-upload > files.txt && tar --force-local -czf source.tgz -T files.txt
  gcloud storage cp source.tgz gs://<bucket>/source.tgz            # tự thử lại, tải tiếp được
  gcloud builds submit gs://<bucket>/source.tgz --tag <ảnh> --region asia-southeast1
  gcloud run deploy datn --image <ảnh> --region asia-southeast1   # cùng các cờ như trên
  ```
- Video tải lên tối đa **30 MB**, vì Cloud Run giới hạn mỗi request HTTP/1 ở 32 MiB. File lớn hơn bị chặn ngay trên trình duyệt; nếu vẫn tới được server thì server trả lỗi 413.

## 6. API

| Phương thức | Đường dẫn | Mô tả |
|---|---|---|
| GET | `/api/health` | Trạng thái, thiết bị, nhiệt độ hiệu chỉnh |
| GET | `/api/classes` | 200 đồ vật: `label`, `name`, `role` (`cũ`/`mới`) |
| POST | `/api/analyze` | multipart: `video` (bắt buộc, ≤ 30 MB), `boxes` (file JSON, tùy chọn), `expected` (số nguyên, tùy chọn) |

```bash
curl -X POST -F video=@bundle/samples/cap1_cu.mp4 http://127.0.0.1:8000/api/analyze
curl -X POST -F video=@video.mp4 -F boxes=@hop_bao.json -F expected=82 http://127.0.0.1:8000/api/analyze
```

Nếu tên file trùng một video mẫu trong `bundle/meta.json` (ví dụ `cap1_cu.mp4`), server tự lấy hộp bao và nhãn thật của video mẫu đó.

Kết quả trả về:

```json
{
  "fps": 8.5, "frame_size": [640, 480], "has_boxes": true,
  "expected": 82, "expected_name": "cốc 3", "expected_role": "cũ",
  "frames": [{"t": 0.0, "box": [314, 166, 426, 310]}, ...],
  "models": [{"key": "Mô hình 1", "title": "Mô hình 1", "subtitle": "trước khi học đồ mới",
              "labels": [82, ...], "names": ["cốc 3", ...], "confidence": [0.91, ...]}, ...],
  "summary": [{"model": "Mô hình 1", "top_label": 82, "top_name": "cốc 3", "share": 1.0,
               "mean_conf": 0.88, "correct": true, ...}, ...],
  "story": "Video đồ cũ: Mô hình 1: cốc 3 ✓ · Mô hình 2: cốc 3 ✓ · Mô hình 3: cốc 10 ✗ (đã quên đồ cũ)",
  "elapsed_s": 3.2
}
```

Ý nghĩa các trường:

- `t` là thời điểm (giây) của khung đã phân tích trong video gốc, tính bằng chỉ số khung × bước lấy thưa ÷ fps gốc. Frontend dùng `t` để khớp với thời gian đang phát.
- `box` là hộp bao, tính theo pixel của khung gốc. Nếu không có hộp bao, `box` là cửa sổ 256×256 ở giữa khung mà mô hình thật sự nhìn.
- `labels` và `confidence` là nhãn **đã bỏ phiếu** trong cửa sổ khoảng 1 giây và độ tin cậy đã làm mượt.

File hộp bao là JSON, mỗi khung **gốc** một phần tử. `null`, hoặc hộp rỗng như `[20, 20, -20, -20]`, nghĩa là khung đó không có hộp; server sẽ dùng hộp của khung gần nhất.

```json
{"boxes": [[x0, y0, x1, y1], [x0, y0, x1, y1], null]}
```

Dữ liệu: iCubWorld Transformations (Pasquale và cộng sự, 2019), CC BY 4.0, DOI 10.5281/zenodo.3970624.
