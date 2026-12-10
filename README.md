# DATN: Robot học thêm đồ vật mới mà không giữ ảnh cũ

Web demo cho đồ án tốt nghiệp về **học tăng dần theo lớp không lưu mẫu cũ** (exemplar-free class-incremental learning, EFCIL). Bạn tải lên một video người cầm đồ vật, và ba mô hình cùng nhận diện từng khung hình, hiển thị cạnh nhau để so sánh mô hình nào còn nhớ đồ cũ, mô hình nào đã quên.

**Dùng thử:** https://datn-135602330362.asia-southeast1.run.app
(Lần mở đầu có thể phải chờ 10–30 giây để server khởi động.)

![Ba mô hình nhận diện cùng một video](screenshots/1920x1080.png)

## Ba mô hình được so sánh

| | Cách học | Kết quả mong đợi trên đồ cũ |
|---|---|---|
| **Mô hình 1** | Chỉ học 120 đồ vật ở đợt 1 | Nhận đúng (mốc chuẩn), nhưng không biết 80 đồ mới |
| **Mô hình 2** | Học thêm 80 đồ mới bằng phương pháp của nhóm, không dùng lại ảnh đồ cũ | Vẫn nhận đúng đồ cũ, đồng thời biết đồ mới |
| **Mô hình 3** | Học thêm 80 đồ mới bằng fine-tune thông thường | Hay nhận nhầm đồ cũ thành đồ mới (quên thảm khốc) |

Ví dụ với video mẫu `cap1_cu.mp4` (một chiếc cốc thuộc nhóm đồ cũ), Mô hình 1 và 2 nhận đúng "cốc 3", còn Mô hình 3 nhận thành "cốc 10".

## Giao diện làm được gì

- **Ba khung video phát đồng bộ.** Cả ba phát chính file bạn tải lên, lệch nhau không quá 0,1 giây. Hộp bao và nhãn được vẽ đè lên video: **xanh lá** là nhận đúng, **đỏ** là nhận sai, **xanh dương** là chưa chấm (chưa chọn đồ vật thật).
- **Dải lịch sử nhãn.** Mỗi mô hình có một dải màu, mỗi ô là một khung hình. Rê chuột lên một dải thì cả ba dải cùng hiện vị trí đó; bấm vào thì cả ba video cùng tua tới khung đó.
- **Phím tắt:** `Space` để phát/dừng, `←` `→` để lùi/tiến từng khung.
- **Bảng tổng kết:** nhãn chiếm đa số, tỉ lệ khung, độ tin cậy trung bình và kết luận đúng/sai của từng mô hình. Có thể tải toàn bộ kết quả dạng JSON.
- Thiết kế cho máy chiếu 1920×1080 và laptop 1366×768.

## Video mẫu

Thư mục [`bundle/samples/`](bundle/samples/) có 12 video thuộc 3 bộ (`cap1`, `cap2`, `cap3`):

- `capN_cu.mp4`: một đồ vật **cũ** (thuộc 120 đồ học ở đợt 1), khoảng 8 giây.
- `capN_moi.mp4`: một đồ vật **mới** (thuộc 80 đồ học thêm).
- `*_full.mp4`: bản dài hơn của cùng video.
- File `.json` cùng tên: hộp bao của từng khung.

Khi tải lên một video mẫu, server nhận ra tên file và tự lấy hộp bao cùng đồ vật thật, không cần chọn thêm gì. Với video của riêng bạn, có thể kèm file hộp bao (xem [API](#api)) và chọn đồ vật thật để chấm đúng/sai.

## Cách hoạt động

```
trình duyệt ── video ──▶ FastAPI ── đọc ≤ 10 khung/giây ──▶ cắt vùng 256×256 quanh hộp bao
     ▲                                                           │
     │                                          3 mô hình (ResNet-18 + bộ phân loại Mahalanobis)
     │                                                           │
     └──── JSON: nhãn, độ tin cậy, hộp bao từng khung ◀── bỏ phiếu trong cửa sổ ~1 giây
```

Server không vẽ hình và không trả video về. Trình duyệt phát file gốc và tự vẽ hộp bao lên `<canvas>` theo thời gian đang phát.

- **Backend:** Python, FastAPI, PyTorch (chạy được trên CPU), OpenCV.
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui, font Be Vietnam Pro (đóng gói sẵn, không cần mạng).
- **Triển khai:** Docker, Google Cloud Run.

## Chạy trên máy

Cần **Python 3.10+** và **Node 20+**. Repo đã có sẵn mô hình trong `bundle/`.

```bash
git clone https://github.com/tungne1311/DATN.git
cd DATN

# Backend
python -m venv .venv
source .venv/bin/activate                 # Windows: .venv\Scripts\activate
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements-dev.txt

# Frontend: build một lần, server sẽ phục vụ luôn
cd web && npm install && npm run build && cd ..

python -m app.main                        # mở http://127.0.0.1:8000 (tài liệu API: /docs)
```

Khi sửa giao diện, chạy thêm `npm run dev` trong `web/` (http://localhost:5173, có hot reload; các request `/api` được chuyển sang cổng 8000).

Biến môi trường của server:

| Biến | Tham số | Mặc định |
|---|---|---|
| `PORT` | `--port` | `8000` |
| `DEMO_BUNDLE` | `--bundle` | `bundle` |
| `DEMO_DEVICE` | `--device` | `cuda` nếu có, không thì `cpu` |
| `DEMO_WEB_DIST` | | `web/dist` |

### Chạy bằng Docker

```bash
docker build -t datn .
docker run --rm -p 8080:8080 datn         # mở http://127.0.0.1:8080
```

Image có hai tầng: `node:20` build giao diện, rồi `python:3.11-slim` với PyTorch bản CPU.

## Kiểm thử

```bash
python -m pytest -q                       # 11 test cho API, dùng gói mô hình giả tạo tạm

cd web
npm run lint                              # oxlint, không cho phép cảnh báo
npm run build                             # kiểm tra kiểu TypeScript + build
cd ..

# Kiểm thử trên trình duyệt thật (cần server đang chạy và giao diện đã build)
python scripts/e2e_check.py               # thêm --headed để xem trình duyệt chạy
python scripts/e2e_check.py --url https://<link-cloud-run>   # chạy trên bản đã deploy
```

`e2e_check.py` dùng Playwright với Microsoft Edge (bản Chromium đi kèm Playwright không phát được H.264; có thể đổi sang `--channel chrome`). Script lần lượt:

1. tải video mẫu lên và chờ kết quả;
2. kiểm tra hộp bao đã được vẽ trên cả ba khung;
3. kiểm tra ba video phát đồng bộ;
4. thử tua bằng dải lịch sử và phím mũi tên;
5. chụp màn hình 1920×1080 và 1366×768 vào `screenshots/`;
6. thử một video không có hộp bao.

Muốn thử luồng chạy mà không dùng mô hình thật: `python scripts/make_fake_bundle.py --out <thư mục>` tạo một gói mô hình giả (nhãn ra ngẫu nhiên).

## Deploy lên Google Cloud Run

Cần cài [gcloud](https://cloud.google.com/sdk/docs/install), đăng nhập, chọn một project đã bật billing, rồi chạy:

```bash
./deploy.sh                       # min-instances 0: không ai dùng thì không tốn tiền
./deploy.sh --bao-ve              # ngày bảo vệ: luôn giữ 1 instance chạy sẵn, không phải chờ khởi động
./deploy.sh --min-instances 0     # sau buổi bảo vệ: trả về 0 để thôi tính tiền
```

Service tên `datn`, vùng `asia-southeast1`, cấu hình 4 vCPU / 4 GiB. Với cấu hình này, video mẫu 8 giây phân tích mất khoảng 5–6 giây. Ai có link cũng mở được (`--allow-unauthenticated`).

Video tải lên tối đa **30 MB**, vì Cloud Run giới hạn mỗi request ở 32 MiB.

<details>
<summary>Khi mạng yếu, bước tải mã nguồn (~130 MB) bị ngắt giữa chừng</summary>

Đóng gói và tải lên Cloud Storage trước (lệnh này tự thử lại và tải tiếp được), rồi build từ đó:

```bash
gcloud meta list-files-for-upload > files.txt && tar --force-local -czf source.tgz -T files.txt
gcloud storage cp source.tgz gs://<bucket>/source.tgz
gcloud builds submit gs://<bucket>/source.tgz --tag <ảnh> --region asia-southeast1
gcloud run deploy datn --image <ảnh> --region asia-southeast1 \
  --memory 4Gi --cpu 4 --execution-environment gen2 --cpu-boost \
  --set-env-vars OMP_NUM_THREADS=4,MKL_NUM_THREADS=4 \
  --max-instances 2 --timeout 300 --allow-unauthenticated
```

</details>

## API

| Phương thức | Đường dẫn | Mô tả |
|---|---|---|
| GET | `/api/health` | Trạng thái server, thiết bị, số đồ vật |
| GET | `/api/classes` | 200 đồ vật: `label`, `name`, `role` (`cũ` / `mới`) |
| POST | `/api/analyze` | multipart: `video` (bắt buộc, ≤ 30 MB), `boxes` (file JSON, tùy chọn), `expected` (mã đồ vật thật, tùy chọn) |

```bash
curl -F video=@bundle/samples/cap1_cu.mp4 http://127.0.0.1:8000/api/analyze
curl -F video=@video.mp4 -F boxes=@hop_bao.json -F expected=82 http://127.0.0.1:8000/api/analyze
```

Kết quả (rút gọn):

```json
{
  "fps": 8.5, "frame_size": [640, 480], "has_boxes": true,
  "expected": 82, "expected_name": "cốc 3",
  "frames": [{"t": 0.0, "box": [314, 166, 426, 310]}],
  "models": [{"key": "Mô hình 1", "title": "Mô hình 1", "subtitle": "trước khi học đồ mới",
              "labels": [82], "names": ["cốc 3"], "confidence": [0.91]}],
  "summary": [{"model": "Mô hình 1", "top_label": 82, "top_name": "cốc 3",
               "share": 1.0, "mean_conf": 0.88, "correct": true}],
  "story": "Video đồ cũ: Mô hình 1: cốc 3 ✓ · Mô hình 2: cốc 3 ✓ · Mô hình 3: cốc 10 ✗ (đã quên đồ cũ)",
  "elapsed_s": 3.2
}
```

- `t`: thời điểm (giây) của khung trong video gốc.
- `box`: hộp bao theo pixel của khung gốc. Nếu video không có hộp bao, đây là cửa sổ 256×256 ở giữa khung mà mô hình thật sự nhìn.
- `labels`, `confidence`: nhãn sau khi bỏ phiếu trong cửa sổ khoảng 1 giây, và độ tin cậy đã hiệu chỉnh, làm mượt.

File hộp bao có một phần tử cho mỗi khung của video gốc; `null` nghĩa là khung đó không có hộp, khi đó server dùng hộp của khung gần nhất:

```json
{"boxes": [[x0, y0, x1, y1], [x0, y0, x1, y1], null]}
```

## Cấu trúc thư mục

```
DATN/
├── app/                  # backend FastAPI
│   ├── nets.py           # mạng và bộ phân loại Mahalanobis
│   ├── recognizer.py     # nạp 3 mô hình, cắt vùng quanh hộp bao, hiệu chỉnh độ tin cậy
│   ├── video.py          # đọc video, ghép hộp bao, bỏ phiếu theo thời gian
│   ├── service.py        # chạy 3 mô hình, dựng JSON kết quả
│   ├── api.py            # các endpoint /api
│   └── main.py           # tạo app, phục vụ giao diện đã build
├── web/                  # frontend React
│   ├── src/components/   # UploadPanel, VideoPanel, LabelStrip, Results, SummaryCard, ...
│   ├── src/lib/          # gọi API, kiểu dữ liệu, định dạng
│   └── DESIGN.md         # hệ thiết kế giao diện
├── bundle/               # mô hình (models/), video mẫu (samples/), meta.json
├── scripts/              # e2e_check.py, make_fake_bundle.py
├── tests/                # pytest cho API
├── screenshots/          # ảnh chụp giao diện
├── Dockerfile
└── deploy.sh
```

Gói `bundle/` được tạo từ các notebook huấn luyện của đồ án (bước 2: huấn luyện ba mô hình; bước 3: đóng gói cho web demo).

## Dữ liệu

iCubWorld Transformations (Pasquale và cộng sự, 2019), giấy phép CC BY 4.0, DOI [10.5281/zenodo.3970624](https://doi.org/10.5281/zenodo.3970624).
