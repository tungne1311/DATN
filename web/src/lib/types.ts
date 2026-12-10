/** Kiểu dữ liệu trả về từ API (xem app/service.py). */

export type Role = 'cũ' | 'mới'

export interface ObjectClass {
  label: number
  name: string
  role: Role
}

export interface FrameInfo {
  /** Thời điểm (giây) của khung đã phân tích trong video gốc. */
  t: number
  /** Hộp bao [x0, y0, x1, y1] theo pixel của khung gốc (hoặc cửa sổ đã cắt nếu không có hộp bao). */
  box: [number, number, number, number]
}

export interface ModelResult {
  key: string
  title: string
  subtitle: string
  labels: number[]
  names: string[]
  confidence: number[]
}

export interface SummaryRow {
  model: string
  subtitle: string
  top_label: number
  top_name: string
  top_role: Role | null
  share: number
  mean_conf: number
  correct: boolean | null
}

export interface AnalyzeResult {
  fps: number
  frame_size: [number, number]
  has_boxes: boolean
  expected: number | null
  expected_name: string | null
  expected_role: Role | null
  frames: FrameInfo[]
  models: ModelResult[]
  summary: SummaryRow[]
  story: string
  elapsed_s: number
}
