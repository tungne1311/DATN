#!/usr/bin/env bash
# Deploy demo lên Cloud Run (build image từ Dockerfile bằng Cloud Build).
#
#   ./deploy.sh                 # bình thường: tắt hẳn khi không có ai dùng (min-instances 0, không tốn tiền)
#   ./deploy.sh --bao-ve        # ngày bảo vệ: luôn giữ 1 instance chạy sẵn (min-instances 1), không phải chờ khởi động
#   ./deploy.sh --min-instances 0   # sau buổi bảo vệ: đặt lại về 0 để không bị tính tiền instance chạy sẵn
#
# Biến môi trường tùy chọn: SERVICE (mặc định datn), REGION (mặc định asia-southeast1), PROJECT.
set -euo pipefail
cd "$(dirname "$0")"

SERVICE="${SERVICE:-datn}"
REGION="${REGION:-asia-southeast1}"
MIN_INSTANCES=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --bao-ve) MIN_INSTANCES=1 ;;
    --min-instances) MIN_INSTANCES="${2:?thiếu số sau --min-instances}"; shift ;;
    --min-instances=*) MIN_INSTANCES="${1#*=}" ;;
    -h|--help) sed -n '2,10p' "$0"; exit 0 ;;
    *) echo "Không hiểu tham số: $1 (xem ./deploy.sh --help)" >&2; exit 1 ;;
  esac
  shift
done

if [[ ! -f bundle/meta.json ]]; then
  echo "Thiếu bundle/meta.json: giải nén demo_bundle.zip vào bundle/ trước khi deploy." >&2
  exit 1
fi

extra=()
[[ -n "${PROJECT:-}" ]] && extra+=(--project "$PROJECT")

echo "Deploy $SERVICE lên $REGION (min-instances=$MIN_INSTANCES)…"
gcloud run deploy "$SERVICE" --source . --region "$REGION" \
  --memory 4Gi --cpu 4 --execution-environment gen2 --cpu-boost \
  --set-env-vars OMP_NUM_THREADS=4,MKL_NUM_THREADS=4 \
  --max-instances 2 --timeout 300 --allow-unauthenticated \
  --min-instances "$MIN_INSTANCES" ${extra[@]+"${extra[@]}"}

echo "Xong. Đường link:"
gcloud run services describe "$SERVICE" --region "$REGION" ${extra[@]+"${extra[@]}"} --format 'value(status.url)'
