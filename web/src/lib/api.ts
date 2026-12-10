import type { AnalyzeResult, ObjectClass } from './types'

/** Cloud Run giới hạn request ở 32 MiB, server nhận video tối đa 30 MiB. */
export const MAX_VIDEO_BYTES = 30 * 1024 * 1024

export class ApiError extends Error {}

function detailOf(body: unknown, status: number): string {
  if (body && typeof body === 'object' && 'detail' in body) {
    const detail = (body as { detail: unknown }).detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) return 'Dữ liệu gửi lên không hợp lệ.'
  }
  if (status === 413) return 'Video quá lớn: tối đa 30 MB.'
  if (status >= 500) return 'Server gặp lỗi khi xử lý. Hãy thử lại sau ít phút.'
  return `Yêu cầu thất bại (mã ${status}).`
}

export async function fetchClasses(): Promise<ObjectClass[]> {
  const res = await fetch('/api/classes')
  if (!res.ok) throw new ApiError(detailOf(await res.json().catch(() => null), res.status))
  return res.json()
}

export interface AnalyzeInput {
  video: File
  boxes?: File | null
  expected?: number | null
}

/**
 * Gửi video lên /api/analyze. Dùng XMLHttpRequest để biết tiến độ tải lên.
 * `onUploadProgress` nhận giá trị 0–1; khi tải xong (1) thì server bắt đầu phân tích.
 */
export function analyzeVideo(input: AnalyzeInput, onUploadProgress?: (p: number) => void,
                             signal?: AbortSignal): Promise<AnalyzeResult> {
  const form = new FormData()
  form.append('video', input.video, input.video.name)
  if (input.boxes) form.append('boxes', input.boxes, input.boxes.name)
  if (input.expected != null) form.append('expected', String(input.expected))

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/analyze')
    xhr.responseType = 'json'
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onUploadProgress?.(e.loaded / e.total)
    }
    xhr.upload.onload = () => onUploadProgress?.(1)
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response) resolve(xhr.response as AnalyzeResult)
      else reject(new ApiError(detailOf(xhr.response, xhr.status)))
    }
    xhr.onerror = () => reject(new ApiError('Không kết nối được tới server. Kiểm tra mạng rồi thử lại.'))
    xhr.ontimeout = () => reject(new ApiError('Server phản hồi quá lâu. Hãy thử video ngắn hơn.'))
    xhr.onabort = () => reject(new ApiError('Đã hủy.'))
    signal?.addEventListener('abort', () => xhr.abort())
    xhr.send(form)
  })
}

export interface Health {
  status: string
  device: string
  num_classes: number
  max_video_mb: number
}

export async function fetchHealth(): Promise<Health> {
  const res = await fetch('/api/health')
  if (!res.ok) throw new ApiError(detailOf(await res.json().catch(() => null), res.status))
  return res.json()
}
