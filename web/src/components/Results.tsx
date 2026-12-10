import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeftIcon, ArrowRightIcon, DownloadIcon, MaximizeIcon, MinimizeIcon, PauseIcon, PlayIcon, StepBackIcon, StepForwardIcon,
} from 'lucide-react'

import { RoleTag } from '@/components/ObjectPicker'
import { SummaryCard } from '@/components/SummaryCard'
import { VideoPanel } from '@/components/VideoPanel'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { clock, frameIndexAt } from '@/lib/format'
import type { AnalyzeResult, Role } from '@/lib/types'
import { cn } from '@/lib/utils'

interface Props {
  result: AnalyzeResult
  src: string
  fileName: string
  roleOf: (label: number) => Role | null
}

type VideoList = { current: (HTMLVideoElement | null)[] }
const allOf = (r: VideoList) => r.current.filter((v): v is HTMLVideoElement => !!v)
const masterOf = (r: VideoList) => r.current[0] ?? null

/** Đang phát mà lệch quá ngưỡng này (giây) thì tua cứng video phụ; lệch nhỏ hơn thì chỉnh nhẹ tốc độ. */
const HARD_SYNC = 0.25
const SOFT_SYNC = 0.015

export function Results({ result, src, fileName, roleOf }: Props) {
  const videos = useRef<(HTMLVideoElement | null)[]>([])
  const root = useRef<HTMLDivElement>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [rate, setRate] = useState('1')
  const [fullscreen, setFullscreen] = useState(false)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const { frames } = result
  const index = frameIndexAt(frames, time)

  const registers = useMemo(
    () => result.models.map((_, i) => (el: HTMLVideoElement | null) => { videos.current[i] = el }),
    [result.models],
  )

  // Đồng hồ chung: video thứ nhất là video chính, hai video còn lại bám theo.
  useEffect(() => {
    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const m = masterOf(videos)
      if (!m) return
      const t = m.currentTime
      for (const v of allOf(videos)) {
        if (v === m || v.seeking) continue
        const drift = v.currentTime - t
        if (m.paused || m.seeking) {
          if (Math.abs(drift) > 1e-3 && !m.seeking) v.currentTime = t
          continue
        }
        if (v.paused && !m.ended) void v.play().catch(() => {})
        if (Math.abs(drift) > HARD_SYNC) {
          v.currentTime = t
          v.playbackRate = m.playbackRate
        } else if (Math.abs(drift) > SOFT_SYNC) {
          v.playbackRate = m.playbackRate * (1 - Math.max(-0.15, Math.min(0.15, drift * 2)))
        } else if (v.playbackRate !== m.playbackRate) {
          v.playbackRate = m.playbackRate
        }
      }
      setTime((prev) => (Math.abs(prev - t) > 1e-3 ? t : prev))
      if (m.duration && Number.isFinite(m.duration)) setDuration((d) => (d === m.duration ? d : m.duration))
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const seek = useCallback((t: number) => {
    const m = masterOf(videos)
    const end = m?.duration && Number.isFinite(m.duration) ? m.duration : Infinity
    const target = Math.min(Math.max(0, t), Math.max(0, end - 0.01))
    for (const v of allOf(videos)) v.currentTime = target
    setTime(target)
  }, [])

  const play = useCallback(async () => {
    const m = masterOf(videos)
    if (!m) return
    if (m.ended || (m.duration && m.currentTime >= m.duration - 0.02)) seek(0)
    const t = m.currentTime
    for (const v of allOf(videos)) if (Math.abs(v.currentTime - t) > 1e-3) v.currentTime = t
    try {
      await Promise.all(allOf(videos).map((v) => v.play()))
      setPlaying(true)
    } catch {
      setPlaying(false)
    }
  }, [seek])

  const pause = useCallback(() => {
    const m = masterOf(videos)
    for (const v of allOf(videos)) v.pause()
    if (m) for (const v of allOf(videos)) v.currentTime = m.currentTime
    setPlaying(false)
  }, [])

  const toggle = useCallback(() => (masterOf(videos)?.paused === false ? pause() : void play()), [play, pause])

  /** Tua tới khung đã phân tích thứ i (cộng một chút để trình duyệt hiện đúng khung đó). */
  const seekFrame = useCallback((i: number) => {
    const k = Math.min(frames.length - 1, Math.max(0, i))
    seek(frames[k].t + 0.002)
  }, [frames, seek])

  const step = useCallback((delta: number) => {
    pause()
    const m = masterOf(videos)
    seekFrame(frameIndexAt(frames, m?.currentTime ?? 0) + delta)
  }, [frames, pause, seekFrame])

  // Video kết thúc: cả ba cùng dừng.
  useEffect(() => {
    const m = videos.current[0]
    if (!m) return
    const onEnded = () => { for (const v of allOf(videos)) v.pause(); setPlaying(false) }
    m.addEventListener('ended', onEnded)
    return () => m.removeEventListener('ended', onEnded)
  }, [src])

  useEffect(() => {
    for (const v of allOf(videos)) v.playbackRate = Number(rate)
  }, [rate, src])

  // Phím tắt: Space phát/dừng, ←/→ lùi/tiến một khung đã phân tích.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el?.closest('input, textarea, [role="combobox"], [role="dialog"], [cmdk-root], [data-slot="slider"]')) return
      if (e.altKey || e.ctrlKey || e.metaKey) return
      if (e.code === 'Space') { e.preventDefault(); toggle() }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
      else if (e.key === 'ArrowRight') { e.preventDefault(); step(1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggle, step])

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === root.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void root.current?.requestFullscreen().catch(() => {})
  }

  const download = () => {
    const blob = new Blob([JSON.stringify({ file: fileName, ...result }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ket_qua_${fileName.replace(/\.[^.]+$/, '')}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const expectedRole = result.expected != null ? roleOf(result.expected) : null

  return (
    <div
      ref={root}
      className={cn('flex flex-col gap-4 bg-background', fullscreen && 'h-screen overflow-auto p-5 xl:p-8')}
      data-results
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-semibold xl:text-lg">
            <span className="truncate">{fileName}</span>
          </h2>
          <p className="text-[13px] text-muted-foreground tabular-nums">
            {frames.length} khung đã phân tích · {result.fps.toFixed(1).replace('.', ',')} khung/giây · xử lý{' '}
            {result.elapsed_s.toFixed(1).replace('.', ',')} giây
            {!result.has_boxes && ' · không có hộp bao'}
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-sm">
          <span className="text-muted-foreground">Đồ vật thật</span>
          {result.expected_name ? (
            <>
              <strong className="font-semibold">{result.expected_name}</strong>
              <RoleTag role={result.expected_role ?? expectedRole} />
            </>
          ) : (
            <span className="text-muted-foreground">chưa chọn</span>
          )}
        </div>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={download}>
            <DownloadIcon /> Tải kết quả (JSON)
          </Button>
          <Button variant="outline" onClick={toggleFullscreen}
                  aria-label={fullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}>
            {fullscreen ? <MinimizeIcon /> : <MaximizeIcon />}
            {fullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
          </Button>
        </div>
      </div>

      <div data-lenses className="grid scroll-mt-[68px] grid-cols-1 gap-4 lg:grid-cols-3 xl:gap-5">
        {result.models.map((m, i) => (
          <VideoPanel
            key={m.key}
            index={i + 1}
            model={m}
            summary={result.summary[i]}
            frames={frames}
            frameSize={result.frame_size}
            hasBoxes={result.has_boxes}
            expected={result.expected}
            roleOf={roleOf}
            src={src}
            frameIndex={index}
            hoverIndex={hoverIndex}
            onHoverFrame={setHoverIndex}
            registerVideo={registers[i]}
            onSeekFrame={seekFrame}
          />
        ))}
      </div>

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-card px-3 py-2.5 shadow-[0_10px_30px_-12px_rgb(15_23_42/0.35),0_2px_6px_-2px_rgb(15_23_42/0.12)]"
           data-controls>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-lg" aria-label="Lùi một khung (←)" onClick={() => step(-1)}>
            <StepBackIcon />
          </Button>
          <Button size="icon-lg" className="size-11 rounded-full" aria-label={playing ? 'Dừng (Space)' : 'Phát (Space)'}
                  onClick={toggle} data-play>
            {playing ? <PauseIcon className="fill-current" /> : <PlayIcon className="translate-x-px fill-current" />}
          </Button>
          <Button variant="ghost" size="icon-lg" aria-label="Tiến một khung (→)" onClick={() => step(1)}>
            <StepForwardIcon />
          </Button>
        </div>
        <span className="w-[7.5rem] text-sm font-medium tabular-nums">
          {clock(time)} <span className="text-muted-foreground">/ {clock(duration)}</span>
        </span>
        <Slider
          className="min-w-48 flex-1"
          aria-label="Thanh tua"
          min={0}
          max={duration || 1}
          step={0.01}
          value={[Math.min(time, duration || 1)]}
          onValueChange={([v]) => seek(v)}
        />
        <ToggleGroup type="single" variant="outline" value={rate}
                     onValueChange={(v) => v && setRate(v)} aria-label="Tốc độ phát">
          <ToggleGroupItem value="0.5" className="px-3 tabular-nums data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">0,5×</ToggleGroupItem>
          <ToggleGroupItem value="1" className="px-3 tabular-nums data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">1×</ToggleGroupItem>
        </ToggleGroup>
        <span className="hidden items-center gap-1.5 text-xs text-muted-foreground 2xl:inline-flex">
          <Kbd>Space</Kbd> phát/dừng <Kbd><ArrowLeftIcon className="size-3" aria-label="mũi tên trái" /></Kbd><Kbd><ArrowRightIcon className="size-3" aria-label="mũi tên phải" /></Kbd> từng khung
        </span>
      </div>

      <SummaryCard result={result} />
    </div>
  )
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-grid h-5 min-w-5 place-items-center rounded border bg-muted px-1 text-[11px] font-medium text-foreground/80">
      {children}
    </kbd>
  )
}
