import type { FrameInfo } from './types'

export const COLOR_OK = '#1e9e57'
export const COLOR_BAD = '#d64541'
export const COLOR_NEUTRAL = '#257de0'
/** Ô trên dải lịch sử khi không biết đồ vật thật và nhãn khác nhãn chiếm đa số. */
export const COLOR_NEUTRAL_ALT = '#9cc3f0'

export type Verdict = 'ok' | 'bad' | 'unknown'

export function verdictOf(label: number, expected: number | null): Verdict {
  if (expected == null) return 'unknown'
  return label === expected ? 'ok' : 'bad'
}

export function colorOf(verdict: Verdict): string {
  return verdict === 'ok' ? COLOR_OK : verdict === 'bad' ? COLOR_BAD : COLOR_NEUTRAL
}


/** 0,873 -> "87%" */
export function pct(x: number, digits = 0): string {
  return `${(x * 100).toFixed(digits).replace('.', ',')}%`
}

/** 75,25 giây -> "1:15,2" */
export function clock(seconds: number, withTenths = true): string {
  const s = Math.max(0, seconds)
  const m = Math.floor(s / 60)
  const rest = s - m * 60
  const whole = Math.floor(rest)
  const base = `${m}:${String(whole).padStart(2, '0')}`
  return withTenths ? `${base},${Math.floor((rest - whole) * 10)}` : base
}

export function formatBytes(n: number): string {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`
  return `${(n / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

/** Bỏ dấu tiếng Việt để tìm kiếm: "Cốc thủy tinh" -> "coc thuy tinh". */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
}

/** Khung đã phân tích đang hiển thị ở thời điểm `time`: khung cuối cùng có t ≤ time. */
export function frameIndexAt(frames: FrameInfo[], time: number): number {
  let lo = 0
  let hi = frames.length - 1
  if (hi < 0) return -1
  const target = time + 1e-3
  if (target < frames[0].t) return 0
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (frames[mid].t <= target) lo = mid
    else hi = mid - 1
  }
  return lo
}
