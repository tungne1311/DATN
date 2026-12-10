import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

import { AppBar } from '@/components/AppBar'
import { EmptyStage } from '@/components/EmptyStage'
import { Results } from '@/components/Results'
import { UploadPanel, type Phase } from '@/components/UploadPanel'
import { Toaster } from '@/components/ui/sonner'
import { analyzeVideo, fetchClasses } from '@/lib/api'
import type { AnalyzeResult, ObjectClass, Role } from '@/lib/types'

interface Shown {
  result: AnalyzeResult
  src: string
  fileName: string
}

export default function App() {
  const [classes, setClasses] = useState<ObjectClass[]>([])
  const [classesLoading, setClassesLoading] = useState(true)
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const [shown, setShown] = useState<Shown | null>(null)
  const resultsRef = useRef<HTMLDivElement>(null)

  // Màn thấp (laptop 768 px): sau khi kết quả hiện ra, cuộn để ba khung và thanh điều khiển nằm trọn trong màn hình.
  useEffect(() => {
    if (!shown || window.innerHeight >= 960) return
    resultsRef.current?.querySelector('[data-lenses]')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [shown])

  useEffect(() => {
    fetchClasses()
      .then(setClasses)
      .catch((e: Error) => toast.error('Không tải được danh sách đồ vật', { description: e.message }))
      .finally(() => setClassesLoading(false))
  }, [])

  const roles = useMemo(() => new Map(classes.map((c) => [c.label, c.role])), [classes])
  const roleOf = useCallback((label: number): Role | null => roles.get(label) ?? null, [roles])

  // Giải phóng URL của video cũ khi có kết quả mới hoặc khi đóng trang.
  useEffect(() => {
    if (!shown) return
    const url = shown.src
    return () => URL.revokeObjectURL(url)
  }, [shown])

  async function submit(input: { video: File; boxes: File | null; expected: number | null }) {
    setPhase({ kind: 'uploading', progress: 0 })
    try {
      const result = await analyzeVideo(input, (p) => {
        if (p >= 1) setPhase((cur) => (cur.kind === 'analyzing' ? cur : { kind: 'analyzing', since: Date.now() }))
        else setPhase({ kind: 'uploading', progress: p })
      })
      setShown({ result, src: URL.createObjectURL(input.video), fileName: input.video.name })
    } catch (e) {
      toast.error('Phân tích thất bại', { description: (e as Error).message })
    } finally {
      setPhase({ kind: 'idle' })
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <AppBar />
      <main className="mx-auto flex max-w-[1880px] flex-col gap-4 px-4 py-4 sm:px-5 xl:gap-5 xl:px-8 xl:py-5">
        <UploadPanel classes={classes} classesLoading={classesLoading} phase={phase} compact={!!shown} onSubmit={submit} />
        {shown ? (
          <div ref={resultsRef}>
            <Results key={shown.src} result={shown.result} src={shown.src} fileName={shown.fileName} roleOf={roleOf} />
          </div>
        ) : (
          <EmptyStage />
        )}
        <footer className="pt-1 pb-2 text-xs text-muted-foreground">
          Dữ liệu: iCubWorld Transformations (Pasquale và cộng sự, 2019), CC BY 4.0.
        </footer>
      </main>
      <Toaster position="top-right" offset={68} richColors closeButton />
    </div>
  )
}
