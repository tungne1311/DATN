import { memo, useCallback, useEffect, useRef } from 'react'
import { CheckCircle2Icon, CircleHelpIcon, XCircleIcon } from 'lucide-react'

import { LensHeader } from '@/components/EmptyStage'
import { LabelStrip } from '@/components/LabelStrip'
import { RoleTag } from '@/components/ObjectPicker'
import { colorOf, frameIndexAt, pct, verdictOf, type Verdict } from '@/lib/format'
import type { FrameInfo, ModelResult, Role, SummaryRow } from '@/lib/types'
import { cn } from '@/lib/utils'

interface Props {
  index: number
  model: ModelResult
  summary: SummaryRow | undefined
  frames: FrameInfo[]
  frameSize: [number, number]
  hasBoxes: boolean
  expected: number | null
  roleOf: (label: number) => Role | null
  src: string
  /** Chỉ số khung đã phân tích đang hiển thị (theo video chính). */
  frameIndex: number
  /** Khung đang được trỏ chuột trên bất kỳ dải lịch sử nào (dùng chung cho cả ba khung). */
  hoverIndex: number | null
  onHoverFrame: (i: number | null) => void
  /** Báo cho bộ điều khiển chung biết phần tử <video> (callback phải ổn định). */
  registerVideo: (el: HTMLVideoElement | null) => void
  onSeekFrame: (i: number) => void
}

function labelText(model: ModelResult, i: number, expected: number | null): { text: string; color: string; verdict: Verdict } {
  const verdict = verdictOf(model.labels[i], expected)
  return { text: `${model.names[i]} · ${pct(model.confidence[i])}`, color: colorOf(verdict), verdict }
}

/** Dấu tích / dấu chéo vẽ bằng nét (không dùng ký tự unicode), cạnh s, góc trên trái (x, y). */
function drawMark(ctx: CanvasRenderingContext2D, verdict: Verdict, x: number, y: number, s: number) {
  if (verdict === 'unknown') return
  ctx.save()
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = Math.max(1.75, s / 6)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  if (verdict === 'ok') {
    ctx.moveTo(x + s * 0.12, y + s * 0.55)
    ctx.lineTo(x + s * 0.4, y + s * 0.82)
    ctx.lineTo(x + s * 0.9, y + s * 0.2)
  } else {
    ctx.moveTo(x + s * 0.18, y + s * 0.18)
    ctx.lineTo(x + s * 0.82, y + s * 0.82)
    ctx.moveTo(x + s * 0.82, y + s * 0.18)
    ctx.lineTo(x + s * 0.18, y + s * 0.82)
  }
  ctx.stroke()
  ctx.restore()
}

const VERDICT_BADGE: Record<Verdict, { text: string; cls: string; Icon: typeof CheckCircle2Icon }> = {
  ok: { text: 'Nhận đúng', cls: 'bg-[#1e9e57]/10 text-[#157a43] border-[#1e9e57]/25', Icon: CheckCircle2Icon },
  bad: { text: 'Nhận sai', cls: 'bg-[#d64541]/10 text-[#b3322e] border-[#d64541]/25', Icon: XCircleIcon },
  unknown: { text: 'Chưa rõ', cls: 'bg-[#257de0]/10 text-[#1d64b5] border-[#257de0]/25', Icon: CircleHelpIcon },
}

const VERDICT_ICON: Record<Verdict, typeof CheckCircle2Icon> = {
  ok: CheckCircle2Icon, bad: XCircleIcon, unknown: CircleHelpIcon,
}

/** Một khung của một mô hình: video + canvas vẽ hộp bao, nhãn lớn, độ tin cậy, dải lịch sử. */
export const VideoPanel = memo(function VideoPanel(props: Props) {
  const {
    index, model, summary, frames, frameSize, hasBoxes, expected, roleOf, src, frameIndex, hoverIndex,
    onHoverFrame, registerVideo, onSeekFrame,
  } = props
  const video = useRef<HTMLVideoElement | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  // Vẽ hộp bao theo currentTime của chính video này, mỗi khung hình của trình duyệt.
  useEffect(() => {
    let raf = 0
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const v = video.current
      const c = canvas.current
      if (!v || !c) return
      const w = c.clientWidth
      const h = c.clientHeight
      const dpr = window.devicePixelRatio || 1
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr)
        c.height = Math.round(h * dpr)
      }
      const ctx = c.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const i = frameIndexAt(frames, v.currentTime)
      if (i < 0) return

      // Vùng thật sự hiển thị video (object-contain: có thể có viền đen hai bên hoặc trên dưới).
      const [fw, fh] = frameSize
      const vw = v.videoWidth || fw
      const vh = v.videoHeight || fh
      const scale = Math.min(w / vw, h / vh)
      const dw = vw * scale
      const dh = vh * scale
      const ox = (w - dw) / 2
      const oy = (h - dh) / 2
      const sx = dw / fw
      const sy = dh / fh

      const [x0, y0, x1, y1] = frames[i].box
      const bx0 = Math.max(ox, ox + x0 * sx)
      const by0 = Math.max(oy, oy + y0 * sy)
      const bx1 = Math.min(ox + dw, ox + x1 * sx)
      const by1 = Math.min(oy + dh, oy + y1 * sy)
      const { text, color, verdict } = labelText(model, i, expected)
      const line = Math.max(2, Math.round(dw / 220))

      ctx.lineWidth = line
      ctx.strokeStyle = color
      ctx.setLineDash(hasBoxes ? [] : [line * 4, line * 3])
      ctx.strokeRect(bx0 + line / 2, by0 + line / 2, bx1 - bx0 - line, by1 - by0 - line)
      ctx.setLineDash([])

      // Nhãn dán sát cạnh trên của hộp (nếu không đủ chỗ phía trên thì nằm ngay bên trong).
      const fontSize = Math.round(Math.min(20, Math.max(12, dw / 32)))
      ctx.font = `600 ${fontSize}px 'Be Vietnam Pro', system-ui, sans-serif`
      const padX = Math.round(fontSize * 0.5)
      const tagH = Math.round(fontSize * 1.6)
      const markS = verdict === 'unknown' ? 0 : Math.round(fontSize * 0.72)
      const markGap = markS ? Math.round(fontSize * 0.35) : 0
      const tagW = Math.min(dw, ctx.measureText(text).width + markS + markGap + padX * 2)
      const tx = Math.min(Math.max(ox, bx0), ox + dw - tagW)
      const ty = by0 - tagH >= oy ? by0 - tagH : by0
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(tx, ty, tagW, tagH, [3, 3, by0 - tagH >= oy ? 0 : 3, 3])
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.textBaseline = 'middle'
      drawMark(ctx, verdict, tx + padX, ty + (tagH - markS) / 2, markS)
      ctx.fillText(text, tx + padX + markS + markGap, ty + tagH / 2 + 1, tagW - padX * 2 - markS - markGap)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [frames, frameSize, hasBoxes, expected, model])

  const setVideo = useCallback((el: HTMLVideoElement | null) => {
    video.current = el
    registerVideo(el)
  }, [registerVideo])

  const i = frameIndex >= 0 ? frameIndex : 0
  const verdict = verdictOf(model.labels[i], expected)
  const color = colorOf(verdict)
  const Icon = VERDICT_ICON[verdict]
  const conf = model.confidence[i] ?? 0
  const overall: Verdict = summary?.correct == null ? 'unknown' : summary.correct ? 'ok' : 'bad'
  const badge = VERDICT_BADGE[overall]

  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card" aria-label={`${model.title}: ${model.subtitle}`}>
      <LensHeader index={index} title={model.title} subtitle={model.subtitle}>
        {summary && (
          <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[13px] font-semibold', badge.cls)}
                title={`Cả video: ${summary.top_name}, ${pct(summary.share)} số khung`}>
            <badge.Icon className="size-4" aria-hidden />
            {overall === 'unknown' ? summary.top_name : badge.text}
          </span>
        )}
      </LensHeader>

      <div className="relative bg-stage" style={{ aspectRatio: `${frameSize[0]} / ${frameSize[1]}` }}>
        <video
          ref={setVideo}
          src={src}
          muted
          playsInline
          preload="auto"
          className="absolute inset-0 size-full object-contain"
          data-model={model.key}
        />
        <canvas ref={canvas} className="pointer-events-none absolute inset-0 size-full" data-overlay={model.key} />
        {!hasBoxes && (
          <div className="absolute top-2.5 left-2.5 rounded-md bg-black/70 px-2 py-1 text-xs text-white">
            Không có hộp bao: mô hình nhìn vùng giữa khung hình
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 px-4 pt-3.5 pb-4">
        <div className="flex items-center gap-2.5" data-current-label>
          <Icon className="size-7 shrink-0 xl:size-8" style={{ color }} aria-hidden />
          <span className="min-w-0 truncate text-2xl leading-tight font-semibold tracking-tight xl:text-[28px]" style={{ color }}>
            {frameIndex >= 0 ? model.names[i] : '–'}
          </span>
          {frameIndex >= 0 && <RoleTag role={roleOf(model.labels[i])} />}
          <span className="ml-auto text-xl font-semibold tabular-nums xl:text-2xl" style={{ color }}>
            {frameIndex >= 0 ? pct(conf) : ''}
          </span>
          <span className="sr-only">{verdict === 'ok' ? 'nhận đúng' : verdict === 'bad' ? 'nhận sai' : ''}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className="h-full rounded-full transition-[width] duration-200 ease-out"
               style={{ width: `${Math.round(conf * 100)}%`, background: color }} />
        </div>
        <LabelStrip model={model} frames={frames} expected={expected} index={frameIndex} hoverIndex={hoverIndex}
                    onHoverFrame={onHoverFrame} onSeekFrame={onSeekFrame} />
      </div>
    </article>
  )
})

