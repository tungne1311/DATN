import { memo, useMemo, useRef, useState, type MouseEvent } from 'react'
import { CheckIcon, XIcon } from 'lucide-react'

import {
  COLOR_NEUTRAL, COLOR_NEUTRAL_ALT, clock, colorOf, pct, verdictOf,
} from '@/lib/format'
import type { FrameInfo, ModelResult } from '@/lib/types'

interface Props {
  model: ModelResult
  frames: FrameInfo[]
  expected: number | null
  index: number
  /** Khung đang trỏ chuột trên bất kỳ dải nào: ba dải là một trục thời gian chung. */
  hoverIndex: number | null
  onHoverFrame: (i: number | null) => void
  onSeekFrame: (i: number) => void
}

/** Video dài thì gộp ô liền nhau cùng màu; ngắn thì vẽ từng ô để thấy được từng khung. */
const MAX_CELLS = 160

/**
 * Dải lịch sử nhãn: mỗi khung đã phân tích là một ô màu đúng/sai, con trỏ chạy theo thời gian phát.
 * Trỏ chuột trên một dải thì cùng khung đó sáng lên ở cả ba dải; bấm để tua cả ba video.
 */
export const LabelStrip = memo(function LabelStrip(props: Props) {
  const { model, frames, expected, index, hoverIndex, onHoverFrame, onSeekFrame } = props
  const box = useRef<HTMLDivElement>(null)
  const [here, setHere] = useState(false)
  const n = frames.length

  const colors = useMemo(() => {
    if (expected != null) return model.labels.map((l) => colorOf(verdictOf(l, expected)))
    // Không biết đồ vật thật: nhãn chiếm đa số tô đậm, nhãn khác tô nhạt.
    const count = new Map<number, number>()
    model.labels.forEach((l) => count.set(l, (count.get(l) ?? 0) + 1))
    const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
    return model.labels.map((l) => (l === top ? COLOR_NEUTRAL : COLOR_NEUTRAL_ALT))
  }, [model.labels, expected])

  const runs = useMemo(() => {
    const out: { start: number; end: number; color: string }[] = []
    colors.forEach((c, i) => {
      const last = out[out.length - 1]
      if (n <= MAX_CELLS || !last || last.color !== c) out.push({ start: i, end: i + 1, color: c })
      else last.end = i + 1
    })
    return out
  }, [colors, n])

  const indexFromEvent = (e: MouseEvent) => {
    const rect = box.current!.getBoundingClientRect()
    return Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * n)))
  }

  const tip = here && hoverIndex != null ? (() => {
    const v = verdictOf(model.labels[hoverIndex], expected)
    const Mark = v === 'ok' ? CheckIcon : v === 'bad' ? XIcon : null
    return (
      <>
        {clock(frames[hoverIndex].t)} ·{' '}
        {Mark && <Mark className="inline size-3.5 -translate-y-px" strokeWidth={3} style={{ color: colorOf(v) }} aria-label={v === 'ok' ? 'đúng' : 'sai'} />}
        {model.names[hoverIndex]} · {pct(model.confidence[hoverIndex])}
      </>
    )
  })() : null
  const gap = n <= MAX_CELLS ? 1 : 0

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between text-xs text-muted-foreground">
        <span>Lịch sử nhãn</span>
        <span className="tabular-nums">{index >= 0 ? `khung ${index + 1}/${n}` : `${n} khung`}</span>
      </div>
      <div
        ref={box}
        role="slider"
        aria-label={`Lịch sử nhãn của ${model.title}: bấm để tua`}
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={index + 1}
        tabIndex={-1}
        data-strip={model.key}
        className="relative h-6 cursor-pointer outline-none xl:h-7"
        onMouseMove={(e) => { setHere(true); onHoverFrame(indexFromEvent(e)) }}
        onMouseLeave={() => { setHere(false); onHoverFrame(null) }}
        onClick={(e) => onSeekFrame(indexFromEvent(e))}
      >
        <div className="absolute inset-0 overflow-hidden rounded-[5px] bg-card">
          {runs.map((r) => (
            <div key={r.start} className="absolute inset-y-0"
                 style={{
                   left: `${(r.start / n) * 100}%`,
                   width: `calc(${((r.end - r.start) / n) * 100}% - ${gap}px)`,
                   background: r.color,
                 }} />
          ))}
        </div>
        {hoverIndex != null && (
          <div className="pointer-events-none absolute -inset-y-0.5 rounded-[3px] bg-white/45 ring-2 ring-foreground"
               style={{ left: `${(hoverIndex / n) * 100}%`, width: `max(${100 / n}%, 3px)` }} />
        )}
        {index >= 0 && (
          <div className="pointer-events-none absolute -inset-y-1 w-[3px] -translate-x-1/2 rounded-full bg-foreground shadow-[0_0_0_2px_white]"
               style={{ left: `${((index + 0.5) / n) * 100}%` }} data-cursor />
        )}
        {tip && hoverIndex != null && (
          <div role="tooltip"
               className="pointer-events-none absolute bottom-full z-20 mb-2 -translate-x-1/2 rounded-md bg-foreground px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-background tabular-nums shadow-[0_6px_16px_-6px_rgb(0_0_0/0.4)]"
               style={{ left: `clamp(90px, ${((hoverIndex + 0.5) / n) * 100}%, calc(100% - 90px))` }}>
            {tip}
          </div>
        )}
      </div>
    </div>
  )
})
