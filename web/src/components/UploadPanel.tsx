import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { FileJsonIcon, FilmIcon, Loader2Icon, ScanSearchIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'

import { ObjectPicker } from '@/components/ObjectPicker'
import { Button } from '@/components/ui/button'
import { MAX_VIDEO_BYTES } from '@/lib/api'
import { formatBytes } from '@/lib/format'
import type { ObjectClass } from '@/lib/types'
import { cn } from '@/lib/utils'

const VIDEO_EXT = ['.mp4', '.webm', '.mov', '.m4v']

function extOf(name: string): string {
  const i = name.lastIndexOf('.')
  return i >= 0 ? name.slice(i).toLowerCase() : ''
}

export type Phase = { kind: 'idle' } | { kind: 'uploading'; progress: number } | { kind: 'analyzing'; since: number }

interface Props {
  classes: ObjectClass[]
  classesLoading: boolean
  phase: Phase
  /** Đã có kết quả: thanh thu gọn, bỏ dòng gợi ý để nhường chỗ cho ba khung video. */
  compact?: boolean
  onSubmit: (input: { video: File; boxes: File | null; expected: number | null }) => void
}

/** Thanh phiên làm việc: một hàng gồm video, hộp bao, đồ vật thật và nút Phân tích. Thả file vào đâu trên thanh cũng được. */
export function UploadPanel({ classes, classesLoading, phase, compact, onSubmit }: Props) {
  const [video, setVideo] = useState<File | null>(null)
  const [boxes, setBoxes] = useState<File | null>(null)
  const [expected, setExpected] = useState<number | null>(null)
  const [over, setOver] = useState(false)
  const busy = phase.kind !== 'idle'

  async function accept(files: FileList | File[]) {
    for (const f of Array.from(files)) {
      const ext = extOf(f.name)
      if (VIDEO_EXT.includes(ext) || f.type.startsWith('video/')) {
        if (f.size > MAX_VIDEO_BYTES) {
          toast.error('Video quá lớn', {
            description: `${f.name} nặng ${formatBytes(f.size)}, giới hạn là 30 MB. Hãy cắt ngắn hoặc nén video.`,
          })
          continue
        }
        setVideo(f)
      } else if (ext === '.json' || f.type === 'application/json') {
        try {
          const data: unknown = JSON.parse(await f.text())
          const list = Array.isArray(data) ? data : (data as { boxes?: unknown } | null)?.boxes
          if (!Array.isArray(list)) throw new Error('thiếu "boxes"')
          setBoxes(f)
        } catch {
          toast.error('File hộp bao không hợp lệ', {
            description: 'Cần dạng {"boxes": [[x0, y0, x1, y1] hoặc null, …]}, mỗi khung một phần tử.',
          })
        }
      } else {
        toast.error('Không nhận file này', { description: `${f.name}: chỉ nhận video mp4/webm/mov hoặc file JSON.` })
      }
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setOver(false)
    if (!busy && e.dataTransfer.files.length) void accept(e.dataTransfer.files)
  }

  function submit() {
    if (!video) {
      toast.error('Chưa chọn video', { description: 'Bấm vào ô Video hoặc kéo thả file vào thanh này.' })
      return
    }
    onSubmit({ video, boxes, expected })
  }

  return (
    <section
      aria-label="Phiên phân tích"
      onDragOver={(e) => { e.preventDefault(); if (!busy) setOver(true) }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false) }}
      onDrop={onDrop}
      className={cn(
        'relative overflow-hidden rounded-xl border bg-card transition-[border-color,box-shadow] duration-200',
        over && 'border-foreground/40 shadow-[0_0_0_4px_oklch(0.9_0.01_250)]',
      )}
    >
      <div className="grid gap-x-3 gap-y-3 p-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1.3fr)_auto] xl:items-end xl:p-4">
        <Field label="Video" htmlFor="video-input">
          <FileSlot
            id="video-input"
            icon={<FilmIcon />}
            empty="Chọn video hoặc kéo thả vào đây"
            hint="mp4, webm, mov · tối đa 30 MB"
            accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
            file={video}
            disabled={busy}
            onFiles={accept}
            onClear={() => setVideo(null)}
          />
        </Field>
        <Field label="Hộp bao" optional htmlFor="boxes-input">
          <FileSlot
            id="boxes-input"
            icon={<FileJsonIcon />}
            empty="File JSON hộp bao"
            hint="không có: nhìn vùng giữa khung"
            accept="application/json,.json"
            file={boxes}
            disabled={busy}
            onFiles={accept}
            onClear={() => setBoxes(null)}
          />
        </Field>
        <Field label="Đồ vật thật trong video" optional htmlFor="object-picker">
          <ObjectPicker classes={classes} value={expected} onChange={setExpected} disabled={busy}
                        loading={classesLoading} />
        </Field>
        <div className="flex flex-col justify-end md:col-span-2 xl:col-span-1">
          <Button size="lg" className="h-11 min-w-40 px-5 text-[15px]" onClick={submit} disabled={busy || !video}>
            {busy ? <Loader2Icon className="animate-spin" /> : <ScanSearchIcon />}
            {busy ? 'Đang phân tích…' : 'Phân tích'}
          </Button>
        </div>
      </div>
      <StatusLine phase={phase} compact={compact} />
    </section>
  )
}

function Field({ label, optional, htmlFor, children }: { label: string; optional?: boolean; htmlFor: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-[13px] font-medium text-foreground/80">
        {label}
        {optional && <span className="ml-1 font-normal text-muted-foreground">(tùy chọn)</span>}
      </label>
      {children}
    </div>
  )
}

/** Dòng trạng thái ở đáy thanh: gợi ý khi rảnh, tiến độ khi đang tải lên/phân tích. */
function StatusLine({ phase, compact }: { phase: Phase; compact?: boolean }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (phase.kind !== 'analyzing') return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [phase.kind])

  if (phase.kind === 'idle') {
    if (compact) return null
    return (
      <p className="border-t bg-muted/50 px-4 py-2 text-[13px] text-muted-foreground">
        Video mẫu của đồ án (ví dụ <span className="font-medium text-foreground/80">cap1_cu.mp4</span>) tự lấy hộp bao
        và đồ vật thật theo tên file.
      </p>
    )
  }
  const uploading = phase.kind === 'uploading'
  const seconds = phase.kind === 'analyzing' ? Math.max(0, (now - phase.since) / 1000) : 0
  return (
    <div role="status" aria-live="polite" className="relative border-t bg-muted/50 px-4 py-2">
      <div className="absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-transparent">
        {uploading ? (
          <div className="h-full bg-foreground transition-[width] duration-200" style={{ width: `${Math.round(phase.progress * 100)}%` }} />
        ) : (
          <div className="absolute inset-y-0 w-1/3 animate-[indeterminate_1.2s_ease-in-out_infinite] bg-foreground" />
        )}
      </div>
      <p className="text-[13px] text-foreground/80 tabular-nums">
        {uploading
          ? `Đang tải video lên… ${Math.round(phase.progress * 100)}%`
          : `Đang chạy 3 mô hình trên từng khung… ${seconds.toFixed(0)} giây`}
      </p>
    </div>
  )
}

interface FileSlotProps {
  id: string
  icon: ReactNode
  empty: string
  hint: string
  accept: string
  file: File | null
  disabled?: boolean
  onFiles: (files: FileList) => void
  onClear: () => void
}

function FileSlot({ id, icon, empty, hint, accept, file, disabled, onFiles, onClear }: FileSlotProps) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div
      className={cn(
        'group relative flex h-11 items-center gap-2.5 rounded-lg border px-3 text-sm transition-colors',
        file ? 'border-input bg-card' : 'border-dashed border-input bg-muted/40 hover:border-foreground/30 hover:bg-muted/70',
        disabled && 'opacity-60',
      )}
    >
      <input
        ref={input}
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        disabled={disabled}
        onChange={(e) => { if (e.target.files?.length) onFiles(e.target.files); e.target.value = '' }}
      />
      <span className={cn('[&_svg]:size-4', file ? 'text-foreground' : 'text-muted-foreground')} aria-hidden>{icon}</span>
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        className="flex min-w-0 flex-1 items-baseline gap-2 text-left outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring"
        aria-label={file ? `Đổi file (${file.name})` : empty}
      >
        {file ? (
          <>
            <span className="truncate font-medium" title={file.name}>{file.name}</span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{formatBytes(file.size)}</span>
          </>
        ) : (
          <>
            <span className="truncate text-foreground/80">{empty}</span>
            <span className="hidden shrink-0 truncate text-xs text-muted-foreground 2xl:inline">{hint}</span>
          </>
        )}
      </button>
      {file && (
        <Button variant="ghost" size="icon-sm" className="relative z-10 -mr-1.5" aria-label={`Bỏ file ${file.name}`}
                disabled={disabled} onClick={onClear}>
          <XIcon />
        </Button>
      )}
    </div>
  )
}
