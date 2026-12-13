/** Thông tin cố định của 3 mô hình (khớp app/service.py: MODEL_INFO). */
export const MODEL_CARDS = [
  { key: 'Mô hình 1', index: 1, title: 'Mô hình 1', subtitle: 'trước khi học đồ thuộc task mới', learned: 'Chỉ học 120 đồ thuộc task cũ ở đợt 1.' },
  { key: 'Mô hình 2 (paper)', index: 2, title: 'Mô hình 2', subtitle: 'phương pháp của nhóm', learned: 'Học thêm 80 đồ thuộc task mới mà không giữ lại ảnh đồ thuộc task cũ.' },
  { key: 'Mô hình 3 (fine-tune)', index: 3, title: 'Mô hình 3', subtitle: 'fine-tune thông thường', learned: 'Học thêm 80 đồ thuộc task mới bằng fine-tune thông thường.' },
] as const
